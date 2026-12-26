import { Router } from 'express';
import { z } from 'zod';
import { updateProfile, getUserById } from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AVATAR_COLORS } from '../models/User.js';

const router = Router();

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(50).optional(),
  bio: z.string().max(160).optional(),
  avatarColor: z
    .enum(AVATAR_COLORS as unknown as [string, ...string[]])
    .optional(),
  avatarUrl: z.string().max(500).nullable().optional(),
});

router.patch('/me', requireAuth, validate(updateProfileSchema), updateProfile);
router.get('/:userId', requireAuth, getUserById);

export default router;
