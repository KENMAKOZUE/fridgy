import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RecipeDetail } from '@/components/recipes/recipe-detail';
import { SaveButton } from '@/components/recipes/save-button';
import { StateView } from '@/components/recipes/state-view';
import { useSavedRecipes } from '@/context/saved-recipes-context';

export default function SavedRecipeScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { saved, loaded } = useSavedRecipes();
  // Если снять сердечко прямо здесь, рецепт остаётся на экране и его можно сохранить обратно
  const [snapshot] = useState(() => saved.find((item) => item.id === id));
  const recipe = saved.find((item) => item.id === id) ?? snapshot;
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded || !loaded) return null;

  if (!recipe) {
    return (
      <View style={styles.empty}>
        <StateView
          icon="heart-dislike-outline"
          title="Рецепт не найден"
          text="Возможно, он был удалён из сохранённых"
          actionLabel="К сохранённым"
          onAction={() => router.navigate('/saved')}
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
