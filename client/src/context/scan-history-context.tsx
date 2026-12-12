import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import type { Recipe } from '@/api/recipes.types';
import { useAuth } from '@/context/auth-context';
import { readUserList, writeUserList } from '@/lib/user-storage';

// Запись истории: только список продуктов и рецепты, фото не храним
export type ScanEntry = {
  id: string;
  createdAt: string;
  ingredients: string[];
  recipes: Recipe[];
  /**
   * uri фото, по которому сделан скан. Само фото не храним — только строку-ключ,
   * чтобы после перезапуска приложения узнать этот скан и не отправлять фото заново
   */
  key?: string;
};

type RecordOptions = {
  /** false — только добавить новую запись, существующую с тем же key не трогать */
  replace?: boolean;
};

type ScanHistoryContextValue = {
  history: ScanEntry[];
  /** false, пока история читается с устройства */
  loaded: boolean;
  /**
   * Добавляет скан в историю. Повторный вызов с тем же key (то же фото, например после
   * «Обновить рецепты») обновляет запись, а не создаёт новую.
   * С { replace: false } существующую запись не перезаписывает
   */
  recordScan: (
    key: string,
    ingredients: string[],
    recipes: Recipe[],
    options?: RecordOptions
  ) => void;
  /** Запись истории для фото (key = uri), в том числе сохранённая до перезапуска */
  findByKey: (key: string) => ScanEntry | undefined;
  /** Рецепт из любой записи истории — для открытия рецепта по ссылке или после перезагрузки */
  findRecipe: (recipeId: string) => Recipe | undefined;
  remove: (id: string) => void;
  clear: () => void;
};

const ScanHistoryContext = createContext<ScanHistoryContextValue | null>(null);

const STORAGE_NAME = 'scan_history';
const MAX_ENTRIES = 50;

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function ScanHistoryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const historyRef = useRef<ScanEntry[]>([]);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    historyRef.current = [];
    setHistory([]);
    setLoaded(false);
    if (!userId) return;

    readUserList<ScanEntry>(STORAGE_NAME, userId).then((list) => {
      if (cancelled) return;
      historyRef.current = list;
      setHistory(list);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const commit = useCallback(
    (next: ScanEntry[]) => {
      if (!userId) return;
      historyRef.current = next;
      setHistory(next);
      writeQueue.current = writeQueue.current
        .then(() => writeUserList(STORAGE_NAME, userId, next))
        .catch((error) => {
          if (__DEV__) console.warn('Could not save scan history:', error);
        });
    },
    [userId]
  );

  const recordScan = useCallback(
    (key: string, ingredients: string[], recipes: Recipe[], options?: RecordOptions) => {
      if (ingredients.length === 0) return;
      const current = historyRef.current;
      // Ищем по key в самой истории (она хранится на устройстве), а не в памяти —
      // так запись находится и после перезапуска приложения
      const existing = current.find((entry) => entry.key === key);

      if (existing) {
        if (options?.replace === false) return;
        commit(
          current.map((entry) =>
            entry.id === existing.id ? { ...entry, ingredients, recipes } : entry
          )
        );
        return;
      }

      const entry: ScanEntry = {
        id: newId(),
        createdAt: new Date().toISOString(),
        ingredients,
        recipes,
        key,
      };
      commit([entry, ...current].slice(0, MAX_ENTRIES));
    },
    [commit]
  );

  const findByKey = useCallback(
    (key: string) => history.find((entry) => entry.key === key),
    [history]
  );

  const findRecipe = useCallback(
    (recipeId: string) => {
      for (const entry of history) {
        const recipe = entry.recipes.find((item) => item.id === recipeId);
        if (recipe) return recipe;
      }
      return undefined;
    },
    [history]
  );

  const remove = useCallback(
    (id: string) => commit(historyRef.current.filter((entry) => entry.id !== id)),
    [commit]
  );

  const clear = useCallback(() => commit([]), [commit]);

  const value = useMemo(
    () => ({ history, loaded, recordScan, findByKey, findRecipe, remove, clear }),
    [history, loaded, recordScan, findByKey, findRecipe, remove, clear]
  );

  return <ScanHistoryContext.Provider value={value}>{children}</ScanHistoryContext.Provider>;
}

export function useScanHistory() {
  const context = useContext(ScanHistoryContext);
  if (!context) throw new Error('useScanHistory must be used inside ScanHistoryProvider');
  return context;
}
