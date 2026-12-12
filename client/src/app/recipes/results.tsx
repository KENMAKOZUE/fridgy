import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { recipesApi, recipesErrorMessage } from '@/api/recipes';
import type { Recipe } from '@/api/recipes.types';
import { IngredientChips } from '@/components/recipes/ingredient-chips';
import { OfflineBanner } from '@/components/recipes/offline-banner';
import { RecipeCard } from '@/components/recipes/recipe-card';
import { ResultsSkeleton } from '@/components/recipes/skeleton';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useScanHistory } from '@/context/scan-history-context';
import { useGuardedRouter } from '@/hooks/use-guarded-router';
import { useTheme } from '@/hooks/use-theme';
import { RECIPES_LANGUAGE } from '@/lib/config';

// Продукты и рецепты одного скана — из истории или из ответа сервера
type ScanData = { ingredients: string[]; recipes: Recipe[]; message?: string };

export default function RecipeResultsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const guardedRouter = useGuardedRouter();
  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const { setRecipes, getDraft, setDraft } = useRecipes();
  const { loaded: historyLoaded, recordScan, findByKey } = useScanHistory();
  // null — пользователь ещё не менял список, показываем распознанный.
  // Начальное значение — черновик из контекста: правки переживают уход с экрана
  const [editedIngredients, setEditedIngredientsState] = useState<string[] | null>(
    () => (uri ? getDraft(uri) ?? null : null)
  );
  const [fontsLoaded] = useFonts({ Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold });

  const setEditedIngredients = useCallback(
    (next: string[] | null) => {
      setEditedIngredientsState(next);
      if (uri) setDraft(uri, next);
    },
    [uri, setDraft]
  );

  // Скан этого фото уже есть в истории (в этой сессии или до перезапуска приложения):
  // берём продукты и рецепты оттуда и не отправляем фото повторно
  const stored = uri ? findByKey(uri) : undefined;

  // Кэш по uri: возврат на экран не отправляет фото повторно.
  // Ждём загрузки истории, чтобы не отправить фото, которое уже было распознано
  const imageQuery = useQuery({
    queryKey: ['recipes', 'from-image', uri, RECIPES_LANGUAGE],
    queryFn: ({ signal }) => recipesApi.fromImage(uri!, RECIPES_LANGUAGE, signal),
    enabled: Boolean(uri) && historyLoaded && !stored,
    staleTime: Infinity,
  });

  const regenerate = useMutation({
    mutationFn: (ingredients: string[]) =>
      recipesApi.fromIngredients(ingredients, RECIPES_LANGUAGE),
  });

  // Единый вид скана: из истории (там последняя версия после «Обновить рецепты»)
  // или из свежего ответа сервера
  const scan = useMemo<ScanData | undefined>(() => {
    if (stored) return { ingredients: stored.ingredients, recipes: stored.recipes };
    const data = imageQuery.data;
    if (!data) return undefined;
    return {
      ingredients: data.ingredients.map((item) => item.name),
      recipes: data.recipes,
      message: data.message,
    };
  }, [stored, imageQuery.data]);

  const result = regenerate.data ?? scan;
  const ingredients = editedIngredients ?? scan?.ingredients ?? [];

  useEffect(() => {
    if (result) setRecipes(result.recipes);
  }, [result, setRecipes]);

  // История в профиле: продукты и рецепты без фото. Ключ — uri фото.
  // replace: false — ответ сервера только СОЗДАЁТ запись. Повторное открытие экрана
  // больше не затирает запись, обновлённую через «Обновить рецепты»
  useEffect(() => {
    const data = imageQuery.data;
    if (!uri || !data || data.ingredients.length === 0) return;
    recordScan(
      uri,
      data.ingredients.map((item) => item.name),
      data.recipes,
      { replace: false }
    );
  }, [uri, imageQuery.data, recordScan]);

  // «Обновить рецепты» обновляет ту же запись; черновик больше не нужен — он стал записью
  useEffect(() => {
    if (!uri || !regenerate.data || !regenerate.variables) return;
    recordScan(uri, regenerate.variables, regenerate.data.recipes);
    setDraft(uri, null);
  }, [uri, regenerate.data, regenerate.variables, recordScan, setDraft]);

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
          tone="error"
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
    return result.recipes.map((recipe) => (
      <RecipeCard
        key={recipe.id}
        recipe={recipe}
        onPress={() =>
          guardedRouter.push({ pathname: '/recipes/[id]', params: { id: recipe.id } })
        }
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
    // История ещё читается с устройства — пока не знаем, нужно ли отправлять фото
    if (!historyLoaded) {
      return (
        <>
          <LoadingLabel text="Загружаем..." />
          <ResultsSkeleton />
        </>
      );
    }
    if (!scan && imageQuery.isPending) {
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
    if (!scan && imageQuery.isError) {
      return (
        <StateView
          tone="error"
          icon="alert-circle-outline"
          title="Не удалось распознать фото"
          text={recipesErrorMessage(imageQuery.error)}
          actionLabel="Повторить"
          onAction={() => imageQuery.refetch()}
        />
      );
    }
    if (!scan || scan.ingredients.length === 0) {
      return (
        <StateView
          icon="search-outline"
          title="Продукты не найдены"
          text={scan?.message}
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
