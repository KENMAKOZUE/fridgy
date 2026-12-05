import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

// Данные пользователя на устройстве: JSON-файл в документах приложения, в вебе — localStorage.
// Ключ включает id пользователя, чтобы у разных аккаунтов на одном телефоне были свои списки
const storageKey = (name: string, userId: string) => `fridgy_${name}_${userId}`;

export async function readUserList<T>(name: string, userId: string): Promise<T[]> {
  try {
    let raw: string | null;
    if (Platform.OS === 'web') {
      raw = globalThis.localStorage?.getItem(storageKey(name, userId)) ?? null;
    } else {
      const file = new File(Paths.document, `${storageKey(name, userId)}.json`);
      raw = file.exists ? await file.text() : null;
    }
    const data: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? (data as T[]) : [];
  } catch {
    // Повреждённый файл не должен ломать приложение: начинаем с пустого списка
    return [];
  }
}

export async function writeUserList<T>(name: string, userId: string, list: T[]): Promise<void> {
  const raw = JSON.stringify(list);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(storageKey(name, userId), raw);
    return;
  }
  const file = new File(Paths.document, `${storageKey(name, userId)}.json`);
  if (!file.exists) file.create();
  await file.write(raw);
}
