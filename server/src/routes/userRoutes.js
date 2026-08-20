import { Router } from 'express';
import * as user from './controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/search', user.searchUsers);
router.put('/me', user.updateProfile);
router.get('/me/blocks', user.listBlockedUsers);
router.post('/:id/block', user.blockUserHandler);
router.delete('/:id/block', user.unblockUserHandler);
router.get('/:id/block-status', user.getBlockStatus);
router.get('/:id', user.getProfile);

export default router;
