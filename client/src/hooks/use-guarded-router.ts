import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useMemo, useRef } from 'react';

// Сколько после нажатия игнорировать повторные переходы, если экран так и не сменился
const LOCK_MS = 1000;

/**
 * Обёртка над router.push / router.navigate, которая не даёт открыть два одинаковых
 * экрана при быстром двойном нажатии. Первый переход «запирает» экран;
 * замок снимается, когда пользователь вернулся на этот экран, или через LOCK_MS.
 */
export function useGuardedRouter() {
  const router = useRouter();
  const lockedUntil = useRef(0);

  // Вернулись на экран — можно снова переходить
  useFocusEffect(
    useCallback(() => {
      lockedUntil.current = 0;
    }, [])
  );

  const tryLock = useCallback(() => {
    const now = Date.now();
    if (now < lockedUntil.current) return false;
    lockedUntil.current = now + LOCK_MS;
    return true;
  }, []);

  return useMemo(
    () => ({
      ...router,
      push: (href: Href) => {
        if (tryLock()) router.push(href);
      },
      navigate: (href: Href) => {
        if (tryLock()) router.navigate(href);
      },
    }),
    [router, tryLock]
  );
}
