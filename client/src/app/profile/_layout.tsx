import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

// Stack Navigator вкладки Profile (включая историю сканирований).
// Назад: кнопка в хедере (все платформы), системная кнопка «Назад» на Android,
// свайп от левого края на iOS (gestureEnabled).
export default function ProfileLayout() {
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
      <Stack.Screen name="index" options={{ headerShown: false, title: 'ProfileMain' }} />
      <Stack.Screen name="personal-data" options={{ title: 'Личные данные' }} />
      <Stack.Screen name="nutrition-settings" options={{ title: 'Настройки питания' }} />
      <Stack.Screen name="history/index" options={{ title: 'История сканирований' }} />
      <Stack.Screen name="history/[id]/index" options={{ title: 'Сканирование' }} />
      <Stack.Screen name="history/[id]/[recipeId]" options={{ title: 'Рецепт' }} />
      <Stack.Screen name="notifications" options={{ title: 'Уведомления' }} />
      <Stack.Screen name="support" options={{ title: 'Служба поддержки' }} />
    </Stack>
  );
}
