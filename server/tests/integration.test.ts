import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient, type Socket } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { createSocketServer } from '../src/socket/index.js';
import { resetPresence } from '../src/socket/presence.js';

let mongod: MongoMemoryServer;
let httpServer: http.Server;
let baseUrl: string;
let app: ReturnType<typeof createApp>;

let aliceToken = '';
let bobToken = '';
let aliceId = '';
let bobId = '';
let publicRoomId = '';
let privateRoomId = '';
let privateInviteCode = '';
let sentMessageId = '';

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  app = createApp();
  httpServer = http.createServer(app);
  const io = createSocketServer(httpServer);
  app.set('io', io);

  await new Promise<void>((resolve) => {
    httpServer.listen(0, '127.0.0.1', () => resolve());
  });
  const address = httpServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('Could not bind test server');
  }
  baseUrl = `http://127.0.0.1:${address.port}`;
}, 60_000);

afterAll(async () => {
  resetPresence();
  const io = app.get('io');
  io?.close();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  await mongoose.disconnect();
  await mongod.stop();
});

function connectSocket(token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    });
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => reject(err));
  });
}

describe('Roomline API & Socket.io Integration', () => {
  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('roomline-api');
  });

  it('registers users, hashes passwords, rejects duplicates, and validates login', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      username: 'alice_t',
      email: 'alice@example.test',
      password: 'StrongPassword!1',
      displayName: 'Alice Mercer',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.token).toBeTruthy();
    expect(regA.body.user.passwordHash).toBeUndefined();
    aliceToken = regA.body.token;
    aliceId = regA.body.user.id;

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/register').send({
      username: 'alice_other',
      email: 'alice@example.test',
      password: 'StrongPassword!1',
    });
    expect(dup.status).toBe(409);

    const regB = await request(app).post('/api/auth/register').send({
      username: 'bob_t',
      email: 'bob@example.test',
      password: 'StrongPassword!2',
      displayName: 'Bob Carter',
    });
    expect(regB.status).toBe(201);
    bobToken = regB.body.token;
    bobId = regB.body.user.id;

    // Wrong password rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      identifier: 'alice@example.test',
      password: 'WrongPassword!',
    });
    expect(badLogin.status).toBe(401);

    // Valid login succeeds
    const goodLogin = await request(app).post('/api/auth/login').send({
      identifier: 'alice_t',
      password: 'StrongPassword!1',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.id).toBe(aliceId);

    // Protected /me requires JWT
    const unauthMe = await request(app).get('/api/auth/me');
    expect(unauthMe.status).toBe(401);

    const authMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(authMe.status).toBe(200);
    expect(authMe.body.user.displayName).toBe('Alice Mercer');
  });

  it('updates user profile safely with XSS sanitization', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        displayName: '<b>Alice</b> Mercer',
        bio: 'Testing <script>alert(1)</script> real-time chat',
        avatarColor: '#4f46e5',
      });
    expect(res.status).toBe(200);
    expect(res.body.user.displayName).toBe('Alice Mercer');
    expect(res.body.user.bio).not.toContain('<script');
    expect(res.body.user.bio).toContain('real-time chat');
  });

  it('creates public & private rooms and enforces membership & invite code security', async () => {
    const pub = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'Product Pulse',
        description: 'Open room for daily syncs',
        visibility: 'public',
      });
    expect(pub.status).toBe(201);
    publicRoomId = pub.body.room.id;

    const priv = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        name: 'Core Vault',
        description: 'Invite only',
        visibility: 'private',
      });
    expect(priv.status).toBe(201);
    privateRoomId = priv.body.room.id;
    privateInviteCode = priv.body.room.inviteCode;
    expect(privateInviteCode).toBeTruthy();

    // Private room must NOT appear in discover list for Bob
    const discover = await request(app)
      .get('/api/rooms/discover')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(discover.status).toBe(200);
    const ids = discover.body.rooms.map((r: { id: string }) => r.id);
    expect(ids).toContain(publicRoomId);
    expect(ids).not.toContain(privateRoomId);

    // Bob cannot read or post to private room without joining
    const forbiddenDetail = await request(app)
      .get(`/api/rooms/${privateRoomId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(forbiddenDetail.status).toBe(403);

    const forbiddenMsgs = await request(app)
      .get(`/api/rooms/${privateRoomId}/messages`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(forbiddenMsgs.status).toBe(403);

    const wrongCode = await request(app)
      .post(`/api/rooms/${privateRoomId}/join`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode: 'WRONGCODE' });
    expect(wrongCode.status).toBe(403);

    // Bob joins public room successfully
    const joinPub = await request(app)
      .post(`/api/rooms/${publicRoomId}/join`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(joinPub.status).toBe(200);
    expect(joinPub.body.room.isMember).toBe(true);

    // Alice regenerates invite code; old code stops working
    const regen = await request(app)
      .post(`/api/rooms/${privateRoomId}/invite/regenerate`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(regen.status).toBe(200);
    const oldCode = privateInviteCode;
    privateInviteCode = regen.body.inviteCode;
    expect(privateInviteCode).not.toBe(oldCode);

    const staleJoin = await request(app)
      .post('/api/rooms/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode: oldCode });
    expect(staleJoin.status).toBe(404);

    // Valid invite code works
    const validJoin = await request(app)
      .post('/api/rooms/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode: privateInviteCode });
    expect(validJoin.status).toBe(200);
    expect(validJoin.body.room.id).toBe(privateRoomId);
  });

  it('sanitizes XSS payloads, supports search, cursor pagination, and owner-only edit/delete', async () => {
    // Send XSS payload via REST
    const xssRes = await request(app)
      .post(`/api/rooms/${publicRoomId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        content: '<script>alert("xss")</script><img src=x onerror=alert(1)>Safe launch note',
        clientTempId: 'temp-xss-1',
      });
    expect(xssRes.status).toBe(201);
    expect(xssRes.body.message.content).toBe('Safe launch note');
    expect(xssRes.body.message.content).not.toContain('<script');
    expect(xssRes.body.message.content).not.toContain('onerror');
    sentMessageId = xssRes.body.message.id;

    // Duplicate clientTempId is idempotent
    const dupRes = await request(app)
      .post(`/api/rooms/${publicRoomId}/messages`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        content: 'Safe launch note',
        clientTempId: 'temp-xss-1',
      });
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.message.id).toBe(sentMessageId);

    // Bob cannot edit or delete Alice's message
    const bobEdit = await request(app)
      .patch(`/api/rooms/${publicRoomId}/messages/${sentMessageId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ content: 'Hacked' });
    expect(bobEdit.status).toBe(403);

    const bobDelete = await request(app)
      .delete(`/api/rooms/${publicRoomId}/messages/${sentMessageId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(bobDelete.status).toBe(403);

    // Alice edits her own message
    const aliceEdit = await request(app)
      .patch(`/api/rooms/${publicRoomId}/messages/${sentMessageId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ content: 'Updated milestone note' });
    expect(aliceEdit.status).toBe(200);
    expect(aliceEdit.body.message.content).toBe('Updated milestone note');
    expect(aliceEdit.body.message.editedAt).toBeTruthy();

    // Seed several more messages for pagination test
    for (let i = 1; i <= 5; i += 1) {
      await request(app)
        .post(`/api/rooms/${publicRoomId}/messages`)
        .set('Authorization', `Bearer ${bobToken}`)
        .send({ content: `History entry #${i}` });
    }

    const page1 = await request(app)
      .get(`/api/rooms/${publicRoomId}/messages?limit=3`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.messages.length).toBe(3);
    expect(page1.body.hasMore).toBe(true);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app)
      .get(`/api/rooms/${publicRoomId}/messages?limit=3&before=${page1.body.nextCursor}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(page2.status).toBe(200);
    expect(page2.body.messages.length).toBe(3);

    // Ensure no overlap between page1 and page2
    const ids1 = new Set(page1.body.messages.map((m: { id: string }) => m.id));
    for (const m of page2.body.messages) {
      expect(ids1.has(m.id)).toBe(false);
    }

    // Search returns matching messages
    const search = await request(app)
      .get(`/api/rooms/${publicRoomId}/messages/search?q=milestone`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(search.status).toBe(200);
    expect(search.body.messages.length).toBe(1);
    expect(search.body.messages[0].id).toBe(sentMessageId);

    // Alice deletes her message
    const del = await request(app)
      .delete(`/api/rooms/${publicRoomId}/messages/${sentMessageId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(del.status).toBe(200);
    expect(del.body.message.deletedAt).toBeTruthy();
    expect(del.body.message.content).toBe('');
  });

  it('rejects unauthenticated Socket.io handshakes and delivers real-time events across two users', async () => {
    await expect(connectSocket('invalid.jwt.token')).rejects.toThrow();

    const aliceSocket = await connectSocket(aliceToken);
    const bobSocket = await connectSocket(bobToken);

    try {
      await new Promise<void>((resolve) => {
        aliceSocket.emit('room:join', { roomId: publicRoomId }, () => resolve());
      });
      await new Promise<void>((resolve) => {
        bobSocket.emit('room:join', { roomId: publicRoomId }, () => resolve());
      });

      // Presence sync includes both users
      const typingPromise = new Promise<{ userId: string; isTyping: boolean }>((resolve) => {
        bobSocket.on('typing:update', (payload) => {
          if (payload.roomId === publicRoomId && payload.isTyping) {
            resolve(payload);
          }
        });
      });

      aliceSocket.emit('typing:start', { roomId: publicRoomId });
      const typingPayload = await typingPromise;
      expect(typingPayload.userId).toBe(aliceId);
      expect(typingPayload.isTyping).toBe(true);

      // Real-time message delivery
      const msgPromise = new Promise<{ content: string; senderId: string }>((resolve) => {
        bobSocket.on('message:new', (payload) => {
          if (payload.message.content === 'Hello live socket world') {
            resolve(payload.message);
          }
        });
      });

      await new Promise<void>((resolve, reject) => {
        aliceSocket.emit(
          'message:send',
          {
            roomId: publicRoomId,
            content: 'Hello live socket world',
            clientTempId: 'ws-temp-1',
          },
          (ack: { ok: boolean; error?: string }) => {
            if (ack.ok) resolve();
            else reject(new Error(ack.error));
          }
        );
      });

      const received = await msgPromise;
      expect(received.senderId).toBe(aliceId);
      expect(received.content).toBe('Hello live socket world');

      // Unauthorized socket join attempt on room Bob left
      await request(app)
        .post(`/api/rooms/${privateRoomId}/leave`)
        .set('Authorization', `Bearer ${bobToken}`);

      const unauthorizedJoinAck = await new Promise<{ ok: boolean }>((resolve) => {
        bobSocket.emit('room:join', { roomId: privateRoomId }, (ack: { ok: boolean }) =>
          resolve(ack)
        );
      });
      expect(unauthorizedJoinAck.ok).toBe(false);

      // Offline presence fires when Bob disconnects
      const offlinePromise = new Promise<{ userId: string; status: string }>((resolve) => {
        aliceSocket.on('presence:update', (payload) => {
          if (payload.userId === bobId && payload.status === 'offline') {
            resolve(payload);
          }
        });
      });

      bobSocket.disconnect();
      const offlineEvent = await offlinePromise;
      expect(offlineEvent.userId).toBe(bobId);
      expect(offlineEvent.status).toBe('offline');
    } finally {
      aliceSocket.disconnect();
      bobSocket.disconnect();
    }
  });
});
