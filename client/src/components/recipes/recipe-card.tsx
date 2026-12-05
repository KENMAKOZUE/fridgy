import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Difficulty, Recipe } from '@/api/recipes.types';
import { SaveButton } from '@/components/recipes/save-button';
import { useTheme } from '@/hooks/use-theme';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Легко',
  medium: 'Средне',
  hard: 'Сложно',
};

export function RecipeCard({ recipe, onPress }: { recipe: Recipe; onPress: () => void }) {
  const theme = useTheme();
  const missing = recipe.missing_ingredients.length;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.cardBorder },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>{recipe.title}</Text>
        <SaveButton recipe={recipe} size={21} />
        <Ionicons name="chevron-forward" size={20} color={theme.textMuted} />
      </View>

      <View style={styles.meta}>
        <Ionicons name="time-outline" size={15} color={theme.textMuted} />
        <Text style={[styles.metaText, { color: theme.textMuted }]}>
          {recipe.time_minutes} мин · {DIFFICULTY_LABELS[recipe.difficulty]}
        </Text>
      </View>

      <View style={styles.badges}>
        <View style={[styles.badge, { backgroundColor: theme.successSurface }]}>
          <Text style={[styles.badgeText, { color: theme.success }]}>
            Есть: {recipe.used_ingredients.length}
          </Text>
        </View>
        {missing > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.warningSurface }]}>
            <Text style={[styles.badgeText, { color: theme.warning }]}>Докупить: {missing}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  title: {
    flex: 1,
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 13,
    lineHeight: 18,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 100,
  },
  badgeText: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
