import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { HTTP_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

export const ensureUploadSubdir = (subdir) => {
  const dirPath = path.join(UPLOADS_ROOT, subdir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
};

const createDiskUpload = ({ subdir, allowedMimeTypes, maxSizeMb, fieldName }) => {
  const targetDir = ensureUploadSubdir(subdir);

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 12);
      cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (allowedMimeTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new ApiError(HTTP_STATUS.BAD_REQUEST, `Unsupported file type: ${file.mimetype}`));
      }
    },
  }).single(fieldName);

  return (req, res, next) => {
    upload(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new ApiError(HTTP_STATUS.BAD_REQUEST, `File exceeds ${maxSizeMb}MB limit`)
          );
        }
        return next(new ApiError(HTTP_STATUS.BAD_REQUEST, err.message));
      }
      return next(err);
    });
  };
};

export const uploadAvatar = createDiskUpload({
  subdir: 'avatars',
  fieldName: 'avatar',
  maxSizeMb: 2,
  allowedMimeTypes: ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'],
});

export const uploadTaskAttachment = createDiskUpload({
  subdir: 'tasks',
  fieldName: 'file',
  maxSizeMb: 5,
  allowedMimeTypes: [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ],
});

export const removeUploadedFile = (relativeUrl = '') => {
  if (!relativeUrl || !relativeUrl.startsWith('/uploads/')) return;
  const relPath = relativeUrl.replace(/^\/uploads\//, '');
  const resolved = path.resolve(UPLOADS_ROOT, relPath);
  if (!resolved.startsWith(UPLOADS_ROOT)) return;

  fs.unlink(resolved, () => {});
};
