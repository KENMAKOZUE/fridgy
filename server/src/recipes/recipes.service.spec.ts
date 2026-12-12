import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { OpenAiService } from './openai.service.js';
import type { ImageAnalysis, RecipeIdea } from './recipes.schemas.js';
import { MAX_RECIPES, RecipesService } from './recipes.service.js';
import { ResponseCache } from './response-cache.js';

function idea(overrides: Partial<RecipeIdea> = {}): RecipeIdea {
  return {
    title: 'Omelette',
    time_minutes: 10,
    difficulty: 'easy',
    used_ingredients: ['egg'],
    missing_ingredients: [],
    steps: ['Whisk the eggs.', 'Fry them.'],
    ...overrides,
  };
}

describe('RecipesService', () => {
  let service: RecipesService;
  const openAi = {
    analyzeImage: vi.fn<OpenAiService['analyzeImage']>(),
    suggestFromIngredients: vi.fn<OpenAiService['suggestFromIngredients']>(),
    extractIngredients: vi.fn<OpenAiService['extractIngredients']>(),
  };
  const image = { buffer: Buffer.from('photo'), mimeType: 'image/jpeg' };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        RecipesService,
        ResponseCache,
        { provide: ConfigService, useValue: new ConfigService() },
        { provide: OpenAiService, useValue: openAi },
      ],
    }).compile();
    service = moduleRef.get(RecipesService);
  });

  describe('fromImage', () => {
    const analysis: ImageAnalysis = {
      contains_food: true,
      ingredients: [
        { name: 'egg', confidence: 0.95 },
        { name: 'tomato', confidence: 0.8 },
        { name: 'cheese', confidence: 0.6 },
      ],
      recipes: [
        idea({ title: 'Boiled egg', used_ingredients: ['egg'] }),
        idea({
          title: 'Shakshuka',
          used_ingredients: ['Egg', 'tomato'],
          missing_ingredients: ['onion', 'paprika'],
        }),
        idea({
          title: 'Cheese omelette',
          used_ingredients: ['egg', 'tomato', 'cheese'],
        }),
        idea({
          title: 'Caprese',
          used_ingredients: ['tomato', 'cheese'],
          missing_ingredients: [],
        }),
      ],
    };

    it('sends the image as base64 with its type and the language', async () => {
      openAi.analyzeImage.mockResolvedValue(analysis);

      await service.fromImage(image, 'ru');

      expect(openAi.analyzeImage).toHaveBeenCalledWith({
        base64: Buffer.from('photo').toString('base64'),
        mimeType: 'image/jpeg',
        language: 'ru',
      });
    });

    it('ranks recipes by how many recognized ingredients they use', async () => {
      openAi.analyzeImage.mockResolvedValue(analysis);

      const result = await service.fromImage(image, 'en');

      expect(result.recipes.map((recipe) => recipe.title)).toEqual([
        'Cheese omelette', // 3 used
        'Caprese', // 2 used, 0 missing
        'Shakshuka', // 2 used, 2 missing ("Egg" matches case-insensitively)
        'Boiled egg', // 1 used
      ]);
      expect(result.ingredients).toEqual(analysis.ingredients);
      expect(result.message).toBeUndefined();
    });

    it('gives every recipe a unique id', async () => {
      openAi.analyzeImage.mockResolvedValue(analysis);

      const { recipes } = await service.fromImage(image, 'en');

      expect(new Set(recipes.map((recipe) => recipe.id)).size).toBe(
        recipes.length,
      );
    });

    it(`returns at most ${MAX_RECIPES} recipes`, async () => {
      openAi.analyzeImage.mockResolvedValue({
        ...analysis,
        recipes: Array.from({ length: 7 }, (_, i) => idea({ title: `R${i}` })),
      });

      const { recipes } = await service.fromImage(image, 'en');

      expect(recipes).toHaveLength(MAX_RECIPES);
    });

    it('clamps confidence to 0..1 and merges duplicate ingredients', async () => {
      openAi.analyzeImage.mockResolvedValue({
        ...analysis,
        ingredients: [
          { name: 'egg', confidence: 1.4 },
          { name: 'Egg ', confidence: 0.5 },
          { name: 'milk', confidence: -0.2 },
        ],
      });

      const { ingredients } = await service.fromImage(image, 'en');

      expect(ingredients).toEqual([
        { name: 'egg', confidence: 1 },
        { name: 'milk', confidence: 0 },
      ]);
    });

    it('returns empty arrays and a message when there is no food', async () => {
      openAi.analyzeImage.mockResolvedValue({
        contains_food: false,
        ingredients: [],
        recipes: [],
      });

      const result = await service.fromImage(image, 'ru');

      expect(result).toEqual({
        ingredients: [],
        recipes: [],
        message: expect.stringContaining('продукты'),
      });
    });

    it('ignores recipes when no ingredients were recognized', async () => {
      openAi.analyzeImage.mockResolvedValue({
        contains_food: true,
        ingredients: [],
        recipes: [idea()],
      });

      const result = await service.fromImage(image, 'en');

      expect(result.recipes).toEqual([]);
      expect(result.message).toBeDefined();
    });

    it('propagates OpenAiService errors', async () => {
      openAi.analyzeImage.mockRejectedValue(new Error('boom'));

      await expect(service.fromImage(image, 'en')).rejects.toThrow('boom');
    });
  });

  describe('fromIngredients', () => {
    it('deduplicates the list and returns it with full confidence', async () => {
      openAi.suggestFromIngredients.mockResolvedValue({ recipes: [idea()] });

      const result = await service.fromIngredients(
        ['egg', ' Egg', 'milk '],
        'en',
      );

      expect(openAi.suggestFromIngredients).toHaveBeenCalledWith({
        ingredients: ['egg', 'milk'],
        language: 'en',
      });
      expect(result.ingredients).toEqual([
        { name: 'egg', confidence: 1 },
        { name: 'milk', confidence: 1 },
      ]);
    });

    it('ranks recipes by the given ingredients', async () => {
      openAi.suggestFromIngredients.mockResolvedValue({
        recipes: [
          idea({ title: 'Plain', used_ingredients: ['egg'] }),
          idea({ title: 'Latte', used_ingredients: ['milk', 'egg'] }),
        ],
      });

      const { recipes } = await service.fromIngredients(['egg', 'milk'], 'en');

      expect(recipes.map((recipe) => recipe.title)).toEqual(['Latte', 'Plain']);
    });

    it('adds a message when the AI suggests nothing', async () => {
      openAi.suggestFromIngredients.mockResolvedValue({ recipes: [] });

      const result = await service.fromIngredients(['egg'], 'en');

      expect(result.recipes).toEqual([]);
      expect(result.message).toBeDefined();
    });
  });

  describe('response cache', () => {
    it('does not call OpenAI again for the same photo', async () => {
      openAi.analyzeImage.mockResolvedValue({
        contains_food: true,
        ingredients: [{ name: 'egg', confidence: 0.9 }],
        recipes: [idea()],
      });

      await service.fromImage(image, 'en');
      await service.fromImage(image, 'en');
      await service.fromImage(image, 'ru');

      expect(openAi.analyzeImage).toHaveBeenCalledTimes(2);
    });

    it('ignores order and case of the ingredient list', async () => {
      openAi.suggestFromIngredients.mockResolvedValue({ recipes: [idea()] });

      await service.fromIngredients(['egg', 'milk'], 'en');
      const result = await service.fromIngredients(['Milk', 'egg'], 'en');

      expect(openAi.suggestFromIngredients).toHaveBeenCalledTimes(1);
      expect(result.ingredients.map((item) => item.name)).toEqual([
        'Milk',
        'egg',
      ]);
    });

    it('calls OpenAI again when a refresh is requested', async () => {
      openAi.suggestFromIngredients.mockResolvedValue({ recipes: [idea()] });

      await service.fromIngredients(['egg'], 'en');
      await service.fromIngredients(['egg'], 'en', true);
      await service.fromIngredients(['egg'], 'en');

      expect(openAi.suggestFromIngredients).toHaveBeenCalledTimes(2);
    });

    it('survives a restart when a directory is set', async () => {
      const dir = await mkdtemp(join(tmpdir(), 'cache-'));
      const config = new ConfigService({ RESPONSE_CACHE_DIR: dir });
      const create = vi.fn(() => Promise.resolve({ answer: 1 }));

      await new ResponseCache(config).getOrCreate('list:egg', create);
      const result = await new ResponseCache(config).getOrCreate(
        'list:egg',
        create,
      );

      expect(result).toEqual({ answer: 1 });
      expect(create).toHaveBeenCalledTimes(1);
      await rm(dir, { recursive: true, force: true });
    });

    it('does not cache failures', async () => {
      openAi.suggestFromIngredients
        .mockRejectedValueOnce(new Error('boom'))
        .mockResolvedValue({ recipes: [idea()] });

      await expect(service.fromIngredients(['egg'], 'en')).rejects.toThrow();
      await service.fromIngredients(['egg'], 'en');

      expect(openAi.suggestFromIngredients).toHaveBeenCalledTimes(2);
    });
  });

  describe('ingredientsFromImage', () => {
    it('returns only the ingredients', async () => {
      openAi.extractIngredients.mockResolvedValue({
        contains_food: true,
        ingredients: [{ name: 'egg', confidence: 0.9 }],
      });

      await expect(service.ingredientsFromImage(image, 'en')).resolves.toEqual({
        ingredients: [{ name: 'egg', confidence: 0.9 }],
      });
    });

    it('explains that there is no food', async () => {
      openAi.extractIngredients.mockResolvedValue({
        contains_food: false,
        ingredients: [],
      });

      const result = await service.ingredientsFromImage(image, 'en');

      expect(result.message).toBeDefined();
    });
  });
});
