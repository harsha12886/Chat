import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, Loader2, MessageSquarePlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { MessageItem } from './MessageItem';
import { MessageListSkeleton } from '@/components/common/Skeletons';
import { formatDateDivider, isSameDay } from '@/lib/utils';

export function MessageList({ highlightedMessageId }: { highlightedMessageId: string | null }) {
  const { user } = useAuth();
  const {
    activeRoomId,
    activeRoom,
    activeMessagesState,
    loadOlderMessages,
    editMessage,
    deleteMessage,
    sendMessage,
  } = useChat();

  const scrollRef = useRef<HTMLDivElement>(null);
  const prevRoomRef = useRef<string | null>(null);
  const prevCountRef = useRef<number>(0);
  const prevScrollHeightRef = useRef<number>(0);
  const loadingOlderRef = useRef<boolean>(false);

  const [isNearBottom, setIsNearBottom] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    setUnseenCount(0);
    setIsNearBottom(true);
  }, []);

  const handleScroll = useCallback(async () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 120;
    setIsNearBottom(near);
    if (near) {
      setUnseenCount(0);
    }

    if (
      el.scrollTop < 80 &&
      activeRoomId &&
      activeMessagesState.hasMore &&
      !activeMessagesState.loadingMore &&
      !loadingOlderRef.current
    ) {
      loadingOlderRef.current = true;
      prevScrollHeightRef.current = el.scrollHeight;
      await loadOlderMessages(activeRoomId);
      loadingOlderRef.current = false;
    }
  }, [activeRoomId, activeMessagesState.hasMore, activeMessagesState.loadingMore, loadOlderMessages]);

  // Preserve scroll position after prepending older messages
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (prevScrollHeightRef.current > 0 && activeMessagesState.items.length > prevCountRef.current) {
      const delta = el.scrollHeight - prevScrollHeightRef.current;
      if (delta > 0) {
        el.scrollTop += delta;
      }
      prevScrollHeightRef.current = 0;
    }
  }, [activeMessagesState.items.length]);

  // Auto-scroll on room switch or new messages near bottom
  useEffect(() => {
    const el = scrollRef.current;
    const count = activeMessagesState.items.length;

    if (activeRoomId !== prevRoomRef.current && activeMessagesState.loaded) {
      prevRoomRef.current = activeRoomId;
      prevCountRef.current = count;
      setUnseenCount(0);
      if (el) {
        el.scrollTop = el.scrollHeight;
        setIsNearBottom(true);
      }
      return;
    }

    if (count > prevCountRef.current && prevScrollHeightRef.current === 0) {
      const last = activeMessagesState.items[count - 1];
      const mine = last?.senderId === user?.id;
      if (isNearBottom || mine) {
        window.requestAnimationFrame(() => scrollToBottom('smooth'));
      } else {
        setUnseenCount((prev) => prev + (count - prevCountRef.current));
      }
    }
    prevCountRef.current = count;
  }, [activeRoomId, activeMessagesState.items, activeMessagesState.loaded, isNearBottom, scrollToBottom, user?.id]);

  // Scroll highlighted search target into view
  useEffect(() => {
    if (!highlightedMessageId) return;
    const target = document.getElementById(`msg-${highlightedMessageId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedMessageId]);

  if (activeMessagesState.loading && !activeMessagesState.loaded) {
    return (
      <div className="flex-1 overflow-hidden">
        <MessageListSkeleton />
      </div>
    );
  }

  if (activeMessagesState.error) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="glass-panel max-w-sm rounded-2xl border border-rose-500/25 p-6 text-center">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
            Could not load messages
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            {activeMessagesState.error}
          </p>
        </div>
      </div>
    );
  }

  const items = activeMessagesState.items;

  return (
    <div className="relative flex-1 overflow-hidden">
      <div
        ref={scrollRef}
        onScroll={() => void handleScroll()}
        className="h-full overflow-y-auto px-2 py-4 sm:px-4 roomline-scroll"
      >
        {activeMessagesState.loadingMore && (
          <div className="mb-3 flex items-center justify-center gap-2 text-xs text-zinc-500">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading earlier messages…
          </div>
        )}

        {activeMessagesState.hasMore && !activeMessagesState.loadingMore && (
          <div className="mb-3 flex justify-center">
            <button
              type="button"
              onClick={() => {
                if (!activeRoomId || !scrollRef.current) return;
                prevScrollHeightRef.current = scrollRef.current.scrollHeight;
                void loadOlderMessages(activeRoomId);
              }}
              className="rounded-full border border-zinc-900/10 bg-zinc-900/4 px-3 py-1 text-[11px] font-medium text-zinc-600 transition-colors hover:bg-zinc-900/8 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10 cursor-pointer"
            >
              Load older messages
            </button>
          </div>
        )}

        {items.length === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center p-6 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-500/12 text-teal-600 dark:text-teal-300">
              <MessageSquarePlus className="h-6 w-6" />
            </div>
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
              Start the conversation in #{activeRoom?.name ?? 'this room'}
            </h2>
            <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
              Messages appear instantly for everyone in the room and stay saved for later search.
            </p>
          </div>
        ) : (
          <div className="pb-2">
            {items.map((msg, idx) => {
              const prev = items[idx - 1];
              const showDivider = !prev || !isSameDay(prev.createdAt, msg.createdAt);
              const grouped =
                !showDivider &&
                Boolean(prev) &&
                prev!.senderId === msg.senderId &&
                new Date(msg.createdAt).getTime() - new Date(prev!.createdAt).getTime() <
                  5 * 60_000;

              return (
                <div key={msg.clientTempId || msg.id}>
                  {showDivider && (
                    <div className="my-4 flex items-center gap-3 px-2">
                      <div className="h-px flex-1 bg-zinc-900/10 dark:bg-white/10" />
                      <span className="rounded-full border border-zinc-900/8 bg-white/70 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 backdrop-blur-sm dark:border-white/10 dark:bg-zinc-900/60 dark:text-zinc-400">
                        {formatDateDivider(msg.createdAt)}
                      </span>
                      <div className="h-px flex-1 bg-zinc-900/10 dark:bg-white/10" />
                    </div>
                  )}
                  <MessageItem
                    message={msg}
                    isOwn={msg.senderId === user?.id}
                    grouped={grouped}
                    highlighted={highlightedMessageId === msg.id}
                    onEdit={editMessage}
                    onDelete={deleteMessage}
                    onRetry={sendMessage}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Jump to latest pill */}
      <AnimatePresence>
        {!isNearBottom && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            onClick={() => scrollToBottom('smooth')}
            className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-teal-500/35 bg-zinc-900/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg shadow-black/25 backdrop-blur-md transition-transform hover:scale-[1.03] dark:bg-teal-500 dark:text-zinc-950 cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            {unseenCount > 0 ? `${unseenCount} new · Jump to latest` : 'Jump to latest'}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
