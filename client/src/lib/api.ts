import type { ApiErrorPayload, ChatMessage, RoomSummary, UserProfile } from '@/types';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';
const TOKEN_KEY = 'roomline-token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[]>;

  constructor(status: number, code: string, message: string, details?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errPayload = data as ApiErrorPayload | null;
    const message =
      errPayload?.error?.message || `Request failed (${res.status})`;
    const code = errPayload?.error?.code || 'REQUEST_ERROR';
    throw new ApiError(res.status, code, message, errPayload?.error?.details);
  }

  return data as T;
}

export const api = {
  auth: {
    register: (body: {
      username: string;
      email: string;
      password: string;
      displayName?: string;
    }) =>
      request<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    login: (body: { identifier: string; password: string }) =>
      request<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
    me: () => request<{ user: UserProfile }>('/api/auth/me'),
  },
  users: {
    updateProfile: (body: {
      displayName?: string;
      bio?: string;
      avatarColor?: string;
      avatarUrl?: string | null;
    }) =>
      request<{ user: UserProfile }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
  },
  rooms: {
    list: () => request<{ rooms: RoomSummary[] }>('/api/rooms'),
    discover: () => request<{ rooms: RoomSummary[] }>('/api/rooms/discover'),
    create: (body: { name: string; description?: string; visibility: 'public' | 'private' }) =>
      request<{ room: RoomSummary }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    detail: (roomId: string) =>
      request<{ room: RoomSummary; members: UserProfile[] }>(`/api/rooms/${roomId}`),
    join: (roomId: string, inviteCode?: string) =>
      request<{ room: RoomSummary; alreadyMember?: boolean }>(`/api/rooms/${roomId}/join`, {
        method: 'POST',
        body: JSON.stringify(inviteCode ? { inviteCode } : {}),
      }),
    joinByCode: (inviteCode: string) =>
      request<{ room: RoomSummary }>('/api/rooms/join-by-code', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      }),
    leave: (roomId: string) =>
      request<{ ok: boolean; roomId: string }>(`/api/rooms/${roomId}/leave`, {
        method: 'POST',
      }),
    regenerateInvite: (roomId: string) =>
      request<{ inviteCode: string }>(`/api/rooms/${roomId}/invite/regenerate`, {
        method: 'POST',
      }),
    markRead: (roomId: string) =>
      request<{ ok: boolean }>(`/api/rooms/${roomId}/read`, { method: 'POST' }),
  },
  messages: {
    list: (roomId: string, params?: { before?: string; limit?: number }) => {
      const sp = new URLSearchParams();
      if (params?.before) sp.set('before', params.before);
      if (params?.limit) sp.set('limit', String(params.limit));
      const qs = sp.toString();
      return request<{
        messages: ChatMessage[];
        hasMore: boolean;
        nextCursor: string | null;
      }>(`/api/rooms/${roomId}/messages${qs ? `?${qs}` : ''}`);
    },
    search: (roomId: string, q: string) =>
      request<{ messages: ChatMessage[] }>(
        `/api/rooms/${roomId}/messages/search?q=${encodeURIComponent(q)}`
      ),
    send: (roomId: string, content: string, clientTempId?: string) =>
      request<{ message: ChatMessage }>(`/api/rooms/${roomId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content, clientTempId }),
      }),
    edit: (roomId: string, messageId: string, content: string) =>
      request<{ message: ChatMessage }>(`/api/rooms/${roomId}/messages/${messageId}`, {
        method: 'PATCH',
        body: JSON.stringify({ content }),
      }),
    remove: (roomId: string, messageId: string) =>
      request<{ message: ChatMessage }>(`/api/rooms/${roomId}/messages/${messageId}`, {
        method: 'DELETE',
      }),
  },
};
