import { API_URL } from '@/lib/config';
import { getAccessToken } from '@/lib/token-storage';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: unknown;
  auth?: boolean;
  /** Явный токен (например, сразу после логина, пока он ещё не сохранён). */
  token?: string;
  /** Отмена запроса снаружи, например signal из TanStack Query. */
  signal?: AbortSignal;
  /** Через сколько мс прервать запрос с ошибкой 408. */
  timeoutMs?: number;
};

// Статус ApiError, когда запрос не уложился в timeoutMs
export const TIMEOUT_STATUS = 408;

// Статус ApiError, когда запрос отменён снаружи (пользователь ушёл с экрана, TanStack Query
// отменил запрос). Это не сетевой сбой: такой запрос не повторяем и ошибку не показываем
export const CANCELLED_STATUS = 499;

const cancelledError = () => new ApiError('Запрос отменён', CANCELLED_STATUS);

export function isCancelledError(error: unknown): boolean {
  return error instanceof ApiError && error.status === CANCELLED_STATUS;
}

// Достаёт читаемое сообщение из ответа NestJS ({ message: string | string[], errors?: [...] })
function extractMessage(data: unknown, fallback: string): string {
  if (data && typeof data === 'object') {
    const d = data as { message?: unknown; errors?: { message?: string }[] };
    if (Array.isArray(d.errors) && d.errors[0]?.message) {
      return d.errors[0].message;
    }
    if (typeof d.message === 'string') return d.message;
    if (Array.isArray(d.message) && typeof d.message[0] === 'string') {
      return d.message[0];
    }
  }
  return fallback;
}

export async function request<T>(
  path: string,
  { method = 'GET', body, auth = false, token, signal, timeoutMs }: RequestOptions = {},
): Promise<T> {
  // Запрос уже отменён: даже не начинаем его
  if (signal?.aborted) throw cancelledError();

  // FormData отправляем как есть: fetch сам выставит multipart/form-data с boundary
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = isForm ? {} : { 'Content-Type': 'application/json' };

  if (auth || token) {
    const accessToken = token ?? (await getAccessToken());
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    // Пока читали токен, запрос могли отменить
    if (signal?.aborted) throw cancelledError();
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = timeoutMs
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
    : undefined;
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: isForm ? body : body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error) {
    // Отмена пользователем — не ошибка сети: отдельный статус, без повтора
    if (signal?.aborted && !timedOut) throw cancelledError();
    if (__DEV__) console.warn(`fetch ${method} ${API_URL}${path} failed:`, error);
    if (timedOut) {
      throw new ApiError('Сервер не ответил вовремя. Попробуйте ещё раз', TIMEOUT_STATUS);
    }
    throw new ApiError('Не удалось подключиться к серверу', 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }

  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new ApiError(
      extractMessage(data, 'Что-то пошло не так'),
      response.status,
    );
  }

  return data as T;
}
