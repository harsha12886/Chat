import { Hash, Lock, Menu, Search, Users } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RoomHeaderProps {
  onOpenMobileSidebar: () => void;
  showSearch: boolean;
  onToggleSearch: () => void;
  showMembers: boolean;
  onToggleMembers: () => void;
}

export function RoomHeader({
  onOpenMobileSidebar,
  showSearch,
  onToggleSearch,
  showMembers,
  onToggleMembers,
}: RoomHeaderProps) {
  const { activeRoom, activeMembers } = useChat();
  const onlineCount = activeMembers.filter((m) => m.online).length;

  return (
    <header className="glass-panel flex h-16 shrink-0 items-center justify-between gap-3 border-b px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 lg:hidden"
          onClick={onOpenMobileSidebar}
          aria-label="Open rooms menu"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {activeRoom ? (
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-500/12 text-teal-600 dark:text-teal-300">
                {activeRoom.visibility === 'private' ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : (
                  <Hash className="h-3.5 w-3.5" />
                )}
              </span>
              <h1 className="truncate font-display text-sm font-bold tracking-tight text-zinc-900 sm:text-base dark:text-white">
                {activeRoom.name}
              </h1>
              {activeRoom.visibility === 'private' && (
                <span className="hidden rounded-full border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600 sm:inline-block dark:text-indigo-300">
                  Private
                </span>
              )}
            </div>
            <p className="hidden truncate text-xs text-zinc-500 sm:block dark:text-zinc-400">
              {activeRoom.description || `${activeRoom.memberCount} members · ${onlineCount} online`}
            </p>
          </div>
        ) : (
          <h1 className="font-display text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            Select a room
          </h1>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {activeRoom && (
          <>
            <Button
              variant={showSearch ? 'default' : 'ghost'}
              size="icon"
              onClick={onToggleSearch}
              aria-label="Search messages"
              title="Search messages"
              className="h-8.5 w-8.5"
            >
              <Search className="h-4 w-4" />
            </Button>

            <Button
              variant={showMembers ? 'default' : 'ghost'}
              size="sm"
              onClick={onToggleMembers}
              aria-label="Toggle members panel"
              title="Room members"
              className={cn('h-8.5 gap-1.5 px-2.5')}
            >
              <Users className="h-4 w-4" />
              <span className="hidden text-xs sm:inline">{activeRoom.memberCount}</span>
            </Button>
          </>
        )}
        <ThemeToggle className="hidden sm:inline-flex" />
      </div>
    </header>
  );
}
