import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { Errors } from '../utils/errors.js';
import { User, type IUser } from '../models/User.js';

export interface AuthenticatedRequest extends Request {
  user?: IUser;
  userId?: string;
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  return null;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw Errors.unauthorized('Missing authentication token');
    }

    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) {
      throw Errors.unauthorized('Account no longer exists');
    }

    req.user = user;
    req.userId = user._id.toString();
    next();
  } catch (err) {
    if (err && typeof err === 'object' && 'statusCode' in err) {
      next(err);
      return;
    }
    next(Errors.unauthorized('Invalid or expired authentication token'));
  }
}
