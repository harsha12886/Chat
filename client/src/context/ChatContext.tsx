import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { connectSocket, disconnectSocket } from '@/lib/socket';
import { createTempId } from '@/lib/utils';
import { useAuth } from './AuthContext';
import type {
  ChatMessage,
  ConnectionState,
  RoomSummary,
  TypingEntry,
  UserProfile,
} from '@/types';

interface RoomMessagesState {
  items: ChatMessage[];
  hasMore: boolean;
  nextCursor: string | null;
  loading: boolean;
  loadingMore: boolean;
  loaded: boolean;
  error: string | null;
}

const EMPTY_ROOM_MESSAGES: RoomMessagesState = {
  items: [],
  hasMore: false,
  nextCursor: null,
  loading: false,
  loadingMore: false,
  loaded: false,
  error: null,
};

interface ChatContextValue {
  rooms: RoomSummary[];
  roomsLoading: boolean;
  roomsError: string | null;
  activeRoomId: string | null;
  activeRoom: RoomSummary | null;
  activeMembers: UserProfile[];
  membersLoading: boolean;
  activeMessagesState: RoomMessagesState;
  onlineUserIds: Set<string>;
  typingInActiveRoom: TypingEntry[];
  connectionState: ConnectionState;
  selectRoom: (roomId: string | null) => Promise<void>;
  refreshRooms: () => Promise<RoomSummary[]>;
  createRoom: (payload: {
    name: string;
    description?: string;
    visibility: 'public' | 'private';
  }) => Promise<RoomSummary>;
  joinRoom: (roomId: string, inviteCode?: string) => Promise<RoomSummary>;
  joinByInviteCode: (inviteCode: string) => Promise<RoomSummary>;
  leaveRoom: (roomId: string) => Promise<void>;
  regenerateInviteCode: (roomId: string) => Promise<string>;
  loadOlderMessages: (roomId: string) => Promise<number>;
  sendMessage: (content: string, retryTempId?: string) => Promise<void>;
  editMessage: (messageId: string, content: string) => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
  emitTypingStart: () => void;
  emitTypingStop: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

function sortRooms(list: RoomSummary[]): RoomSummary[] {
  return [...list].sort((a, b) => {
    const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : new Date(a.createdAt).getTime();
    const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : new Date(b.createdAt).getTime();
    return bTime - aTime;
  });
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { user, token } = useAuth();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [membersByRoom, setMembersByRoom] = useState<Record<string, UserProfile[]>>({});
  const [membersLoading, setMembersLoading] = useState(false);
  const [messagesByRoom, setMessagesByRoom] = useState<Record<string, RoomMessagesState>>({});
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(() => new Set());
  const [typingByRoom, setTypingByRoom] = useState<Record<string, Record<string, TypingEntry>>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');

  const socketRef = useRef<Socket | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const userRef = useRef<UserProfile | null>(null);
  const typingStopTimerRef = useRef<number | null>(null);
  const lastTypingEmitRef = useRef<number>(0);

  activeRoomIdRef.current = activeRoomId;
  userRef.current = user;

  const upsertMessage = useCallback((roomId: string, incoming: ChatMessage) => {
    setMessagesByRoom((prev) => {
      const current = prev[roomId] ?? EMPTY_ROOM_MESSAGES;
      const items = [...current.items];
      const existingIdx = items.findIndex(
        (m) =>
          m.id === incoming.id ||
          (Boolean(incoming.clientTempId) && m.clientTempId === incoming.clientTempId)
      );
      if (existingIdx >= 0) {
        items[existingIdx] = { ...incoming, status: 'sent', error: undefined };
      } else {
        items.push({ ...incoming, status: 'sent', error: undefined });
      }
      return {
        ...prev,
        [roomId]: {
          ...current,
          items,
          loaded: true,
        },
      };
    });
  }, []);

  const refreshRooms = useCallback(async () => {
    if (!token) return [];
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const res = await api.rooms.list();
      const sorted = sortRooms(res.rooms);
      setRooms(sorted);
      return sorted;
    } catch (err) {
      setRoomsError(err instanceof Error ? err.message : 'Unable to load rooms');
      return [];
    } finally {
      setRoomsLoading(false);
    }
  }, [token]);

