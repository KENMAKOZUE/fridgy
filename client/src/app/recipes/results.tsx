import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { recipesApi, recipesErrorMessage } from '@/api/recipes';
import { IngredientChips } from '@/components/recipes/ingredient-chips';
import { OfflineBanner } from '@/components/recipes/offline-banner';
import { RecipeCard } from '@/components/recipes/recipe-card';
import { ResultsSkeleton } from '@/components/recipes/skeleton';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useScanHistory } from '@/context/scan-history-context';
import { useTheme } from '@/hooks/use-theme';
import { RECIPES_LANGUAGE } from '@/lib/config';

export default function RecipeResultsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const { setRecipes } = useRecipes();
  const { recordScan } = useScanHistory();
  // null — пользователь ещё не менял список, показываем распознанный
  const [editedIngredients, setEditedIngredients] = useState<string[] | null>(null);
  const [activeFilters, setActiveFilters] = useState<string[]>([]);

  const filters = [
    { id: 'quick', label: 'До 30 мин' },
    { id: 'easy', label: 'Лёгкие' },
    { id: 'no-shopping', label: 'Без покупок' },
  ];
  const [fontsLoaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold });

  // Кэш по uri: возврат на экран не отправляет фото повторно
  const imageQuery = useQuery({
    queryKey: ['recipes', 'from-image', uri, RECIPES_LANGUAGE],
    queryFn: ({ signal }) => recipesApi.fromImage(uri!, RECIPES_LANGUAGE, signal),
    enabled: Boolean(uri),
    staleTime: Infinity,
  });

  const regenerate = useMutation({
    mutationFn: (ingredients: string[]) =>
      recipesApi.fromIngredients(ingredients, RECIPES_LANGUAGE),
  });

  const result = regenerate.data ?? imageQuery.data;
  const filteredRecipes = result?.recipes.filter((recipe) => {
  if (activeFilters.includes('quick') && recipe.time_minutes > 30) {
    return false;
  }

  if (activeFilters.includes('easy') && recipe.difficulty !== 'easy') {
    return false;
  }

  if (
    activeFilters.includes('no-shopping') &&
    recipe.missing_ingredients.length > 0
  ) {
    return false;
  }

  return true;
}) ?? [];
  const ingredients =
    editedIngredients ?? imageQuery.data?.ingredients.map((item) => item.name) ?? [];

  useEffect(() => {
    if (result) setRecipes(result.recipes);
  }, [result, setRecipes]);

  // История в профиле: продукты и рецепты без фото. Ключ — uri фото,
  // поэтому «Обновить рецепты» обновляет ту же запись, а не добавляет новую
  useEffect(() => {
    const data = imageQuery.data;
    if (!uri || !data || data.ingredients.length === 0) return;
    recordScan(
      uri,
      data.ingredients.map((item) => item.name),
      data.recipes
    );
  }, [uri, imageQuery.data, recordScan]);

  useEffect(() => {
    if (!uri || !regenerate.data || !regenerate.variables) return;
    recordScan(uri, regenerate.variables, regenerate.data.recipes);
  }, [uri, regenerate.data, regenerate.variables, recordScan]);

  // Пользователю показываем понятный текст, а настоящую ошибку пишем в терминал Expo
  useEffect(() => {
    if (__DEV__ && imageQuery.error) console.warn('recipes/from-image failed:', imageQuery.error);
  }, [imageQuery.error]);

  if (!fontsLoaded) return null;

  const goToScan = () => router.navigate('/');

  const renderRecipes = () => {
    if (regenerate.isPending) {
      return regenerate.isPaused ? (
        <StateView
          icon="cloud-offline-outline"
          title="Нет подключения к интернету"
          text="Подберём рецепты, как только сеть появится"
        />
      ) : (
        <>
          <LoadingLabel text="Подбираем рецепты..." />
          <ResultsSkeleton withChips={false} />
        </>
      );
    }
    if (regenerate.isError) {
      return (
        <StateView
          icon="alert-circle-outline"
          title="Не удалось подобрать рецепты"
          text={recipesErrorMessage(regenerate.error)}
          actionLabel="Повторить"
          onAction={() => regenerate.mutate(regenerate.variables ?? ingredients)}
        />
      );
    }
    if (!result || result.recipes.length === 0) {
      return (
        <StateView
          icon="restaurant-outline"
          title="Рецептов пока нет"
          text={result?.message ?? 'Измените список продуктов и нажмите «Обновить рецепты»'}
        />
      );
    }

    if (filteredRecipes.length === 0) {
      return (
        <StateView
          icon="search-outline"
          title="Ничего не найдено"
          text="Попробуйте отключить некоторые фильтры."
        />
      );
    }
    return filteredRecipes.map((recipe) => (
      <RecipeCard
        key={recipe.id}
        recipe={recipe}
        onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: recipe.id } })}
      />
    ));
  };

  const renderContent = () => {
    if (!uri) {
      return (
        <StateView
          icon="image-outline"
          title="Фото не выбрано"
          actionLabel="Выбрать фото"
          onAction={goToScan}
        />
      );
    }
    if (imageQuery.isPending) {
      // Без сети запрос стоит на паузе и уйдёт сам, когда сеть появится
      return imageQuery.fetchStatus === 'paused' ? (
        <StateView
          icon="cloud-offline-outline"
          title="Нет подключения к интернету"
          text="Распознаем фото, как только сеть появится"
        />
      ) : (
        <>
          <LoadingLabel text="Анализируем фото..." />
          <ResultsSkeleton />
        </>
      );
    }
    if (imageQuery.isError) {
      return (
        <StateView
          icon="alert-circle-outline"
          title="Не удалось распознать фото"
          text={recipesErrorMessage(imageQuery.error)}
          actionLabel="Повторить"
          onAction={() => imageQuery.refetch()}
        />
      );
    }
    if (imageQuery.data.ingredients.length === 0) {
      return (
        <StateView
          icon="search-outline"
          title="Продукты не найдены"
          text={imageQuery.data.message}
          actionLabel="Сделать другое фото"
          onAction={goToScan}
        />
      );
    }

    const canRegenerate = ingredients.length > 0 && !regenerate.isPending;
    return (
      <>
        <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>Продукты</Text>
        <IngredientChips
          ingredients={ingredients}
          onChange={setEditedIngredients}
          disabled={regenerate.isPending}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !canRegenerate, busy: regenerate.isPending }}
          disabled={!canRegenerate}
          onPress={() => regenerate.mutate(ingredients)}
          style={({ pressed }) => [
            styles.regenerate,
            { borderColor: theme.accent },
            (pressed || !canRegenerate) && styles.pressed,
          ]}
        >
          {regenerate.isPending ? (
            <ActivityIndicator color={theme.accent} />
          ) : (
            <Ionicons name="refresh" size={19} color={theme.accent} />
          )}
          <Text style={[styles.regenerateLabel, { color: theme.accent }]}>Обновить рецепты</Text>
        </Pressable>

        <Text style={[styles.sectionTitle, styles.recipesTitle, { color: theme.textPrimary }]}>
          Рецепты
        </Text>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/profile/nutrition-settings')}
          style={[
            styles.nutritionBanner,
            { backgroundColor: theme.backgroundElement, borderColor: theme.accent },,
          ]}
        >
          <Ionicons name="nutrition-outline" size={22} color={theme.accent} />
          <View style={styles.nutritionTextContainer}>
            <Text style={[styles.nutritionTitle, { color: theme.textPrimary }]}>
              Настройте питание
            </Text>
            <Text style={[styles.nutritionDescription, { color: theme.textMuted }]}>
              Укажите диету и аллергены, чтобы учитывать их при подборе рецептов.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={theme.accent} />
        </Pressable>

