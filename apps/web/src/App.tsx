import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { useAuthStore } from './stores/authStore';
import { useAppStore } from './stores/appStore';
import { useSettingsStore } from './stores/settingsStore';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { SetupScreen } from './screens/SetupScreen';
import { MeetingScreen } from './screens/MeetingScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { LandingPage } from './screens/LandingPage';
import { TermsPage } from './screens/TermsPage';
import { PrivacyPage } from './screens/PrivacyPage';
import { AuthPanel } from './components/auth/AuthPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useConversations, usePools } from './hooks/useApiQueries';

function CurrentScreen() {
  const screen = useAppStore((s) => s.currentScreen);

  switch (screen) {
    case 'welcome':
      return <WelcomeScreen />;
    case 'setup':
      return <SetupScreen />;
    case 'meeting':
      return <MeetingScreen />;
    case 'history':
      return <HistoryScreen />;
    case 'settings':
      return <SettingsScreen />;
    default:
      return <WelcomeScreen />;
  }
}

function ErrorBanner() {
  const error = useAppStore((s) => s.error);
  const clearError = useAppStore((s) => s.clearError);

  if (!error) return null;

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-red/15 border-b border-red/30 text-red text-sm">
      <span>{error}</span>
      <button
        onClick={clearError}
        className="ml-3 px-2 py-0.5 rounded text-xs hover:bg-red/20 transition-colors"
      >
        Dismiss
      </button>
    </div>
  );
}

function AuthenticatedApp() {
  const { setError } = useAppStore();
  const { data: convData, error: convError } = useConversations();
  const { data: poolData, error: poolsError } = usePools();
  const conversations = convData?.items ?? [];
  const pools = poolData?.items ?? [];

  useEffect(() => {
    if (convError || poolsError) {
      setError('Không thể tải dữ liệu server');
    }
  }, [convError, poolsError, setError]);

  // Sync settings from server on mount
  useEffect(() => {
    useSettingsStore.getState().syncFromServer();
  }, []);

  return (
    <div className="flex w-full h-screen overflow-hidden bg-bg text-text">
      <Sidebar
        meetings={pools.map((p) => ({
          _id: p._id,
          title: p.title,
          status: p.status,
          agents: p.agents || [],
          duration: p.duration,
          updatedAt: p.updatedAt,
        }))}
        conversations={conversations.map((c) => ({
          _id: c._id,
          title: c.title,
          sub: c.sub || '',
          meetings: pools
            .filter((p) => p.conversationId === c._id)
            .map((p) => ({
              _id: p._id,
              title: p.title,
              status: p.status,
              agents: p.agents || [],
            })),
        }))}
      />
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <ErrorBanner />
        <ErrorBoundary>
          <CurrentScreen />
        </ErrorBoundary>
      </main>
    </div>
  );
}

export default function App() {
  const { status, config, bootstrapSession } = useAuthStore();
  const { setScreen, navigateToMeeting, navigateToSetup } = useAppStore();
  const [staticPage, setStaticPage] = useState<'terms' | 'privacy' | null>(null);

  // Bootstrap on mount
  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  // Route resolution after bootstrap
  useEffect(() => {
    if (status === 'booting') return;

    function handlePath(path: string) {
      // Static pages (public, no auth required)
      if (path === '/terms') { setStaticPage('terms'); return; }
      if (path === '/privacy') { setStaticPage('privacy'); return; }
      setStaticPage(null);

      // New /app/* routes
      const appMeetingMatch = path.match(/^\/app\/meeting\/([a-f0-9]+)$/);
      const appChatMatch = path.match(/^\/app\/chat\/([a-f0-9]+)$/);
      // Legacy redirects
      const legacyMeetingMatch = path.match(/^\/meeting\/([a-f0-9]+)$/);
      const legacyChatMatch = path.match(/^\/chat\/([a-f0-9]+)$/);

      if (appMeetingMatch || legacyMeetingMatch) {
        const id = (appMeetingMatch || legacyMeetingMatch)![1];
        if (status === 'authenticated') {
          navigateToMeeting(id);
        } else {
          useAppStore.getState().setPendingReturnTo(`/app/meeting/${id}`);
          useAuthStore.getState().openAuthPrompt();
        }
      } else if (appChatMatch || legacyChatMatch) {
        const id = (appChatMatch || legacyChatMatch)![1];
        if (status === 'authenticated') {
          navigateToSetup(id);
        } else {
          useAppStore.getState().setPendingReturnTo(`/app/chat/${id}`);
          useAuthStore.getState().openAuthPrompt();
        }
      } else if (path === '/app/chat/new' || path === '/chat/new') {
        if (status === 'authenticated') {
          navigateToSetup();
        } else {
          useAppStore.getState().setPendingReturnTo('/app/chat/new');
          useAuthStore.getState().openAuthPrompt();
        }
      } else if (path.startsWith('/app')) {
        if (status === 'authenticated') {
          setScreen('welcome');
        } else {
          useAppStore.getState().setPendingReturnTo(path);
          useAuthStore.getState().openAuthPrompt();
        }
      } else {
        if (status === 'authenticated') {
          setScreen('welcome');
        }
        // anonymous at / — show landing (default)
      }
    }

    handlePath(window.location.pathname);

    const onPopState = () => handlePath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Loading state
  if (status === 'booting') {
    return (
      <div className="flex items-center justify-center w-full h-screen bg-bg">
        <motion.div
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="flex flex-col items-center gap-3"
        >
          <span className="text-4xl">🧠</span>
          <span className="font-['DM_Serif_Display',serif] text-xl text-text">MindPool</span>
        </motion.div>
      </div>
    );
  }

  // Static pages (public)
  if (staticPage === 'terms') return <TermsPage />;
  if (staticPage === 'privacy') return <PrivacyPage />;

  const googleClientId = config?.googleClientId || '';

  return (
    <GoogleOAuthProvider clientId={googleClientId}>
      <AnimatePresence mode="wait">
        {status === 'anonymous' ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
            className="w-full h-screen overflow-y-auto"
          >
            <LandingPage />
            <AuthPanel />
          </motion.div>
        ) : (
          <motion.div
            key="app"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
            className="w-full h-screen"
          >
            <AuthenticatedApp />
          </motion.div>
        )}
      </AnimatePresence>
    </GoogleOAuthProvider>
  );
}
