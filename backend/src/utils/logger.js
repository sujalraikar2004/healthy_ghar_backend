"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const pino_1 = __importDefault(require("pino"));
const env_1 = require("../config/env");
exports.logger = (0, pino_1.default)({
    level: env_1.env.IS_TEST ? 'silent' : env_1.env.LOG_LEVEL,
    redact: {
        paths: [
            'req.headers.authorization',
            'req.headers.cookie',
            'req.body.password',
            'req.body.confirmPassword',
            'req.body.currentPassword',
            'req.body.newPassword',
            'req.body.otp',
            'req.body.refreshToken',
            '*.password',
            '*.passwordHash',
            '*.otp',
            '*.token',
            '*.secret',
        ],
        censor: '[REDACTED]',
    },
    base: {
        service: 'medicare-backend',
        env: env_1.env.NODE_ENV,
    },
});
