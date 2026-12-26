import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Compass,
  Hash,
  Lock,
  LogOut,
  MessageSquareText,
  Plus,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useChat } from '@/context/ChatContext';
import { Avatar } from '@/components/common/Avatar';
import { RoomListSkeleton } from '@/components/common/Skeletons';
import { Button } from '@/components/ui/button';
import { cn, formatRelativeRoomTime } from '@/lib/utils';

interface SidebarProps {
  onOpenCreate: () => void;
  onOpenDiscover: () => void;
  onOpenProfile: () => void;
  onCloseMobile?: () => void;
}

export function Sidebar({
  onOpenCreate,
  onOpenDiscover,
  onOpenProfile,
  onCloseMobile,
}: SidebarProps) {
  const { user, logout } = useAuth();
  const { rooms, roomsLoading, roomsError, activeRoomId, selectRoom, connectionState, refreshRooms } =
    useChat();
  const [filter, setFilter] = useState('');

  const filteredRooms = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q)
    );
  }, [rooms, filter]);

  const handleSelect = async (roomId: string) => {
    await selectRoom(roomId);
    onCloseMobile?.();
  };

  return (
    <aside
      aria-label="Rooms sidebar"
      className="glass-panel flex h-full w-full flex-col border-r"
    >
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-zinc-900/8 px-4 py-3.5 dark:border-white/8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white shadow-sm shadow-teal-500/25">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-sm font-bold tracking-tight text-zinc-900 dark:text-white">
              Roomline
            </p>
            <p className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  connectionState === 'connected'
                    ? 'bg-emerald-500'
                    : connectionState === 'connecting' || connectionState === 'reconnecting'
                      ? 'bg-amber-500 animate-pulse'
                      : 'bg-zinc-400'
                )}
              />
              {connectionState === 'connected'
                ? 'Live'
                : connectionState === 'reconnecting'
                  ? 'Reconnecting…'
                  : 'Connecting…'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onOpenCreate}
            title="Create room"
            aria-label="Create room"
          >
            <Plus className="h-4 w-4" />
          </Button>
          {onCloseMobile && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={onCloseMobile}
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Filter & Actions */}
      <div className="space-y-2.5 px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            placeholder="Filter rooms…"
            aria-label="Filter rooms"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="h-9 w-full rounded-xl border border-zinc-900/10 bg-zinc-900/4 pl-8.5 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500/50 focus:outline-none focus:ring-2 focus:ring-teal-500/25 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-center text-[11px]"
            onClick={onOpenCreate}
          >
            <Plus className="h-3.5 w-3.5" />
            New room
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-center text-[11px]"
            onClick={onOpenDiscover}
          >
            <Compass className="h-3.5 w-3.5" />
            Discover
          </Button>
        </div>
      </div>

      {/* Room list */}
      <div className="flex-1 overflow-y-auto px-2 pb-3 roomline-scroll">
        <div className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Your rooms ({rooms.length})
        </div>

        {roomsLoading && rooms.length === 0 ? (
          <RoomListSkeleton />
        ) : roomsError && rooms.length === 0 ? (
          <div className="mx-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <p>{roomsError}</p>
            <button
              type="button"
              onClick={() => void refreshRooms()}
              className="mt-2 font-semibold underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="mx-2 rounded-xl border border-dashed border-zinc-900/12 p-4 text-center dark:border-white/12">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              {filter ? 'No matching rooms' : 'No rooms joined yet'}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
              {filter
                ? 'Try a different keyword.'
                : 'Discover public rooms or create your own.'}
            </p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredRooms.map((room) => {
              const active = room.id === activeRoomId;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => void handleSelect(room.id)}
                  className={cn(
                    'group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all cursor-pointer',
                    active
                      ? 'bg-teal-500/12 text-zinc-900 dark:bg-teal-400/14 dark:text-white'
                      : 'text-zinc-700 hover:bg-zinc-900/5 dark:text-zinc-300 dark:hover:bg-white/6'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="active-room-indicator"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-teal-500"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    />
                  )}
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors',
                      active
                        ? 'border-teal-500/35 bg-teal-500/15 text-teal-600 dark:text-teal-300'
                        : 'border-zinc-900/8 bg-zinc-900/4 text-zinc-500 group-hover:text-zinc-900 dark:border-white/8 dark:bg-white/5 dark:text-zinc-400 dark:group-hover:text-white'
                    )}
                  >
                    {room.visibility === 'private' ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : (
                      <Hash className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">{room.name}</span>
                      <span className="shrink-0 text-[10px] text-zinc-400 dark:text-zinc-500">
                        {formatRelativeRoomTime(room.lastMessageAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        {room.lastMessagePreview || room.description || 'No messages yet'}
                      </span>
                      {room.unreadCount > 0 && (
                        <span
                          aria-label={`${room.unreadCount} unread message${room.unreadCount === 1 ? '' : 's'}`}
                          className="inline-flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-bold text-white shadow-xs dark:bg-teal-400 dark:text-zinc-950"
                        >
                          {room.unreadCount > 99 ? '99+' : room.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* User profile footer */}
      {user && (
        <div className="border-t border-zinc-900/8 p-3 dark:border-white/8">
          <div className="flex items-center gap-2.5 rounded-xl bg-zinc-900/4 p-2 dark:bg-white/5">
            <button
              type="button"
              onClick={onOpenProfile}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
              aria-label="Open profile settings"
            >
              <Avatar
                name={user.displayName}
                color={user.avatarColor}
                url={user.avatarUrl}
                size="sm"
                online={connectionState === 'connected'}
                showStatus
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-zinc-900 dark:text-white">
                  {user.displayName}
                </p>
                <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                  @{user.username}
                </p>
              </div>
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onOpenProfile}
              title="Profile settings"
              aria-label="Profile settings"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void logout()}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </aside>
  );
}
