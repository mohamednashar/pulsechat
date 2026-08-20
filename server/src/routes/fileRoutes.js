import { Router } from 'express';
import * as file from './controllers/fileController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);
router.post('/', file.upload.single('file'), file.uploadFile);
router.get('/:id', file.getFile);

export default router;
