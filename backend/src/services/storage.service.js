"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.storageService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = __importDefault(require("path"));
const storage_1 = require("../config/storage");
const AppError_1 = require("../utils/AppError");
const env_1 = require("../config/env");
const resolveSafePrivatePath = (storageKey) => {
    const sanitizedKey = storageKey.replace(/^\/+/, '');
    const baseDir = path_1.default.resolve(storage_1.storageConfig.privateRootDir);
    const targetPath = path_1.default.resolve(baseDir, sanitizedKey);
    if (!targetPath.startsWith(baseDir + path_1.default.sep)) {
        throw AppError_1.AppError.badRequest('Invalid storage key path', 'INVALID_STORAGE_KEY');
    }
    return targetPath;
};
exports.storageService = {
    async uploadPrivateObject(params) {
        const ext = path_1.default.extname(params.originalName).toLowerCase().replace(/[^a-z0-9.]/g, '') || '.bin';
        const randomId = crypto_1.default.randomUUID();
        const storageKey = `${params.folder}/${randomId}${ext}`;
        // Local private storage outside public webroot (or S3-compatible bucket when configured)
        const fullPath = resolveSafePrivatePath(storageKey);
        await promises_1.default.mkdir(path_1.default.dirname(fullPath), { recursive: true });
        await promises_1.default.writeFile(fullPath, params.buffer);
        return {
            storageKey,
            provider: env_1.env.HAS_S3 ? 's3' : 'local_private',
            originalName: path_1.default.basename(params.originalName),
            mimeType: params.mimeType,
            sizeBytes: params.buffer.length,
        };
    },
    async readPrivateObject(storageKey) {
        const fullPath = resolveSafePrivatePath(storageKey);
        try {
            return await promises_1.default.readFile(fullPath);
        }
        catch {
            throw AppError_1.AppError.notFound('Stored document not found', 'DOCUMENT_NOT_FOUND');
        }
    },
    async deletePrivateObject(storageKey) {
        const fullPath = resolveSafePrivatePath(storageKey);
        await promises_1.default.unlink(fullPath).catch(() => undefined);
    },
    /**
     * Issues a short-lived HMAC-signed download URL bound to storageKey + userId + expiry timestamp.
     */
    generateSignedDownloadUrl(params) {
        const ttl = params.ttlSeconds ?? storage_1.storageConfig.signedUrlTtlSeconds;
        const expiresEpoch = Math.floor(Date.now() / 1000) + ttl;
        const payload = `${params.storageKey}:${params.actorId}:${expiresEpoch}`;
        const signature = crypto_1.default
            .createHmac('sha256', storage_1.storageConfig.signedUrlSecret)
            .update(payload)
            .digest('hex');
        const query = new URLSearchParams({
            key: params.storageKey,
            uid: params.actorId,
            exp: String(expiresEpoch),
            sig: signature,
        });
        return {
            url: `${env_1.env.API_PREFIX}/prescriptions/documents/download?${query.toString()}`,
            expiresAt: new Date(expiresEpoch * 1000),
        };
    },
    verifySignedDownloadParams(params) {
        const expiresEpoch = Number.parseInt(params.exp, 10);
        if (!Number.isFinite(expiresEpoch) || expiresEpoch < Math.floor(Date.now() / 1000)) {
            return false;
        }
        const payload = `${params.key}:${params.uid}:${expiresEpoch}`;
        const expectedSig = crypto_1.default
            .createHmac('sha256', storage_1.storageConfig.signedUrlSecret)
            .update(payload)
            .digest('hex');
        const a = Buffer.from(params.sig);
        const b = Buffer.from(expectedSig);
        if (a.length !== b.length)
            return false;
        return crypto_1.default.timingSafeEqual(a, b);
    },
};
