import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, ThemeProvider, type Theme } from 'expo-router';
import { useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/auth-context';
import { RecipesProvider } from '@/context/recipes-context';
import { SavedRecipesProvider } from '@/context/saved-recipes-context';
import { ScanHistoryProvider } from '@/context/scan-history-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { queryClient } from '@/lib/query-client';

SplashScreen.preventAutoHideAsync();

const AUTH_ROUTES = ['login', 'register', 'forgot-password', 'reset-password'];

// Тема навигации на цветах приложения: фон между экранами и при переходах совпадает с экранами
function navigationTheme(scheme: 'light' | 'dark'): Theme {
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const colors = Colors[scheme];
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.accent,
      background: colors.screen,
      card: colors.screen,
      text: colors.textPrimary,
      border: colors.cardBorder,
    },
  };
}

// Не авторизован -> /login, авторизован на экране входа -> главная
function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const inAuth = AUTH_ROUTES.includes(segments[0] ?? '');

  useEffect(() => {
    if (loading) return;
    if (!user && !inAuth) router.replace('/login');
    else if (user && inAuth) router.replace('/');
  }, [user, loading, inAuth, router]);

  return <>{children}</>;
}

export default function TabLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return (
    <ThemeProvider value={navigationTheme(scheme)}>
      {/* Один статус-бар на всё приложение: тёмные значки на светлой теме, светлые на тёмной */}
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RecipesProvider>
            <SavedRecipesProvider>
              <ScanHistoryProvider>
                <AuthGate>
                  <AnimatedSplashOverlay />
                  <AppTabs />
                </AuthGate>
              </ScanHistoryProvider>
            </SavedRecipesProvider>
          </RecipesProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
