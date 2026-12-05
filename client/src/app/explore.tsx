import {
  useFonts,
  Manrope_400Regular,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecipeCard } from '@/components/recipes/recipe-card';
import { StateView } from '@/components/recipes/state-view';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useTheme } from '@/hooks/use-theme';

export default function SavedScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { saved } = useSavedRecipes();
  const [fontsLoaded] = useFonts({ Manrope_400Regular, Manrope_600SemiBold, Manrope_700Bold });

  if (!fontsLoaded) return null;

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: theme.textPrimary }]}>Сохранённое</Text>
        {saved.length === 0 ? (
          <StateView
            icon="heart-outline"
            title="Пока ничего нет"
            text="Откройте рецепт и нажмите «Сохранить рецепт»"
            actionLabel="Найти рецепты"
            onAction={() => router.navigate('/')}
          />
        ) : (
          saved.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onPress={() =>
                router.push({ pathname: '/recipes/[id]', params: { id: recipe.id, from: 'saved' } })
              }
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
    // Над плавающим таб-баром
    paddingBottom: 110,
    gap: 14,
  },
  title: { fontFamily: 'Manrope_700Bold', fontSize: 24, lineHeight: 30 },
});
