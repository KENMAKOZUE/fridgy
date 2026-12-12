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
};

type ScanHistoryContextValue = {
  history: ScanEntry[];
  /** false, пока история читается с устройства */
  loaded: boolean;
  /**
   * Добавляет скан в историю. Повторный вызов с тем же key (то же фото, например после
   * «Обновить рецепты») обновляет запись, а не создаёт новую
   */
  recordScan: (key: string, ingredients: string[], recipes: Recipe[]) => void;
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
  // Какой записи соответствует фото в этой сессии: key (uri фото) -> id записи
  const entryByKey = useRef(new Map<string, string>());

  useEffect(() => {
    let cancelled = false;
    historyRef.current = [];
    entryByKey.current.clear();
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
    (key: string, ingredients: string[], recipes: Recipe[]) => {
      if (ingredients.length === 0) return;
      const current = historyRef.current;
      const existingId = entryByKey.current.get(key);

      if (existingId && current.some((entry) => entry.id === existingId)) {
        commit(
          current.map((entry) =>
            entry.id === existingId ? { ...entry, ingredients, recipes } : entry
          )
        );
        return;
      }

      const entry: ScanEntry = {
        id: newId(),
        createdAt: new Date().toISOString(),
        ingredients,
        recipes,
      };
      entryByKey.current.set(key, entry.id);
      commit([entry, ...current].slice(0, MAX_ENTRIES));
    },
    [commit]
  );

  const remove = useCallback(
    (id: string) => commit(historyRef.current.filter((entry) => entry.id !== id)),
    [commit]
  );

  const clear = useCallback(() => commit([]), [commit]);

  const value = useMemo(
    () => ({ history, loaded, recordScan, remove, clear }),
    [history, loaded, recordScan, remove, clear]
  );

  return <ScanHistoryContext.Provider value={value}>{children}</ScanHistoryContext.Provider>;
}

export function useScanHistory() {
  const context = useContext(ScanHistoryContext);
  if (!context) throw new Error('useScanHistory must be used inside ScanHistoryProvider');
  return context;
}
