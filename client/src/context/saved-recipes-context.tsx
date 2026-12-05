import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Recipe } from '@/api/recipes.types';
import { useAuth } from '@/context/auth-context';
import { loadSavedRecipes, storeSavedRecipes } from '@/lib/saved-storage';

type SavedRecipesContextValue = {
  saved: Recipe[];
  isSaved: (id: string) => boolean;
  toggleSaved: (recipe: Recipe) => void;
};

const SavedRecipesContext = createContext<SavedRecipesContextValue | null>(null);

export function SavedRecipesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user ? String(user.id) : null;
  // owner — чей список сейчас загружен, чтобы не показать и не записать чужой
  const [state, setState] = useState<{ owner: string | null; list: Recipe[] }>({
    owner: null,
    list: [],
  });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadSavedRecipes(userId)
      .catch((error) => {
        console.warn('Не удалось прочитать сохранённые рецепты:', error);
        return [];
      })
      .then((list) => {
        if (!cancelled) setState({ owner: userId, list });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const ready = userId !== null && state.owner === userId;
  const saved = ready ? state.list : [];

  const isSaved = (id: string) => saved.some((item) => item.id === id);

  const toggleSaved = (recipe: Recipe) => {
    if (!ready) return;
    const list = isSaved(recipe.id)
      ? saved.filter((item) => item.id !== recipe.id)
      : [recipe, ...saved];
    setState({ owner: userId, list });
    storeSavedRecipes(userId, list).catch((error) =>
      console.warn('Не удалось сохранить рецепт:', error),
    );
  };

  return (
    <SavedRecipesContext.Provider value={{ saved, isSaved, toggleSaved }}>
      {children}
    </SavedRecipesContext.Provider>
  );
}

export function useSavedRecipes() {
  const context = useContext(SavedRecipesContext);
  if (!context) throw new Error('useSavedRecipes must be used inside SavedRecipesProvider');
  return context;
}
