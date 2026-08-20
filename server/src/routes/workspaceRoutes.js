import { Router } from 'express';
import * as ws from './controllers/workspaceController.js';
import * as file from './controllers/fileController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/', ws.listWorkspaces);
router.post('/', ws.createWorkspace);
router.get('/:id', ws.getWorkspace);
router.patch('/:id', ws.updateWorkspace);
router.delete('/:id', ws.deleteWorkspace);

router.get('/:id/members', ws.listMembers);
router.post('/:id/members', ws.addMember);
router.patch('/:id/members/:userId/role', ws.changeRole);
router.delete('/:id/members/:userId', ws.removeMember);
router.delete('/:id/leave', ws.leaveWorkspace);

router.get('/:id/chat', ws.workspaceChat);
router.post('/:id/chat', ws.sendWorkspaceChat);

router.get('/:id/tasks', ws.listTasks);
router.post('/:id/tasks', ws.createTask);
router.get('/:id/tasks/:taskId', ws.getTask);
router.patch('/:id/tasks/:taskId', ws.updateTask);
router.delete('/:id/tasks/:taskId', ws.deleteTask);
router.post('/:id/tasks/:taskId/start', ws.startTask);
router.post('/:id/tasks/:taskId/submit', ws.submitTask);
router.post('/:id/tasks/:taskId/review', ws.reviewTask);
router.post('/:id/tasks/:taskId/comments', ws.commentTask);

router.get('/:id/notes', ws.listNotes);
router.post('/:id/notes', ws.createNote);
router.patch('/:id/notes/:noteId', ws.updateNote);
router.delete('/:id/notes/:noteId', ws.deleteNote);

router.get('/:id/events', ws.listEvents);
router.post('/:id/events', ws.createEvent);
router.patch('/:id/events/:eventId', ws.updateEvent);
router.delete('/:id/events/:eventId', ws.deleteEvent);

router.get('/:id/files', ws.listWorkspaceFiles);
router.post('/:id/files', file.upload.single('file'), ws.uploadWorkspaceFile);
router.delete('/:id/files/:fileId', ws.deleteWorkspaceFile);

router.get('/:id/activity', ws.listActivity);
router.get('/:id/stats', ws.workspaceStats);

export default router;
