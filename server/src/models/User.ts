import mongoose, { Schema, type Document, type Types } from 'mongoose';

export const AVATAR_COLORS = [
  '#0d9488', // teal
  '#0284c7', // sky
  '#4f46e5', // indigo
  '#7c3aed', // violet
  '#db2777', // rose
  '#ea580c', // amber-orange
  '#059669', // emerald
  '#475569', // slate
] as const;

export interface IUser extends Document {
  _id: Types.ObjectId;
  username: string;
  email: string;
  passwordHash: string;
  displayName: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      minlength: 3,
      maxlength: 28,
      match: /^[a-z0-9_.-]+$/,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 50,
    },
    avatarColor: {
      type: String,
      default: () => AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? '#0d9488',
    },
    avatarUrl: {
      type: String,
      default: null,
      maxlength: 500,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 160,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model<IUser>('User', userSchema);

export interface PublicUserDTO {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string;
  lastSeenAt: string;
  email?: string;
}

export function serializeUser(
  user: Pick<IUser, '_id' | 'username' | 'displayName' | 'avatarColor' | 'avatarUrl' | 'bio' | 'lastSeenAt'> & {
    email?: string;
  },
  includeEmail = false
): PublicUserDTO {
  const dto: PublicUserDTO = {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    avatarUrl: user.avatarUrl ?? null,
    bio: user.bio ?? '',
    lastSeenAt: user.lastSeenAt instanceof Date ? user.lastSeenAt.toISOString() : new Date().toISOString(),
  };
  if (includeEmail && user.email) {
    dto.email = user.email;
  }
  return dto;
}
