import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, MessageSquareText, Plus } from 'lucide-react';
import { useChat } from '@/context/ChatContext';
import { Sidebar } from './Sidebar';
import { RoomHeader } from './RoomHeader';
import { MembersPanel } from './MembersPanel';
import { MessageList } from '@/components/chat/MessageList';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { SearchDrawer } from '@/components/chat/SearchDrawer';
import { ConnectionBanner } from '@/components/common/ConnectionBanner';
import { CreateRoomModal } from '@/components/modals/CreateRoomModal';
import { DiscoverRoomsModal } from '@/components/modals/DiscoverRoomsModal';
import { ProfileModal } from '@/components/modals/ProfileModal';
import { Button } from '@/components/ui/button';

export function AppShell() {
  const { activeRoom, activeRoomId, typingInActiveRoom, connectionState } = useChat();
  const [isLg, setIsLg] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isXl, setIsXl] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  const [searchRoomId, setSearchRoomId] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<{ roomId: string | null; id: string } | null>(
    null
  );

  const showSearch = Boolean(activeRoomId && searchRoomId === activeRoomId);
  const highlightedId = highlighted && highlighted.roomId === activeRoomId ? highlighted.id : null;

  const [createOpen, setCreateOpen] = useState(false);
  const [discoverOpen, setDiscoverOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  // Sync responsive breakpoints cleanly without duplicate DOM landmarks
  useEffect(() => {
    const syncViewport = () => {
      const lg = window.innerWidth >= 1024;
      const xl = window.innerWidth >= 1280;
      setIsLg(lg);
      setIsXl(xl);
      if (lg) setMobileSidebarOpen(false);
      setShowMembers(xl);
    };
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const handleJumpToMessage = (messageId: string) => {
    const currentRoom = activeRoomId;
    setHighlighted({ roomId: currentRoom, id: messageId });
    window.setTimeout(
      () =>
        setHighlighted((prev) =>
          prev && prev.id === messageId ? null : prev
        ),
      2600
    );
  };

  return (
    <div className="ambient-backdrop relative flex h-full w-full overflow-hidden">
      {/* Desktop persistent sidebar */}
      {isLg && (
        <div className="h-full w-72 shrink-0 xl:w-80">
          <Sidebar
            onOpenCreate={() => setCreateOpen(true)}
            onOpenDiscover={() => setDiscoverOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        </div>
      )}

      {/* Mobile / Tablet collapsible drawer sidebar */}
      <AnimatePresence>
        {!isLg && mobileSidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-zinc-950/50 backdrop-blur-xs lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:hidden"
            >
              <Sidebar
                onOpenCreate={() => {
                  setMobileSidebarOpen(false);
                  setCreateOpen(true);
                }}
                onOpenDiscover={() => {
                  setMobileSidebarOpen(false);
                  setDiscoverOpen(true);
                }}
                onOpenProfile={() => {
                  setMobileSidebarOpen(false);
                  setProfileOpen(true);
                }}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main chat pane */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <ConnectionBanner state={connectionState} />

        <RoomHeader
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          showSearch={showSearch}
          onToggleSearch={() =>
            setSearchRoomId((prev) => (prev === activeRoomId ? null : activeRoomId))
          }
          showMembers={showMembers}
          onToggleMembers={() => setShowMembers((prev) => !prev)}
        />

        <SearchDrawer
          key={activeRoomId ?? 'none'}
          open={showSearch && Boolean(activeRoom)}
          onClose={() => setSearchRoomId(null)}
          onJumpToMessage={handleJumpToMessage}
        />

        {activeRoom ? (
          <main className="flex min-h-0 flex-1 flex-col">
            <MessageList highlightedMessageId={highlightedId} />
            <TypingIndicator entries={typingInActiveRoom} />
            <MessageComposer />
          </main>
        ) : (
          <main className="flex flex-1 items-center justify-center p-6">
            <div className="glass-panel max-w-md rounded-3xl border p-8 text-center shadow-lg">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500/20 to-indigo-500/20 text-teal-600 dark:text-teal-300">
                <MessageSquareText className="h-7 w-7" />
              </div>
              <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-white">
                Welcome to Roomline
              </h2>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                Pick a room from the sidebar, discover open spaces, or create a brand-new room to start chatting in real time.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create room
                </Button>
                <Button variant="secondary" onClick={() => setDiscoverOpen(true)}>
                  <Compass className="h-4 w-4" />
                  Discover rooms
                </Button>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* Members panel — docked on xl desktop, slide-over below xl */}
      <AnimatePresence>
        {showMembers && activeRoom && (
          isXl ? (
            <div className="h-full w-64 shrink-0">
              <MembersPanel onClose={() => setShowMembers(false)} />
            </div>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowMembers(false)}
                className="fixed inset-0 z-40 bg-zinc-950/45 backdrop-blur-xs"
              />
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw]"
              >
                <MembersPanel onClose={() => setShowMembers(false)} />
              </motion.div>
            </>
          )
        )}
      </AnimatePresence>

      <CreateRoomModal open={createOpen} onOpenChange={setCreateOpen} />
      <DiscoverRoomsModal open={discoverOpen} onOpenChange={setDiscoverOpen} />
      <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} />
    </div>
  );
}
