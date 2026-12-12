import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { RECIPES_TIMEOUT_MS } from '@/lib/config';
import { prepareImageForUpload } from '@/lib/prepare-image';

import { ApiError, CANCELLED_STATUS, request, TIMEOUT_STATUS } from './client';
import type { Language, RecipesResponse } from './recipes.types';

// Сжатая копия фото нужна только на время загрузки: удаляем её, чтобы не копить файлы в кэше
function deleteTempFile(uri: string) {
  if (Platform.OS === 'web') return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Не удалось удалить — не страшно, система сама чистит кэш
  }
}

// Ключ OpenAI есть только на сервере: приложение ходит в наш бэкенд, а не в OpenAI
export const recipesApi = {
  async fromImage(uri: string, language: Language, signal?: AbortSignal) {
    // Пока сжимали фото, пользователь мог уйти с экрана — не тратим время на загрузку
    if (signal?.aborted) throw new ApiError('Запрос отменён', CANCELLED_STATUS);
    const jpegUri = await prepareImageForUpload(uri);

    try {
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

      return await request<RecipesResponse>('/recipes/from-image', {
        method: 'POST',
        body: form,
        signal,
        timeoutMs: RECIPES_TIMEOUT_MS,
      });
    } finally {
      deleteTempFile(jpegUri);
    }
  },

  // excludeTitles — уже показанные рецепты для «Другие варианты»: сервер (задача B3, часть 3)
  // не должен их повторять. Пустой список не отправляем, чтобы обычный запрос не менялся
  fromIngredients(
    ingredients: string[],
    language: Language,
    options: { excludeTitles?: string[]; signal?: AbortSignal } = {}
  ) {
    const { excludeTitles, signal } = options;
    return request<RecipesResponse>('/recipes/from-ingredients', {
      method: 'POST',
      body: {
        ingredients,
        language,
        ...(excludeTitles?.length ? { exclude_titles: excludeTitles } : {}),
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
