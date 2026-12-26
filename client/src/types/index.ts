export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  avatarUrl: string | null;
  bio: string;
  lastSeenAt: string;
  email?: string;
  online?: boolean;
  role?: 'owner' | 'member';
}

export type RoomVisibility = 'public' | 'private';

export interface RoomSummary {
  id: string;
  name: string;
  slug: string;
  description: string;
  visibility: RoomVisibility;
  inviteCode: string | null;
  createdBy: string;
  memberCount: number;
  isMember: boolean;
  isOwner: boolean;
  unreadCount: number;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  createdAt: string;
}

export type MessageStatus = 'sent' | 'sending' | 'failed';

export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  sender: UserProfile;
  content: string;
  clientTempId: string | null;
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  status?: MessageStatus;
  error?: string;
}

export interface TypingEntry {
  userId: string;
  displayName: string;
  updatedAt: number;
}

export type ConnectionState = 'connected' | 'connecting' | 'reconnecting' | 'disconnected';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[]>;
  };
}
