import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

function resolveSupabaseCredentials(): { url: string; serviceRoleKey: string } | null {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

  if (
    !url ||
    !serviceRoleKey ||
    url.includes('your-project-ref') ||
    serviceRoleKey.includes('your-supabase-service-role')
  ) {
    return null;
  }

  return { url, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return resolveSupabaseCredentials() !== null;
}

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null when environment variables are not configured so API routes
 * can surface a clean setup state rather than crashing at import time.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('getSupabaseAdminClient must never be imported or called in the browser.');
  }

  if (cachedClient) {
    return cachedClient;
  }

  const creds = resolveSupabaseCredentials();
  if (!creds) {
    return null;
  }

  cachedClient = createClient(creds.url, creds.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
