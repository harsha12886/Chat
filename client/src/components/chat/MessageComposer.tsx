import React, { useRef, useState } from 'react';
import { SendHorizontal } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { Button } from '@/components/ui/button';

export function MessageComposer() {
  const { activeRoom, sendMessage, emitTypingStart, emitTypingStop } = useChat();
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  if (!activeRoom) return null;

  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    emitTypingStop();
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await sendMessage(trimmed);
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="px-3 pb-3 pt-1 sm:px-5 sm:pb-4"
    >
      <div className="glass-panel-strong flex items-end gap-2 rounded-2xl border p-2 shadow-sm transition-colors focus-within:border-teal-500/45 focus-within:ring-2 focus-within:ring-teal-500/18">
        <textarea
          ref={textareaRef}
          rows={1}
          maxLength={4000}
          placeholder={`Message #${activeRoom.name}…`}
          aria-label={`Message ${activeRoom.name}`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            autoResize(e.target);
            if (e.target.value.trim()) emitTypingStart();
            else emitTypingStop();
          }}
          onBlur={() => emitTypingStop()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSubmit();
            }
          }}
          className="max-h-36 min-h-[38px] flex-1 resize-none bg-transparent px-2.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500 roomline-scroll"
        />

        <div className="flex shrink-0 items-center gap-2 pb-0.5 pr-0.5">
          {text.length > 3500 && (
            <span className="font-mono text-[10px] text-amber-600 dark:text-amber-400">
              {4000 - text.length}
            </span>
          )}
          <Button
            type="submit"
            size="icon"
            disabled={!text.trim()}
            aria-label="Send message"
            title="Send (Enter)"
          >
            <SendHorizontal className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="mt-1.5 hidden px-2 text-[10px] text-zinc-400 sm:block dark:text-zinc-500">
        Press <kbd className="rounded bg-zinc-900/6 px-1 py-0.5 font-mono dark:bg-white/8">Enter</kbd> to send ·{' '}
        <kbd className="rounded bg-zinc-900/6 px-1 py-0.5 font-mono dark:bg-white/8">Shift + Enter</kbd> for new line
      </p>
    </form>
  );
}
