import { Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { OpenAiService } from './openai.service.js';
import type { PhotoIngredients, RecipeIdea } from './recipes.schemas.js';
import { ResponseCache } from './response-cache.js';
import type {
  IngredientsResponse,
  Language,
  Recipe,
  RecognizedIngredient,
  RecipesResponse,
} from './recipes.types.js';

export const MAX_RECIPES = 5;

const NO_FOOD_MESSAGE: Record<Language, string> = {
  en: "We couldn't find any food in this photo. Try another one.",
  ru: 'На фото не удалось найти продукты. Попробуйте другое фото.',
};

const NO_RECIPES_MESSAGE: Record<Language, string> = {
  en: "We couldn't come up with recipes for these ingredients. Try changing the list.",
  ru: 'Не получилось подобрать рецепты из этих продуктов. Попробуйте изменить список.',
};

export interface ImageFile {
  buffer: Buffer;
  mimeType: string;
}

function normalize(name: string): string {
  return name.trim().toLowerCase();
}

function uniqueNames(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((name) => {
    const key = normalize(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function recognize(analysis: PhotoIngredients): RecognizedIngredient[] {
  if (!analysis.contains_food) return [];
  return uniqueNames(analysis.ingredients.map((item) => item.name)).map(
    (name) => {
      const confidence =
        analysis.ingredients.find(
          (item) => normalize(item.name) === normalize(name),
        )?.confidence ?? 0;
      return {
        name: name.trim(),
        confidence:
          Math.round(Math.min(1, Math.max(0, confidence)) * 100) / 100,
      };
    },
  );
}

function imageKey(image: ImageFile, language: Language): string {
  return `${language}:${createHash('sha256').update(image.buffer).digest('hex')}`;
}

// Больше использованных распознанных продуктов -> выше; при равенстве меньше недостающих.
// Сортировка стабильная, поэтому при полном равенстве сохраняется порядок модели.
export function rankRecipes(
  ideas: RecipeIdea[],
  availableNames: string[],
): Recipe[] {
  const available = new Set(availableNames.map(normalize));
  return ideas
    .map((idea) => ({
      recipe: {
        id: randomUUID(),
        title: idea.title.trim(),
        time_minutes: Math.max(0, Math.round(idea.time_minutes)),
        difficulty: idea.difficulty,
        used_ingredients: uniqueNames(idea.used_ingredients),
        missing_ingredients: uniqueNames(idea.missing_ingredients),
        steps: idea.steps.map((step) => step.trim()).filter(Boolean),
      },
      usedCount: idea.used_ingredients.filter((name) =>
        available.has(normalize(name)),
      ).length,
    }))
    .filter(({ recipe }) => recipe.title && recipe.steps.length > 0)
    .sort(
      (a, b) =>
        b.usedCount - a.usedCount ||
        a.recipe.missing_ingredients.length -
          b.recipe.missing_ingredients.length,
    )
    .slice(0, MAX_RECIPES)
    .map(({ recipe }) => recipe);
}

@Injectable()
export class RecipesService {
  constructor(
    private readonly openAi: OpenAiService,
    private readonly cache: ResponseCache,
  ) {}

  async fromImage(
    image: ImageFile,
    language: Language,
  ): Promise<RecipesResponse> {
    const analysis = await this.cache.getOrCreate(
      `image:${imageKey(image, language)}`,
      () =>
        this.openAi.analyzeImage({
          base64: image.buffer.toString('base64'),
          mimeType: image.mimeType,
          language,
        }),
    );

    const ingredients = recognize(analysis);
    if (ingredients.length === 0) {
      return {
        ingredients: [],
        recipes: [],
        message: NO_FOOD_MESSAGE[language],
      };
    }

    const recipes = rankRecipes(
      analysis.recipes,
      ingredients.map((item) => item.name),
    );
    return recipes.length > 0
      ? { ingredients, recipes }
      : { ingredients, recipes, message: NO_RECIPES_MESSAGE[language] };
  }

  async ingredientsFromImage(
    image: ImageFile,
    language: Language,
  ): Promise<IngredientsResponse> {
    const analysis = await this.cache.getOrCreate(
      `photo:${imageKey(image, language)}`,
      () =>
        this.openAi.extractIngredients({
          base64: image.buffer.toString('base64'),
          mimeType: image.mimeType,
          language,
        }),
    );

    const ingredients = recognize(analysis);
    return ingredients.length > 0
      ? { ingredients }
      : { ingredients, message: NO_FOOD_MESSAGE[language] };
  }

  async fromIngredients(
    ingredientNames: string[],
    language: Language,
    refresh = false,
  ): Promise<RecipesResponse> {
    const names = uniqueNames(ingredientNames).map((name) => name.trim());
    const { recipes: ideas } = await this.cache.getOrCreate(
      `list:${language}:${JSON.stringify(names.map(normalize).sort())}`,
      () =>
        this.openAi.suggestFromIngredients({ ingredients: names, language }),
      refresh,
    );

    // Список подтверждён пользователем, поэтому уверенность 1
    const ingredients = names.map((name) => ({ name, confidence: 1 }));
    const recipes = rankRecipes(ideas, names);
    return recipes.length > 0
      ? { ingredients, recipes }
      : { ingredients, recipes, message: NO_RECIPES_MESSAGE[language] };
  }
}
