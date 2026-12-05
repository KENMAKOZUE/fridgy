import { createContext, useContext, useState, type ReactNode } from 'react';

import type { Recipe } from '@/api/recipes.types';

// Последние показанные рецепты: экран результатов кладёт их сюда, экран рецепта читает по id
type RecipesContextValue = {
  recipes: Recipe[];
  setRecipes: (recipes: Recipe[]) => void;
};

const RecipesContext = createContext<RecipesContextValue | null>(null);

export function RecipesProvider({ children }: { children: ReactNode }) {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  return (
    <RecipesContext.Provider value={{ recipes, setRecipes }}>
      {children}
    </RecipesContext.Provider>
  );
}

export function useRecipes() {
  const context = useContext(RecipesContext);
  if (!context) throw new Error('useRecipes must be used inside RecipesProvider');
  return context;
}
