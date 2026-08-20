import { Router } from 'express';
import * as notif from './controllers/notificationController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', notif.listNotifications);
router.get('/unread', notif.unreadCount);
router.post('/read-all', notif.markAllRead);
router.post('/:id/read', notif.markRead);

export default router;
