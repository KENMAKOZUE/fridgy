import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { ConfigService } from '@nestjs/config';
import sharp from 'sharp';
import { OpenAiService } from '../dist/recipes/openai.service.js';
import { RecipesService } from '../dist/recipes/recipes.service.js';
import { ResponseCache } from '../dist/recipes/response-cache.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
for (const [key, value] of Object.entries(process.env)) {
  if (value === '') delete process.env[key];
}
if (!process.env.OPENAI_API_KEY) {
  console.error('OPENAI_API_KEY is not set');
  process.exit(1);
}

const PRICES = {
  'gpt-6.1-terra': { input: 1, cached: 0.05, write: 1.25, output: 5 },
  'gpt-6-luna': { input: 0.1, cached: 0.01, write: 0.125, output: 0.5 },
  'gpt-5': { input: 1.25, cached: 0.125, write: 1.25, output: 10 },
};

const BASE = {
  split: false,
  detail: 'high',
  size: 1024,
  effort: 'low',
  maxTokens: 16000,
  cache: 'on',
  lists: true,
};

const VARIANTS = {
  baseline: { cache: 'off' },
  'tokens-6000': { maxTokens: 6000 },
  'cache-off': { maxTokens: 6000, cache: 'off' },
  'low-1024': { maxTokens: 6000, detail: 'low', lists: false },
  'high-768': { maxTokens: 6000, size: 768, lists: false },
  'low-768': { maxTokens: 6000, detail: 'low', size: 768, lists: false },
  'effort-none': { maxTokens: 6000, effort: 'none' },
  'effort-medium': { maxTokens: 6000, effort: 'medium' },
  split: { maxTokens: 6000, split: true, lists: false },
};

const onlyIndex = process.argv.indexOf('--only');
const names =
  onlyIndex > -1
    ? process.argv[onlyIndex + 1].split(',')
    : Object.keys(VARIANTS);
for (const name of names) {
  if (!VARIANTS[name]) {
    console.error(
      `Unknown variant ${name}. Available: ${Object.keys(VARIANTS).join(', ')}`,
    );
    process.exit(1);
  }
}

const readJson = async (file) =>
  JSON.parse(await readFile(join(root, 'eval', file), 'utf8'));
const photos = await readJson('cases/photos.json');
const lists = await readJson('cases/lists.json');
if (photos.length === 0) {
  console.warn(
    'eval/cases/photos.json is empty: precision and recall will not be measured',
  );
}

function canonical(name) {
  return name
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) =>
      word
        .replace(/ies$/, 'y')
        .replace(/(o|ch|sh)es$/, '$1')
        .replace(/([^s])s$/, '$1'),
    )
    .join(' ');
}

const aliases = (entry) => [entry].flat().map(canonical);

function countMatches(found, expected) {
  const left = expected.map(aliases);
  let matches = 0;
  for (const name of found.map(canonical)) {
    const index = left.findIndex((options) => options.includes(name));
    if (index > -1) {
      matches++;
      left.splice(index, 1);
    }
  }
  return matches;
}

function notInList(recipes, list) {
  const known = new Set(list.flatMap(aliases));
  return recipes
    .flatMap((recipe) => recipe.used_ingredients)
    .filter((name) => !known.has(canonical(name))).length;
}

function cost(call) {
  const price = PRICES[call.model];
  if (!price) return NaN;
  const uncached =
    call.input_tokens - call.cached_tokens - call.cache_write_tokens;
  return (
    (uncached * price.input +
      call.cached_tokens * price.cached +
      call.cache_write_tokens * price.write +
      call.output_tokens * price.output) /
    1e6
  );
}

