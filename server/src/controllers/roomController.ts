import crypto from 'node:crypto';
import type { Response, NextFunction } from 'express';
import mongoose, { Types } from 'mongoose';
import { Room, isRoomMember, isRoomOwner, type IRoom } from '../models/Room.js';
import { Message } from '../models/Message.js';
import { ReadState } from '../models/ReadState.js';
import { User, serializeUser } from '../models/User.js';
import { Errors } from '../utils/errors.js';
import { sanitizePlainText, sanitizeSingleLine, slugifyRoomName } from '../utils/sanitize.js';
import { isUserOnline } from '../socket/presence.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

function generateInviteCode(): string {
  return crypto.randomBytes(5).toString('hex').toUpperCase();
}

async function createUniqueSlug(name: string): Promise<string> {
  const base = slugifyRoomName(name);
  let candidate = base;
  let counter = 1;
  while (await Room.exists({ slug: candidate })) {
    counter += 1;
    candidate = `${base}-${counter}`;
  }
  return candidate;
}

async function serializeRoomSummary(room: IRoom, userId: string) {
  const member = isRoomMember(room, userId);
  let unreadCount = 0;

  if (member) {
    const readState = await ReadState.findOne({
      userId: new Types.ObjectId(userId),
      roomId: room._id,
    });
    const filter: Record<string, unknown> = {
      roomId: room._id,
      deletedAt: null,
      senderId: { $ne: new Types.ObjectId(userId) },
    };
    if (readState?.lastReadAt) {
      filter.createdAt = { $gt: readState.lastReadAt };
    }
    unreadCount = await Message.countDocuments(filter);
  }

  return {
    id: room._id.toString(),
    name: room.name,
    slug: room.slug,
    description: room.description,
    visibility: room.visibility,
    inviteCode:
      room.visibility === 'private' && member ? (room.inviteCode ?? null) : null,
    createdBy: room.createdBy.toString(),
    memberCount: room.members.length,
    isMember: member,
    isOwner: isRoomOwner(room, userId),
    unreadCount,
    lastMessageAt: room.lastMessageAt ? room.lastMessageAt.toISOString() : null,
    lastMessagePreview: member ? room.lastMessagePreview : null,
    createdAt: room.createdAt.toISOString(),
  };
}

export async function listMyRooms(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const rooms = await Room.find({
      'members.userId': new Types.ObjectId(userId),
    }).sort({ lastMessageAt: -1, updatedAt: -1 });

    const serialized = await Promise.all(rooms.map((room) => serializeRoomSummary(room, userId)));
    res.json({ rooms: serialized });
  } catch (err) {
    next(err);
  }
}

export async function discoverRooms(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const rooms = await Room.find({ visibility: 'public' }).sort({
      lastMessageAt: -1,
      createdAt: -1,
    });
    const serialized = await Promise.all(rooms.map((room) => serializeRoomSummary(room, userId)));
    res.json({ rooms: serialized });
  } catch (err) {
    next(err);
  }
}

export async function createRoom(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const name = sanitizeSingleLine(String(req.body.name ?? ''));
    const description = sanitizePlainText(String(req.body.description ?? '')).slice(0, 180);
    const visibility = req.body.visibility === 'private' ? 'private' : 'public';

    if (name.length < 2) {
      throw Errors.badRequest('Room name must be at least 2 characters long');
    }

    const slug = await createUniqueSlug(name);
    const inviteCode = visibility === 'private' ? generateInviteCode() : undefined;

    const room = await Room.create({
      name,
      slug,
      description,
      visibility,
      inviteCode,
      createdBy: new Types.ObjectId(userId),
      members: [{ userId: new Types.ObjectId(userId), role: 'owner', joinedAt: new Date() }],
    });

    await ReadState.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), roomId: room._id },
      { $set: { lastReadAt: new Date() } },
      { upsert: true }
    );

    const summary = await serializeRoomSummary(room, userId);
    res.status(201).json({ room: summary });
  } catch (err) {
    next(err);
  }
}

export async function getRoomDetail(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw Errors.badRequest('Invalid room ID');
    }

    const room = await Room.findById(roomId);
    if (!room) throw Errors.notFound('Room not found');

    if (room.visibility === 'private' && !isRoomMember(room, userId)) {
      throw Errors.forbidden('This private room requires an invite code');
    }

    const summary = await serializeRoomSummary(room, userId);
    const memberIds = room.members.map((m) => m.userId);
    const users = await User.find({ _id: { $in: memberIds } });
    const roleMap = new Map(room.members.map((m) => [m.userId.toString(), m.role]));

    const members = users
      .map((u) => ({
        ...serializeUser(u, false),
        role: roleMap.get(u._id.toString()) ?? 'member',
        online: isUserOnline(u._id.toString()),
      }))
      .sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return a.displayName.localeCompare(b.displayName);
      });

    res.json({ room: summary, members });
  } catch (err) {
    next(err);
  }
}

