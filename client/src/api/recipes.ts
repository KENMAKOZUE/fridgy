import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { RECIPES_TIMEOUT_MS } from '@/lib/config';
import { prepareImageForUpload } from '@/lib/prepare-image';

import { ApiError, request, TIMEOUT_STATUS } from './client';
import type { IngredientsResponse, Language, RecipesResponse } from './recipes.types';

// Ключ OpenAI есть только на сервере: приложение ходит в наш бэкенд, а не в OpenAI
export const recipesApi = {
  async ingredients(uri: string, language: Language, signal?: AbortSignal) {
    const jpegUri = await prepareImageForUpload(uri);

    const form = new FormData();
    if (Platform.OS === 'web') {
      const blob = await (await fetch(jpegUri)).blob();
      form.append('image', blob, 'photo.jpg');
    } else {
      // Глобальный fetch в Expo не принимает { uri, name, type } из React Native,
      // а File из expo-file-system реализует интерфейс Blob
      form.append('image', new File(jpegUri) as unknown as Blob, 'photo.jpg');
    }
    form.append('language', language);

    return request<IngredientsResponse>('/recipes/ingredients', {
      method: 'POST',
      body: form,
      signal,
      timeoutMs: RECIPES_TIMEOUT_MS,
    });
  },

  fromIngredients(
    ingredients: string[],
    language: Language,
    signal?: AbortSignal,
    refresh = false,
  ) {
    return request<RecipesResponse>('/recipes/from-ingredients', {
      method: 'POST',
      body: {
        ingredients: ingredients.slice(0, 30).map((name) => name.slice(0, 60)),
        language,
        refresh,
      },
      signal,
      timeoutMs: RECIPES_TIMEOUT_MS,
    });
  },
};

// Сообщения сервера на английском и рассчитаны на разработчика, пользователю показываем свои
export function recipesErrorMessage(error: unknown): string {
  const status = error instanceof ApiError ? error.status : -1;
  if (status === 0) {
    return 'Не удалось подключиться к серверу. Проверьте интернет и адрес сервера (EXPO_PUBLIC_API_URL)';
  }
  if (status === TIMEOUT_STATUS || status === 504) {
    return 'Сервер слишком долго отвечал. Попробуйте ещё раз';
  }
  if (status === 429) return 'Слишком много запросов. Подождите минуту и попробуйте снова';
  if (status === 400 || status === 413) return 'Не получилось обработать фото. Попробуйте другое';
  return 'Не удалось получить рецепты. Попробуйте ещё раз';
}
