import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';

import type { Database } from '@/lib/types';
import { getSupabasePublishableKey, getSupabaseUrl } from '@/lib/supabase/env';

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<NextResponse['cookies']['set']>[2];
};

function withRootPath(cookie: CookieToSet): CookieToSet {
  return {
    ...cookie,
    options: {
      ...(cookie.options ?? {}),
      path: '/'
    }
  };
}

function upsertCookie(target: CookieToSet[], cookie: CookieToSet) {
  const nextCookie = withRootPath(cookie);
  const existingIndex = target.findIndex(({ name }) => name === nextCookie.name);

  if (existingIndex >= 0) {
    target[existingIndex] = nextCookie;
    return;
  }

  target.push(nextCookie);
}

export async function POST(request: NextRequest) {
  const cookiesToSet: CookieToSet[] = [];

  const supabase = createServerClient<Database>(getSupabaseUrl(), getSupabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(nextCookies: CookieToSet[]) {
        nextCookies.forEach((cookie) => {
          const rootCookie = withRootPath(cookie);
          request.cookies.set(rootCookie.name, rootCookie.value);
          upsertCookie(cookiesToSet, rootCookie);
        });
      }
    }
  });

  await supabase.auth.signOut();

  const response = NextResponse.redirect(new URL('/login', request.url), { status: 303 });
  cookiesToSet.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  response.headers.set('Cache-Control', 'no-store');

  return response;
}
