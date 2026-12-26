import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { User } from '../models/User.js';
import { logger } from '../utils/logger.js';
import {
  addOnlineSocket,
  removeOnlineSocket,
  getOnlineUserIds,
} from './presence.js';
import { registerSocketHandlers } from './handlers.js';

export function createSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.allowedOrigins,
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // Authenticate every WebSocket handshake with JWT
  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : typeof socket.handshake.headers.authorization === 'string' &&
              socket.handshake.headers.authorization.startsWith('Bearer ')
            ? socket.handshake.headers.authorization.slice(7).trim()
            : '';

      if (!authToken) {
        next(new Error('UNAUTHORIZED: Missing authentication token'));
        return;
      }

      const payload = verifyAccessToken(authToken);
      const user = await User.findById(payload.sub);
      if (!user) {
        next(new Error('UNAUTHORIZED: Account not found'));
        return;
      }

      socket.data.user = {
        id: user._id.toString(),
        username: user.username,
        displayName: user.displayName,
        avatarColor: user.avatarColor,
      };
      next();
    } catch {
      next(new Error('UNAUTHORIZED: Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as {
      id: string;
      username: string;
      displayName: string;
    };

    const { becameOnline } = addOnlineSocket(user.id, socket.id);

    // Send snapshot of currently online user IDs to the connecting client
    socket.emit('presence:sync', { onlineUserIds: getOnlineUserIds() });

    if (becameOnline) {
      io.emit('presence:update', {
        userId: user.id,
        status: 'online',
        lastSeenAt: new Date().toISOString(),
      });
    }

    registerSocketHandlers(io, socket);

    socket.on('disconnect', async () => {
      const { becameOffline } = removeOnlineSocket(user.id, socket.id);
      if (becameOffline) {
        const lastSeenAt = new Date();
        try {
          await User.findByIdAndUpdate(user.id, { $set: { lastSeenAt } });
        } catch (err) {
          logger.warn('Failed to persist lastSeenAt', {
            userId: user.id,
            error: err instanceof Error ? err.message : String(err),
          });
        }
        io.emit('presence:update', {
          userId: user.id,
          status: 'offline',
          lastSeenAt: lastSeenAt.toISOString(),
        });
      }
    });
  });

  return io;
}
