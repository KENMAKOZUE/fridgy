import { QueryClient, onlineManager } from '@tanstack/react-query';
import * as Network from 'expo-network';

import { ApiError, CANCELLED_STATUS } from '@/api/client';

// Повторяем один раз только сетевой сбой и 502. Таймауты (408/504) не повторяем:
// второй запрос ждал бы ещё минуту, пусть пользователь сам нажмёт «Повторить».
// Отмену (CANCELLED_STATUS) тоже не повторяем: пользователь сам её запросил
function shouldRetry(failureCount: number, error: unknown): boolean {
  return (
    failureCount < 1 &&
    error instanceof ApiError &&
    error.status !== CANCELLED_STATUS &&
    (error.status === 0 || error.status === 502)
  );
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry },
    mutations: { retry: shouldRetry },
  },
});

// Онлайн — только если есть подключение И через него доступен интернет.
// Wi-Fi без интернета: isConnected = true, но isInternetReachable = false -> офлайн.
// null/undefined значит «ещё не проверено» — тогда считаем, что сеть есть
export function isOnline(state: Network.NetworkState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

// TanStack Query ставит запросы на паузу без сети и продолжает их, когда сеть появится
onlineManager.setEventListener((setOnline) => {
  const update = (state: Network.NetworkState) => setOnline(isOnline(state));
  Network.getNetworkStateAsync().then(update).catch(() => {});
  const subscription = Network.addNetworkStateListener(update);
  return () => subscription.remove();
});
