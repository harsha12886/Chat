import { Router } from 'express';
import { z } from 'zod';
import {
  listMyRooms,
  discoverRooms,
  createRoom,
  getRoomDetail,
  joinRoom,
  joinByInviteCode,
  leaveRoom,
  regenerateInviteCode,
  markRoomRead,
} from '../controllers/roomController.js';
import {
  getMessages,
  searchMessages,
  postMessage,
  patchMessage,
  removeMessage,
} from '../controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(48),
  description: z.string().max(180).optional(),
  visibility: z.enum(['public', 'private']).default('public'),
});

const joinRoomSchema = z.object({
  inviteCode: z.string().trim().max(32).optional(),
});

const joinByInviteSchema = z.object({
  inviteCode: z.string().trim().min(4, 'Invite code is required').max(32),
});

const messageContentSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(4000),
  clientTempId: z.string().max(100).nullable().optional(),
});

const editMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(4000),
});

router.use(requireAuth);

router.get('/', listMyRooms);
router.get('/discover', discoverRooms);
router.post('/', validate(createRoomSchema), createRoom);
router.post('/join-by-code', validate(joinByInviteSchema), joinByInviteCode);

router.get('/:roomId', getRoomDetail);
router.post('/:roomId/join', validate(joinRoomSchema), joinRoom);
router.post('/:roomId/leave', leaveRoom);
router.post('/:roomId/invite/regenerate', regenerateInviteCode);
router.post('/:roomId/read', markRoomRead);

router.get('/:roomId/messages', getMessages);
router.get('/:roomId/messages/search', searchMessages);
router.post('/:roomId/messages', validate(messageContentSchema), postMessage);
router.patch('/:roomId/messages/:messageId', validate(editMessageSchema), patchMessage);
router.delete('/:roomId/messages/:messageId', removeMessage);

export default router;
