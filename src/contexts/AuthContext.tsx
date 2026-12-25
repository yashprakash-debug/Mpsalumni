import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { ensureSupabaseInitialized, isSupabaseConfigured, supabase } from '../lib/supabase.ts';
import type { AdminRole, AlumniProfile } from '../types/alumni.ts';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: AlumniProfile | null;
  adminRole: AdminRole | null;
  loading: boolean;
  isConfigured: boolean;
  authError: string | null;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
  signInWithGoogle: (redirectPath?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function extractOAuthErrorFromUrl(): string | null {
  try {
    const search = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hash = new URLSearchParams(hashRaw);

    const errCode = search.get('error') || hash.get('error');
    const errDesc = search.get('error_description') || hash.get('error_description');

    if (!errCode && !errDesc) return null;

    // Clean error parameters from URL so refreshes don't replay the alert
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, '', cleanUrl);

    if (errCode === 'access_denied') {
      return 'Google sign-in was cancelled. Click "Continue with Google" whenever you are ready.';
    }
    const decoded = errDesc ? decodeURIComponent(errDesc.replace(/\+/g, ' ')) : '';
    return decoded || 'Google sign-in could not be completed. Please try again.';
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AlumniProfile | null>(null);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const [isConfigured, setIsConfigured] = useState<boolean>(isSupabaseConfigured);
  const [authError, setAuthError] = useState<string | null>(() => extractOAuthErrorFromUrl());
  const [loading, setLoading] = useState<boolean>(true);

  const loadAccountState = useCallback(async (activeUser: User | null) => {
    if (!supabase || !activeUser) {
      setProfile(null);
      setAdminRole(null);
      return;
    }

    try {
      const [profileRes, adminRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', activeUser.id).maybeSingle(),
        supabase.from('admin_users').select('role').eq('user_id', activeUser.id).maybeSingle(),
      ]);

      setProfile((profileRes.data as AlumniProfile) || null);
      setAdminRole((adminRes.data?.role as AdminRole) || null);
    } catch (err) {
      console.error('Failed to load user profile/role:', err);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    (async () => {
      const ready = await ensureSupabaseInitialized();
      if (!mounted) return;
      setIsConfigured(ready);

      if (!ready || !supabase) {
        setLoading(false);
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await loadAccountState(data.session?.user ?? null);
      if (mounted) setLoading(false);

      const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
        if (!mounted) return;
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          setAuthError(null);
        }
        await loadAccountState(newSession?.user ?? null);
        if (mounted) setLoading(false);
      });
      unsubscribe = () => listener.subscription.unsubscribe();
    })();

    return () => {
      mounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, [loadAccountState]);

  const refreshProfile = useCallback(async () => {
    await loadAccountState(user);
  }, [loadAccountState, user]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async (redirectPath = '/join') => {
    setAuthError(null);
    const ready = await ensureSupabaseInitialized();
    if (!ready || !supabase) {
      throw new Error(
        'Google Sign-In is not ready yet. Add SUPABASE_URL and SUPABASE_ANON_KEY in Settings → Secrets and enable Google in Supabase Authentication → Providers.'
      );
    }

    const safePath = redirectPath.startsWith('/') ? redirectPath : '/join';
    const redirectTo = `${window.location.origin}${safePath}`;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });

    if (error) {
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
        throw new Error(
          'Google Sign-In is not enabled yet in Supabase. Go to Supabase Dashboard → Authentication → Providers → Google and enable it with your Google Client ID & Secret.'
        );
      }
      throw new Error(error.message || 'Could not start Google Sign-In. Please try again.');
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setAdminRole(null);
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        adminRole,
        loading,
        isConfigured,
        authError,
        clearAuthError,
        refreshProfile,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
