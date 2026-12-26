import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Lock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AmbientCanvas } from './AmbientCanvas';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BlurFade, SpotlightPanel } from '@/components/ui/effects';
import { BorderBeam } from '@/components/ui/border-beam';

const HIGHLIGHTS = [
  {
    icon: Zap,
    title: 'Instant delivery',
    desc: 'Optimistic rendering paired with low-latency WebSocket sync.',
  },
  {
    icon: Users,
    title: 'Public & invite rooms',
    desc: 'Discover open spaces or gate sensitive threads with invite codes.',
  },
  {
    icon: Search,
    title: 'Fast history search',
    desc: 'Indexed pagination and room-scoped search keep context close.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified access',
    desc: 'JWT-authenticated sockets, hashed credentials, and sanitized input.',
  },
];

export function AuthView() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        displayName: displayName.trim() || undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ambient-backdrop relative flex h-full w-full flex-col overflow-y-auto roomline-scroll">
      <AmbientCanvas />

      <header className="relative z-10 flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white shadow-md shadow-teal-500/20">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
            Roomline
          </span>
        </div>
        <ThemeToggle />
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-5 pb-10 pt-2 sm:px-8">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          {/* Left hero story */}
          <div className="hidden space-y-8 lg:col-span-6 lg:block">
            <BlurFade delay={0.04}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/25 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-700 dark:text-teal-300">
                <Sparkles className="h-3.5 w-3.5" />
                Real-time rooms, thoughtfully composed
              </span>
            </BlurFade>

            <BlurFade delay={0.1}>
              <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-zinc-900 xl:text-5xl dark:text-white">
                Focused conversations without the noise.
              </h1>
            </BlurFade>

            <BlurFade delay={0.16}>
              <p className="max-w-lg text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                Roomline brings live presence, instant messaging, searchable history, and
                invite-gated rooms into a fast, adaptive workspace across desktop and mobile.
              </p>
            </BlurFade>

            <div className="grid grid-cols-2 gap-3.5">
              {HIGHLIGHTS.map((item, idx) => (
                <BlurFade key={item.title} delay={0.22 + idx * 0.05}>
                  <div className="glass-panel h-full rounded-2xl border p-4 transition-colors hover:border-teal-500/35">
                    <item.icon className="mb-2.5 h-4 w-4 text-teal-600 dark:text-teal-400" />
                    <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {item.desc}
                    </p>
                  </div>
                </BlurFade>
              ))}
            </div>
          </div>

          {/* Right auth card */}
          <div className="mx-auto w-full max-w-md lg:col-span-6 lg:ml-auto lg:mr-0">
            <BlurFade delay={0.08}>
              <SpotlightPanel
                className="p-6 sm:p-8"
                overlay={
                  <BorderBeam
                    size={190}
                    duration={9}
                    borderWidth={1.5}
                    colorFrom="#14b8a6"
                    colorTo="#6366f1"
                  />
                }
              >

                <div className="mb-6 space-y-1.5 text-center sm:text-left">
                  <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-600 dark:text-teal-400 lg:hidden">
                    <Lock className="h-3 w-3" />
                    Encrypted real-time rooms
                  </div>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
                    {mode === 'login' ? 'Welcome back' : 'Create your account'}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    {mode === 'login'
                      ? 'Sign in to rejoin your rooms and live threads.'
                      : 'Pick a username and start chatting in seconds.'}
                  </p>
                </div>

                <Tabs
                  value={mode}
                  onValueChange={(v) => {
                    setMode(v as 'login' | 'register');
                    setError(null);
                  }}
                >
                  <TabsList>
                    <TabsTrigger value="login">Sign in</TabsTrigger>
                    <TabsTrigger value="register">Create account</TabsTrigger>
                  </TabsList>

                  {error && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      role="alert"
                      className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                    >
                      {error}
                    </motion.div>
                  )}

                  <TabsContent value="login">
                    <form onSubmit={handleLogin} className="space-y-4 pt-2">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-identifier"
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Email or username
                        </label>
                        <Input
                          id="login-identifier"
                          name="identifier"
                          autoComplete="username"
                          placeholder="you@example.com or alex"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="login-password"
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Password
                        </label>
                        <Input
                          id="login-password"
                          name="password"
                          type="password"
                          autoComplete="current-password"
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full"
                        size="lg"
                        disabled={submitting}
                      >
                        {submitting ? 'Signing in…' : 'Sign in'}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </form>
                  </TabsContent>

                  <TabsContent value="register">
                    <form onSubmit={handleRegister} className="space-y-3.5 pt-2">
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="reg-username"
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            Username
                          </label>
                          <Input
                            id="reg-username"
                            name="username"
                            autoComplete="username"
                            placeholder="elena_b"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            minLength={3}
                            maxLength={28}
                            required
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label
                            htmlFor="reg-display"
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            Display name
                          </label>
                          <Input
                            id="reg-display"
                            name="displayName"
                            placeholder="Elena Brooks"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            maxLength={50}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="reg-email"
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Email address
                        </label>
                        <Input
                          id="reg-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          placeholder="elena@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="reg-password"
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Password
                        </label>
                        <Input
                          id="reg-password"
                          name="password"
                          type="password"
                          autoComplete="new-password"
                          placeholder="At least 8 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={8}
                          required
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full"
                        size="lg"
                        disabled={submitting}
                      >
                        {submitting ? 'Creating account…' : 'Create account'}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </SpotlightPanel>
            </BlurFade>
          </div>
        </div>
      </main>
    </div>
  );
}
