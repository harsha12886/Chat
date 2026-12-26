import type { Response, NextFunction } from 'express';
import mongoose, { Types } from 'mongoose';
import { Message } from '../models/Message.js';
import { Errors } from '../utils/errors.js';
import { escapeRegex } from '../utils/sanitize.js';
import {
  createRoomMessage,
  deleteRoomMessage,
  editRoomMessage,
  requireMemberRoom,
  serializeMessages,
} from '../services/messageService.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

export async function getMessages(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    await requireMemberRoom(roomId, userId);

    const limitRaw = Number(req.query.limit ?? 30);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 30;
    const before = typeof req.query.before === 'string' ? req.query.before : null;

    const query: Record<string, unknown> = { roomId: new Types.ObjectId(roomId) };

    if (before) {
      if (mongoose.Types.ObjectId.isValid(before)) {
        const pivot = await Message.findById(before).select('createdAt _id');
        if (pivot) {
          query.$or = [
            { createdAt: { $lt: pivot.createdAt } },
            { createdAt: pivot.createdAt, _id: { $lt: pivot._id } },
          ];
        }
      } else {
        const date = new Date(before);
        if (!Number.isNaN(date.getTime())) {
          query.createdAt = { $lt: date };
        }
      }
    }

    const docs = await Message.find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1);

    const hasMore = docs.length > limit;
    const slice = hasMore ? docs.slice(0, limit) : docs;
    const chronological = slice.reverse();
    const messages = await serializeMessages(chronological);

    const oldest = messages[0];
    res.json({
      messages,
      hasMore,
      nextCursor: hasMore && oldest ? oldest.id : null,
    });
  } catch (err) {
    next(err);
  }
}

export async function searchMessages(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    await requireMemberRoom(roomId, userId);

    const rawQ = String(req.query.q ?? '').trim();
    if (!rawQ || rawQ.length < 1) {
      res.json({ messages: [] });
      return;
    }

    const escaped = escapeRegex(rawQ.slice(0, 100));
    const docs = await Message.find({
      roomId: new Types.ObjectId(roomId),
      deletedAt: null,
      content: { $regex: escaped, $options: 'i' },
    })
      .sort({ createdAt: -1 })
      .limit(30);

    const messages = await serializeMessages(docs);
    res.json({ messages });
  } catch (err) {
    next(err);
  }
}

export async function postMessage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    const { message, duplicate } = await createRoomMessage({
      roomId,
      userId,
      content: String(req.body.content ?? ''),
      clientTempId: req.body.clientTempId ?? null,
    });

    const io = req.app.get('io');
    if (io && !duplicate) {
      io.to(`room:${roomId}`).emit('message:new', { message });
    }

    res.status(duplicate ? 200 : 201).json({ message });
  } catch (err) {
    next(err);
  }
}

export async function patchMessage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    const messageId = String(req.params.messageId ?? '');
    const message = await editRoomMessage({
      roomId,
      messageId,
      userId,
      content: String(req.body.content ?? ''),
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`room:${roomId}`).emit('message:updated', { message });
    }

    res.json({ message });
  } catch (err) {
    next(err);
  }
}

export async function removeMessage(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    const messageId = String(req.params.messageId ?? '');
    if (!roomId || !messageId) {
      throw Errors.badRequest('Room ID and message ID are required');
    }

    const message = await deleteRoomMessage({
      roomId,
      messageId,
      userId,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`room:${roomId}`).emit('message:deleted', { message });
    }

    res.json({ message });
  } catch (err) {
    next(err);
  }
}
