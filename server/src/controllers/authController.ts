import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { User, serializeUser, AVATAR_COLORS } from '../models/User.js';
import { Room } from '../models/Room.js';
import { signAccessToken } from '../utils/jwt.js';
import { Errors } from '../utils/errors.js';
import { sanitizeSingleLine } from '../utils/sanitize.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

const BCRYPT_ROUNDS = 10;

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawUsername = String(req.body.username ?? '').toLowerCase().trim();
    const rawEmail = String(req.body.email ?? '').toLowerCase().trim();
    const rawPassword = String(req.body.password ?? '');
    const rawDisplayName = sanitizeSingleLine(String(req.body.displayName ?? rawUsername));

    const existing = await User.findOne({
      $or: [{ email: rawEmail }, { username: rawUsername }],
    });
    if (existing) {
      if (existing.email === rawEmail) {
        throw Errors.conflict('An account with that email already exists.');
      }
      throw Errors.conflict('That username is already taken.');
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);
    const avatarColor =
      AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? '#0d9488';

    const user = await User.create({
      username: rawUsername,
      email: rawEmail,
      passwordHash,
      displayName: rawDisplayName || rawUsername,
      avatarColor,
      lastSeenAt: new Date(),
    });

    // Automatically add newly registered users to #general if it exists
    const generalRoom = await Room.findOne({ slug: 'general', visibility: 'public' });
    if (generalRoom && !generalRoom.members.some((m) => m.userId.toString() === user._id.toString())) {
      generalRoom.members.push({ userId: user._id, role: 'member', joinedAt: new Date() });
      await generalRoom.save();
    }

    const token = signAccessToken({ sub: user._id.toString(), username: user.username });

    res.status(201).json({
      token,
      user: serializeUser(user, true),
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const identifier = String(req.body.identifier ?? req.body.email ?? '').toLowerCase().trim();
    const password = String(req.body.password ?? '');

    const user = await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
    }).select('+passwordHash');

    if (!user) {
      throw Errors.unauthorized('Invalid email/username or password.');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw Errors.unauthorized('Invalid email/username or password.');
    }

    user.lastSeenAt = new Date();
    await user.save();

    const token = signAccessToken({ sub: user._id.toString(), username: user.username });

    res.json({
      token,
      user: serializeUser(user, true),
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.user) {
      req.user.lastSeenAt = new Date();
      await req.user.save();
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function me(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw Errors.unauthorized();
    }
    res.json({ user: serializeUser(req.user, true) });
  } catch (err) {
    next(err);
  }
}
