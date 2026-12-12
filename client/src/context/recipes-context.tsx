import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

import type { Recipe } from '@/api/recipes.types';

// Последние показанные рецепты: экран результатов кладёт их сюда, экран рецепта читает по id.
// Плюс черновик списка продуктов для каждого фото: если пользователь удалил/добавил продукт,
// ушёл назад и снова открыл результаты, его правки не теряются
type RecipesContextValue = {
  recipes: Recipe[];
  setRecipes: (recipes: Recipe[]) => void;
  /** Отредактированный, но ещё не отправленный список продуктов для фото (key = uri) */
  getDraft: (key: string) => string[] | undefined;
  setDraft: (key: string, ingredients: string[] | null) => void;
};

const RecipesContext = createContext<RecipesContextValue | null>(null);

export function RecipesProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  // В ref, а не в state: черновик читается один раз при открытии экрана, перерисовка не нужна
  const drafts = useRef(new Map<string, string[]>());

  const getDraft = useCallback((key: string) => drafts.current.get(key), []);
  const setDraft = useCallback((key: string, ingredients: string[] | null) => {
    if (ingredients) drafts.current.set(key, ingredients);
    else drafts.current.delete(key);
  }, []);

  const value = useMemo(
    () => ({ recipes, setRecipes, getDraft, setDraft }),
    [recipes, getDraft, setDraft]
  );

  return <RecipesContext.Provider value={value}>{children}</RecipesContext.Provider>;
}

export function useRecipes() {
  const context = useContext(RecipesContext);
  if (!context) throw new Error('useRecipes must be used inside RecipesProvider');
  return context;
}
