"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const crypto_1 = __importDefault(require("crypto"));
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
// Ephemeral in-memory secrets for local dev only when env vars are unset.
// Production requires explicit JWT_ACCESS_SECRET and JWT_REFRESH_SECRET.
const ephemeralAccessSecret = crypto_1.default.randomBytes(32).toString('hex');
const ephemeralRefreshSecret = crypto_1.default.randomBytes(32).toString('hex');
const ephemeralSignedUrlSecret = crypto_1.default.randomBytes(32).toString('hex');
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'test', 'production']).default('development'),
    PORT: zod_1.z.coerce.number().int().positive().default(3000),
    API_PREFIX: zod_1.z.string().default('/api/v1'),
    ADMIN_BOOTSTRAP_TOKEN: zod_1.z.string().optional().default(''),
    APP_URL: zod_1.z.string().optional().default('http://localhost:3000'),
    MONGODB_URI: zod_1.z.string().optional().default(''),
    JWT_ACCESS_SECRET: zod_1.z.string().optional().default(''),
    JWT_REFRESH_SECRET: zod_1.z.string().optional().default(''),
    JWT_ACCESS_EXPIRES_IN: zod_1.z.string().default('15m'),
    JWT_REFRESH_EXPIRES_IN: zod_1.z.string().default('7d'),
    BCRYPT_SALT_ROUNDS: zod_1.z.coerce.number().int().min(10).max(15).default(12),
    COOKIE_DOMAIN: zod_1.z.string().optional().default(''),
    COOKIE_SECURE: zod_1.z
        .string()
        .optional()
        .transform((v) => v === 'true'),
    COOKIE_SAME_SITE: zod_1.z.enum(['strict', 'lax', 'none']).default('lax'),
    FRONTEND_URL: zod_1.z.string().default('http://localhost:3000'),
    ADMIN_FRONTEND_URL: zod_1.z.string().default('http://localhost:3000'),
    CORS_ORIGINS: zod_1.z.string().default('http://localhost:3000,http://localhost:5173'),
    SMTP_HOST: zod_1.z.string().default('smtp.gmail.com'),
    SMTP_PORT: zod_1.z.coerce.number().int().positive().default(587),
    SMTP_SECURE: zod_1.z
        .string()
        .optional()
        .transform((v) => v === 'true'),
    SMTP_USER: zod_1.z.string().optional().default(''),
    SMTP_PASS: zod_1.z.string().optional().default(''),
    // Backwards-compatible names used by common Nodemailer examples.
    EMAIL_USER: zod_1.z.string().optional().default(''),
    EMAIL_PASSWORD: zod_1.z.string().optional().default(''),
    SMTP_FROM_EMAIL: zod_1.z.string().optional().default(''),
    SMTP_FROM_NAME: zod_1.z.string().default('MediCare Pharmacy'),
    // WhatsApp OTP delivery through Fast2SMS
    FAST2SMS_API_KEY: zod_1.z.string().optional().default(''),
    FAST2SMS_WHATSAPP_MESSAGE_ID: zod_1.z.string().default('10575'),
    FAST2SMS_WHATSAPP_PHONE_NUMBER_ID: zod_1.z.string().default('976877535502983'),
    OTP_EXPIRY_MINUTES: zod_1.z.coerce.number().int().min(1).max(30).default(5),
    OTP_RESEND_COOLDOWN_SECONDS: zod_1.z.coerce.number().int().min(10).max(600).default(60),
    OTP_MAX_ATTEMPTS: zod_1.z.coerce.number().int().min(1).max(10).default(5),
    REDIS_URL: zod_1.z.string().optional().default(''),
    STORAGE_PROVIDER: zod_1.z.enum(['s3', 'local_private']).default('local_private'),
    STORAGE_BUCKET: zod_1.z.string().default('medicare-private-docs'),
    STORAGE_REGION: zod_1.z.string().default('ap-south-1'),
    STORAGE_ENDPOINT: zod_1.z.string().optional().default(''),
    STORAGE_ACCESS_KEY: zod_1.z.string().optional().default(''),
    STORAGE_SECRET_KEY: zod_1.z.string().optional().default(''),
    STORAGE_SIGNED_URL_SECRET: zod_1.z.string().optional().default(''),
    // Cloudinary is intended for public/catalogue media. Keep prescriptions and
    // other sensitive documents on private storage/S3.
    CLOUDINARY_CLOUD_NAME: zod_1.z.string().optional().default(''),
    CLOUDINARY_API_KEY: zod_1.z.string().optional().default(''),
    CLOUDINARY_API_SECRET: zod_1.z.string().optional().default(''),
    RAZORPAY_KEY_ID: zod_1.z.string().optional().default(''),
    RAZORPAY_KEY_SECRET: zod_1.z.string().optional().default(''),
    RAZORPAY_WEBHOOK_SECRET: zod_1.z.string().optional().default(''),
    SHIPPING_PROVIDER: zod_1.z.string().default('dev_simulation'),
    SHIPPING_API_KEY: zod_1.z.string().optional().default(''),
    LOG_LEVEL: zod_1.z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});
