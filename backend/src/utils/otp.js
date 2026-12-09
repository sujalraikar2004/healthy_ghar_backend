"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyOtpHash = exports.hashOtp = exports.generateSecureOtp = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
/**
 * Generates a cryptographically secure 6-digit numeric OTP.
 */
const generateSecureOtp = () => {
    return crypto_1.default.randomInt(100000, 1000000).toString();
};
exports.generateSecureOtp = generateSecureOtp;
/**
 * Hashes an OTP with HMAC-SHA256 keyed by server secret + purpose + target so
 * plaintext OTPs are never persisted and cannot be reused across purposes.
 */
const hashOtp = (otp, purpose, identifier) => {
    return crypto_1.default
        .createHmac('sha256', env_1.env.JWT_ACCESS_SECRET)
        .update(`${purpose}:${identifier.toLowerCase()}:${otp}`)
        .digest('hex');
};
exports.hashOtp = hashOtp;
const verifyOtpHash = (plainOtp, expectedHash, purpose, identifier) => {
    const candidate = (0, exports.hashOtp)(plainOtp, purpose, identifier);
    const a = Buffer.from(candidate, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length)
        return false;
    return crypto_1.default.timingSafeEqual(a, b);
};
exports.verifyOtpHash = verifyOtpHash;
