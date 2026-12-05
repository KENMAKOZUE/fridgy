import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import type { Recipe } from '@/api/recipes.types';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useTheme } from '@/hooks/use-theme';

// Сердечко «Сохранить рецепт»: на карточке рецепта и в хедере экрана рецепта
export function SaveButton({ recipe, size = 22 }: { recipe: Recipe; size?: number }) {
  const theme = useTheme();
  const { isSaved, toggle } = useSavedRecipes();
  const saved = isSaved(recipe.id);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Убрать из сохранённых' : 'Сохранить рецепт'}
      accessibilityState={{ selected: saved }}
      hitSlop={10}
      onPress={() => toggle(recipe)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Ionicons
        name={saved ? 'heart' : 'heart-outline'}
        size={size}
        color={saved ? theme.danger : theme.textMuted}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.6,
  },
});
