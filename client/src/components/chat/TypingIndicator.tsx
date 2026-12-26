import { AnimatePresence, motion } from 'framer-motion';
import type { TypingEntry } from '@/types';

export function TypingIndicator({ entries }: { entries: TypingEntry[] }) {
  const label =
    entries.length === 1
      ? `${entries[0]?.displayName} is typing`
      : entries.length === 2
        ? `${entries[0]?.displayName} and ${entries[1]?.displayName} are typing`
        : `${entries[0]?.displayName} and ${entries.length - 1} others are typing`;

  return (
    <div className="h-6 px-4 sm:px-6" aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {entries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400"
          >
            <span className="inline-flex items-center gap-0.5 rounded-full bg-zinc-900/6 px-2 py-1 dark:bg-white/8">
              <span className="typing-dot-1 h-1.5 w-1.5 rounded-full bg-teal-500" />
              <span className="typing-dot-2 h-1.5 w-1.5 rounded-full bg-teal-500" />
              <span className="typing-dot-3 h-1.5 w-1.5 rounded-full bg-teal-500" />
            </span>
            <span className="truncate font-medium">{label}…</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
