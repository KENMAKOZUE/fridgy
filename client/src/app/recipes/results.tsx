import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
} from '@expo-google-fonts/manrope';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ApiError, TIMEOUT_STATUS } from '@/api/client';
import { recipesApi, recipesErrorMessage } from '@/api/recipes';
import { IngredientChips } from '@/components/recipes/ingredient-chips';
import { OfflineBanner } from '@/components/recipes/offline-banner';
import { RecipeCard } from '@/components/recipes/recipe-card';
import {
  LoadingProgress,
  ResultsSkeleton,
} from '@/components/recipes/skeleton';
import { StateView } from '@/components/recipes/state-view';
import { useRecipes } from '@/context/recipes-context';
import { useScanHistory } from '@/context/scan-history-context';
import { useTheme } from '@/hooks/use-theme';
import {
  RECIPES_LANGUAGE,
  RECIPES_INGREDIENTS_FIRST,
} from '@/lib/config';

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === TIMEOUT_STATUS || error.status === 504)
  );
}

export default function RecipeResultsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { uri } = useLocalSearchParams<{ uri?: string }>();
  const { setRecipes } = useRecipes();
  const { recordScan } = useScanHistory();

  const [editedIngredients, setEditedIngredients] =
    useState<string[] | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isCancelling, setIsCancelling] = useState(false);

  const [fontsLoaded] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
  });

  const imageQueryKey = [
    'recipes',
    'from-image',
    uri,
    RECIPES_LANGUAGE,
  ];

  const imageQuery = useQuery({
    queryKey: imageQueryKey,
    queryFn: ({ signal }) =>
      recipesApi.fromImage(uri!, RECIPES_LANGUAGE, signal),
    enabled: Boolean(uri) && !isCancelling,
    staleTime: Infinity,
    retry: false,
  });

  const regenerate = useMutation({
    mutationFn: (ingredients: string[]) =>
      recipesApi.fromIngredients(
        ingredients,
        RECIPES_LANGUAGE
      ),
  });

  const result = regenerate.data ?? imageQuery.data;

  const ingredients =
    editedIngredients ??
    imageQuery.data?.ingredients.map((item) => item.name) ??
    [];

  // Таймер ожидания ответа AI.
  useEffect(() => {
    if (
      !uri ||
      isCancelling ||
      imageQuery.fetchStatus !== 'fetching'
    ) {
      setElapsedSeconds(0);
      return;
    }

    const startedAt = Date.now();

    setElapsedSeconds(0);

    const timer = setInterval(() => {
      setElapsedSeconds(
        Math.floor((Date.now() - startedAt) / 1000)
      );
    }, 250);

    return () => clearInterval(timer);
  }, [
    uri,
    isCancelling,
    imageQuery.fetchStatus,
  ]);

  // Отмена запроса и возврат на предыдущий экран.
  const cancelImageRequest = async () => {
    if (isCancelling) return;

    setIsCancelling(true);
    setElapsedSeconds(0);

    await queryClient.cancelQueries({
      queryKey: imageQueryKey,
      exact: true,
    });

    if (router.canGoBack()) {
      router.back();
    } else {
      router.navigate('/');
    }
  };

  // Повторная отправка фотографии.
  const retryImageRequest = () => {
    setElapsedSeconds(0);
    setEditedIngredients(null);
    regenerate.reset();

    void imageQuery.refetch();
  };

  useEffect(() => {
    if (result) {
      setRecipes(result.recipes);
    }
  }, [result, setRecipes]);

  // Сохранение результатов сканирования в историю.
  useEffect(() => {
    const data = imageQuery.data;

    if (!uri || !data || data.ingredients.length === 0) {
      return;
    }

    recordScan(
      uri,
      data.ingredients.map((item) => item.name),
      data.recipes
    );
  }, [uri, imageQuery.data, recordScan]);

  // Обновление истории при повторном подборе рецептов.
  useEffect(() => {
    if (!uri || !regenerate.data || !regenerate.variables) {
      return;
    }

    recordScan(
      uri,
      regenerate.variables,
      regenerate.data.recipes
    );
  }, [
    uri,
    regenerate.data,
    regenerate.variables,
    recordScan,
  ]);

  useEffect(() => {
    if (__DEV__ && imageQuery.error) {
      console.warn(
        'recipes/from-image failed:',
        imageQuery.error
      );
    }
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
          <LoadingLabel text="Подбираем рецепты…" />
          <ResultsSkeleton withChips={false} />
        </>
      );
    }

    if (regenerate.isError) {
      const timeout = isTimeoutError(regenerate.error);

      return (
        <StateView
          icon={
            timeout
              ? 'time-outline'
              : 'alert-circle-outline'
          }
          title={
            timeout
              ? 'Превышено время ожидания'
              : 'Не удалось подобрать рецепты'
          }
          text={
            timeout
              ? 'Сервер слишком долго подбирал рецепты. Попробуйте ещё раз.'
              : recipesErrorMessage(regenerate.error)
          }
          actionLabel="Повторить"
          onAction={() =>
            regenerate.mutate(
              regenerate.variables ?? ingredients
            )
          }
        />
      );
    }

    if (!result || result.recipes.length === 0) {
      return (
        <StateView
          icon="restaurant-outline"
          title="Рецептов пока нет"
          text={
            result?.message ??
            'Измените список продуктов и нажмите «Обновить рецепты»'
          }
        />
      );
    }

    return result.recipes.map((recipe) => (
      <RecipeCard
        key={recipe.id}
        recipe={recipe}
        onPress={() =>
          router.push({
            pathname: '/recipes/[id]',
            params: { id: recipe.id },
          })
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

    if (isCancelling) {
      return (
        <LoadingLabel text="Отменяем запрос…" />
      );
    }

    // Загрузка фотографии и обработка AI.
    if (imageQuery.isPending || imageQuery.isFetching) {
      if (imageQuery.fetchStatus === 'paused') {
        return (
          <StateView
            icon="cloud-offline-outline"
            title="Нет подключения к интернету"
            text="Распознаем фото, как только сеть появится"
            actionLabel="Отменить"
            onAction={cancelImageRequest}
          />
        );
      }

      return (
        <>
          <LoadingProgress
            elapsedSeconds={elapsedSeconds}
            onCancel={cancelImageRequest}
          />

          {/* Подготовка к B3 Part 2 */}
          {RECIPES_INGREDIENTS_FIRST && imageQuery.data ? (
            <>
              <Text
                style={[
                  styles.sectionTitle,
                  { color: theme.textPrimary },
                ]}
              >
                Продукты
              </Text>

              <IngredientChips
                ingredients={ingredients}
                onChange={setEditedIngredients}
                disabled
              />

              <ResultsSkeleton withChips={false} />
            </>
          ) : (
            <ResultsSkeleton />
          )}
        </>
      );
    }

    // Ошибки распознавания и тайм-аут.
    if (imageQuery.isError) {
      const timeout = isTimeoutError(imageQuery.error);

      return (
        <StateView
          icon={
            timeout
              ? 'time-outline'
              : 'alert-circle-outline'
          }
          title={
            timeout
              ? 'Превышено время ожидания'
              : 'Не удалось распознать фото'
          }
          text={
            timeout
              ? 'Обработка фотографии заняла слишком много времени. Попробуйте ещё раз.'
              : recipesErrorMessage(imageQuery.error)
          }
          actionLabel="Повторить"
          onAction={retryImageRequest}
        />
      );
    }

    if (!imageQuery.data) {
      return null;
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
      ingredients.length > 0 && !regenerate.isPending;

    return (
      <>
        <Text
          style={[
            styles.sectionTitle,
            { color: theme.textPrimary },
          ]}
        >
          Продукты
        </Text>

        <IngredientChips
          ingredients={ingredients}
          onChange={setEditedIngredients}
          disabled={regenerate.isPending}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityState={{
            disabled: !canRegenerate,
            busy: regenerate.isPending,
          }}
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
            <Ionicons
              name="refresh"
              size={19}
              color={theme.accent}
            />
          )}

          <Text
            style={[
              styles.regenerateLabel,
              { color: theme.accent },
            ]}
          >
            Обновить рецепты
          </Text>
        </Pressable>

        <Text
          style={[
            styles.sectionTitle,
            styles.recipesTitle,
            { color: theme.textPrimary },
          ]}
        >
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
    <View
      style={styles.loading}
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator color={theme.accent} />

      <Text
        style={[
          styles.loadingText,
          { color: theme.textMuted },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 8,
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