const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    throw new Error('Environment validation failed');
}
const raw = parsed.data;
if (raw.NODE_ENV === 'production') {
    if (!raw.JWT_ACCESS_SECRET || raw.JWT_ACCESS_SECRET.length < 32) {
        throw new Error('JWT_ACCESS_SECRET (>=32 chars) is required in production');
    }
    if (!raw.JWT_REFRESH_SECRET || raw.JWT_REFRESH_SECRET.length < 32) {
        throw new Error('JWT_REFRESH_SECRET (>=32 chars) is required in production');
    }
    if (!raw.MONGODB_URI) {
        throw new Error('MONGODB_URI is required in production');
    }
    if (!raw.ADMIN_BOOTSTRAP_TOKEN || raw.ADMIN_BOOTSTRAP_TOKEN.length < 32) {
        throw new Error('ADMIN_BOOTSTRAP_TOKEN (>=32 chars) is required in production');
    }
    if (!raw.RAZORPAY_KEY_ID || !raw.RAZORPAY_KEY_SECRET || !raw.RAZORPAY_WEBHOOK_SECRET) {
        throw new Error('RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET are required in production');
    }
    if (!raw.REDIS_URL) {
        throw new Error('REDIS_URL is required in production for queues and session-safe background work');
    }
    if (!(raw.SMTP_USER || raw.EMAIL_USER) || !(raw.SMTP_PASS || raw.EMAIL_PASSWORD)) {
        throw new Error('SMTP_USER/SMTP_PASS or EMAIL_USER/EMAIL_PASSWORD are required in production');
    }
    if (!raw.FAST2SMS_API_KEY) {
        throw new Error('FAST2SMS_API_KEY is required in production for OTP delivery');
    }
    if (raw.SHIPPING_PROVIDER === 'dev_simulation' || !raw.SHIPPING_API_KEY) {
        throw new Error('A real SHIPPING_PROVIDER and SHIPPING_API_KEY are required in production');
    }
}
exports.env = {
    ...raw,
    JWT_ACCESS_SECRET: raw.JWT_ACCESS_SECRET || ephemeralAccessSecret,
    JWT_REFRESH_SECRET: raw.JWT_REFRESH_SECRET || ephemeralRefreshSecret,
    STORAGE_SIGNED_URL_SECRET: raw.STORAGE_SIGNED_URL_SECRET || ephemeralSignedUrlSecret,
    IS_PROD: raw.NODE_ENV === 'production',
    IS_TEST: raw.NODE_ENV === 'test',
    CORS_ORIGIN_LIST: Array.from(new Set([
        ...raw.CORS_ORIGINS.split(',').map((s) => s.trim()),
        raw.FRONTEND_URL.trim(),
        raw.ADMIN_FRONTEND_URL.trim(),
        raw.APP_URL.trim(),
    ].filter(Boolean))),
    HAS_SMTP: Boolean(raw.SMTP_HOST && (raw.SMTP_USER || raw.EMAIL_USER) && (raw.SMTP_PASS || raw.EMAIL_PASSWORD)),
    HAS_FAST2SMS: Boolean(raw.FAST2SMS_API_KEY),
    HAS_CLOUDINARY: Boolean(raw.CLOUDINARY_CLOUD_NAME && raw.CLOUDINARY_API_KEY && raw.CLOUDINARY_API_SECRET),
    HAS_RAZORPAY: Boolean(raw.RAZORPAY_KEY_ID && raw.RAZORPAY_KEY_SECRET),
    HAS_REDIS: Boolean(raw.REDIS_URL),
    HAS_S3: Boolean(raw.STORAGE_PROVIDER === 's3' &&
        raw.STORAGE_BUCKET &&
        raw.STORAGE_ACCESS_KEY &&
        raw.STORAGE_SECRET_KEY),
};
