import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Search, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useChat } from '@/context/ChatContext';
import { formatMessageTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { ChatMessage } from '@/types';

interface SearchDrawerProps {
  open: boolean;
  onClose: () => void;
  onJumpToMessage: (messageId: string) => void;
}

export function SearchDrawer({ open, onClose, onJumpToMessage }: SearchDrawerProps) {
  const { activeRoomId, activeRoom } = useChat();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !activeRoomId) return;
    const trimmed = query.trim();
    if (!trimmed) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      api.messages
        .search(activeRoomId, trimmed)
        .then((res) => {
          if (!cancelled) setResults(res.messages);
        })
        .catch(() => {
          if (!cancelled) setResults([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 240);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, activeRoomId, query]);

  const visibleResults = query.trim() ? results : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden border-b border-zinc-900/10 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900/75"
        >
          <div className="p-3 sm:px-5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  autoFocus
                  placeholder={`Search messages in #${activeRoom?.name ?? 'room'}…`}
                  aria-label="Search room messages"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-900/12 bg-white/80 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500/50 focus:outline-none focus:ring-2 focus:ring-teal-500/25 dark:border-white/12 dark:bg-white/5 dark:text-zinc-100"
                />
              </div>
              <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close search">
                <X className="h-4 w-4" />
              </Button>
            </div>

            {query.trim() && (
              <div className="mt-2.5 max-h-52 overflow-y-auto roomline-scroll">
                {loading ? (
                  <div className="flex items-center gap-2 py-3 text-xs text-zinc-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Searching…
                  </div>
                ) : visibleResults.length === 0 ? (
                  <p className="py-3 text-xs text-zinc-500 dark:text-zinc-400">
                    No matching messages found.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {visibleResults.map((msg) => (
                      <li key={msg.id}>
                        <button
                          type="button"
                          onClick={() => onJumpToMessage(msg.id)}
                          className="w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-zinc-900/6 dark:hover:bg-white/8 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                              {msg.sender.displayName}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-400">
                              {formatMessageTime(msg.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-zinc-600 dark:text-zinc-400">
                            {msg.content}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
