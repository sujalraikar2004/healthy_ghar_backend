"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.cloudinaryService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const AppError_1 = require("../utils/AppError");
/** Uploads non-sensitive media to Cloudinary using a signed server-side upload. */
exports.cloudinaryService = {
    async upload(params) {
        if (!env_1.env.HAS_CLOUDINARY) {
            throw AppError_1.AppError.serviceUnavailable('Cloudinary is not configured', 'CLOUDINARY_UNCONFIGURED');
        }
        const timestamp = Math.floor(Date.now() / 1000);
        const resourceType = params.resourceType ?? 'image';
        const signatureBase = [`folder=${params.folder}`, params.publicId ? `public_id=${params.publicId}` : '', `timestamp=${timestamp}`]
            .filter(Boolean)
            .join('&');
        const signature = crypto_1.default.createHash('sha1').update(`${signatureBase}${env_1.env.CLOUDINARY_API_SECRET}`).digest('hex');
        const form = new FormData();
        const bytes = new Uint8Array(params.buffer.byteLength);
        bytes.set(params.buffer);
        form.append('file', new Blob([bytes.buffer]));
        form.append('api_key', env_1.env.CLOUDINARY_API_KEY);
        form.append('timestamp', String(timestamp));
        form.append('folder', params.folder);
        if (params.publicId)
            form.append('public_id', params.publicId);
        form.append('signature', signature);
        const response = await fetch(`https://api.cloudinary.com/v1_1/${env_1.env.CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`, {
            method: 'POST',
            body: form,
        });
        const data = (await response.json());
        if (!response.ok || !data.public_id || !data.secure_url) {
            throw AppError_1.AppError.serviceUnavailable(data.error?.message || 'Cloudinary upload failed', 'CLOUDINARY_UPLOAD_FAILED');
        }
        return {
            publicId: data.public_id,
            secureUrl: data.secure_url,
            resourceType: data.resource_type || resourceType,
            format: data.format,
        };
    },
};
