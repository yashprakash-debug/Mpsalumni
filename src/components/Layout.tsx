import { useState, type ReactNode } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { AppRoute } from '../types/alumni.ts';

interface LayoutProps {
  route: AppRoute;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

export function Layout({ route, onNavigate, children }: LayoutProps) {
  const { user, profile, adminRole } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isApproved = profile?.status === 'APPROVED';

  const navItems: Array<{ label: string; path: string; match: AppRoute['name'] }> = [
    { label: 'Directory', path: '/directory', match: 'directory' },
    { label: 'About', path: '/about', match: 'about' },
    ...(isApproved
      ? [
          { label: 'Connections', path: '/connections', match: 'connections' as const },
          { label: 'Messages', path: '/messages', match: 'messages' as const },
        ]
      : [{ label: 'Contact', path: '/contact', match: 'contact' as const }]),
    ...(adminRole
      ? [{ label: 'Admin', path: '/admin', match: 'admin' as const }]
      : !isApproved
        ? [{ label: 'Privacy', path: '/privacy', match: 'privacy' as const }]
        : [{ label: 'Contact', path: '/contact', match: 'contact' as const }]),
  ];

  // Keep desktop nav strictly concise (max 5 items)
  const visibleNav = navItems.slice(0, 5);

  const go = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  let primaryLabel = 'Join Network';
  let primaryPath = '/join';
  if (user && !profile) {
    primaryLabel = 'Complete Profile';
    primaryPath = '/join';
  } else if (user && profile?.status === 'PENDING') {
    primaryLabel = 'Application Status';
    primaryPath = '/status';
  } else if (user && profile?.status === 'REJECTED') {
    primaryLabel = 'Application Status';
    primaryPath = '/status';
  } else if (user && isApproved) {
    primaryLabel = 'My Profile';
    primaryPath = `/alumni/${profile.id}`;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#122033]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E6EC]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line typographic wordmark */}
          <button
            type="button"
            onClick={() => go('/')}
            className="font-serif text-xl sm:text-[22px] font-semibold tracking-tight text-[#0F213B] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#7D6122] transition-colors"
          >
            Mother&apos;s Public School
          </button>

          {/* Zone 2: 4-5 clean single-line text nav links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {visibleNav.map((item) => {
              const active = route.name === item.match;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer underline-offset-8 ${
                    active
                      ? 'text-[#0F213B] underline decoration-[#B08D3E] decoration-2'
                      : 'text-[#526072] hover:text-[#0F213B] hover:underline decoration-[#CBD3DE]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => go(primaryPath)}
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold tracking-wide bg-[#0F213B] text-white hover:bg-[#162D4C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryLabel}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 text-[#0F213B] hover:bg-[#F4F6F9] transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen ? (
          <div className="md:hidden border-t border-[#E2E6EC] bg-white px-5 py-4 flex flex-col gap-1">
            <button
              type="button"
              onClick={() => go('/')}
              className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => go('/directory')}
              className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
            >
              Alumni Directory
            </button>
            <button
              type="button"
              onClick={() => go('/about')}
              className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
            >
              About the Network
            </button>
            {isApproved ? (
              <>
                <button
                  type="button"
                  onClick={() => go('/connections')}
                  className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
                >
                  My Connections
                </button>
                <button
                  type="button"
                  onClick={() => go('/messages')}
                  className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
                >
                  Messages
                </button>
                <button
                  type="button"
                  onClick={() => go('/edit-profile')}
                  className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
                >
                  Edit Profile
                </button>
              </>
            ) : null}
            {adminRole ? (
              <button
                type="button"
                onClick={() => go('/admin')}
                className="text-left py-3 text-sm font-medium text-[#7D6122] border-b border-[#F1F3F7]"
              >
                Admin Dashboard
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => go('/contact')}
              className="text-left py-3 text-sm font-medium text-[#0F213B] border-b border-[#F1F3F7]"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => go('/privacy')}
              className="text-left py-3 text-sm font-medium text-[#526072] border-b border-[#F1F3F7]"
            >
              Privacy Policy
            </button>
            <div className="pt-3">
              <button
                type="button"
                onClick={() => go(primaryPath)}
                className="w-full py-3 text-sm font-semibold bg-[#0F213B] text-white"
              >
                {primaryLabel}
              </button>
            </div>
          </div>
        ) : null}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Institutional Footer */}
      <footer className="bg-[#0F213B] text-[#E4E9F0] border-t border-[#1C3558]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
            <div className="md:col-span-5">
              <h2 className="font-serif text-2xl font-semibold text-white">
                Mother&apos;s Public School Alumni Network
              </h2>
              <p className="mt-2 text-sm text-[#C8A961] tracking-wide">
                One School. Every Generation. Connected Forever.
              </p>
              <p className="mt-4 text-sm text-[#B8C4D4] leading-relaxed max-w-md">
                Badaun Road, Maheshpura Crossing, Bareilly, Uttar Pradesh, India.
              </p>
              <p className="mt-3 text-xs text-[#91A1B7] leading-relaxed max-w-md">
                This portal is an independent alumni networking initiative created by former students
                to connect graduating batches across generations. It is not an officially affiliated
                school website.
              </p>
            </div>

            <div className="md:col-span-2">
              <h3 className="font-sans text-xs font-semibold tracking-wider uppercase text-[#C8A961]">
                Explore
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button type="button" onClick={() => go('/')} className="hover:text-white cursor-pointer">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/directory')} className="hover:text-white cursor-pointer">
                    Alumni Directory
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/about')} className="hover:text-white cursor-pointer">
                    About the Network
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/contact')} className="hover:text-white cursor-pointer">
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <h3 className="font-sans text-xs font-semibold tracking-wider uppercase text-[#C8A961]">
                Members
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button type="button" onClick={() => go('/join')} className="hover:text-white cursor-pointer">
                    Join Network
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/login')} className="hover:text-white cursor-pointer">
                    Sign In
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/status')} className="hover:text-white cursor-pointer">
                    Application Status
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/connections')} className="hover:text-white cursor-pointer">
                    My Connections
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <h3 className="font-sans text-xs font-semibold tracking-wider uppercase text-[#C8A961]">
                Governance
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                <li>
                  <button type="button" onClick={() => go('/privacy')} className="hover:text-white cursor-pointer">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/admin')} className="hover:text-white cursor-pointer">
                    Admin Console
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/setup')} className="hover:text-white cursor-pointer">
                    Deployment &amp; Setup Guide
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#91A1B7]">
            <p>© {new Date().getFullYear()} Mother&apos;s Public School Alumni Network, Bareilly.</p>
            <p>Independent community initiative · Privacy-first &amp; moderated</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
