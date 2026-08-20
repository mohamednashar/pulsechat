import multer from 'multer';
import mongoose from 'mongoose';
import { getGridFSBucket } from '../../config/db.js';
import { AppError, asyncHandler } from '../../utils/helpers.js';

const MAX_SIZE = 25 * 1024 * 1024; // 25 MB

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE },
});

function isImage(mime) {
  return /^image\//.test(mime || '');
}

export const uploadFile = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError(400, 'No file provided');
  const bucket = getGridFSBucket();
  const uploadStream = bucket.openUploadStream(req.file.originalname, {
    contentType: req.file.mimetype,
    metadata: { uploadedBy: String(req.user._id) },
  });

  const id = await new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', () => resolve(uploadStream.id));
    uploadStream.end(req.file.buffer);
  });

  res.status(201).json({
    file: {
      id: String(id),
      name: req.file.originalname,
      mime: req.file.mimetype,
      size: req.file.size,
      kind: isImage(req.file.mimetype) ? 'image' : 'file',
    },
  });
});

export const getFile = asyncHandler(async (req, res) => {
  const bucket = getGridFSBucket();
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid file id');
  const _id = new mongoose.Types.ObjectId(req.params.id);

  const file = await bucket.find({ _id }).next();
  if (!file) throw new AppError(404, 'File not found');

  res.setHeader('Content-Type', file.contentType || 'application/octet-stream');
  res.setHeader('Content-Length', file.length);
  if (req.query.download) {
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(file.filename)}"`);
  }

  const stream = bucket.openDownloadStream(_id);
  stream.on('error', () => {
    if (!res.headersSent) res.status(500).json({ message: 'Error streaming file' });
  });
  stream.pipe(res);
});
