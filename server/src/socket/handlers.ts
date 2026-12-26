import type { Server, Socket } from 'socket.io';
import { Types } from 'mongoose';
import { Room, isRoomMember } from '../models/Room.js';
import {
  createRoomMessage,
  editRoomMessage,
  deleteRoomMessage,
} from '../services/messageService.js';
import { logger } from '../utils/logger.js';

interface SocketUserData {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
}

interface AckResponse<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  data?: T;
}

function createSlidingLimiter(maxEvents: number, windowMs: number) {
  const timestamps: number[] = [];
  return () => {
    const now = Date.now();
    while (timestamps.length > 0 && now - (timestamps[0] ?? 0) > windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxEvents) {
      return false;
    }
    timestamps.push(now);
    return true;
  };
}

export function registerSocketHandlers(io: Server, socket: Socket): void {
  const user = socket.data.user as SocketUserData;
  const allowMessage = createSlidingLimiter(20, 10_000);
  const allowTyping = createSlidingLimiter(15, 5_000);

  // Join all rooms the user belongs to automatically so unread counters & notifications work live
  Room.find({ 'members.userId': new Types.ObjectId(user.id) })
    .select('_id')
    .then((rooms) => {
      for (const room of rooms) {
        void socket.join(`room:${room._id.toString()}`);
      }
    })
    .catch((err) => {
      logger.error('Failed to auto-join socket rooms', {
        userId: user.id,
        error: err instanceof Error ? err.message : String(err),
      });
    });

  socket.on(
    'room:join',
    async (payload: { roomId?: string }, ack?: (res: AckResponse) => void) => {
      try {
        const roomId = payload?.roomId;
        if (!roomId || !Types.ObjectId.isValid(roomId)) {
          ack?.({ ok: false, error: 'Invalid room ID' });
          return;
        }
        const room = await Room.findById(roomId).select('members');
        if (!room || !isRoomMember(room, user.id)) {
          ack?.({ ok: false, error: 'Unauthorized to join this room' });
          return;
        }
        await socket.join(`room:${roomId}`);
        ack?.({ ok: true, data: { roomId } });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to join room',
        });
      }
    }
  );

  socket.on('room:leave', async (payload: { roomId?: string }, ack?: (res: AckResponse) => void) => {
    const roomId = payload?.roomId;
    if (roomId && Types.ObjectId.isValid(roomId)) {
      await socket.leave(`room:${roomId}`);
      socket.to(`room:${roomId}`).emit('typing:update', {
        roomId,
        userId: user.id,
        displayName: user.displayName,
        isTyping: false,
      });
    }
    ack?.({ ok: true });
  });

  socket.on(
    'message:send',
    async (
      payload: { roomId?: string; content?: string; clientTempId?: string },
      ack?: (res: AckResponse) => void
    ) => {
      if (!allowMessage()) {
        ack?.({ ok: false, error: 'Sending messages too quickly. Please wait a moment.' });
        return;
      }
      try {
        const roomId = String(payload?.roomId ?? '');
        const content = String(payload?.content ?? '');
        const clientTempId = payload?.clientTempId ?? null;

        const { message, duplicate } = await createRoomMessage({
          roomId,
          userId: user.id,
          content,
          clientTempId,
        });

        await socket.join(`room:${roomId}`);

        if (!duplicate) {
          io.to(`room:${roomId}`).emit('message:new', { message });
          // Clear typing state on send
          socket.to(`room:${roomId}`).emit('typing:update', {
            roomId,
            userId: user.id,
            displayName: user.displayName,
            isTyping: false,
          });
        }

        ack?.({ ok: true, data: { message } });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to send message',
        });
      }
    }
  );

  socket.on(
    'message:edit',
    async (
      payload: { roomId?: string; messageId?: string; content?: string },
      ack?: (res: AckResponse) => void
    ) => {
      try {
        const message = await editRoomMessage({
          roomId: String(payload?.roomId ?? ''),
          messageId: String(payload?.messageId ?? ''),
          userId: user.id,
          content: String(payload?.content ?? ''),
        });
        io.to(`room:${message.roomId}`).emit('message:updated', { message });
        ack?.({ ok: true, data: { message } });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to edit message',
        });
      }
    }
  );

  socket.on(
    'message:delete',
    async (
      payload: { roomId?: string; messageId?: string },
      ack?: (res: AckResponse) => void
    ) => {
      try {
        const message = await deleteRoomMessage({
          roomId: String(payload?.roomId ?? ''),
          messageId: String(payload?.messageId ?? ''),
          userId: user.id,
        });
        io.to(`room:${message.roomId}`).emit('message:deleted', { message });
        ack?.({ ok: true, data: { message } });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to delete message',
        });
      }
    }
  );

  socket.on('typing:start', async (payload: { roomId?: string }) => {
    if (!allowTyping()) return;
    const roomId = payload?.roomId;
    if (!roomId || !Types.ObjectId.isValid(roomId)) return;
    if (!socket.rooms.has(`room:${roomId}`)) return;

    socket.to(`room:${roomId}`).emit('typing:update', {
      roomId,
      userId: user.id,
      displayName: user.displayName,
      isTyping: true,
    });
  });

  socket.on('typing:stop', async (payload: { roomId?: string }) => {
    const roomId = payload?.roomId;
    if (!roomId || !Types.ObjectId.isValid(roomId)) return;
    if (!socket.rooms.has(`room:${roomId}`)) return;

    socket.to(`room:${roomId}`).emit('typing:update', {
      roomId,
      userId: user.id,
      displayName: user.displayName,
      isTyping: false,
    });
  });
}
