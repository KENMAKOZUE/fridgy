import type { RecognizedIngredient } from '@/api/recipes.types';
import { INGREDIENT_DICTIONARY } from '@/constants/ingredient-dictionary';

// Лимиты совпадают с server/src/recipes/recipes.schemas.ts (fromIngredientsSchema)
export const MAX_INGREDIENTS = 30;
export const MAX_INGREDIENT_LENGTH = 60;

// Ниже этого порога AI сам не уверен в продукте (см. confidence в промпте сервера)
export const UNCERTAIN_THRESHOLD = 0.7;

// Сколько уже показанных названий рецептов отправлять в «Другие варианты»
export const MAX_EXCLUDED_TITLES = 20;

export type IngredientItem = {
  // Стабильный ключ: название + номер повтора. Уникален, даже если названия совпали
  id: string;
  name: string;
  // true — AI не уверен (confidence < 0.7), пользователь ещё не подтвердил
  uncertain: boolean;
};

// Убираем лишние пробелы: «  сыр   моцарелла » → «сыр моцарелла»
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

// Ключ для сравнения: без регистра и с «ё» = «е», чтобы «Ёжевика» и «ежевика» считались одним
export function compareKey(name: string): string {
  return cleanName(name).toLocaleLowerCase('ru').replace(/ё/g, 'е');
}

// Приводим любой список (ответ сервера, история, черновик) к допустимому для сервера виду:
// без пустых и повторов, каждое название до 60 символов, всего не больше 30
export function normalizeList(names: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of names) {
    // AI может вернуть длинное название, а сервер примет не больше 60 символов
    const cleaned = cleanName(name).slice(0, MAX_INGREDIENT_LENGTH).trim();
    const key = compareKey(cleaned);
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
  }
  return result.slice(0, MAX_INGREDIENTS);
}

// Ключи продуктов, в которых AI не уверен
export function uncertainKeys(recognized: RecognizedIngredient[]): Set<string> {
  return new Set(
    recognized
      .filter((item) => item.confidence < UNCERTAIN_THRESHOLD)
      .map((item) => compareKey(item.name))
  );
}

// Названия → элементы для чипов. id не зависит от позиции в списке,
// поэтому удаление одного чипа не меняет ключи остальных
export function toItems(names: string[], uncertain: Set<string>): IngredientItem[] {
  const counts = new Map<string, number>();
  return names.map((name) => {
    const key = compareKey(name);
    const n = counts.get(key) ?? 0;
    counts.set(key, n + 1);
    return { id: `${key}#${n}`, name, uncertain: uncertain.has(key) };
  });
}

// null — можно добавлять, иначе текст ошибки для пользователя
export function validateNewIngredient(name: string, names: string[]): string | null {
  const cleaned = cleanName(name);
  if (!cleaned) return 'Введите название продукта';
  if (cleaned.length > MAX_INGREDIENT_LENGTH) {
    return `Название слишком длинное: ${cleaned.length} из ${MAX_INGREDIENT_LENGTH} символов`;
  }
  const key = compareKey(cleaned);
  const duplicate = names.find((item) => compareKey(item) === key);
  if (duplicate) return `«${duplicate}» уже есть в списке`;
  if (names.length >= MAX_INGREDIENTS) {
    return `Можно добавить не больше ${MAX_INGREDIENTS} продуктов`;
  }
  return null;
}

// Подсказки при вводе: сначала распознанные (их могли случайно удалить), потом словарь.
// Сначала то, что начинается с введённого, потом то, где введённое встречается в начале слова
export function suggestIngredients(
  query: string,
  names: string[],
  recognizedNames: string[],
  limit = 6
): string[] {
  const q = compareKey(query);
  if (!q) return [];

  const taken = new Set(names.map(compareKey));
  const seen = new Set<string>();
  const starts: string[] = [];
  const wordStarts: string[] = [];

  for (const candidate of [...recognizedNames, ...INGREDIENT_DICTIONARY]) {
    const key = compareKey(candidate);
    if (seen.has(key) || taken.has(key) || key === q) continue;
    seen.add(key);
    if (key.startsWith(q)) starts.push(cleanName(candidate));
    else if (key.split(' ').some((word) => word.startsWith(q))) wordStarts.push(cleanName(candidate));
  }
  return [...starts, ...wordStarts].slice(0, limit);
}

// Порядок и регистр не важны: [«Яйца», «сыр»] и [«сыр», «яйца»] — один и тот же список
export function sameIngredients(a: string[], b: string[]): boolean {
  const key = (list: string[]) => [...new Set(list.map(compareKey))].sort().join('\n');
  return key(a) === key(b);
}

// Копим показанные названия рецептов без повторов, храним последние MAX_EXCLUDED_TITLES
export function mergeTitles(previous: string[], next: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  // Идём с конца, чтобы при обрезке остались самые свежие названия
  for (const title of [...previous, ...next].reverse()) {
    const key = compareKey(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.unshift(cleanName(title));
  }
  return merged.slice(-MAX_EXCLUDED_TITLES);
}
