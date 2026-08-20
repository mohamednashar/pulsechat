import { Router } from 'express';
import * as sched from './controllers/scheduledController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/messages/scheduled', sched.listScheduled);
router.post('/messages/scheduled', sched.createScheduled);
router.patch('/messages/scheduled/:id', sched.reschedule);
router.delete('/messages/scheduled/:id', sched.cancelScheduled);

router.get('/reminders', sched.listReminders);
router.post('/reminders', sched.createReminder);
router.delete('/reminders/:id', sched.deleteReminder);

export default router;