<View style={styles.filters}>
          {filters.map((filter) => {
            const selected = activeFilters.includes(filter.id);

            return (
              <Pressable
                key={filter.id}
                onPress={() =>
                  setActiveFilters((current) =>
                    selected
                      ? current.filter((id) => id !== filter.id)
                      : [...current, filter.id],
                  )
                }
                style={[
                  styles.filterButton,
                  {
                    backgroundColor: selected ? theme.accent : theme.background,
                    borderColor: theme.accent,
                  },
                ]}
              >
                <Text
                  style={{
                    color: selected ? '#FFFFFF' : theme.accent,
                    fontFamily: 'Manrope_500Medium',
                  }}
                >
                  {filter.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {renderRecipes()}
      </>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    >
      <OfflineBanner />
      {renderContent()}
    </ScrollView>
  );
}

function LoadingLabel({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.loading} accessibilityLiveRegion="polite">
      <ActivityIndicator color={theme.accent} />
      <Text style={[styles.loadingText, { color: theme.textMuted }]}>{text}</Text>
    </View>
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
  sectionTitle: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
  },
  recipesTitle: {
    marginTop: 10,
  },
  regenerate: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  regenerateLabel: {
    fontFamily: 'Manrope_600SemiBold',
    fontSize: 15,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  loadingText: {
    fontFamily: 'Manrope_500Medium',
    fontSize: 14,
  },
  pressed: {
    opacity: 0.6,
  },
  filters: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 8,
},
  filterButton: {
  paddingHorizontal: 14,
  paddingVertical: 9,
  borderRadius: 20,
  borderWidth: 1,
},
nutritionBanner: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  padding: 14,
  borderRadius: 14,
  borderWidth: 1,
},
nutritionTextContainer: {
  flex: 1,
  gap: 3,
},
nutritionTitle: {
  fontFamily: 'Manrope_600SemiBold',
  fontSize: 14,
},
nutritionDescription: {
  fontFamily: 'Manrope_400Regular',
  fontSize: 12,
  lineHeight: 17,
},
});
