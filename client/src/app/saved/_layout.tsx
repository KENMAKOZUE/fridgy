import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// Stack вкладки «Сохранённое»: список -> рецепт
export default function SavedLayout() {
  const theme = useTheme();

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
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Сохранённое' }} />
      <Stack.Screen name="[id]" options={{ title: 'Рецепт' }} />
    </Stack>
  );
}
