import { createServerClient, type CookieOptions } from '@supabase/ssr';

export interface MiddlewareRequestLike {
  cookies: {
    getAll(): Array<{ name: string; value: string }>;
    set(name: string, value: string): void;
  };
  nextUrl: URL;
}

export interface MiddlewareResponseLike {
  cookies: {
    set(name: string, value: string, options?: CookieOptions): void;
  };
}

/**
 * Next.js 14 Middleware session refresher for Supabase SSR Auth.
 * Refreshes auth tokens automatically across Server Components and Route Handlers.
 */
export async function updateSupabaseSession(
  request: MiddlewareRequestLike,
  createResponse: () => MiddlewareResponseLike
): Promise<MiddlewareResponseLike> {
  let response = createResponse();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return response;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = createResponse();
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}
