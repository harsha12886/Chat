import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Check,
  Clock,
  Pencil,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { Avatar } from '@/components/common/Avatar';
import { Button } from '@/components/ui/button';
import { cn, formatMessageTime } from '@/lib/utils';
import type { ChatMessage } from '@/types';

interface MessageItemProps {
  message: ChatMessage;
  isOwn: boolean;
  grouped: boolean;
  highlighted?: boolean;
  onEdit: (messageId: string, content: string) => Promise<void>;
  onDelete: (messageId: string) => Promise<void>;
  onRetry: (content: string, tempId: string) => Promise<void>;
}

export function MessageItem({
  message,
  isOwn,
  grouped,
  highlighted = false,
  onEdit,
  onDelete,
  onRetry,
}: MessageItemProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isDeleted = Boolean(message.deletedAt);
  const isSending = message.status === 'sending';
  const isFailed = message.status === 'failed';

  const handleSave = async () => {
    const trimmed = draft.trim();
    if (!trimmed || trimmed === message.content) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      await onEdit(message.id, trimmed);
      setEditing(false);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save edit');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setActionError(null);
    try {
      await onDelete(message.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete message');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <motion.div
      id={`msg-${message.id}`}
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={cn(
        'group relative flex gap-2.5 rounded-2xl px-2 py-0.5 transition-colors sm:px-3',
        grouped ? 'mt-0.5' : 'mt-3.5',
        isOwn ? 'flex-row-reverse' : 'flex-row',
        highlighted && 'bg-teal-500/12 ring-1 ring-teal-500/30'
      )}
    >
      {/* Avatar column */}
      <div className="w-8 shrink-0">
        {!grouped && !isOwn && (
          <Avatar
            name={message.sender.displayName}
            color={message.sender.avatarColor}
            url={message.sender.avatarUrl}
            size="sm"
          />
        )}
      </div>

      {/* Bubble column */}
      <div className={cn('flex max-w-[82%] flex-col sm:max-w-[70%]', isOwn ? 'items-end' : 'items-start')}>
        {!grouped && (
          <div
            className={cn(
              'mb-1 flex items-baseline gap-2 px-1',
              isOwn ? 'flex-row-reverse' : 'flex-row'
            )}
          >
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {isOwn ? 'You' : message.sender.displayName}
            </span>
            <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500">
              {formatMessageTime(message.createdAt)}
            </span>
          </div>
        )}

        <div className={cn('relative flex items-center gap-1.5', isOwn ? 'flex-row-reverse' : 'flex-row')}>
          {editing ? (
            <div className="w-full min-w-[240px] max-w-md space-y-2 rounded-2xl border border-teal-500/40 bg-white/90 p-2.5 shadow-lg dark:bg-zinc-900/90">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSave();
                  } else if (e.key === 'Escape') {
                    setEditing(false);
                    setDraft(message.content);
                  }
                }}
                rows={2}
                aria-label="Edit message"
                autoFocus
                className="w-full resize-none rounded-xl border border-zinc-900/12 bg-zinc-900/4 px-3 py-2 text-sm text-zinc-900 focus:border-teal-500/50 focus:outline-none dark:border-white/12 dark:bg-white/5 dark:text-zinc-100"
              />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(false);
                    setDraft(message.content);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </Button>
                <Button size="sm" disabled={saving} onClick={() => void handleSave()}>
                  <Check className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save'}
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={cn(
                'relative whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs transition-all',
                isDeleted
                  ? 'border border-dashed border-zinc-900/15 bg-transparent text-zinc-400 italic dark:border-white/15 dark:text-zinc-500'
                  : isOwn
                    ? 'bg-gradient-to-br from-teal-600 to-teal-700 text-white shadow-teal-600/15 dark:from-teal-500 dark:to-cyan-600 dark:text-zinc-950'
                    : 'border border-zinc-900/8 bg-white/85 text-zinc-900 backdrop-blur-md dark:border-white/10 dark:bg-white/7 dark:text-zinc-100',
                isSending && 'opacity-70',
                isFailed && 'ring-1 ring-rose-500/60'
              )}
            >
              {isDeleted ? 'Message deleted' : message.content}

              {(message.editedAt && !isDeleted) && (
                <span
                  className={cn(
                    'ml-2 text-[10px] font-medium opacity-75',
                    isOwn ? 'text-teal-50 dark:text-zinc-900' : 'text-zinc-400'
                  )}
                >
                  (edited)
                </span>
              )}
            </div>
          )}

          {/* Hover actions for sender */}
          {isOwn && !isDeleted && !isSending && !isFailed && !editing && (
            <div className="flex items-center gap-0.5 rounded-xl border border-zinc-900/10 bg-white/90 p-0.5 opacity-0 shadow-sm backdrop-blur-md transition-opacity group-hover:opacity-100 focus-within:opacity-100 dark:border-white/10 dark:bg-zinc-900/90">
              <button
                type="button"
                onClick={() => {
                  setDraft(message.content);
                  setEditing(true);
                }}
                aria-label="Edit message"
                title="Edit"
                className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-zinc-900/8 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer"
              >
                <Pencil className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={deleting}
                aria-label="Delete message"
                title="Delete"
                className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Status / error footer */}
        {isSending && (
          <span className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] text-zinc-400">
            <Clock className="h-2.5 w-2.5" />
            Sending…
          </span>
        )}
        {isFailed && (
          <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-rose-600 dark:text-rose-400">
            <AlertCircle className="h-3 w-3" />
            <span>{message.error || 'Failed to send'}</span>
            {message.clientTempId && (
              <button
                type="button"
                onClick={() => void onRetry(message.content, message.clientTempId!)}
                className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            )}
          </div>
        )}
        {actionError && (
          <span className="mt-1 px-1 text-[11px] text-rose-600 dark:text-rose-400">
            {actionError}
          </span>
        )}
      </div>
    </motion.div>
  );
}
