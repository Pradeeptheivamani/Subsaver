/**
 * Typed API Client for SubSaver backend.
 * Uses credentials: 'include' for secure httpOnly session cookies.
 */

export class ApiError extends Error {
  readonly status: number;
  readonly data?: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

type UnauthorizedListener = () => void;
let onUnauthorizedListener: UnauthorizedListener | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedListener | null): void {
  onUnauthorizedListener = handler;
}

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) || '';

interface RequestOptions extends RequestInit {
  skipAuthRedirect?: boolean;
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const url = `${BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  // Global 401 handler: sign out & redirect to /login
  if (response.status === 401) {
    if (!options.skipAuthRedirect && onUnauthorizedListener) {
      onUnauthorizedListener();
    }
  }

  // Handle empty bodies (204 No Content, etc.)
  if (response.status === 204) {
    return undefined as unknown as T;
  }

  let data: unknown;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    let message = 'An unexpected error occurred';
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      if (typeof record.error === 'string') {
        message = record.error;
      } else if (typeof record.message === 'string') {
        message = record.message;
      }
    } else if (typeof data === 'string' && data.length > 0) {
      message = data;
    }

    throw new ApiError(response.status, message, data);
  }

  return data as T;
}

export const api = {
  get<T>(endpoint: string, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, { ...options, method: 'GET' });
  },

  post<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  put<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },

  delete<T>(endpoint: string, body?: unknown, options?: RequestOptions): Promise<T> {
    return request<T>(endpoint, {
      ...options,
      method: 'DELETE',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  },
};

