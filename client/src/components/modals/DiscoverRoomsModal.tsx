import React, { useEffect, useState } from 'react';
import { Hash, KeyRound, Loader2, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useChat } from '@/context/ChatContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { RoomSummary } from '@/types';

interface DiscoverRoomsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DiscoverRoomsModal({ open, onOpenChange }: DiscoverRoomsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <DiscoverRoomsBody onClose={() => onOpenChange(false)} />}
    </Dialog>
  );
}

function DiscoverRoomsBody({ onClose }: { onClose: () => void }) {
  const { joinRoom, joinByInviteCode, selectRoom } = useChat();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.rooms
      .discover()
      .then((res) => {
        if (!cancelled) setRooms(res.rooms);
      })
      .catch(() => {
        if (!cancelled) setRooms([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleJoinPublic = async (room: RoomSummary) => {
    setJoiningId(room.id);
    try {
      if (room.isMember) {
        await selectRoom(room.id);
      } else {
        await joinRoom(room.id);
      }
      onClose();
    } finally {
      setJoiningId(null);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteSubmitting(true);
    try {
      await joinByInviteCode(inviteCode.trim().toUpperCase());
      setInviteCode('');
      onClose();
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Invalid invite code');
    } finally {
      setInviteSubmitting(false);
    }
  };

  return (
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Discover rooms</DialogTitle>
          <DialogDescription>
            Join open public spaces or enter an invite code for a private room.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="public">
          <TabsList>
            <TabsTrigger value="public">Public rooms</TabsTrigger>
            <TabsTrigger value="invite">Join with invite code</TabsTrigger>
          </TabsList>

          <TabsContent value="public">
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1 roomline-scroll">
              {loading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading rooms…
                </div>
              ) : rooms.length === 0 ? (
                <p className="py-10 text-center text-xs text-zinc-500">
                  No public rooms available yet.
                </p>
              ) : (
                rooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-900/10 bg-zinc-900/3 p-3.5 transition-colors hover:border-teal-500/35 dark:border-white/10 dark:bg-white/4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Hash className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                        <span className="truncate text-sm font-semibold text-zinc-900 dark:text-white">
                          {room.name}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {room.description || 'Open conversation space'}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] text-zinc-400">
                        <Users className="h-3 w-3" />
                        {room.memberCount} {room.memberCount === 1 ? 'member' : 'members'}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={room.isMember ? 'secondary' : 'default'}
                      disabled={joiningId === room.id}
                      onClick={() => void handleJoinPublic(room)}
                    >
                      {joiningId === room.id
                        ? 'Joining…'
                        : room.isMember
                          ? 'Open'
                          : 'Join'}
                    </Button>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="invite">
            <form onSubmit={(e) => void handleJoinByCode(e)} className="space-y-4 pt-2">
              {inviteError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
                >
                  {inviteError}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-code-input"
                  className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Private room invite code
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input
                    id="invite-code-input"
                    placeholder="e.g. A1B2C3D4"
                    className="pl-9 font-mono uppercase tracking-widest"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={inviteSubmitting || inviteCode.trim().length < 4}
                >
                  {inviteSubmitting ? 'Verifying…' : 'Join private room'}
                </Button>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
  );
}
