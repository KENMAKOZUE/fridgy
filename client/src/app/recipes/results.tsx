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

function isSameList(first: string[], second: string[]) {
  const key = (list: string[]) =>
    list
      .map((name) => name.trim().toLowerCase())
      .sort()
      .join('\n');
  return key(first) === key(second);
}

export default function RecipeResultsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const { setRecipes } = useRecipes();
  const { recordScan } = useScanHistory();
  // null — пользователь ещё не менял список, показываем распознанный
  const [editedIngredients, setEditedIngredients] = useState<string[] | null>(null);
  const [fontsLoaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold });

  // Кэш по uri: возврат на экран не отправляет фото повторно
  const imageQuery = useQuery({
    queryKey: ['recipes', 'ingredients', uri, RECIPES_LANGUAGE],
    queryFn: ({ signal }) => recipesApi.ingredients(uri!, RECIPES_LANGUAGE, signal),
    enabled: Boolean(uri),
    staleTime: Infinity,
  });

  const recognized = imageQuery.data?.ingredients.map((item) => item.name) ?? [];
  const recipesQuery = useQuery({
    queryKey: ['recipes', 'from-ingredients', uri, recognized, RECIPES_LANGUAGE],
    queryFn: ({ signal }) => recipesApi.fromIngredients(recognized, RECIPES_LANGUAGE, signal),
    enabled: recognized.length > 0,
    staleTime: Infinity,
  });

  const regenerate = useMutation({
    mutationFn: ({ ingredients, refresh }: { ingredients: string[]; refresh: boolean }) =>
      recipesApi.fromIngredients(ingredients, RECIPES_LANGUAGE, undefined, refresh),
  });

  const result = regenerate.data ?? recipesQuery.data;
  const ingredients = editedIngredients ?? recognized;

  useEffect(() => {
    if (result) setRecipes(result.recipes);
  }, [result, setRecipes]);

  // История в профиле: продукты и рецепты без фото. Ключ — uri фото,
  // поэтому «Обновить рецепты» обновляет ту же запись, а не добавляет новую
  useEffect(() => {
    const data = recipesQuery.data;
    if (!uri || !data || data.ingredients.length === 0) return;
    recordScan(
      uri,
      data.ingredients.map((item) => item.name),
      data.recipes
    );
  }, [uri, recipesQuery.data, recordScan]);

  useEffect(() => {
    if (!uri || !regenerate.data || !regenerate.variables) return;
    recordScan(uri, regenerate.variables.ingredients, regenerate.data.recipes);
  }, [uri, regenerate.data, regenerate.variables, recordScan]);

  // Пользователю показываем понятный текст, а настоящую ошибку пишем в терминал Expo
  useEffect(() => {
    if (__DEV__ && imageQuery.error) console.warn('recipes/ingredients failed:', imageQuery.error);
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
          onAction={() => regenerate.mutate(regenerate.variables!)}
        />
      );
    }
    if (!regenerate.data && recipesQuery.isPending) {
      return recipesQuery.fetchStatus === 'paused' ? (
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
    if (!regenerate.data && recipesQuery.isError) {
      return (
        <StateView
          icon="alert-circle-outline"
          title="Не удалось подобрать рецепты"
          text={recipesErrorMessage(recipesQuery.error)}
          actionLabel="Повторить"
          onAction={() => recipesQuery.refetch()}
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
    return result.recipes.map((recipe) => (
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

    const canRegenerate =
      ingredients.length > 0 && !regenerate.isPending && !recipesQuery.isFetching;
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
          onPress={() =>
            regenerate.mutate({
              ingredients,
              refresh: isSameList(ingredients, result?.ingredients.map((item) => item.name) ?? []),
            })
          }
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
});
