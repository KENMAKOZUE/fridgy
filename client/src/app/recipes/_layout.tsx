import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

// Stack сценария «фото -> рецепты»: Preview -> Results -> Recipe detail.
// Открывается со сканера (главный экран) после съёмки или выбора фото
export default function RecipesLayout() {
  const theme = useTheme();
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.screen },
        headerTintColor: theme.textPrimary,
        headerTitleStyle: { fontFamily: 'Manrope_600SemiBold', fontSize: 18 },
        headerBackButtonDisplayMode: 'minimal',
        gestureEnabled: true,
        fullScreenGestureEnabled: true,
        contentStyle: { backgroundColor: theme.screen },
      }}
    >
      <Stack.Screen
        name="preview"
        options={{
          title: 'Фото',
          // Первый экран стека: «назад» ведёт на главную
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Назад"
              hitSlop={10}
              onPress={() => router.navigate('/')}
            >
              <Ionicons name="chevron-back" size={26} color={theme.textPrimary} />
            </Pressable>
          ),
        }}
      />
      <Stack.Screen name="results" options={{ title: 'Рецепты' }} />
      <Stack.Screen name="[id]" options={{ title: 'Рецепт' }} />
    </Stack>
  );
}
