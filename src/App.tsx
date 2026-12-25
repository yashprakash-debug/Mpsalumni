import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { DirectoryPage } from './pages/DirectoryPage.tsx';
import { ProfileDetailPage } from './pages/ProfileDetailPage.tsx';
import { EditProfilePage, JoinPage, LoginPage, StatusPage } from './pages/LoginJoinPages.tsx';
import { ConnectionsPage } from './pages/ConnectionsPage.tsx';
import { MessagesPage } from './pages/MessagesPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { ContactPage, PrivacyPage } from './pages/PrivacyContactPages.tsx';
import { SetupGuidePage } from './pages/SetupGuidePage.tsx';
import type { AppRoute } from './types/alumni.ts';

function parseRoute(pathname: string): AppRoute {
  const clean = pathname.split('?')[0].replace(/\/+$/, '') || '/';
  if (clean === '/') return { name: 'home' };
  if (clean === '/about') return { name: 'about' };
  if (clean === '/directory') return { name: 'directory' };
  if (clean.startsWith('/alumni/')) {
    const id = decodeURIComponent(clean.slice('/alumni/'.length));
    if (id) return { name: 'profile', id };
  }
  if (clean === '/join') return { name: 'join' };
  if (clean === '/status') return { name: 'status' };
  if (clean === '/login') return { name: 'login' };
  if (clean === '/connections') return { name: 'connections' };
  if (clean === '/messages') return { name: 'messages' };
  if (clean.startsWith('/messages/')) {
    const peerId = decodeURIComponent(clean.slice('/messages/'.length));
    if (peerId) return { name: 'messages', peerId };
  }
  if (clean === '/edit-profile') return { name: 'edit-profile' };
  if (clean === '/admin') return { name: 'admin' };
  if (clean === '/privacy') return { name: 'privacy' };
  if (clean === '/contact') return { name: 'contact' };
  if (clean === '/setup') return { name: 'setup' };
  return { name: 'home' };
}

function AppRouter() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(parseRoute(path));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  let page;
  switch (route.name) {
    case 'home':
      page = <HomePage onNavigate={navigate} />;
      break;
    case 'about':
      page = <AboutPage onNavigate={navigate} />;
      break;
    case 'directory':
      page = <DirectoryPage onNavigate={navigate} />;
      break;
    case 'profile':
      page = <ProfileDetailPage profileId={route.id} onNavigate={navigate} />;
      break;
    case 'join':
      page = <JoinPage onNavigate={navigate} />;
      break;
    case 'status':
      page = <StatusPage onNavigate={navigate} />;
      break;
    case 'login':
      page = <LoginPage onNavigate={navigate} />;
      break;
    case 'connections':
      page = <ConnectionsPage onNavigate={navigate} />;
      break;
    case 'messages':
      page = <MessagesPage peerId={route.peerId} onNavigate={navigate} />;
      break;
    case 'edit-profile':
      page = <EditProfilePage onNavigate={navigate} />;
      break;
    case 'admin':
      page = <AdminDashboardPage onNavigate={navigate} />;
      break;
    case 'privacy':
      page = <PrivacyPage />;
      break;
    case 'contact':
      page = <ContactPage onNavigate={navigate} />;
      break;
    case 'setup':
      page = <SetupGuidePage />;
      break;
    default:
      page = <HomePage onNavigate={navigate} />;
  }

  return (
    <Layout route={route} onNavigate={navigate}>
      {page}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
