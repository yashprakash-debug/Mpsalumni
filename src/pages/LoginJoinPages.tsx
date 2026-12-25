import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, LogOut, ShieldAlert, XCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { upsertOwnProfile } from '../lib/data.ts';
import { ProfileForm } from '../components/ProfileForm.tsx';

interface NavProps {
  onNavigate: (path: string) => void;
}

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
      />
    </svg>
  );
}

function useIsEmbeddedFrame(): boolean {
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    try {
      setEmbedded(window.self !== window.top);
    } catch {
      setEmbedded(true);
    }
  }, []);
  return embedded;
}

export function LoginPage({ onNavigate }: NavProps) {
  const { user, profile, loading, isConfigured, authError, clearAuthError, signInWithGoogle } = useAuth();
  const isEmbedded = useIsEmbeddedFrame();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError || authError;

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-5 sm:px-8 py-20">
        <div className="h-64 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (user) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">You are already signed in</h1>
        <p className="mt-2 text-sm text-[#526072]">Signed in as {user.email}.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() =>
              onNavigate(
                profile
                  ? profile.status === 'APPROVED'
                    ? `/alumni/${profile.id}`
                    : '/status'
                  : '/join'
              )
            }
            className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
          >
            {profile
              ? profile.status === 'APPROVED'
                ? 'Open my profile'
                : 'View application status'
              : 'Complete alumni profile'}
          </button>
        </div>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    clearAuthError();
    setBusy(true);
    try {
      await signInWithGoogle('/status');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to start Google Sign-In.');
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in max-w-lg mx-auto px-5 sm:px-8 py-20">
      <div className="bg-white border border-[#E2E6EC] p-8 sm:p-10">
        <p className="text-xs font-semibold text-[#7D6122]">Member Access</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
          Sign In
        </h1>
        <p className="mt-3 text-sm text-[#526072] leading-relaxed">
          Sign in securely with your Google account—no passwords to remember or separate email
          verification required.
        </p>

        {!isConfigured ? (
          <div className="mt-6 p-4 bg-[#FBF8F1] border border-[#E4D3A7] text-sm text-[#5E4716]">
            Supabase credentials are not configured in this preview yet. Open the{' '}
            <button
              type="button"
              onClick={() => onNavigate('/setup')}
              className="underline font-semibold cursor-pointer"
            >
              Setup Guide
            </button>{' '}
            to connect your project and enable Google Sign-In.
          </div>
        ) : null}

        {isEmbedded ? (
          <div className="mt-5 p-3.5 bg-[#F5F6F8] border border-[#E2E6EC] text-xs text-[#3E4C5E] leading-relaxed">
            Google blocks sign-in inside embedded preview frames. If the redirect does not load
            here, open this app directly in a regular browser tab.
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="mt-5 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]"
          >
            {error}
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={busy}
          className="mt-7 w-full inline-flex items-center justify-center gap-3 py-3.5 px-5 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer disabled:opacity-50"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 bg-white rounded-sm">
            <GoogleMark />
          </span>
          {busy ? 'Redirecting to Google...' : 'Continue with Google'}
        </button>

        <p className="mt-6 text-xs text-[#6B7A8F] leading-relaxed">
          New to the alumni network?{' '}
          <button
            type="button"
            onClick={() => onNavigate('/join')}
            className="font-semibold text-[#0F213B] underline underline-offset-4 hover:text-[#7D6122] cursor-pointer"
          >
            Join with Google
          </button>
        </p>
      </div>
    </div>
  );
}

export function JoinPage({ onNavigate }: NavProps) {
  const {
    user,
    profile,
    loading,
    isConfigured,
    authError,
    clearAuthError,
    signInWithGoogle,
    refreshProfile,
    signOut,
  } = useAuth();
  const isEmbedded = useIsEmbeddedFrame();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const error = localError || authError;

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20">
        <div className="h-64 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  // Already registered -> show clear status screen link (prevents duplicates)
  if (user && profile) {
    return (
      <div className="max-w-2xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
          {profile.status === 'APPROVED'
            ? 'You are already a verified alumnus'
            : 'Your application is already submitted'}
        </h1>
        <p className="mt-3 text-sm text-[#526072]">
          Signed in as {user.email}. Each Google account is linked to one alumni profile to prevent
          duplicate entries.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate(profile.status === 'APPROVED' ? '/edit-profile' : '/status')}
            className="px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
          >
            {profile.status === 'APPROVED' ? 'Edit my profile' : 'View application status'}
          </button>
        </div>
      </div>
    );
  }

  // Step 1: Sign in with Google first
  if (!user) {
    const handleGoogleStart = async () => {
      setLocalError(null);
      clearAuthError();
      setBusy(true);
      try {
        await signInWithGoogle('/join');
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to start Google Sign-In.');
        setBusy(false);
      }
    };

    return (
      <div className="animate-fade-in max-w-xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <div className="bg-white border border-[#E2E6EC] p-8 sm:p-10">
          <p className="text-xs font-semibold text-[#7D6122]">Join the Alumni Register</p>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
            Join in Two Quick Steps
          </h1>
          <p className="mt-3 text-sm text-[#526072] leading-relaxed">
            No passwords or manual email verification needed. Just verify once with Google and fill
            in 5 quick school details.
          </p>

          <ol className="mt-6 pt-6 border-t border-[#E2E6EC] space-y-3 text-sm text-[#2E3C4F]">
            <li className="flex gap-3">
              <span className="font-serif font-semibold text-[#7D6122] tabular-nums">01</span>
              <span>Sign in with your Google account.</span>
            </li>
            <li className="flex gap-3">
              <span className="font-serif font-semibold text-[#7D6122] tabular-nums">02</span>
              <span>Confirm your name, passing year, class, city, and submit for approval.</span>
            </li>
          </ol>

          {!isConfigured ? (
            <div className="mt-6 p-4 bg-[#FBF8F1] border border-[#E4D3A7] text-sm text-[#5E4716]">
              Supabase credentials are not configured yet. Open the{' '}
              <button
                type="button"
                onClick={() => onNavigate('/setup')}
                className="underline font-semibold cursor-pointer"
              >
                Setup Guide
              </button>{' '}
              to connect your database and enable Google Sign-In.
            </div>
          ) : null}

          {isEmbedded ? (
            <div className="mt-5 p-3.5 bg-[#F5F6F8] border border-[#E2E6EC] text-xs text-[#3E4C5E] leading-relaxed">
              Google blocks sign-in inside embedded preview frames. If the redirect does not load
              here, open this app directly in a regular browser tab.
            </div>
          ) : null}

          {error ? (
            <div
              role="alert"
              className="mt-5 px-4 py-3 text-sm text-[#8B1E1E] bg-[#FDF2F2] border border-[#EBC7C7]"
            >
              {error}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleGoogleStart}
            disabled={busy}
            className="mt-7 w-full inline-flex items-center justify-center gap-3 py-3.5 px-5 text-sm font-semibold bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors cursor-pointer disabled:opacity-50"
          >
            <span className="inline-flex items-center justify-center w-6 h-6 bg-white rounded-sm">
              <GoogleMark />
            </span>
            {busy ? 'Redirecting to Google...' : 'Continue with Google'}
          </button>

          <p className="mt-5 text-xs text-[#6B7A8F] leading-relaxed">
            Already submitted your details?{' '}
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="font-semibold text-[#0F213B] underline underline-offset-4 hover:text-[#7D6122] cursor-pointer"
            >
              Sign in to check your status
            </button>
          </p>
        </div>
      </div>
    );
  }

  // Step 2: Signed in with Google, profile not created yet -> fast 5-field form
  const googleName =
    (user.user_metadata?.full_name as string) ||
    (user.user_metadata?.name as string) ||
    '';
  const googleAvatar =
    (user.user_metadata?.avatar_url as string) ||
    (user.user_metadata?.picture as string) ||
    null;

  return (
    <div className="animate-fade-in max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[#7D6122]">Step 2 of 2</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#0F213B]">
            Complete Your Profile
          </h1>
          <p className="mt-2 text-sm text-[#526072]">
            Signed in as <strong className="text-[#0F213B]">{user.email}</strong>. Your email is
            never shown publicly.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            onNavigate('/join');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526072] hover:text-[#8B1E1E] cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Use another account
        </button>
      </div>

      <div className="bg-white border border-[#E2E6EC] p-6 sm:p-10">
        <ProfileForm
          userId={user.id}
          defaultName={googleName}
          defaultAvatar={googleAvatar}
          compactOptionalDefault
          submitLabel="Submit for Approval"
          onSubmit={async (data, avatarUrl) => {
            await upsertOwnProfile(user.id, data, avatarUrl, true);
            await refreshProfile();
            onNavigate('/status');
          }}
        />
      </div>
    </div>
  );
}

export function StatusPage({ onNavigate }: NavProps) {
  const { user, profile, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-5 sm:px-8 py-20">
        <div className="h-48 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">Sign in to check your status</h1>
        <p className="mt-2 text-sm text-[#526072]">
          Sign in with the Google account you used during registration.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="mt-6 px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">One quick step left</h1>
        <p className="mt-2 text-sm text-[#526072]">
          You are signed in as {user.email}. Finish filling in your 5 school details to submit your
          application.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/join')}
          className="mt-6 px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          Complete profile now
        </button>
      </div>
    );
  }

  const stateMeta = {
    PENDING: {
      icon: Clock,
      color: 'text-[#7D6122]',
      bg: 'bg-[#FBF8F1] border-[#E4D3A7]',
      label: 'Pending Approval',
      body: 'Thank you for registering. The administrator will review your school details shortly. While pending, member-only features such as connections and messaging remain locked.',
    },
    APPROVED: {
      icon: CheckCircle2,
      color: 'text-[#1E4620]',
      bg: 'bg-[#F2F8F3] border-[#C6DFC8]',
      label: 'Approved Alumnus',
      body: 'Your membership is active. You appear in the public directory and can connect with and privately message other approved alumni.',
    },
    REJECTED: {
      icon: XCircle,
      color: 'text-[#8B1E1E]',
      bg: 'bg-[#FDF2F2] border-[#EBC7C7]',
      label: 'Not Approved',
      body: 'Your application could not be verified. You may update your details or reach out via the Contact page.',
    },
    DEACTIVATED: {
      icon: ShieldAlert,
      color: 'text-[#8B1E1E]',
      bg: 'bg-[#FDF2F2] border-[#EBC7C7]',
      label: 'Account Deactivated',
      body: 'This profile has been deactivated by an administrator and is hidden from the alumni directory.',
    },
  }[profile.status];

  const Icon = stateMeta.icon;

  return (
    <div className="animate-fade-in max-w-2xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
      <div className="bg-white border border-[#E2E6EC] p-8 sm:p-10">
        <div className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold border ${stateMeta.bg} ${stateMeta.color}`}>
          <Icon className="w-4 h-4" />
          {stateMeta.label}
        </div>

        <h1 className="mt-5 font-serif text-3xl sm:text-4xl font-semibold text-[#0F213B]">
          {profile.full_name}
        </h1>
        <p className="mt-1 text-sm text-[#526072] tabular-nums">
          Batch of {profile.passing_year}
          <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
          {profile.class_name}
          <span className="mx-1.5 text-[#CBD3DE]" aria-hidden="true">·</span>
          {profile.current_city}, {profile.country}
        </p>

        <p className="mt-5 text-sm text-[#2E3C4F] leading-relaxed">{stateMeta.body}</p>

        {profile.rejection_reason ? (
          <div className="mt-5 p-4 bg-[#F5F6F8] border border-[#E2E6EC] text-sm text-[#3E4C5E]">
            <span className="font-semibold text-[#0F213B]">Admin note: </span>
            {profile.rejection_reason}
          </div>
        ) : null}

        <div className="mt-8 pt-6 border-t border-[#E2E6EC] flex flex-wrap items-center gap-3">
          {profile.status === 'APPROVED' ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate(`/alumni/${profile.id}`)}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F213B] text-white cursor-pointer"
              >
                View public profile
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/messages')}
                className="px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] cursor-pointer"
              >
                Open messages
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => onNavigate('/edit-profile')}
            className="px-5 py-2.5 text-xs font-semibold border border-[#CBD3DE] text-[#0F213B] cursor-pointer"
          >
            Update details
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-[#526072] hover:text-[#8B1E1E] cursor-pointer ml-auto"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditProfilePage({ onNavigate }: NavProps) {
  const { user, profile, loading, refreshProfile, signOut } = useAuth();
  const [savedNotice, setSavedNotice] = useState(false);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-5 sm:px-8 py-20">
        <div className="h-64 bg-[#F5F6F8] border border-[#E2E6EC] animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#0F213B]">Sign in required</h1>
        <button
          type="button"
          onClick={() => onNavigate('/login')}
          className="mt-6 px-6 py-3 text-sm font-semibold bg-[#0F213B] text-white cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (!profile) {
    return <JoinPage onNavigate={onNavigate} />;
  }

  return (
    <div className="animate-fade-in max-w-3xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-semibold text-[#7D6122]">Account Settings</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-[#0F213B]">Edit Profile</h1>
          <p className="mt-1 text-xs text-[#526072]">
            Signed in as {user.email} · Status: {profile.status}
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#526072] hover:text-[#8B1E1E] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>

      {savedNotice ? (
        <div className="mb-6 px-4 py-3 text-sm text-[#1E4620] bg-[#F2F8F3] border border-[#C6DFC8]">
          Your alumni profile has been updated.
        </div>
      ) : null}

      <div className="bg-white border border-[#E2E6EC] p-6 sm:p-10">
        <ProfileForm
          userId={user.id}
          initialProfile={profile}
          submitLabel="Save Profile Changes"
          onSubmit={async (data, avatarUrl) => {
            setSavedNotice(false);
            await upsertOwnProfile(user.id, data, avatarUrl, false);
            await refreshProfile();
            setSavedNotice(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </div>
    </div>
  );
}
