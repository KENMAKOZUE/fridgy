import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { Recipe } from '@/api/recipes.types';

// Сохранённые рецепты лежат на устройстве, отдельно для каждого пользователя.
// В вебе файловой системы нет — используем localStorage
const isWeb = Platform.OS === 'web';

const fileName = (userId: string) => `saved-recipes-${encodeURIComponent(userId)}.json`;

export async function loadSavedRecipes(userId: string): Promise<Recipe[]> {
  let json: string | null = null;
  if (isWeb) {
    json = globalThis.localStorage?.getItem(fileName(userId)) ?? null;
  } else {
    const file = new File(Paths.document, fileName(userId));
    if (file.exists) json = await file.text();
  }
  return json ? (JSON.parse(json) as Recipe[]) : [];
}

export async function storeSavedRecipes(userId: string, recipes: Recipe[]): Promise<void> {
  const json = JSON.stringify(recipes);
  if (isWeb) {
    globalThis.localStorage?.setItem(fileName(userId), json);
    return;
  }
  const file = new File(Paths.document, fileName(userId));
  if (!file.exists) file.create();
  file.write(json);
}
