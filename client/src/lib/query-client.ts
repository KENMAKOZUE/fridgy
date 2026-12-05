import { QueryClient, onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';

import { ApiError } from '@/api/client';

// Повторяем один раз только сетевой сбой и 502. Таймауты (408/504) не повторяем:
// второй запрос ждал бы ещё минуту, пусть пользователь сам нажмёт «Повторить»
function shouldRetry(failureCount: number, error: unknown): boolean {
  return (
    failureCount < 1 &&
    error instanceof ApiError &&
    (error.status === 0 || error.status === 502)
  );
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry },
    mutations: { retry: shouldRetry },
  },
});

// TanStack Query ставит запросы на паузу без сети и продолжает их, когда сеть появится
onlineManager.setEventListener((setOnline) => {
  const update = (state: Network.NetworkState) => setOnline(state.isConnected !== false);
  Network.getNetworkStateAsync().then(update).catch(() => {});
  const subscription = Network.addNetworkStateListener(update);
  return () => subscription.remove();
});
