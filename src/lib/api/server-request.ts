import 'server-only';

import { cookies } from 'next/headers';

type RequestMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

type ServerRequestOptions = {
  method?: RequestMethod;
  url: string;
  baseUrl?: string;
  data?: unknown;
  headers?: HeadersInit;
  forwardCookieNames?: string[];
  cache?: RequestCache;
  errorTitle?: string;
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  [key: string]: unknown;
};

type ServerRequestError = Error & {
  status?: number;
  responseData?: unknown;
};

function resolveRequestUrl(url: string, baseUrl?: string) {
  try {
    return new URL(url);
  } catch {
    const apiBaseUrl = baseUrl ?? process.env.BACKEND_API_URL;

    if (!apiBaseUrl) {
      throw new Error(
        'BACKEND_API_URL is not defined. Provide baseUrl or set it in the environment.',
      );
    }

    return new URL(url.replace(/^\/+/, ''), `${apiBaseUrl.replace(/\/+$/, '')}/`);
  }
}

export async function serverRequest<T>({
  method = 'get',
  url,
  baseUrl,
  data,
  headers: requestHeaders,
  forwardCookieNames = [],
  cache = 'no-store',
  errorTitle = '',
}: ServerRequestOptions): Promise<ApiResponse<T>> {
  try {
    const headers = new Headers(requestHeaders);
    let body: BodyInit | undefined;

    if (data !== undefined) {
      if (method === 'get') {
        throw new Error('GET requests cannot include a request body.');
      }

      if (data instanceof FormData) {
        body = data;
      } else {
        headers.set('Content-Type', 'application/json');
        body = JSON.stringify(data);
      }
    }

    if (forwardCookieNames.length > 0) {
      const cookieStore = await cookies();
      const cookieHeader = forwardCookieNames
        .map((name) => {
          const cookie = cookieStore.get(name);
          return cookie ? `${cookie.name}=${cookie.value}` : null;
        })
        .filter((cookie): cookie is string => cookie !== null)
        .join('; ');

      if (cookieHeader) {
        headers.set('Cookie', cookieHeader);
      }
    }

    const response = await fetch(resolveRequestUrl(url, baseUrl), {
      method: method.toUpperCase(),
      headers,
      body,
      cache,
    });

    const result = (await response.json().catch(() => null)) as ApiResponse<T> | null;

    if (!response.ok || !result?.success) {
      const requestError = new Error(
        result?.message ?? 'در ارتباط با سرور خطایی رخ داد',
      ) as ServerRequestError;

      requestError.status = response.status;
      requestError.responseData = result;

      throw requestError;
    }

    return result;
  } catch (error) {
    const requestError = error as ServerRequestError;

    console.error(
      `خطا در ${errorTitle || url}:`,
      requestError.responseData ?? requestError.message,
    );

    throw error;
  }
}
