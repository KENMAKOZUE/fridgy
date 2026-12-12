import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { RecipeCard } from '@/components/recipes/recipe-card';
import { StateView } from '@/components/recipes/state-view';
import { useScanHistory } from '@/context/scan-history-context';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';
import { formatScanDate } from '@/lib/format';

// Одна запись истории: найденные продукты и рецепты, которые тогда предложил AI
export default function ScanHistoryEntryScreen() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { history, loaded, remove } = useScanHistory();
  const entry = history.find((item) => item.id === id);

  if (!loaded) return null;

  if (!entry) {
    return (
      <View style={styles.content}>
        <StateView
          icon="time-outline"
          title="Запись не найдена"
          text="Возможно, история была очищена"
          actionLabel="К истории"
          onAction={() => router.navigate('/profile/history')}
        />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.date, { color: theme.textMuted }]}>{formatScanDate(entry.createdAt)}</Text>

      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Продукты</Text>
      <View style={styles.chips}>
        {entry.ingredients.map((name, index) => (
          <View
            key={`${index}-${name}`}
            style={[styles.chip, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
          >
            <Text style={[styles.chipLabel, { color: theme.textPrimary }]}>{name}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.sectionTitle, styles.recipesTitle, { color: theme.textPrimary }]}>
        Рецепты
      </Text>
      {entry.recipes.length === 0 ? (
        <Text style={[styles.empty, { color: theme.textMuted }]}>Рецептов для этих продуктов не нашлось</Text>
      ) : (
        entry.recipes.map((recipe) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            onPress={() =>
              router.push({
                pathname: '/profile/history/[id]/[recipeId]',
                params: { id: entry.id, recipeId: recipe.id },
              })
            }
          />
        ))
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          remove(entry.id);
          router.back();
        }}
        style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
      >
        <Ionicons name="trash-outline" size={18} color={theme.danger} />
        <Text style={[styles.removeLabel, { color: theme.danger }]}>Удалить из истории</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    // Над плавающим таб-баром
    paddingBottom: 110,
    gap: 14,
  },
  date: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  sectionTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  recipesTitle: {
    marginTop: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 100,
    borderWidth: 1,
  },
  chipLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
    lineHeight: 19,
  },
  empty: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 20,
  },
  remove: {
    marginTop: 12,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  removeLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
  },
  pressed: {
    opacity: 0.6,
  },
});
