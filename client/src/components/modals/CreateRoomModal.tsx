import React, { useState } from 'react';
import { Globe, Lock } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface CreateRoomModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateRoomModal({ open, onOpenChange }: CreateRoomModalProps) {
  const { createRoom } = useChat();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await createRoom({
        name: name.trim(),
        description: description.trim(),
        visibility,
      });
      setName('');
      setDescription('');
      setVisibility('public');
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a room</DialogTitle>
          <DialogDescription>
            Open a public room anyone can discover, or lock a private space behind an invite code.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="create-room-name"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Room name
            </label>
            <Input
              id="create-room-name"
              placeholder="e.g. launch-planning"
              value={name}
              onChange={(e) => setName(e.target.value)}
              minLength={2}
              maxLength={48}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="create-room-desc"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Description <span className="text-zinc-400">(optional)</span>
            </label>
            <Input
              id="create-room-desc"
              placeholder="What is this room for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={180}
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Visibility
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  value: 'public' as const,
                  title: 'Public',
                  desc: 'Listed in Discover',
                  icon: Globe,
                },
                {
                  value: 'private' as const,
                  title: 'Private',
                  desc: 'Invite code required',
                  icon: Lock,
                },
              ].map((opt) => {
                const active = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setVisibility(opt.value)}
                    className={cn(
                      'flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer',
                      active
                        ? 'border-teal-500/50 bg-teal-500/10 ring-1 ring-teal-500/30'
                        : 'border-zinc-900/10 bg-zinc-900/3 hover:bg-zinc-900/6 dark:border-white/10 dark:bg-white/4 dark:hover:bg-white/8'
                    )}
                  >
                    <opt.icon
                      className={cn(
                        'mb-1.5 h-4 w-4',
                        active ? 'text-teal-600 dark:text-teal-300' : 'text-zinc-500'
                      )}
                    />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">
                      {opt.title}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || name.trim().length < 2}>
              {submitting ? 'Creating…' : 'Create room'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
