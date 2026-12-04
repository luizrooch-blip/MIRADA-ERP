import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

function sanitizeNextPath(rawNext: string | null): string {
  if (!rawNext || typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  // Allow only relative single-slash paths (block //evil.com, /\evil.com, http://, etc.)
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/';
  }
  return trimmed;
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = sanitizeNextPath(requestUrl.searchParams.get('next'));

  if (code) {
    try {
      const cookieStore = cookies();
      const supabase = createSupabaseServerClient(cookieStore);
      await supabase.auth.exchangeCodeForSession(code);
    } catch {
      return Response.redirect(new URL('/?auth_error=callback_failed', requestUrl.origin));
    }
  }

  return Response.redirect(new URL(next, requestUrl.origin));
}
