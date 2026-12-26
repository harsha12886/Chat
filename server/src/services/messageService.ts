import mongoose, { Types } from 'mongoose';
import { Message, type IMessage } from '../models/Message.js';
import { Room, isRoomMember, type IRoom } from '../models/Room.js';
import { ReadState } from '../models/ReadState.js';
import { User, serializeUser, type PublicUserDTO } from '../models/User.js';
import { Errors } from '../utils/errors.js';
import { sanitizePlainText } from '../utils/sanitize.js';

export interface MessageDTO {
  id: string;
  roomId: string;
  senderId: string;
  sender: PublicUserDTO;
  content: string;
  clientTempId: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const UNKNOWN_USER: PublicUserDTO = {
  id: 'unknown',
  username: 'deleted-user',
  displayName: 'Former member',
  avatarColor: '#64748b',
  avatarUrl: null,
  bio: '',
  lastSeenAt: new Date(0).toISOString(),
};

export async function serializeMessages(messages: IMessage[]): Promise<MessageDTO[]> {
  if (messages.length === 0) return [];
  const senderIds = Array.from(new Set(messages.map((m) => m.senderId.toString())));
  const users = await User.find({ _id: { $in: senderIds } });
  const userMap = new Map<string, PublicUserDTO>();
  for (const u of users) {
    userMap.set(u._id.toString(), serializeUser(u, false));
  }

  return messages.map((msg) => ({
    id: msg._id.toString(),
    roomId: msg.roomId.toString(),
    senderId: msg.senderId.toString(),
    sender: userMap.get(msg.senderId.toString()) ?? {
      ...UNKNOWN_USER,
      id: msg.senderId.toString(),
    },
    content: msg.deletedAt ? '' : msg.content,
    clientTempId: msg.clientTempId ?? null,
    editedAt: msg.editedAt ? msg.editedAt.toISOString() : null,
    deletedAt: msg.deletedAt ? msg.deletedAt.toISOString() : null,
    createdAt: msg.createdAt.toISOString(),
    updatedAt: msg.updatedAt.toISOString(),
  }));
}

export async function requireMemberRoom(roomId: string, userId: string): Promise<IRoom> {
  if (!mongoose.Types.ObjectId.isValid(roomId)) {
    throw Errors.badRequest('Invalid room ID');
  }
  const room = await Room.findById(roomId);
  if (!room) {
    throw Errors.notFound('Room not found');
  }
  if (!isRoomMember(room, userId)) {
    throw Errors.forbidden('Join this room to access its messages');
  }
  return room;
}

export async function createRoomMessage(params: {
  roomId: string;
  userId: string;
  content: string;
  clientTempId?: string | null;
}): Promise<{ message: MessageDTO; room: IRoom; duplicate: boolean }> {
  const room = await requireMemberRoom(params.roomId, params.userId);
  const sanitized = sanitizePlainText(params.content);
  if (!sanitized) {
    throw Errors.badRequest('Message content cannot be empty');
  }
  if (sanitized.length > 4000) {
    throw Errors.badRequest('Message exceeds the 4,000 character limit');
  }

  const clientTempId =
    typeof params.clientTempId === 'string' && params.clientTempId.trim().length > 0
      ? params.clientTempId.trim().slice(0, 100)
      : null;

  // Idempotency guard for socket retries with the same clientTempId
  if (clientTempId) {
    const existing = await Message.findOne({
      roomId: room._id,
      senderId: new Types.ObjectId(params.userId),
      clientTempId,
    });
    if (existing) {
      const [dto] = await serializeMessages([existing]);
      if (dto) return { message: dto, room, duplicate: true };
    }
  }

  const msg = await Message.create({
    roomId: room._id,
    senderId: new Types.ObjectId(params.userId),
    content: sanitized,
    clientTempId,
  });

  room.lastMessageAt = msg.createdAt;
  room.lastMessagePreview = sanitized.replace(/\s+/g, ' ').slice(0, 120);
  await room.save();

  // Sender has read up to the message they just sent
  await ReadState.findOneAndUpdate(
    { userId: new Types.ObjectId(params.userId), roomId: room._id },
    { $set: { lastReadAt: msg.createdAt } },
    { upsert: true }
  );

  const [dto] = await serializeMessages([msg]);
  if (!dto) {
    throw new Error('Failed to serialize created message');
  }
  return { message: dto, room, duplicate: false };
}

export async function editRoomMessage(params: {
  roomId: string;
  messageId: string;
  userId: string;
  content: string;
}): Promise<MessageDTO> {
  await requireMemberRoom(params.roomId, params.userId);
  if (!mongoose.Types.ObjectId.isValid(params.messageId)) {
    throw Errors.badRequest('Invalid message ID');
  }

  const message = await Message.findOne({
    _id: new Types.ObjectId(params.messageId),
    roomId: new Types.ObjectId(params.roomId),
  });
  if (!message) {
    throw Errors.notFound('Message not found');
  }
  if (message.senderId.toString() !== params.userId) {
    throw Errors.forbidden('You can only edit your own messages');
  }
  if (message.deletedAt) {
    throw Errors.badRequest('Cannot edit a deleted message');
  }

  const sanitized = sanitizePlainText(params.content);
  if (!sanitized) {
    throw Errors.badRequest('Message content cannot be empty');
  }
  if (sanitized.length > 4000) {
    throw Errors.badRequest('Message exceeds the 4,000 character limit');
  }

  message.content = sanitized;
  message.editedAt = new Date();
  await message.save();

  const [dto] = await serializeMessages([message]);
  if (!dto) throw new Error('Failed to serialize edited message');
  return dto;
}

export async function deleteRoomMessage(params: {
  roomId: string;
  messageId: string;
  userId: string;
}): Promise<MessageDTO> {
  await requireMemberRoom(params.roomId, params.userId);
  if (!mongoose.Types.ObjectId.isValid(params.messageId)) {
    throw Errors.badRequest('Invalid message ID');
  }

  const message = await Message.findOne({
    _id: new Types.ObjectId(params.messageId),
    roomId: new Types.ObjectId(params.roomId),
  });
  if (!message) {
    throw Errors.notFound('Message not found');
  }
  if (message.senderId.toString() !== params.userId) {
    throw Errors.forbidden('You can only delete your own messages');
  }

  if (!message.deletedAt) {
    message.deletedAt = new Date();
    message.content = 'Message deleted';
    await message.save();
  }

  const [dto] = await serializeMessages([message]);
  if (!dto) throw new Error('Failed to serialize deleted message');
  return dto;
}