  const loadRoomData = useCallback(async (roomId: string) => {
    setMessagesByRoom((prev) => ({
      ...prev,
      [roomId]: {
        ...(prev[roomId] ?? EMPTY_ROOM_MESSAGES),
        loading: !(prev[roomId]?.loaded),
        error: null,
      },
    }));
    setMembersLoading(true);

    try {
      const [detailRes, msgRes] = await Promise.all([
        api.rooms.detail(roomId),
        api.messages.list(roomId, { limit: 35 }),
      ]);

      setMembersByRoom((prev) => ({
        ...prev,
        [roomId]: detailRes.members,
      }));

      setMessagesByRoom((prev) => ({
        ...prev,
        [roomId]: {
          items: msgRes.messages.map((m) => ({ ...m, status: 'sent' })),
          hasMore: msgRes.hasMore,
          nextCursor: msgRes.nextCursor,
          loading: false,
          loadingMore: false,
          loaded: true,
          error: null,
        },
      }));

      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, ...detailRes.room, unreadCount: 0 } : r))
      );

      await api.rooms.markRead(roomId).catch(() => {});
    } catch (err) {
      setMessagesByRoom((prev) => ({
        ...prev,
        [roomId]: {
          ...(prev[roomId] ?? EMPTY_ROOM_MESSAGES),
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load room history',
        },
      }));
    } finally {
      setMembersLoading(false);
    }
  }, []);

  const selectRoom = useCallback(
    async (roomId: string | null) => {
      setActiveRoomId(roomId);
      if (!roomId) return;

      socketRef.current?.emit('room:join', { roomId });
      setRooms((prev) =>
        prev.map((r) => (r.id === roomId ? { ...r, unreadCount: 0 } : r))
      );
      await loadRoomData(roomId);
    },
    [loadRoomData]
  );

  // Initialize data & Socket.io connection when authenticated
  useEffect(() => {
    if (!token || !user) {
      disconnectSocket();
      socketRef.current = null;
      setConnectionState('disconnected');
      setRooms([]);
      setActiveRoomId(null);
      setMessagesByRoom({});
      setMembersByRoom({});
      setTypingByRoom({});
      setOnlineUserIds(new Set());
      return;
    }

    let cancelled = false;
    setConnectionState('connecting');

    refreshRooms().then((list) => {
      if (cancelled) return;
      if (list.length > 0 && !activeRoomIdRef.current) {
        const first = list[0];
        if (first) void selectRoom(first.id);
      }
    });

    const socket = connectSocket(token);
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionState('connected');
      if (activeRoomIdRef.current) {
        socket.emit('room:join', { roomId: activeRoomIdRef.current });
      }
    });

    socket.on('disconnect', () => {
      setConnectionState('reconnecting');
    });

    socket.on('connect_error', () => {
      setConnectionState('reconnecting');
    });

    socket.io.on('reconnect_attempt', () => {
      setConnectionState('reconnecting');
    });

    socket.io.on('reconnect', () => {
      setConnectionState('connected');
      void refreshRooms();
      if (activeRoomIdRef.current) {
        void loadRoomData(activeRoomIdRef.current);
      }
    });

    socket.on('presence:sync', (payload: { onlineUserIds?: string[] }) => {
      setOnlineUserIds(new Set(payload.onlineUserIds ?? []));
    });

    socket.on(
      'presence:update',
      (payload: { userId: string; status: 'online' | 'offline'; lastSeenAt?: string }) => {
        setOnlineUserIds((prev) => {
          const next = new Set(prev);
          if (payload.status === 'online') next.add(payload.userId);
          else next.delete(payload.userId);
          return next;
        });
        if (payload.lastSeenAt) {
          setMembersByRoom((prev) => {
            const updated: Record<string, UserProfile[]> = {};
            for (const [rId, list] of Object.entries(prev)) {
              updated[rId] = list.map((m) =>
                m.id === payload.userId
                  ? {
                      ...m,
                      online: payload.status === 'online',
                      lastSeenAt: payload.lastSeenAt ?? m.lastSeenAt,
                    }
                  : m
              );
            }
            return updated;
          });
        }
      }
    );

    socket.on('message:new', (payload: { message: ChatMessage }) => {
      const msg = payload.message;
      upsertMessage(msg.roomId, msg);

      const isCurrentRoom = activeRoomIdRef.current === msg.roomId;
      const isMine = msg.senderId === userRef.current?.id;

      setRooms((prev) => {
        const exists = prev.some((r) => r.id === msg.roomId);
        if (!exists) return prev;
        return sortRooms(
          prev.map((r) =>
            r.id === msg.roomId
              ? {
                  ...r,
                  lastMessageAt: msg.createdAt,
                  lastMessagePreview: msg.content.replace(/\s+/g, ' ').slice(0, 120),
                  unreadCount: isCurrentRoom || isMine ? 0 : r.unreadCount + 1,
                }
              : r
          )
        );
      });

      if (isCurrentRoom && !isMine) {
        void api.rooms.markRead(msg.roomId).catch(() => {});
      }
    });

    socket.on('message:updated', (payload: { message: ChatMessage }) => {
      const msg = payload.message;
      setMessagesByRoom((prev) => {
        const roomState = prev[msg.roomId];
        if (!roomState) return prev;
        return {
          ...prev,
          [msg.roomId]: {
            ...roomState,
            items: roomState.items.map((m) =>
              m.id === msg.id ? { ...msg, status: 'sent' } : m
            ),
          },
        };
      });
    });

    socket.on('message:deleted', (payload: { message: ChatMessage }) => {
      const msg = payload.message;
      setMessagesByRoom((prev) => {
        const roomState = prev[msg.roomId];
        if (!roomState) return prev;
        return {
          ...prev,
          [msg.roomId]: {
            ...roomState,
            items: roomState.items.map((m) =>
              m.id === msg.id ? { ...msg, status: 'sent' } : m
            ),
          },
        };
      });
    });

    socket.on(
      'typing:update',
      (payload: {
        roomId: string;
        userId: string;
        displayName: string;
        isTyping: boolean;
      }) => {
        if (payload.userId === userRef.current?.id) return;
        setTypingByRoom((prev) => {
          const roomTyping = { ...(prev[payload.roomId] ?? {}) };
          if (payload.isTyping) {
            roomTyping[payload.userId] = {
              userId: payload.userId,
              displayName: payload.displayName,
              updatedAt: Date.now(),
            };
          } else {
            delete roomTyping[payload.userId];
          }
          return { ...prev, [payload.roomId]: roomTyping };
        });
      }
    );

    socket.on(
      'room:member_joined',
      (payload: { roomId: string; member: UserProfile }) => {
        setMembersByRoom((prev) => {
          const existing = prev[payload.roomId] ?? [];
          if (existing.some((m) => m.id === payload.member.id)) return prev;
          return {
            ...prev,
            [payload.roomId]: [...existing, payload.member],
          };
        });
        setRooms((prev) =>
          prev.map((r) =>
            r.id === payload.roomId ? { ...r, memberCount: r.memberCount + 1 } : r
          )
        );
      }
    );

    socket.on('room:member_left', (payload: { roomId: string; userId: string }) => {
      setMembersByRoom((prev) => {
        const existing = prev[payload.roomId];
        if (!existing) return prev;
        return {
          ...prev,
          [payload.roomId]: existing.filter((m) => m.id !== payload.userId),
        };
      });
      setRooms((prev) =>
        prev.map((r) =>
          r.id === payload.roomId
            ? { ...r, memberCount: Math.max(0, r.memberCount - 1) }
            : r
        )
      );
    });

    // Periodically expire stale typing indicators (6s)
    const cleanupTimer = window.setInterval(() => {
      const now = Date.now();
      setTypingByRoom((prev) => {
        let changed = false;
        const next: Record<string, Record<string, TypingEntry>> = {};
        for (const [rId, map] of Object.entries(prev)) {
          const filtered: Record<string, TypingEntry> = {};
          for (const [uId, entry] of Object.entries(map)) {
            if (now - entry.updatedAt < 6000) {
              filtered[uId] = entry;
            } else {
              changed = true;
            }
          }
          next[rId] = filtered;
        }
        return changed ? next : prev;
      });
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(cleanupTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, user, refreshRooms, selectRoom, upsertMessage, loadRoomData]);

  const createRoom = useCallback(
    async (payload: {
      name: string;
      description?: string;
      visibility: 'public' | 'private';
    }) => {
      const res = await api.rooms.create(payload);
      setRooms((prev) => sortRooms([res.room, ...prev.filter((r) => r.id !== res.room.id)]));
      await selectRoom(res.room.id);
      return res.room;
    },
    [selectRoom]
  );

  const joinRoom = useCallback(
    async (roomId: string, inviteCode?: string) => {
      const res = await api.rooms.join(roomId, inviteCode);
      setRooms((prev) => sortRooms([res.room, ...prev.filter((r) => r.id !== res.room.id)]));
      await selectRoom(res.room.id);
      return res.room;
    },
    [selectRoom]
  );

  const joinByInviteCode = useCallback(
    async (inviteCode: string) => {
      const res = await api.rooms.joinByCode(inviteCode);
      setRooms((prev) => sortRooms([res.room, ...prev.filter((r) => r.id !== res.room.id)]));
      await selectRoom(res.room.id);
      return res.room;
    },
    [selectRoom]
  );

  const leaveRoom = useCallback(
    async (roomId: string) => {
      await api.rooms.leave(roomId);
      socketRef.current?.emit('room:leave', { roomId });
      let nextRoomId: string | null = null;
      setRooms((prev) => {
        const remaining = prev.filter((r) => r.id !== roomId);
        nextRoomId = remaining[0]?.id ?? null;
        return remaining;
      });
      setMessagesByRoom((prev) => {
        const next = { ...prev };
        delete next[roomId];
        return next;
      });
      if (activeRoomIdRef.current === roomId) {
        await selectRoom(nextRoomId);
      }
    },
    [selectRoom]
  );

  const regenerateInviteCode = useCallback(async (roomId: string) => {
    const res = await api.rooms.regenerateInvite(roomId);
    setRooms((prev) =>
      prev.map((r) => (r.id === roomId ? { ...r, inviteCode: res.inviteCode } : r))
    );
    return res.inviteCode;
  }, []);

  const loadOlderMessages = useCallback(
    async (roomId: string): Promise<number> => {
      const current = messagesByRoom[roomId];
      if (!current || current.loadingMore || !current.hasMore || !current.nextCursor) {
        return 0;
      }

      setMessagesByRoom((prev) => ({
        ...prev,
        [roomId]: { ...(prev[roomId] ?? EMPTY_ROOM_MESSAGES), loadingMore: true },
      }));

      try {
        const res = await api.messages.list(roomId, {
          before: current.nextCursor,
          limit: 30,
        });
        setMessagesByRoom((prev) => {
          const latest = prev[roomId] ?? EMPTY_ROOM_MESSAGES;
          const existingIds = new Set(latest.items.map((m) => m.id));
          const uniqueOlder = res.messages
            .filter((m) => !existingIds.has(m.id))
            .map((m) => ({ ...m, status: 'sent' as const }));
          return {
            ...prev,
            [roomId]: {
              ...latest,
              items: [...uniqueOlder, ...latest.items],
              hasMore: res.hasMore,
              nextCursor: res.nextCursor,
              loadingMore: false,
            },
          };
        });
        return res.messages.length;
      } catch {
        setMessagesByRoom((prev) => ({
          ...prev,
          [roomId]: { ...(prev[roomId] ?? EMPTY_ROOM_MESSAGES), loadingMore: false },
        }));
        return 0;
      }
    },
    [messagesByRoom]
  );

  const sendMessage = useCallback(
    async (content: string, retryTempId?: string) => {
      const roomId = activeRoomIdRef.current;
      const currentUser = userRef.current;
      if (!roomId || !currentUser) return;

      const trimmed = content.trim();
      if (!trimmed) return;

      const tempId = retryTempId ?? createTempId();
      const nowIso = new Date().toISOString();

      // Optimistically render message immediately
      const optimistic: ChatMessage = {
        id: tempId,
        roomId,
        senderId: currentUser.id,
        sender: currentUser,
        content: trimmed,
        clientTempId: tempId,
        editedAt: null,
        deletedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
        status: 'sending',
      };

      setMessagesByRoom((prev) => {
        const current = prev[roomId] ?? EMPTY_ROOM_MESSAGES;
        const idx = current.items.findIndex((m) => m.clientTempId === tempId);
        const items = [...current.items];
        if (idx >= 0) items[idx] = optimistic;
        else items.push(optimistic);
        return {
          ...prev,
          [roomId]: { ...current, items, loaded: true },
        };
      });

      const socket = socketRef.current;
      if (socket && socket.connected) {
        await new Promise<void>((resolve) => {
          socket.timeout(7000).emit(
            'message:send',
            { roomId, content: trimmed, clientTempId: tempId },
            (
              err: Error | null,
              ack?: { ok: boolean; error?: string; data?: { message?: ChatMessage } }
            ) => {
              if (!err && ack?.ok && ack.data?.message) {
                upsertMessage(roomId, ack.data.message);
                setRooms((prev) =>
                  sortRooms(
                    prev.map((r) =>
                      r.id === roomId
                        ? {
                            ...r,
                            lastMessageAt: ack.data!.message!.createdAt,
                            lastMessagePreview: ack
                              .data!.message!.content.replace(/\s+/g, ' ')
                              .slice(0, 120),
                            unreadCount: 0,
                          }
                        : r
                    )
                  )
                );
              } else {
                // Fallback to HTTP REST if socket timed out or failed
                api.messages
                  .send(roomId, trimmed, tempId)
                  .then((res) => {
                    upsertMessage(roomId, res.message);
                  })
                  .catch((httpErr: unknown) => {
                    setMessagesByRoom((prev) => {
                      const current = prev[roomId] ?? EMPTY_ROOM_MESSAGES;
                      return {
                        ...prev,
                        [roomId]: {
                          ...current,
                          items: current.items.map((m) =>
                            m.clientTempId === tempId
                              ? {
                                  ...m,
                                  status: 'failed',
                                  error:
                                    httpErr instanceof Error
                                      ? httpErr.message
                                      : ack?.error || 'Could not send message',
                                }
                              : m
                          ),
                        },
                      };
                    });
                  });
              }
              resolve();
            }
          );
        });
        return;
      }

      // Offline / socket reconnecting: try HTTP REST
      try {
        const res = await api.messages.send(roomId, trimmed, tempId);
        upsertMessage(roomId, res.message);
      } catch (httpErr) {
        setMessagesByRoom((prev) => {
          const current = prev[roomId] ?? EMPTY_ROOM_MESSAGES;
          return {
            ...prev,
            [roomId]: {
              ...current,
              items: current.items.map((m) =>
                m.clientTempId === tempId
                  ? {
                      ...m,
                      status: 'failed',
                      error:
                        httpErr instanceof Error ? httpErr.message : 'Network unavailable',
                    }
                  : m
              ),
            },
          };
        });
      }
    },
    [upsertMessage]
  );

  const editMessage = useCallback(async (messageId: string, content: string) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId) return;
    const res = await api.messages.edit(roomId, messageId, content);
    setMessagesByRoom((prev) => {
      const current = prev[roomId];
      if (!current) return prev;
      return {
        ...prev,
        [roomId]: {
          ...current,
          items: current.items.map((m) =>
            m.id === messageId ? { ...res.message, status: 'sent' } : m
          ),
        },
      };
    });
  }, []);

  const deleteMessage = useCallback(async (messageId: string) => {
    const roomId = activeRoomIdRef.current;
    if (!roomId) return;
    const res = await api.messages.remove(roomId, messageId);
    setMessagesByRoom((prev) => {
      const current = prev[roomId];
      if (!current) return prev;
      return {
        ...prev,
        [roomId]: {
          ...current,
          items: current.items.map((m) =>
            m.id === messageId ? { ...res.message, status: 'sent' } : m
          ),
        },
      };
    });
  }, []);

  const emitTypingStop = useCallback(() => {
    const roomId = activeRoomIdRef.current;
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (roomId && socketRef.current?.connected) {
      socketRef.current.emit('typing:stop', { roomId });
    }
    lastTypingEmitRef.current = 0;
  }, []);

  const emitTypingStart = useCallback(() => {
    const roomId = activeRoomIdRef.current;
    if (!roomId || !socketRef.current?.connected) return;
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1800) {
      socketRef.current.emit('typing:start', { roomId });
      lastTypingEmitRef.current = now;
    }
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = window.setTimeout(() => {
      emitTypingStop();
    }, 2800);
  }, [emitTypingStop]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  const activeMembers = useMemo(() => {
    if (!activeRoomId) return [];
    const base = membersByRoom[activeRoomId] ?? [];
    return base
      .map((m) => ({
        ...m,
        online: onlineUserIds.has(m.id) || (m.id === user?.id && connectionState === 'connected'),
      }))
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [activeRoomId, membersByRoom, onlineUserIds, user?.id, connectionState]);

  const activeMessagesState = useMemo(
    () => (activeRoomId ? (messagesByRoom[activeRoomId] ?? EMPTY_ROOM_MESSAGES) : EMPTY_ROOM_MESSAGES),
    [activeRoomId, messagesByRoom]
  );

  const typingInActiveRoom = useMemo(() => {
    if (!activeRoomId) return [];
    return Object.values(typingByRoom[activeRoomId] ?? {});
  }, [activeRoomId, typingByRoom]);

  return (
    <ChatContext.Provider
      value={{
        rooms,
        roomsLoading,
        roomsError,
        activeRoomId,
        activeRoom,
        activeMembers,
        membersLoading,
        activeMessagesState,
        onlineUserIds,
        typingInActiveRoom,
        connectionState,
        selectRoom,
        refreshRooms,
        createRoom,
        joinRoom,
        joinByInviteCode,
        leaveRoom,
        regenerateInviteCode,
        loadOlderMessages,
        sendMessage,
        editMessage,
        deleteMessage,
        emitTypingStart,
        emitTypingStop,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used inside ChatProvider');
  return ctx;
}
