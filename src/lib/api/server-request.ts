import 'server-only';

import { cookies } from 'next/headers';

type RequestMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

type ServerRequestOptions = {
  method?: RequestMethod;
  url: string;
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

function resolveRequestUrl(url: string) {
  try {
    return new URL(url);
  } catch {
    const appUrl = process.env.APP_URL;

    if (!appUrl) {
      throw new Error('APP_URL is not defined in the environment.');
    }

    return new URL(url, appUrl.replace(/\/+$/, '') + '/');
  }
}

export async function serverRequest<T>({
  method = 'get',
  url,
  data,
  headers: requestHeaders,
  forwardCookieNames = [],
  cache = 'no-store',
  errorTitle = '',
}: ServerRequestOptions): Promise<ApiResponse<T>> {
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

  // Read request cookies before entering the fetch error handler.
  // Next.js uses a special control-flow error while prerendering dynamic APIs;
  // catching it here would interfere with the nearest Suspense boundary.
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

  try {
    const response = await fetch(resolveRequestUrl(url), {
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
    // Next.js uses this internal rejection to stop pending fetches when
    // the Partial Prerendering phase finishes. It must reach React/Suspense,
    // but it is not an application/API error and should not be logged as one.
    const isPrerenderAbort =
      typeof error === 'object' &&
      error !== null &&
      'digest' in error &&
      error.digest === 'HANGING_PROMISE_REJECTION';

    if (!isPrerenderAbort) {
      const requestError = error as ServerRequestError;

      console.error(`خطا در ${errorTitle || url}:`, {
        message: requestError.message,
        status: requestError.status,
        responseData: requestError.responseData,
      });
    }

    throw error;
  }
}
