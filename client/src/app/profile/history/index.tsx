import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { StateView } from '@/components/recipes/state-view';
import { useScanHistory, type ScanEntry } from '@/context/scan-history-context';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';
import { formatScanDate, plural } from '@/lib/format';

const PREVIEW_INGREDIENTS = 6;

function ingredientsPreview(ingredients: string[]): string {
  const shown = ingredients.slice(0, PREVIEW_INGREDIENTS).join(', ');
  const rest = ingredients.length - PREVIEW_INGREDIENTS;
  return rest > 0 ? `${shown} и ещё ${rest}` : shown;
}

// История сканирований: какие продукты нашлись и сколько рецептов предложено, новые сверху
export default function ScanHistoryScreen() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const { history, loaded, clear } = useScanHistory();

  const confirmClear = () => {
    const message = 'Все записи об отсканированных продуктах будут удалены. Сохранённые рецепты останутся.';
    // Alert с кнопками в вебе не работает
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Очистить историю?\n\n${message}`)) clear();
      return;
    }
    Alert.alert('Очистить историю?', message, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Очистить', style: 'destructive', onPress: clear },
    ]);
  };

  const renderEntry = (entry: ScanEntry) => (
    <Pressable
      key={entry.id}
      accessibilityRole="button"
      onPress={() =>
        router.push({ pathname: '/profile/history/[id]', params: { id: entry.id } })
      }
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.cardBorder },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.cardHeader}>
        <Text style={[styles.date, { color: theme.textMuted }]}>{formatScanDate(entry.createdAt)}</Text>
        <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
      </View>
      <Text style={[styles.ingredients, { color: theme.textPrimary }]} numberOfLines={2}>
        {ingredientsPreview(entry.ingredients)}
      </Text>
      <View style={styles.badges}>
        <View style={[styles.badge, { backgroundColor: theme.accentSurface }]}>
          <Text style={[styles.badgeText, { color: theme.accent }]}>
            {entry.ingredients.length}{' '}
            {plural(entry.ingredients.length, ['продукт', 'продукта', 'продуктов'])}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: theme.successSurface }]}>
          <Text style={[styles.badgeText, { color: theme.success }]}>
            {entry.recipes.length} {plural(entry.recipes.length, ['рецепт', 'рецепта', 'рецептов'])}
          </Text>
        </View>
      </View>
    </Pressable>
  );

  const renderContent = () => {
    if (!loaded) return <ActivityIndicator style={styles.loader} color={theme.accent} />;
    if (history.length === 0) {
      return (
        <StateView
          icon="time-outline"
          title="История пока пуста"
          text="Здесь появятся продукты, которые вы сфотографировали, и рецепты из них"
          actionLabel="Сканировать продукты"
          onAction={() => router.navigate('/')}
        />
      );
    }
    return history.map(renderEntry);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            history.length > 0 ? (
              <Pressable accessibilityRole="button" hitSlop={10} onPress={confirmClear}>
                <Text style={[styles.clear, { color: theme.danger }]}>Очистить</Text>
              </Pressable>
            ) : null,
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>{renderContent()}</ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
    // Над плавающим таб-баром
    paddingBottom: 110,
    gap: 12,
  },
  card: {
    padding: 16,
    gap: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  date: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 13,
    lineHeight: 18,
  },
  ingredients: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
    lineHeight: 21,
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
  clear: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
  },
  loader: {
    marginTop: 40,
  },
  pressed: {
    opacity: 0.7,
  },
});
