// Формат ответа /recipes/*. Копия лежит в client/src/api/recipes.types.ts — меняйте оба файла вместе.

export type Language = 'en' | 'ru';

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface RecognizedIngredient {
  name: string;
  confidence: number; // 0..1
}

export interface Recipe {
  id: string;
  title: string;
  time_minutes: number;
  difficulty: Difficulty;
  used_ingredients: string[];
  missing_ingredients: string[];
  steps: string[];
}

export interface RecipesResponse {
  ingredients: RecognizedIngredient[];
  recipes: Recipe[];
  message?: string;
}

export interface IngredientsResponse {
  ingredients: RecognizedIngredient[];
  message?: string;
}
