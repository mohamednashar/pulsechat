import { Router } from 'express';
import * as convo from './controllers/conversationController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.get('/', convo.listConversations);
router.post('/dm', convo.createDM);
router.post('/group', convo.createGroup);
router.get('/:id', convo.getConversation);
router.patch('/:id', convo.updateConversation);
router.post('/:id/participants', convo.addParticipants);
router.delete('/:id/participants/:userId', convo.removeParticipant);
router.patch('/:id/participants/:userId/role', convo.setParticipantRole);
router.delete('/:id/leave', convo.leaveConversation);
router.post('/:id/pin', convo.togglePin);
router.post('/:id/archive', convo.toggleArchive);
router.delete('/:id', convo.deleteConversation);
router.get('/:id/stats', convo.groupStats);

export default router;
