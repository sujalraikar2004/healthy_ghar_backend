"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.otpService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const models_1 = require("../models");
const env_1 = require("../config/env");
const otp_1 = require("../utils/otp");
const jwt_1 = require("../utils/jwt");
const AppError_1 = require("../utils/AppError");
exports.otpService = {
    async issueOtp(params) {
        const normalizedEmail = params.targetEmail.trim().toLowerCase();
        if (params.enforceCooldown !== false) {
            const latest = await models_1.OTPVerificationModel.findOne({
                targetEmail: normalizedEmail,
                purpose: params.purpose,
            })
                .sort({ createdAt: -1 })
                .lean();
            if (latest) {
                const elapsedSeconds = (Date.now() - new Date(latest.createdAt).getTime()) / 1000;
                if (elapsedSeconds < env_1.env.OTP_RESEND_COOLDOWN_SECONDS) {
                    const waitSeconds = Math.ceil(env_1.env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds);
                    throw AppError_1.AppError.tooManyRequests(`Please wait ${waitSeconds} seconds before requesting a new verification code`, 'OTP_COOLDOWN_ACTIVE');
                }
            }
        }
        // Invalidate all prior unused OTPs for this email & purpose
        await models_1.OTPVerificationModel.updateMany({
            targetEmail: normalizedEmail,
            purpose: params.purpose,
            isUsed: false,
            isInvalidated: false,
        }, { $set: { isInvalidated: true } });
        const otp = (0, otp_1.generateSecureOtp)();
        const otpHash = (0, otp_1.hashOtp)(otp, params.purpose, normalizedEmail);
        const expiresAt = new Date(Date.now() + env_1.env.OTP_EXPIRY_MINUTES * 60 * 1000);
        await models_1.OTPVerificationModel.create({
            userId: params.userId,
            targetEmail: normalizedEmail,
            purpose: params.purpose,
            otpHash,
            maxAttempts: env_1.env.OTP_MAX_ATTEMPTS,
            expiresAt,
        });
        return { otp, expiresAt };
    },
    async verifyOtp(params) {
        const normalizedEmail = params.targetEmail.trim().toLowerCase();
        const record = await models_1.OTPVerificationModel.findOne({
            targetEmail: normalizedEmail,
            purpose: params.purpose,
            isUsed: false,
            isInvalidated: false,
        }).sort({ createdAt: -1 });
        if (!record) {
            throw AppError_1.AppError.badRequest('Invalid or expired verification code', 'OTP_INVALID');
        }
        if (record.expiresAt.getTime() < Date.now()) {
            record.isInvalidated = true;
            await record.save();
            throw AppError_1.AppError.badRequest('Verification code has expired. Please request a new one.', 'OTP_EXPIRED');
        }
        if (record.attempts >= record.maxAttempts) {
            record.isInvalidated = true;
            await record.save();
            throw AppError_1.AppError.tooManyRequests('Maximum OTP verification attempts exceeded', 'OTP_MAX_ATTEMPTS');
        }
        const isValid = (0, otp_1.verifyOtpHash)(params.otp, record.otpHash, params.purpose, normalizedEmail);
        if (!isValid) {
            record.attempts += 1;
            if (record.attempts >= record.maxAttempts) {
                record.isInvalidated = true;
            }
            await record.save();
            throw AppError_1.AppError.badRequest('Invalid verification code', 'OTP_INVALID');
        }
        let resetToken;
        if (params.issueResetToken) {
            resetToken = crypto_1.default.randomBytes(32).toString('hex');
            record.verifiedTokenHash = (0, jwt_1.hashToken)(resetToken);
        }
        record.isUsed = true;
        record.usedAt = new Date();
        await record.save();
        return {
            recordId: record._id.toString(),
            userId: record.userId?.toString(),
            resetToken,
        };
    },
    async issuePhoneOtp(params) {
        return this.issueOtp({
            userId: params.userId,
            targetEmail: params.phone,
            purpose: models_1.OtpPurpose.PHONE_VERIFICATION,
            enforceCooldown: params.enforceCooldown,
        });
    },
    async verifyPhoneOtp(phone, otp) {
        return this.verifyOtp({
            targetEmail: phone,
            purpose: models_1.OtpPurpose.PHONE_VERIFICATION,
            otp,
        });
    },
    async consumeResetToken(targetEmail, resetToken) {
        const normalizedEmail = targetEmail.trim().toLowerCase();
        const tokenHash = (0, jwt_1.hashToken)(resetToken);
        const record = await models_1.OTPVerificationModel.findOne({
            targetEmail: normalizedEmail,
            purpose: models_1.OtpPurpose.PASSWORD_RESET,
            verifiedTokenHash: tokenHash,
            isUsed: true,
        });
        if (!record || !record.usedAt) {
            throw AppError_1.AppError.badRequest('Invalid or expired password reset session', 'RESET_TOKEN_INVALID');
        }
        // Reset token valid for 10 minutes after OTP verification
        if (Date.now() - record.usedAt.getTime() > 10 * 60 * 1000) {
            record.verifiedTokenHash = undefined;
            await record.save();
            throw AppError_1.AppError.badRequest('Password reset session expired. Please verify a new OTP.', 'RESET_TOKEN_EXPIRED');
        }
        record.verifiedTokenHash = undefined;
        await record.save();
        return record.userId ? record.userId.toString() : '';
    },
};
