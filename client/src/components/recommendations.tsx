import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

type Filter = 'quick' | 'light' | 'vegan';

type Idea = {
  emoji: string;
  title: string;
  minutes: number;
  kcal: number;
  vegan: boolean;
};

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'quick', label: 'До 20 мин' },
  { id: 'light', label: '≤ 500 ккал' },
  { id: 'vegan', label: 'Веган' },
];

// Пока статичные идеи; позже их можно брать с сервера (AiService.suggestRecipes)
const IDEAS: Idea[] = [
  { emoji: '🍝', title: 'Паста с овощами', minutes: 15, kcal: 420, vegan: true },
  { emoji: '🥗', title: 'Греческий салат', minutes: 20, kcal: 380, vegan: false },
  { emoji: '🍳', title: 'Омлет с овощами', minutes: 10, kcal: 320, vegan: false },
  { emoji: '🥣', title: 'Овсянка с бананом', minutes: 10, kcal: 350, vegan: true },
  { emoji: '🍛', title: 'Карри с нутом', minutes: 35, kcal: 450, vegan: true },
  { emoji: '🍚', title: 'Плов с курицей', minutes: 60, kcal: 620, vegan: false },
];

const MATCHES: Record<Filter, (idea: Idea) => boolean> = {
  quick: (idea) => idea.minutes <= 20,
  light: (idea) => idea.kcal <= 500,
  vegan: (idea) => idea.vegan,
};

// Блок рекомендаций экрана сканирования: фильтры «Под тебя сегодня» и карточки «Быстрые идеи».
// Повторное нажатие на активный фильтр снимает его
export function Recommendations() {
  const theme = useTheme();
  const [filter, setFilter] = useState<Filter | null>('quick');
  const ideas = filter ? IDEAS.filter(MATCHES[filter]) : IDEAS;

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>Под тебя сегодня</Text>
        <View style={styles.filters}>
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setFilter(active ? null : item.id)}
                style={({ pressed }) => [
                  styles.filter,
                  { backgroundColor: active ? theme.accent : theme.chip },
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.filterLabel, { color: active ? '#FFFFFF' : theme.textPrimary }]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.heading, { color: theme.textPrimary }]}>Быстрые идеи</Text>
        <View style={styles.ideas}>
          {ideas.map((idea) => (
            <View
              key={idea.title}
              style={[styles.idea, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            >
              <Text style={styles.emoji}>{idea.emoji}</Text>
              <Text style={[styles.ideaTitle, { color: theme.textPrimary }]}>{idea.title}</Text>
              <Text style={[styles.ideaMeta, { color: theme.textMuted }]}>
                {idea.minutes} мин · {idea.kcal} ккал
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 24,
  },
  section: {
    gap: 14,
  },
  heading: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  filters: {
    flexDirection: 'row',
    gap: 10,
  },
  filter: {
    flex: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  filterLabel: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  ideas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  idea: {
    // Две карточки в ряд, нечётная последняя остаётся своей ширины
    width: '48%',
    padding: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  emoji: {
    fontSize: 22,
  },
  ideaTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
  },
  ideaMeta: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 6,
  },
  pressed: {
    opacity: 0.7,
  },
});
