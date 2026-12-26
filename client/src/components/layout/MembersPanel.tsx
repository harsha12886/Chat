import { useState } from 'react';
import { Check, Copy, LogOut, RefreshCw, Shield, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/common/ThemeToggle';

export function MembersPanel({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const { activeRoom, activeMembers, membersLoading, leaveRoom, regenerateInviteCode } =
    useChat();
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [leaving, setLeaving] = useState(false);

  if (!activeRoom) return null;

  const onlineMembers = activeMembers.filter((m) => m.online);
  const offlineMembers = activeMembers.filter((m) => !m.online);

  const handleCopy = async () => {
    if (!activeRoom.inviteCode) return;
    try {
      await navigator.clipboard.writeText(activeRoom.inviteCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      await regenerateInviteCode(activeRoom.id);
    } finally {
      setRegenerating(false);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await leaveRoom(activeRoom.id);
      onClose();
    } finally {
      setLeaving(false);
    }
  };

  return (
    <aside
      aria-label="Room details and members"
      className="glass-panel flex h-full w-full flex-col border-l"
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-900/8 px-4 dark:border-white/8">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">Members</h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {onlineMembers.length} online · {activeMembers.length} total
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onClose}
          aria-label="Close members panel"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 roomline-scroll">
        {/* Mobile theme switcher */}
        <div className="flex items-center justify-between sm:hidden">
          <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Theme</span>
          <ThemeToggle />
        </div>

        {/* Private invite code panel */}
        {activeRoom.visibility === 'private' && activeRoom.inviteCode && (
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/8 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Invite code
              </span>
              {activeRoom.isOwner && (
                <button
                  type="button"
                  onClick={() => void handleRegenerate()}
                  disabled={regenerating}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-300 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${regenerating ? 'animate-spin' : ''}`} />
                  Reset
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg border border-indigo-500/20 bg-white/70 px-2.5 py-1.5 text-center font-mono text-xs font-semibold tracking-widest text-zinc-900 dark:bg-zinc-950/60 dark:text-indigo-200">
                {activeRoom.inviteCode}
              </code>
              <Button
                variant="secondary"
                size="icon-sm"
                onClick={() => void handleCopy()}
                aria-label="Copy invite code"
                title="Copy invite code"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>
        )}

        {membersLoading && activeMembers.length === 0 ? (
          <div className="space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="skeleton-shimmer h-8 w-8 rounded-full" />
                <div className="skeleton-shimmer h-3 w-28 rounded-full" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {onlineMembers.length > 0 && (
              <section>
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Online — {onlineMembers.length}
                </h3>
                <ul className="space-y-1.5">
                  {onlineMembers.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-zinc-900/4 dark:hover:bg-white/5"
                    >
                      <Avatar
                        name={member.displayName}
                        color={member.avatarColor}
                        url={member.avatarUrl}
                        size="sm"
                        online
                        showStatus
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {member.displayName}
                            {member.id === user?.id && ' (you)'}
                          </span>
                          {member.role === 'owner' && (
                            <span title="Room owner" aria-label="Room owner">
                              <Shield className="h-3 w-3 shrink-0 text-teal-500" />
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          @{member.username}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {offlineMembers.length > 0 && (
              <section>
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Offline — {offlineMembers.length}
                </h3>
                <ul className="space-y-1.5 opacity-80">
                  {offlineMembers.map((member) => (
                    <li
                      key={member.id}
                      className="flex items-center gap-2.5 rounded-xl px-2 py-1.5"
                    >
                      <Avatar
                        name={member.displayName}
                        color={member.avatarColor}
                        url={member.avatarUrl}
                        size="sm"
                        online={false}
                        showStatus
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-medium text-zinc-700 dark:text-zinc-300">
                            {member.displayName}
                          </span>
                          {member.role === 'owner' && (
                            <span title="Room owner" aria-label="Room owner">
                              <Shield className="h-3 w-3 shrink-0 text-teal-500/70" />
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                          @{member.username}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>

      <div className="border-t border-zinc-900/8 p-3 dark:border-white/8">
        <Button
          variant="outline"
          size="sm"
          disabled={leaving}
          onClick={() => void handleLeave()}
          className="w-full justify-center text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/12"
        >
          <LogOut className="h-3.5 w-3.5" />
          {leaving ? 'Leaving…' : 'Leave room'}
        </Button>
      </div>
    </aside>
  );
}
