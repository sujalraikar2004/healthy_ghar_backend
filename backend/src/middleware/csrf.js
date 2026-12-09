"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.csrfProtection = exports.setCsrfCookie = exports.generateCsrfToken = exports.CSRF_HEADER_NAME = exports.CSRF_COOKIE_NAME = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const AppError_1 = require("../utils/AppError");
exports.CSRF_COOKIE_NAME = 'csrfToken';
exports.CSRF_HEADER_NAME = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
// Public pre-auth or cryptographically signed webhook endpoints exempt from CSRF double-submit
const CSRF_EXEMPT_PATH_PREFIXES = [
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/auth/admin-register',
    '/api/v1/auth/verify-email',
    '/api/v1/auth/resend-email-otp',
    '/api/v1/auth/forgot-password',
    '/api/v1/auth/verify-reset-otp',
    '/api/v1/auth/reset-password',
    '/api/v1/auth/accept-invitation',
    '/api/v1/payments/webhook',
];
const generateCsrfToken = () => {
    return crypto_1.default.randomBytes(32).toString('hex');
};
exports.generateCsrfToken = generateCsrfToken;
const setCsrfCookie = (res, token) => {
    const isSecure = env_1.env.IS_PROD || env_1.env.COOKIE_SECURE;
    res.cookie(exports.CSRF_COOKIE_NAME, token, {
        httpOnly: false, // readable by frontend JS to echo in X-CSRF-Token header
        secure: isSecure,
        sameSite: isSecure && env_1.env.COOKIE_SAME_SITE === 'none' ? 'none' : env_1.env.COOKIE_SAME_SITE,
        domain: env_1.env.COOKIE_DOMAIN || undefined,
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
};
exports.setCsrfCookie = setCsrfCookie;
const csrfProtection = (req, _res, next) => {
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
        return next();
    }
    // Requests authenticating exclusively via Bearer header (non-cookie API clients) are not vulnerable to browser CSRF
    const hasAuthCookie = Boolean(req.cookies?.accessToken || req.cookies?.refreshToken);
    if (!hasAuthCookie) {
        return next();
    }
    const fullPath = req.originalUrl.split('?')[0];
    if (CSRF_EXEMPT_PATH_PREFIXES.some((prefix) => fullPath.startsWith(prefix))) {
        return next();
    }
    const cookieToken = req.cookies?.[exports.CSRF_COOKIE_NAME];
    const headerToken = req.headers[exports.CSRF_HEADER_NAME];
    if (typeof cookieToken !== 'string' || typeof headerToken !== 'string' || !cookieToken || !headerToken) {
        return next(AppError_1.AppError.forbidden('Missing CSRF protection token', 'CSRF_TOKEN_MISSING'));
    }
    const a = Buffer.from(cookieToken);
    const b = Buffer.from(headerToken);
    if (a.length !== b.length || !crypto_1.default.timingSafeEqual(a, b)) {
        return next(AppError_1.AppError.forbidden('Invalid CSRF protection token', 'CSRF_TOKEN_INVALID'));
    }
    next();
};
exports.csrfProtection = csrfProtection;
