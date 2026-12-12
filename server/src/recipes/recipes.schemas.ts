import { z } from 'zod';

// --- Запросы ---

export const LanguageSchema = z.enum(['en', 'ru']).default('en');

// Текстовые поля multipart-запроса /recipes/from-image (сам файл проверяет ParseFilePipe)
export const fromImageSchema = z.object({
  language: LanguageSchema,
});

export const fromIngredientsSchema = z
  .object({
    ingredients: z
      .array(z.string().trim().min(1).max(60))
      .min(1, 'Add at least one ingredient')
      .max(30, 'At most 30 ingredients'),
    language: LanguageSchema,
    refresh: z.boolean().default(false),
  })
  .strict();

export type FromIngredientsDto = z.infer<typeof fromIngredientsSchema>;

// --- Ответ OpenAI (structured output) ---
// Ограничения min/max сюда не добавляем: strict-режим OpenAI поддерживает их не везде,
// диапазоны и количество рецептов приводит в порядок RecipesService.

const RecipeIdeaSchema = z.object({
  title: z.string(),
  time_minutes: z
    .number()
    .int()
    .describe('Total preparation and cooking time in minutes'),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  used_ingredients: z
    .array(z.string())
    .describe('Available ingredients this recipe uses, copied exactly'),
  missing_ingredients: z
    .array(z.string())
    .describe(
      'Other ingredients the recipe needs, besides pantry staples, at most 2',
    ),
  steps: z
    .array(z.string())
    .describe('3-6 short ordered steps, one action per step'),
});

export const PhotoIngredientsSchema = z.object({
  contains_food: z
    .boolean()
    .describe('false if the photo has no recognizable food'),
  ingredients: z.array(
    z.object({
      name: z.string(),
      confidence: z
        .number()
        .describe('0..1, how sure you are it is in the photo'),
    }),
  ),
});

export const ImageAnalysisSchema = PhotoIngredientsSchema.extend({
  recipes: z.array(RecipeIdeaSchema),
});

export const RecipeIdeasSchema = z.object({
  recipes: z.array(RecipeIdeaSchema),
});

export type RecipeIdea = z.infer<typeof RecipeIdeaSchema>;
export type PhotoIngredients = z.infer<typeof PhotoIngredientsSchema>;
export type ImageAnalysis = z.infer<typeof ImageAnalysisSchema>;
export type RecipeIdeas = z.infer<typeof RecipeIdeasSchema>;
