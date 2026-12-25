import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function isValidUrl(value: string | undefined | null): value is string {
  if (!value) return false;
  if (value.includes('YOUR_PROJECT_REF')) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidKey(value: string | undefined | null): value is string {
  return Boolean(value) && !value!.includes('YOUR_SUPABASE_ANON_PUBLIC_KEY');
}

function buildClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
}

export let isSupabaseConfigured: boolean = isValidUrl(envUrl) && isValidKey(envAnonKey);

export let supabase: SupabaseClient | null = isSupabaseConfigured
  ? buildClient(envUrl!, envAnonKey!)
  : null;

let initPromise: Promise<boolean> | null = null;

/**
 * Ensures the Supabase client is initialized from either build-time VITE_* env
 * vars or runtime public configuration served by /api/config/public (which
 * never exposes the server-only service-role key).
 */
export async function ensureSupabaseInitialized(): Promise<boolean> {
  if (supabase && isSupabaseConfigured) return true;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch('/api/config/public');
      if (!res.ok) return false;
      const data = (await res.json()) as {
        configured?: boolean;
        url?: string | null;
        anonKey?: string | null;
      };
      if (data.configured && isValidUrl(data.url) && isValidKey(data.anonKey)) {
        supabase = buildClient(data.url, data.anonKey);
        isSupabaseConfigured = true;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  })();

  return initPromise;
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Database connection is not yet configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or SUPABASE_URL and SUPABASE_ANON_KEY) in Secrets / .env.'
    );
  }
  return supabase;
}

export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function adminApiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Please sign in to perform this action.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(path, { ...init, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof payload?.error === 'string' ? payload.error : `Request failed (${response.status}).`
    );
  }
  return payload as T;
}
