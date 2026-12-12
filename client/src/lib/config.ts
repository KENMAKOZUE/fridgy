import { Platform } from 'react-native';

const defaultHost = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `http://${defaultHost}:3000`;

export const MOCK_AUTH =
  process.env.EXPO_PUBLIC_MOCK_AUTH !== 'false';

export const RECIPES_LANGUAGE = 'ru' as const;

export const RECIPES_TIMEOUT_MS = 60_000;

// Поэтапное получение продуктов и рецептов.
// Включается после реализации B3 Part 2.
export const RECIPES_INGREDIENTS_FIRST = false;