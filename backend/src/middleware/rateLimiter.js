"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.passwordResetRateLimiter = exports.otpRateLimiter = exports.loginRateLimiter = exports.globalApiLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const env_1 = require("../config/env");
const buildLimiter = (windowMs, max, message, code) => (0, express_rate_limit_1.default)({
    windowMs,
    max: env_1.env.IS_TEST ? max * 20 : max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
        res.status(429).json({
            success: false,
            message,
            code,
            errors: [],
        });
    },
});
exports.globalApiLimiter = buildLimiter(15 * 60 * 1000, 300, 'Too many API requests from this IP. Please try again shortly.', 'RATE_LIMIT_EXCEEDED');
exports.loginRateLimiter = buildLimiter(15 * 60 * 1000, 15, 'Too many login attempts. Please wait 15 minutes before trying again.', 'LOGIN_RATE_LIMITED');
exports.otpRateLimiter = buildLimiter(15 * 60 * 1000, 10, 'Too many OTP requests. Please wait before requesting another code.', 'OTP_RATE_LIMITED');
exports.passwordResetRateLimiter = buildLimiter(60 * 60 * 1000, 8, 'Too many password reset attempts. Please try again later.', 'PASSWORD_RESET_RATE_LIMITED');
