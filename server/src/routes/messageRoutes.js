import { Router } from 'express';
import * as msg from './controllers/messageController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
         router.get('/', msg.listMessages);
         router.get('/calls', msg.callHistory);
router.post('/', msg.sendMessage);
router.post('/translate', msg.translateMessage);
router.post('/starred', msg.starredMessages);
router.get('/starred/all', msg.allStarredMessages);
router.patch('/:id', msg.editMessage);
router.delete('/:id', msg.deleteMessage);
router.post('/:id/reactions', msg.reactToMessage);
router.post('/:id/poll/vote', msg.votePoll);
router.post('/:id/read', msg.readMessages);
router.post('/:id/star', msg.toggleStar);
router.post('/:id/forward', msg.forward);
router.get('/:id/read-by', msg.readBy);

export default router;