export async function joinRoom(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    const providedCode =
      typeof req.body?.inviteCode === 'string'
        ? req.body.inviteCode.trim().toUpperCase()
        : '';

    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw Errors.badRequest('Invalid room ID');
    }

    const room = await Room.findById(roomId);
    if (!room) throw Errors.notFound('Room not found');

    if (isRoomMember(room, userId)) {
      const summary = await serializeRoomSummary(room, userId);
      res.json({ room: summary, alreadyMember: true });
      return;
    }

    if (room.visibility === 'private') {
      if (!providedCode || providedCode !== room.inviteCode) {
        throw Errors.forbidden('A valid invite code is required to join this private room');
      }
    }

    room.members.push({ userId: new Types.ObjectId(userId), role: 'member', joinedAt: new Date() });
    await room.save();

    await ReadState.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), roomId: room._id },
      { $set: { lastReadAt: new Date() } },
      { upsert: true }
    );

    const io = req.app.get('io');
    if (io && req.user) {
      io.to(`room:${roomId}`).emit('room:member_joined', {
        roomId,
        member: {
          ...serializeUser(req.user, false),
          role: 'member',
          online: isUserOnline(userId),
        },
      });
    }

    const summary = await serializeRoomSummary(room, userId);
    res.json({ room: summary, alreadyMember: false });
  } catch (err) {
    next(err);
  }
}

export async function joinByInviteCode(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const code = String(req.body.inviteCode ?? '').trim().toUpperCase();
    if (!code) {
      throw Errors.badRequest('Invite code is required');
    }

    const room = await Room.findOne({ inviteCode: code, visibility: 'private' });
    if (!room) {
      throw Errors.notFound('No private room matches that invite code');
    }

    if (!isRoomMember(room, userId)) {
      room.members.push({
        userId: new Types.ObjectId(userId),
        role: 'member',
        joinedAt: new Date(),
      });
      await room.save();

      await ReadState.findOneAndUpdate(
        { userId: new Types.ObjectId(userId), roomId: room._id },
        { $set: { lastReadAt: new Date() } },
        { upsert: true }
      );

      const io = req.app.get('io');
      if (io && req.user) {
        io.to(`room:${room._id.toString()}`).emit('room:member_joined', {
          roomId: room._id.toString(),
          member: {
            ...serializeUser(req.user, false),
            role: 'member',
            online: isUserOnline(userId),
          },
        });
      }
    }

    const summary = await serializeRoomSummary(room, userId);
    res.json({ room: summary });
  } catch (err) {
    next(err);
  }
}

export async function leaveRoom(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw Errors.badRequest('Invalid room ID');
    }

    const room = await Room.findById(roomId);
    if (!room) throw Errors.notFound('Room not found');
    if (!isRoomMember(room, userId)) {
      throw Errors.badRequest('You are not a member of this room');
    }

    room.members = room.members.filter((m) => m.userId.toString() !== userId);
    await room.save();
    await ReadState.deleteOne({ userId: new Types.ObjectId(userId), roomId: room._id });

    const io = req.app.get('io');
    if (io) {
      io.to(`room:${roomId}`).emit('room:member_left', { roomId, userId });
    }

    res.json({ ok: true, roomId });
  } catch (err) {
    next(err);
  }
}

export async function regenerateInviteCode(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw Errors.badRequest('Invalid room ID');
    }

    const room = await Room.findById(roomId);
    if (!room) throw Errors.notFound('Room not found');
    if (room.visibility !== 'private') {
      throw Errors.badRequest('Only private rooms have invite codes');
    }
    if (!isRoomOwner(room, userId)) {
      throw Errors.forbidden('Only the room owner can regenerate the invite code');
    }

    room.inviteCode = generateInviteCode();
    await room.save();

    res.json({ inviteCode: room.inviteCode });
  } catch (err) {
    next(err);
  }
}

export async function markRoomRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.userId!;
    const roomId = String(req.params.roomId ?? '');
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw Errors.badRequest('Invalid room ID');
    }

    const room = await Room.findById(roomId);
    if (!room) throw Errors.notFound('Room not found');
    if (!isRoomMember(room, userId)) {
      throw Errors.forbidden('You are not a member of this room');
    }

    await ReadState.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), roomId: room._id },
      { $set: { lastReadAt: new Date() } },
      { upsert: true }
    );

    res.json({ ok: true, roomId });
  } catch (err) {
    next(err);
  }
}
