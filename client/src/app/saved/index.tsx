import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from '@expo-google-fonts/manrope';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RecipeCard } from '@/components/recipes/recipe-card';
import { StateView } from '@/components/recipes/state-view';
import { useSavedRecipes } from '@/context/saved-recipes-context';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';
import { plural } from '@/lib/format';

// Вкладка «Сохранённое»: рецепты, отмеченные сердечком, новые сверху
export default function SavedScreen() {
  const theme = useTheme();
  // Защита от двойного нажатия: второй тап не откроет тот же экран ещё раз
  const router = useGuardedRouter();
  const { saved, loaded } = useSavedRecipes();
  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  if (!fontsLoaded) return null;

  const renderList = () => {
    if (!loaded) {
      return <ActivityIndicator style={styles.loader} color={theme.accent} />;
    }
    if (saved.length === 0) {
      return (
        <StateView
          icon="heart-outline"
          title="Пока ничего не сохранено"
          text="Нажмите на сердечко у рецепта, и он появится здесь"
          actionLabel="Сканировать продукты"
          onAction={() => router.navigate('/')}
        />
      );
    }
    return saved.map((recipe) => (
      <RecipeCard
        key={recipe.id}
        recipe={recipe}
        onPress={() => router.push({ pathname: '/saved/[id]', params: { id: recipe.id } })}
      />
    ));
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.screen }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Image style={styles.logo} source={require('@/assets/img/logo.png')} />
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.textPrimary }]}>Сохранённое</Text>
          {loaded && saved.length > 0 && (
            <Text style={[styles.count, { color: theme.textMuted }]}>
              {saved.length} {plural(saved.length, ['рецепт', 'рецепта', 'рецептов'])}
            </Text>
          )}
        </View>
        {renderList()}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 10,
    // Над плавающим таб-баром
    paddingBottom: 110,
    gap: 14,
  },
  logo: {
    width: 65,
    height: 52,
  },
  header: {
    marginTop: 6,
    marginBottom: 4,
    gap: 4,
  },
  title: {
    fontFamily: 'Manrope_700Bold',
    fontSize: 26,
    lineHeight: 32,
  },
  count: {
    fontFamily: 'Manrope_400Regular',
    fontSize: 14,
    lineHeight: 19,
  },
  loader: {
    marginTop: 40,
  },
});
