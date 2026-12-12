import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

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
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={`${recipe.title}. ${recipe.time_minutes} минут. Сложность: ${DIFFICULTY_LABELS[recipe.difficulty]}. Есть продуктов: ${recipe.used_ingredients.length}. Нужно докупить: ${missing}.`}
      accessibilityHint="Нажмите, чтобы открыть рецепт"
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
      <View style={styles.feedbackRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Рецепт понравился"
          accessibilityState={{ selected: feedback === 'like' }}
          onPress={() => {
            setFeedback(feedback === 'like' ? null : 'like');
            setReason(null);
          }}
          style={styles.feedbackButton}
        >
          <Text>👍</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Рецепт не понравился"
          accessibilityState={{ selected: feedback === 'dislike' }}
          onPress={() => {
            setFeedback(feedback === 'dislike' ? null : 'dislike');
            setReason(null);
          }}
          style={styles.feedbackButton}
        >
          <Text>👎</Text>
        </Pressable>

        {feedback === 'dislike' && (
          <View style={styles.reasonRow}>
            {['Не те продукты', 'Невкусно', 'Сложно'].map((item) => (
              <Pressable
                key={item}
                onPress={() => setReason(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: reason === item }}
                style={[
                  styles.reasonButton,
                  reason === item && { backgroundColor: theme.warningSurface },
                ]}
              >
                <Text style={{ color: theme.textPrimary }}>{item}</Text>
              </Pressable>
            ))}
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
  feedbackRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
},
  feedbackButton: {
    padding: 8,
    borderRadius: 10,
},
  reasonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
},
reasonButton: {
  paddingVertical: 6,
  paddingHorizontal: 10,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: '#CCCCCC',
},
});
