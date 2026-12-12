import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { RECIPES_TIMEOUT_MS } from '@/lib/config';
import { prepareImageForUpload } from '@/lib/prepare-image';

import { ApiError, request, TIMEOUT_STATUS } from './client';
import type { Language, RecipesResponse } from './recipes.types';

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    const error = new Error('Запрос отменён');
    error.name = 'AbortError';
    throw error;
  }
}

export const recipesApi = {
  async fromImage(
    uri: string,
    language: Language,
    signal?: AbortSignal
  ) {
    checkAborted(signal);

    const jpegUri = await prepareImageForUpload(uri);

    checkAborted(signal);

    const form = new FormData();

    if (Platform.OS === 'web') {
      const response = await fetch(jpegUri, { signal });
      const blob = await response.blob();

      checkAborted(signal);

      form.append('image', blob, 'photo.jpg');
    } else {
      form.append(
        'image',
        new File(jpegUri) as unknown as Blob,
        'photo.jpg'
      );
    }

    form.append('language', language);

    checkAborted(signal);

    return request<RecipesResponse>('/recipes/from-image', {
      method: 'POST',
      body: form,
      signal,
      timeoutMs: RECIPES_TIMEOUT_MS,
    });
  },

  fromIngredients(
    ingredients: string[],
    language: Language,
    signal?: AbortSignal
  ) {
    return request<RecipesResponse>('/recipes/from-ingredients', {
      method: 'POST',
      body: { ingredients, language },
      signal,
      timeoutMs: RECIPES_TIMEOUT_MS,
    });
  },
};

export function recipesErrorMessage(error: unknown): string {
  const status = error instanceof ApiError ? error.status : -1;

  if (status === 0) {
    return 'Не удалось подключиться к серверу. Проверьте интернет и адрес сервера (EXPO_PUBLIC_API_URL)';
  }

  if (status === TIMEOUT_STATUS || status === 504) {
    return 'Сервер слишком долго отвечал. Попробуйте ещё раз';
  }

  if (status === 429) {
    return 'Слишком много запросов. Подождите минуту и попробуйте снова';
  }

  if (status === 400 || status === 413) {
    return 'Не получилось обработать фото. Попробуйте другое';
  }

  return 'Не удалось получить рецепты. Попробуйте ещё раз';
}