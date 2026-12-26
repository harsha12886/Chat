import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Room } from '../models/Room.js';
import { Message } from '../models/Message.js';
import { ReadState } from '../models/ReadState.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { logger } from '../utils/logger.js';

interface SeedUserDef {
  username: string;
  email: string;
  displayName: string;
  avatarColor: string;
  bio: string;
}

const SEED_USERS: SeedUserDef[] = [
  {
    username: 'elena',
    email: 'elena@roomline.local',
    displayName: 'Elena Brooks',
    avatarColor: '#0d9488',
    bio: 'Product architect focused on fast, calm messaging workflows.',
  },
  {
    username: 'devon',
    email: 'devon@roomline.local',
    displayName: 'Devon Park',
    avatarColor: '#4f46e5',
    bio: 'Systems engineer keeping real-time delivery snappy.',
  },
  {
    username: 'samira',
    email: 'samira@roomline.local',
    displayName: 'Samira Patel',
    avatarColor: '#db2777',
    bio: 'Design director shaping adaptive interfaces.',
  },
  {
    username: 'noah',
    email: 'noah@roomline.local',
    displayName: 'Noah Bennett',
    avatarColor: '#0284c7',
    bio: 'QA lead automating edge cases and performance checks.',
  },
];

export async function seedIfEmpty(): Promise<{ seeded: boolean; inviteCode?: string }> {
  const existingRooms = await Room.countDocuments();
  if (existingRooms > 0) {
    return { seeded: false };
  }

  logger.info('Seeding default neutral Roomline rooms and sample messages');

  const demoPasswordHash = await bcrypt.hash('RoomlineDemo!23', 10);

  const users = [];
  for (const def of SEED_USERS) {
    let user = await User.findOne({ email: def.email });
    if (!user) {
      user = await User.create({
        ...def,
        passwordHash: demoPasswordHash,
        lastSeenAt: new Date(),
      });
    }
    users.push(user);
  }

  const [elena, devon, samira, noah] = users;
  if (!elena || !devon || !samira || !noah) {
    throw new Error('Failed to create seed users');
  }

  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000);

  const general = await Room.create({
    name: 'general',
    slug: 'general',
    description: 'Welcome space for everyday updates, quick questions, and live conversations.',
    visibility: 'public',
    createdBy: elena._id,
    members: users.map((u, idx) => ({
      userId: u._id,
      role: idx === 0 ? 'owner' : 'member',
      joinedAt: minsAgo(240),
    })),
  });

  const designLab = await Room.create({
    name: 'design-lab',
    slug: 'design-lab',
    description: 'Adaptive layouts, typography studies, and light/dark contrast reviews.',
    visibility: 'public',
    createdBy: samira._id,
    members: [elena, samira, devon].map((u, idx) => ({
      userId: u._id,
      role: idx === 1 ? 'owner' : 'member',
      joinedAt: minsAgo(200),
    })),
  });

  const releaseNotes = await Room.create({
    name: 'release-notes',
    slug: 'release-notes',
    description: 'Changelog summaries, deployment checklists, and verification milestones.',
    visibility: 'public',
    createdBy: devon._id,
    members: [devon, noah, elena].map((u, idx) => ({
      userId: u._id,
      role: idx === 0 ? 'owner' : 'member',
      joinedAt: minsAgo(180),
    })),
  });

  const random = await Room.create({
    name: 'random',
    slug: 'random',
    description: 'Off-topic chats, weekend plans, playlists, and coffee recommendations.',
    visibility: 'public',
    createdBy: noah._id,
    members: [noah, samira].map((u, idx) => ({
      userId: u._id,
      role: idx === 0 ? 'owner' : 'member',
      joinedAt: minsAgo(160),
    })),
  });

  const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();
  const opsVault = await Room.create({
    name: 'Ops Vault',
    slug: 'ops-vault',
    description: 'Invite-only room for private coordination and sensitive checklists.',
    visibility: 'private',
    inviteCode,
    createdBy: elena._id,
    members: [{ userId: elena._id, role: 'owner', joinedAt: minsAgo(120) }],
  });

  const seedMessages = async (
    room: typeof general,
    items: Array<{ user: typeof elena; content: string; mins: number }>
  ) => {
    for (const item of items) {
      const ts = minsAgo(item.mins);
      await Message.create({
        roomId: room._id,
        senderId: item.user._id,
        content: item.content,
        createdAt: ts,
        updatedAt: ts,
      });
    }
    const last = items[items.length - 1];
    if (last) {
      room.lastMessageAt = minsAgo(last.mins);
      room.lastMessagePreview = last.content.slice(0, 120);
      await room.save();
    }
  };

  await seedMessages(general, [
    {
      user: elena,
      content: 'Welcome to Roomline! Feel free to create new rooms, explore public spaces, or start a live thread.',
      mins: 118,
    },
    {
      user: devon,
      content: 'Socket reconnection and optimistic message delivery are running smoothly across multiple tabs.',
      mins: 95,
    },
    {
      user: samira,
      content: 'Try toggling Light, Dark, or System mode in the top bar—both surfaces adjust contrast and ambient depth live.',
      mins: 72,
    },
    {
      user: noah,
      content: 'Search and history pagination are indexed in MongoDB, so jumping back through older threads stays instant.',
      mins: 41,
    },
    {
      user: elena,
      content: 'If you need a private space, create a Private Room and share its generated invite code with teammates.',
      mins: 18,
    },
  ]);

  await seedMessages(designLab, [
    {
      user: samira,
      content: 'Shared a fresh contrast pass for message bubbles and subtle glass dividers.',
      mins: 85,
    },
    {
      user: devon,
      content: 'The translucent sidebar looks super clean on both 375px mobile and 1440px desktop.',
      mins: 60,
    },
    {
      user: elena,
      content: 'Love how the typing indicator settles in without shifting the scroll position.',
      mins: 32,
    },
  ]);

  await seedMessages(releaseNotes, [
    {
      user: devon,
      content: 'v1.0 checklist: JWT handshake auth, XSS sanitization, rate limiting, and indexed cursor pagination are all live.',
      mins: 105,
    },
    {
      user: noah,
      content: 'Verified concurrent messaging, edit/delete sync, and private room access denial across two browser sessions.',
      mins: 44,
    },
  ]);

  await seedMessages(random, [
    {
      user: noah,
      content: 'Favorite focus playlist while shipping features this week? Drop links or album names below.',
      mins: 76,
    },
    {
      user: samira,
      content: 'Mostly ambient piano and warm lo-fi synths. Keeps the rhythm steady without lyrics.',
      mins: 50,
    },
  ]);

  await seedMessages(opsVault, [
    {
      user: elena,
      content: 'Private vault initialized. Share the invite code only with approved members.',
      mins: 110,
    },
  ]);

  for (const user of users) {
    await ReadState.findOneAndUpdate(
      { userId: user._id, roomId: general._id },
      { $set: { lastReadAt: minsAgo(18) } },
      { upsert: true }
    );
  }

  logger.info('Seed complete', {
    users: users.length,
    rooms: 5,
    privateInviteCode: inviteCode,
  });

  return { seeded: true, inviteCode };
}

// Allow running directly via `npm run seed`
const isDirectRun =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/seed.ts');

if (isDirectRun) {
  connectDatabase()
    .then(async () => {
      const result = await seedIfEmpty();
      console.log(result.seeded ? 'Seeded default Roomline data.' : 'Database already contains rooms; skipping seed.');
      if (result.inviteCode) {
        console.log(`Sample private room invite code (Ops Vault): ${result.inviteCode}`);
      }
      await disconnectDatabase();
      process.exit(0);
    })
    .catch(async (err: unknown) => {
      console.error('Seed failed:', err);
      await disconnectDatabase().catch(() => {});
      process.exit(1);
    });
}
