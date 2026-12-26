import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, WifiOff } from 'lucide-react';
import type { ConnectionState } from '@/types';

export function ConnectionBanner({ state }: { state: ConnectionState }) {
  const visible = state === 'reconnecting' || state === 'connecting';

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          role="status"
          aria-live="polite"
          className="overflow-hidden border-b border-amber-500/25 bg-amber-500/12 text-amber-800 backdrop-blur-md dark:text-amber-200"
        >
          <div className="flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium">
            {state === 'connecting' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span>
              {state === 'connecting'
                ? 'Connecting to live stream…'
                : 'Connection interrupted. Reconnecting automatically…'}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
