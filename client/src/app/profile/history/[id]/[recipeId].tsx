import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { RecipeDetail } from '@/components/recipes/recipe-detail';
import { SaveButton } from '@/components/recipes/save-button';
import { StateView } from '@/components/recipes/state-view';
import { useScanHistory } from '@/context/scan-history-context';

// Рецепт из истории; сердечко сохраняет его во вкладку «Сохранённое»
export default function ScanHistoryRecipeScreen() {
  const router = useRouter();
  const { id, recipeId } = useLocalSearchParams<{ id: string; recipeId: string }>();
  const { history, loaded } = useScanHistory();
  const recipe = history
    .find((entry) => entry.id === id)
    ?.recipes.find((item) => item.id === recipeId);

  if (!loaded) return null;

  if (!recipe) {
    return (
      <View style={styles.empty}>
        <StateView
          icon="restaurant-outline"
          title="Рецепт не найден"
          text="Возможно, запись удалена из истории"
          actionLabel="К истории"
          onAction={() => router.navigate('/profile/history')}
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
