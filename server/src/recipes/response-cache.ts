import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import {
  FOOD_REFERENCE,
  IMAGE_INSTRUCTIONS,
  INGREDIENTS_INSTRUCTIONS,
  PHOTO_INGREDIENTS_INSTRUCTIONS,
} from './recipes.prompts.js';

const DEFAULT_TTL_SECONDS = 86_400;
const MAX_ENTRIES = 500;
const SETTINGS = [
  'OPENAI_MODEL',
  'OPENAI_REASONING_EFFORT',
  'OPENAI_IMAGE_DETAIL',
  'OPENAI_MAX_OUTPUT_TOKENS',
  'OPENAI_PROMPT_CACHE',
];

interface Entry {
  expiresAt: number;
  value: Promise<unknown>;
}

@Injectable()
export class ResponseCache {
  private readonly logger = new Logger(ResponseCache.name);
  private readonly entries = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly dir?: string;
  private readonly fingerprint: string;

  constructor(config: ConfigService) {
    const ttl = config.get<number | string>('RESPONSE_CACHE_TTL_SECONDS');
    this.ttlMs =
      (ttl === undefined || ttl === '' ? DEFAULT_TTL_SECONDS : Number(ttl)) *
      1000;
    this.dir = config.get<string>('RESPONSE_CACHE_DIR') || undefined;
    this.fingerprint = JSON.stringify([
      SETTINGS.map((name) => String(config.get(name) ?? '')),
      FOOD_REFERENCE,
      IMAGE_INSTRUCTIONS,
      INGREDIENTS_INSTRUCTIONS,
      PHOTO_INGREDIENTS_INSTRUCTIONS,
    ]);
    void this.prune();
  }

  getOrCreate<T>(
    key: string,
    create: () => Promise<T>,
    refresh = false,
  ): Promise<T> {
    if (this.ttlMs <= 0) return create();

    const kind = key.slice(0, key.indexOf(':'));
    const id = createHash('sha256')
      .update(this.fingerprint)
      .update(key)
      .digest('hex');
    const cached = this.entries.get(id);
    if (!refresh && cached && cached.expiresAt > Date.now()) {
      this.logger.log(`Cache hit ${kind}`);
      return cached.value as Promise<T>;
    }

    const entry: Entry = {
      expiresAt: Date.now() + this.ttlMs,
      value: Promise.resolve(),
    };
    const load = async (): Promise<T> => {
      const stored = refresh ? undefined : await this.read(id);
      if (stored) {
        this.logger.log(`Cache hit ${kind}`);
        entry.expiresAt = stored.expiresAt;
        return stored.value as T;
      }
      const value = await create();
      await this.write(id, { expiresAt: entry.expiresAt, value });
      return value;
    };
    const value = load();
    entry.value = value;

    this.entries.delete(id);
    this.entries.set(id, entry);
    if (this.entries.size > MAX_ENTRIES) {
      this.entries.delete(this.entries.keys().next().value!);
    }
    value.catch(() => {
      if (this.entries.get(id) === entry) this.entries.delete(id);
    });
    return value;
  }

  private async read(
    id: string,
  ): Promise<{ expiresAt: number; value: unknown } | undefined> {
    if (!this.dir) return undefined;
    try {
      const stored = JSON.parse(
        await readFile(join(this.dir, `${id}.json`), 'utf8'),
      ) as { expiresAt: number; value: unknown };
      return stored.expiresAt > Date.now() ? stored : undefined;
    } catch {
      return undefined;
    }
  }

  private async write(
    id: string,
    stored: { expiresAt: number; value: unknown },
  ): Promise<void> {
    if (!this.dir) return;
    try {
      await mkdir(this.dir, { recursive: true });
      const temporary = join(this.dir, `${randomUUID()}.tmp`);
      await writeFile(temporary, JSON.stringify(stored));
      await rename(temporary, join(this.dir, `${id}.json`));
    } catch {
      this.logger.warn('Could not save the response cache to disk');
    }
  }

  private async prune(): Promise<void> {
    if (!this.dir || this.ttlMs <= 0) return;
    try {
      for (const name of await readdir(this.dir)) {
        if (!/\.(json|tmp)$/.test(name)) continue;
        const file = join(this.dir, name);
        if (Date.now() - (await stat(file)).mtimeMs > this.ttlMs) {
          await rm(file, { force: true });
        }
      }
    } catch {
      return;
    }
  }
}
