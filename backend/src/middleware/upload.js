"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUploadMiddleware = exports.verifyFileMagicBytes = void 0;
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const storage_1 = require("../config/storage");
const AppError_1 = require("../utils/AppError");
const ALLOWED_EXTENSIONS = {
    prescription: new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
    image: new Set(['.jpg', '.jpeg', '.png', '.webp']),
    support: new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf']),
    doctorDoc: new Set(['.jpg', '.jpeg', '.png', '.pdf']),
};
/**
 * Validates actual file magic bytes rather than trusting client-supplied MIME/filename alone.
 */
const verifyFileMagicBytes = (buffer, mimeType) => {
    if (buffer.length < 4)
        return false;
    if (mimeType === 'application/pdf') {
        return buffer.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/jpeg') {
        return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
        return (buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47);
    }
    if (mimeType === 'image/webp') {
        return (buffer.length >= 12 &&
            buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP');
    }
    return false;
};
exports.verifyFileMagicBytes = verifyFileMagicBytes;
const createUploadMiddleware = (category, fieldName = 'file', maxCount = 5) => {
    const allowedMimes = storage_1.storageConfig.allowedMimeTypes[category];
    const allowedExts = ALLOWED_EXTENSIONS[category];
    const maxSize = storage_1.storageConfig.maxFileSizeBytes[category];
    const upload = (0, multer_1.default)({
        storage: multer_1.default.memoryStorage(),
        limits: {
            fileSize: maxSize,
            files: maxCount,
        },
        fileFilter: (_req, file, cb) => {
            const ext = path_1.default.extname(file.originalname).toLowerCase();
            if (!allowedMimes.includes(file.mimetype) || !allowedExts.has(ext)) {
                return cb(AppError_1.AppError.badRequest(`Unsupported file type. Allowed formats: ${Array.from(allowedExts).join(', ')}`, 'INVALID_FILE_TYPE'));
            }
            cb(null, true);
        },
    });
    const validateUploadedBuffers = (req, _res, next) => {
        const files = [];
        if (req.file)
            files.push(req.file);
        if (Array.isArray(req.files))
            files.push(...req.files);
        for (const file of files) {
            if (!(0, exports.verifyFileMagicBytes)(file.buffer, file.mimetype)) {
                return next(AppError_1.AppError.badRequest('File content does not match declared MIME type (failed signature check)', 'INVALID_FILE_SIGNATURE'));
            }
        }
        next();
    };
    return {
        single: [upload.single(fieldName), validateUploadedBuffers],
        array: [upload.array(fieldName, maxCount), validateUploadedBuffers],
    };
};
exports.createUploadMiddleware = createUploadMiddleware;
