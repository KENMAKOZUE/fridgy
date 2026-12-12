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
  token?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
};

export const TIMEOUT_STATUS = 408;

function createAbortError(): Error {
  const error = new Error('Запрос отменён');
  error.name = 'AbortError';
  return error;
}

function extractMessage(
  data: unknown,
  fallback: string
): string {
  if (data && typeof data === 'object') {
    const d = data as {
      message?: unknown;
      errors?: { message?: string }[];
    };

    if (Array.isArray(d.errors) && d.errors[0]?.message) {
      return d.errors[0].message;
    }

    if (typeof d.message === 'string') {
      return d.message;
    }

    if (
      Array.isArray(d.message) &&
      typeof d.message[0] === 'string'
    ) {
      return d.message[0];
    }
  }

  return fallback;
}

export async function request<T>(
  path: string,
  {
    method = 'GET',
    body,
    auth = false,
    token,
    signal,
    timeoutMs,
  }: RequestOptions = {}
): Promise<T> {
  if (signal?.aborted) {
    throw createAbortError();
  }

  const isForm = body instanceof FormData;

  const headers: Record<string, string> = isForm
    ? {}
    : { 'Content-Type': 'application/json' };

  if (auth || token) {
    const accessToken = token ?? (await getAccessToken());

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  const controller = new AbortController();

  let timedOut = false;
  let cancelled = false;

  const abort = () => {
    cancelled = true;
    controller.abort();
  };

  signal?.addEventListener('abort', abort, { once: true });

  if (signal?.aborted) {
    abort();
  }

  const timer = timeoutMs
    ? setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
    : undefined;

  let response: Response;
  let text: string;

  try {
    if (controller.signal.aborted) {
      throw createAbortError();
    }

    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: isForm
        ? body
        : body === undefined
          ? undefined
          : JSON.stringify(body),
      signal: controller.signal,
    });

    text = await response.text();

    if (controller.signal.aborted) {
      throw createAbortError();
    }
  } catch (error) {
    if (cancelled || signal?.aborted) {
      throw createAbortError();
    }

    if (timedOut) {
      throw new ApiError(
        'Сервер не ответил вовремя. Попробуйте ещё раз',
        TIMEOUT_STATUS
      );
    }

    if (__DEV__) {
      console.warn(
        `fetch ${method} ${API_URL}${path} failed:`,
        error
      );
    }

    throw new ApiError(
      'Не удалось подключиться к серверу',
      0
    );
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
      response.status
    );
  }

  return data as T;
}