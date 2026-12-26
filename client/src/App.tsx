import { MessageSquareText } from 'lucide-react';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ChatProvider } from '@/context/ChatContext';
import { AuthView } from '@/components/auth/AuthView';
import { AppShell } from '@/components/layout/AppShell';

function RootRouter() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="ambient-backdrop flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white shadow-lg shadow-teal-500/25 animate-pulse">
            <MessageSquareText className="h-6 w-6" />
          </div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Loading Roomline…
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <ChatProvider>
      <AppShell />
    </ChatProvider>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <RootRouter />
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
