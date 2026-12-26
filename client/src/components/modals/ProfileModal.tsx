import React, { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { Avatar } from '@/components/common/Avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AVATAR_PALETTE, cn } from '@/lib/utils';

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProfileModal({ open, onOpenChange }: ProfileModalProps) {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ProfileModalBody
          key={`${user.id}-${user.displayName}`}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  );
}

function ProfileModalBody({ onClose }: { onClose: () => void }) {
  const { user, updateProfile, logout } = useAuth();
  const { connectionState } = useChat();
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor ?? '#0d9488');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        avatarColor,
        avatarUrl: avatarUrl.trim() ? avatarUrl.trim() : null,
      });
      setSaved(true);
      window.setTimeout(() => onClose(), 500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your profile</DialogTitle>
          <DialogDescription>
            Customize how other members see you across Roomline.
          </DialogDescription>
        </DialogHeader>

        <div className="mb-4 flex items-center gap-4 rounded-2xl border border-zinc-900/8 bg-zinc-900/3 p-3.5 dark:border-white/8 dark:bg-white/4">
          <Avatar
            name={displayName || user.displayName}
            color={avatarColor}
            url={avatarUrl || null}
            size="lg"
            online={connectionState === 'connected'}
            showStatus
          />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-zinc-900 dark:text-white">
              {displayName || user.displayName}
            </p>
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              @{user.username} {user.email ? `· ${user.email}` : ''}
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {connectionState === 'connected' ? 'Active now' : 'Offline'}
            </p>
          </div>
        </div>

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
              htmlFor="profile-display"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Display name
            </label>
            <Input
              id="profile-display"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={50}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-bio"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Bio
            </label>
            <Input
              id="profile-bio"
              placeholder="A short status or role…"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={160}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-avatar-url"
              className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Avatar image URL <span className="text-zinc-400">(optional)</span>
            </label>
            <Input
              id="profile-avatar-url"
              type="url"
              placeholder="https://…"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Badge color
            </span>
            <div className="flex flex-wrap gap-2">
              {AVATAR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select color ${hex}`}
                  onClick={() => setAvatarColor(hex)}
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-110 cursor-pointer',
                    avatarColor === hex && 'ring-2 ring-zinc-900 ring-offset-2 dark:ring-white dark:ring-offset-zinc-900'
                  )}
                  style={{ backgroundColor: hex }}
                >
                  {avatarColor === hex && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              onClick={() => void logout()}
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>

            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saved ? 'Saved!' : saving ? 'Saving…' : 'Save profile'}
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
  );
}
