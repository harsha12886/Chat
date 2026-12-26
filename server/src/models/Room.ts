import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type RoomVisibility = 'public' | 'private';
export type RoomMemberRole = 'owner' | 'member';

export interface IRoomMember {
  userId: Types.ObjectId;
  role: RoomMemberRole;
  joinedAt: Date;
}

export interface IRoom extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  visibility: RoomVisibility;
  inviteCode?: string | null;
  createdBy: Types.ObjectId;
  members: IRoomMember[];
  lastMessageAt: Date | null;
  lastMessagePreview: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const roomMemberSchema = new Schema<IRoomMember>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roomSchema = new Schema<IRoom>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 48,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      default: '',
      maxlength: 180,
    },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
    },
    inviteCode: {
      type: String,
      default: undefined,
      maxlength: 32,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: {
      type: [roomMemberSchema],
      default: [],
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
    lastMessagePreview: {
      type: String,
      default: null,
      maxlength: 140,
    },
  },
  {
    timestamps: true,
  }
);

roomSchema.index({ inviteCode: 1 }, { unique: true, sparse: true });
roomSchema.index({ visibility: 1, lastMessageAt: -1, updatedAt: -1 });
roomSchema.index({ 'members.userId': 1 });

export const Room = mongoose.model<IRoom>('Room', roomSchema);

export function isRoomMember(room: Pick<IRoom, 'members'>, userId: string): boolean {
  return room.members.some((m) => m.userId.toString() === userId);
}

export function isRoomOwner(room: Pick<IRoom, 'members' | 'createdBy'>, userId: string): boolean {
  if (room.createdBy.toString() === userId) return true;
  return room.members.some((m) => m.userId.toString() === userId && m.role === 'owner');
}