function median(values) {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

const sum = (values) => values.reduce((total, value) => total + value, 0);

function createServices(variant) {
  process.env.OPENAI_IMAGE_DETAIL = variant.detail;
  const legacy = /^gpt-5(-mini|-nano)?$/.test(process.env.OPENAI_MODEL ?? '');
  process.env.OPENAI_REASONING_EFFORT =
    legacy && variant.effort === 'none' ? 'minimal' : variant.effort;
  process.env.OPENAI_PROMPT_CACHE = variant.cache;
  process.env.OPENAI_MAX_OUTPUT_TOKENS = String(variant.maxTokens);
  process.env.RESPONSE_CACHE_TTL_SECONDS = '0';
  const config = new ConfigService();
  const openAi = new OpenAiService(config);
  const calls = [];
  openAi.onCall = (call) => calls.push(call);
  return {
    recipes: new RecipesService(openAi, new ResponseCache(config)),
    calls,
  };
}

async function runPhoto(service, variant, photo) {
  const buffer = await sharp(join(root, 'eval', 'photos', photo.file))
    .rotate()
    .resize({
      width: variant.size,
      height: variant.size,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .jpeg({ quality: 80 })
    .toBuffer();
  const image = { buffer, mimeType: 'image/jpeg' };
  const startedAt = performance.now();
  let ingredientsMs;
  let result;
  if (variant.split) {
    const first = await service.ingredientsFromImage(image, 'en');
    ingredientsMs = performance.now() - startedAt;
    const found = first.ingredients
      .slice(0, 30)
      .map((item) => item.name.slice(0, 60));
    const second = found.length
      ? await service.fromIngredients(found, 'en')
      : { recipes: [] };
    result = { ingredients: first.ingredients, recipes: second.recipes };
  } else {
    result = await service.fromImage(image, 'en');
  }
  const totalMs = performance.now() - startedAt;
  const found = result.ingredients.map((item) => item.name);
  return {
    name: photo.file,
    totalMs,
    ingredientsMs: ingredientsMs ?? totalMs,
    found,
    matches: countMatches(found, photo.expected),
    expected: photo.expected.length,
    notInList: notInList(result.recipes, photo.expected),
    recipes: result.recipes,
  };
}

async function runList(service, list) {
  const startedAt = performance.now();
  const result = await service.fromIngredients(list.ingredients, 'en');
  return {
    name: list.name,
    totalMs: performance.now() - startedAt,
    notInList: notInList(result.recipes, list.ingredients),
    recipes: result.recipes,
  };
}

async function runVariant(name) {
  const variant = { ...BASE, ...VARIANTS[name] };
  const { recipes: service, calls } = createServices(variant);
  const results = [];
  const errors = [];
  const cases = [
    ...photos.map((photo) => ({
      name: photo.file,
      kind: 'photo',
      run: () => runPhoto(service, variant, photo),
    })),
    ...(variant.lists ? lists : []).map((list) => ({
      name: list.name,
      kind: 'list',
      run: () => runList(service, list),
    })),
  ];
  for (const item of cases) {
    const before = calls.length;
    try {
      const result = await item.run();
      results.push({
        ...result,
        kind: item.kind,
        cost: sum(calls.slice(before).map(cost)),
      });
    } catch (error) {
      errors.push({ name: item.name, kind: item.kind, message: error.message });
    }
    process.stderr.write('.');
  }
  process.stderr.write(` ${name}\n`);
  return { name, variant, results, errors, calls };
}

const fixed = (value, digits) =>
  Number.isFinite(value) ? value.toFixed(digits) : 'n/a';

function rows(run, kind) {
  const results = run.results.filter((result) => result.kind === kind);
  if (results.length === 0) return null;
  const times = results.map((result) => result.totalMs / 1000);
  const row = {
    variant: run.name,
    cases: results.length,
    errors: run.errors.filter((error) => error.kind === kind).length,
    'median s': fixed(median(times), 1),
    'worst s': fixed(Math.max(...times), 1),
    'cost $/request': fixed(
      sum(results.map((result) => result.cost)) / results.length,
      5,
    ),
    'not in list': sum(results.map((result) => result.notInList)),
  };
  if (kind === 'photo') {
    const matches = sum(results.map((result) => result.matches));
    row['ingredients s'] = fixed(
      median(results.map((result) => result.ingredientsMs / 1000)),
      1,
    );
    row.precision = fixed(
      matches / sum(results.map((result) => result.found.length)),
      2,
    );
    row.recall = fixed(
      matches / sum(results.map((result) => result.expected)),
      2,
    );
  }
  return row;
}

function table(title, data) {
  if (data.length === 0) return '';
  const headers = Object.keys(data[0]);
  return [
    `### ${title}`,
    '',
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...data.map((row) => `| ${headers.map((key) => row[key]).join(' | ')} |`),
    '',
  ].join('\n');
}

const runs = [];
for (const name of names) runs.push(await runVariant(name));

const report = [
  `Model: ${process.env.OPENAI_MODEL ?? 'gpt-6.1-terra'}`,
  '',
  table('Photos', runs.map((run) => rows(run, 'photo')).filter(Boolean)),
  table('Ingredient lists', runs.map((run) => rows(run, 'list')).filter(Boolean)),
].join('\n');

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const output = join(root, 'eval', 'results');
await mkdir(output, { recursive: true });
await writeFile(join(output, `${stamp}.md`), report);
await writeFile(join(output, `${stamp}.json`), JSON.stringify(runs, null, 2));
console.log(report);
for (const run of runs) {
  for (const error of run.errors) {
    console.error(`${run.name} / ${error.name}: ${error.message}`);
  }
}
