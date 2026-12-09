"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.storageConfig = void 0;
const path_1 = __importDefault(require("path"));
const env_1 = require("./env");
exports.storageConfig = {
    provider: env_1.env.STORAGE_PROVIDER,
    bucket: env_1.env.STORAGE_BUCKET,
    region: env_1.env.STORAGE_REGION,
    endpoint: env_1.env.STORAGE_ENDPOINT,
    accessKey: env_1.env.STORAGE_ACCESS_KEY,
    secretKey: env_1.env.STORAGE_SECRET_KEY,
    signedUrlSecret: env_1.env.STORAGE_SIGNED_URL_SECRET,
    signedUrlTtlSeconds: 300, // 5-minute short-lived signed URLs for sensitive documents
    privateRootDir: path_1.default.resolve(process.cwd(), 'backend', 'private_storage'),
    allowedMimeTypes: {
        prescription: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
        image: ['image/jpeg', 'image/png', 'image/webp'],
        support: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
        doctorDoc: ['image/jpeg', 'image/png', 'application/pdf'],
    },
    maxFileSizeBytes: {
        prescription: 10 * 1024 * 1024, // 10 MB
        image: 5 * 1024 * 1024, // 5 MB
        support: 10 * 1024 * 1024,
        doctorDoc: 10 * 1024 * 1024,
    },
};
