import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { RecipeDetail } from '@/components/recipes/recipe-detail';
import { SaveButton } from '@/components/recipes/save-button';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useScanHistory } from '@/context/scan-history-context';
import { useGuardedRouter } from '@/hooks/use-guarded-router';

export default function RecipeDetailScreen() {
  const router = useGuardedRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes } = useRecipes();
  const { saved, loaded: savedLoaded } = useSavedRecipes();
  const { loaded: historyLoaded, findRecipe } = useScanHistory();
  // Последние результаты живут только в памяти. После перезагрузки или при открытии
  // по прямой ссылке их там нет — тогда ищем в сохранённых и в истории сканов,
  // которые хранятся на устройстве
  const recipe =
    recipes.find((item) => item.id === id) ??
    saved.find((item) => item.id === id) ??
    (id ? findRecipe(id) : undefined);
  // Пока сохранённые и история читаются с устройства, рано говорить «не найден»
  const storageLoading = !recipe && (!savedLoaded || !historyLoaded);
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) return null;

  if (storageLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator accessibilityLabel="Загружаем рецепт" />
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={styles.empty}>
        <StateView
          icon="restaurant-outline"
          title="Рецепт не найден"
          text="Сфотографируйте продукты ещё раз, чтобы получить рецепты"
          actionLabel="К сканеру"
          onAction={() => router.navigate('/')}
        />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerRight: () => <SaveButton recipe={recipe} size={24} /> }} />
      <RecipeDetail recipe={recipe} />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
});
