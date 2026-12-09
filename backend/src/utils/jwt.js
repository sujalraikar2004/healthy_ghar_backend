"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseDurationMs = exports.hashToken = exports.verifyRefreshToken = exports.verifyAccessToken = exports.signRefreshToken = exports.signAccessToken = void 0;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const signAccessToken = (userId, sessionId) => {
    const jti = crypto_1.default.randomUUID();
    const payload = { sub: userId, sid: sessionId, type: 'access', jti };
    const options = {
        expiresIn: env_1.env.JWT_ACCESS_EXPIRES_IN,
        issuer: 'medicare-api',
        audience: 'medicare-clients',
    };
    const token = jsonwebtoken_1.default.sign(payload, env_1.env.JWT_ACCESS_SECRET, options);
    return { token, jti };
};
exports.signAccessToken = signAccessToken;
const signRefreshToken = (userId, sessionId) => {
    const jti = crypto_1.default.randomUUID();
    const payload = { sub: userId, sid: sessionId, type: 'refresh', jti };
    const options = {
        expiresIn: env_1.env.JWT_REFRESH_EXPIRES_IN,
        issuer: 'medicare-api',
        audience: 'medicare-clients',
    };
    const token = jsonwebtoken_1.default.sign(payload, env_1.env.JWT_REFRESH_SECRET, options);
    return { token, jti };
};
exports.signRefreshToken = signRefreshToken;
const verifyAccessToken = (token) => {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_ACCESS_SECRET, {
        issuer: 'medicare-api',
        audience: 'medicare-clients',
    });
    if (decoded.type !== 'access') {
        throw new Error('Invalid token type');
    }
    return decoded;
};
exports.verifyAccessToken = verifyAccessToken;
const verifyRefreshToken = (token) => {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.JWT_REFRESH_SECRET, {
        issuer: 'medicare-api',
        audience: 'medicare-clients',
    });
    if (decoded.type !== 'refresh') {
        throw new Error('Invalid token type');
    }
    return decoded;
};
exports.verifyRefreshToken = verifyRefreshToken;
const hashToken = (token) => {
    return crypto_1.default.createHash('sha256').update(token).digest('hex');
};
exports.hashToken = hashToken;
const parseDurationMs = (duration, fallbackMs) => {
    const match = /^(\d+)([smhd])$/.exec(duration.trim());
    if (!match)
        return fallbackMs;
    const value = Number.parseInt(match[1], 10);
    const unit = match[2];
    const multipliers = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };
    return value * (multipliers[unit] ?? 1000);
};
exports.parseDurationMs = parseDurationMs;
