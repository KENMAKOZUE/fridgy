import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { RecipeDetail } from '@/components/recipes/recipe-detail';
import { SaveButton } from '@/components/recipes/save-button';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useSavedRecipes } from '@/context/saved-recipes-context';

export default function RecipeDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { recipes } = useRecipes();
  const { saved } = useSavedRecipes();
  // Последние результаты живут только в памяти, сохранённые переживают перезапуск
  const recipe = recipes.find((item) => item.id === id) ?? saved.find((item) => item.id === id);
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) return null;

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
  empty: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
});
