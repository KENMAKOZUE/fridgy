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

export type SavedRecipe = Recipe & { savedAt: string };

type SavedRecipesContextValue = {
  saved: SavedRecipe[];
  /** false, пока список читается с устройства */
  loaded: boolean;
  isSaved: (id: string) => boolean;
  toggle: (recipe: Recipe) => void;
};

const SavedRecipesContext = createContext<SavedRecipesContextValue | null>(null);

const STORAGE_NAME = 'saved_recipes';

// Сохранённые рецепты хранятся на устройстве, отдельно для каждого пользователя
export function SavedRecipesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [saved, setSaved] = useState<SavedRecipe[]>([]);
  const [loaded, setLoaded] = useState(false);
  // Актуальный список и очередь записи: быстрые нажатия сохраняются по порядку
  const savedRef = useRef<SavedRecipe[]>([]);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    savedRef.current = [];
    setSaved([]);
    setLoaded(false);
    if (!userId) return;

    readUserList<SavedRecipe>(STORAGE_NAME, userId).then((list) => {
      if (cancelled) return;
      savedRef.current = list;
      setSaved(list);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isSaved = useCallback((id: string) => saved.some((item) => item.id === id), [saved]);

  const toggle = useCallback(
    (recipe: Recipe) => {
      if (!userId) return;
      const current = savedRef.current;
      const next = current.some((item) => item.id === recipe.id)
        ? current.filter((item) => item.id !== recipe.id)
        : [{ ...recipe, savedAt: new Date().toISOString() }, ...current];

      savedRef.current = next;
      setSaved(next);
      writeQueue.current = writeQueue.current
        .then(() => writeUserList(STORAGE_NAME, userId, next))
        .catch((error) => {
          if (__DEV__) console.warn('Could not save recipes:', error);
        });
    },
    [userId]
  );

  const value = useMemo(
    () => ({ saved, loaded, isSaved, toggle }),
    [saved, loaded, isSaved, toggle]
  );

  return <SavedRecipesContext.Provider value={value}>{children}</SavedRecipesContext.Provider>;
}

export function useSavedRecipes() {
  const context = useContext(SavedRecipesContext);
  if (!context) throw new Error('useSavedRecipes must be used inside SavedRecipesProvider');
  return context;
}
