import type { Response, NextFunction } from 'express';
import { User, serializeUser } from '../models/User.js';
import { Errors } from '../utils/errors.js';
import { sanitizePlainText, sanitizeSingleLine, safeAvatarUrl } from '../utils/sanitize.js';
import { isUserOnline } from '../socket/presence.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user;
    if (!user) throw Errors.unauthorized();

    if (typeof req.body.displayName === 'string') {
      const cleaned = sanitizeSingleLine(req.body.displayName);
      if (!cleaned) throw Errors.badRequest('Display name cannot be empty');
      user.displayName = cleaned.slice(0, 50);
    }

    if (typeof req.body.bio === 'string') {
      user.bio = sanitizePlainText(req.body.bio).slice(0, 160);
    }

    if (typeof req.body.avatarColor === 'string') {
      user.avatarColor = req.body.avatarColor;
    }

    if (req.body.avatarUrl !== undefined) {
      if (req.body.avatarUrl === null || req.body.avatarUrl === '') {
        user.avatarUrl = null;
      } else {
        const safe = safeAvatarUrl(String(req.body.avatarUrl));
        if (!safe) {
          throw Errors.badRequest('Avatar URL must be a valid http(s) URL');
        }
        user.avatarUrl = safe;
      }
    }

    await user.save();

    res.json({
      user: {
        ...serializeUser(user, true),
        online: isUserOnline(user._id.toString()),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getUserById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) throw Errors.notFound('User not found');

    res.json({
      user: {
        ...serializeUser(user, false),
        online: isUserOnline(user._id.toString()),
      },
    });
  } catch (err) {
    next(err);
  }
}
