import { redirect } from 'next/navigation';

import type { AppRole, Database } from '@/lib/types';
import { createClient } from '@/lib/supabase/server';

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
export type SessionProfile = Database['public']['Tables']['perfiles']['Row'];

async function loadAuthenticatedUserAndProfile(supabase: SupabaseServerClient) {
  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { user: null, profile: null as SessionProfile | null };
  }

  const { data: profile, error: profileError } = await supabase
    .from('perfiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return { user, profile: null as SessionProfile | null };
  }

  return { user, profile };
}

export async function getSessionProfile() {
  const supabase = await createClient();
  const { user, profile } = await loadAuthenticatedUserAndProfile(supabase);

  return { supabase, user, profile };
}

export async function requireSession() {
  const session = await getSessionProfile();

  if (!session.user) {
    redirect('/login');
  }

  if (!session.profile) {
    redirect('/login?error=profile');
  }

  if (!session.profile.activo) {
    redirect('/login?inactive=1');
  }

  return session as {
    supabase: SupabaseServerClient;
    user: NonNullable<Awaited<ReturnType<typeof getSessionProfile>>['user']>;
    profile: SessionProfile;
  };
}

export async function requireResolvedSession() {
  const session = await requireSession();

  if (session.profile.requiere_cambio_pass) {
    redirect('/cambiar-clave');
  }

  return session;
}

export async function requireRole(roles: AppRole[]) {
  const session = await requireResolvedSession();

  if (!roles.includes(session.profile.rol)) {
    if (session.profile.rol === 'admin') redirect('/admin');
    if (session.profile.rol === 'auditor') redirect('/auditor');
    redirect('/dashboard');
  }

  return session;
}
