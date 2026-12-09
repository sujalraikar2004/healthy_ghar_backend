"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.acceptStaffInvitationSchema = exports.adminRegisterSchema = exports.verifyChangeEmailSchema = exports.changeEmailRequestSchema = exports.changePasswordSchema = exports.resetPasswordSchema = exports.verifyResetOtpSchema = exports.forgotPasswordSchema = exports.loginSchema = exports.verifyLoginOtpSchema = exports.requestLoginOtpSchema = exports.resendPhoneOtpSchema = exports.verifyPhoneSchema = exports.resendEmailOtpSchema = exports.verifyEmailSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
const password_1 = require("../../utils/password");
exports.requestLoginOtpSchema = zod_1.z.object({ identifier: zod_1.z.string().trim().min(3) });
exports.verifyLoginOtpSchema = zod_1.z.object({ identifier: zod_1.z.string().trim().min(3), otp: zod_1.z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code') });
exports.registerSchema = zod_1.z
    .object({
    fullName: zod_1.z.string().trim().min(2, 'Full name is required').max(120),
    email: zod_1.z.string().trim().email('Valid email address is required'),
    phone: zod_1.z.string().trim().min(10, 'Valid phone number is required').max(20),
    password: zod_1.z.string().regex(password_1.PASSWORD_REGEX, password_1.PASSWORD_POLICY_MESSAGE).optional(),
    confirmPassword: zod_1.z.string().optional(),
    termsAccepted: zod_1.z.literal(true, {
        message: 'You must accept the terms and privacy policy',
    }),
})
    .refine((data) => (!data.password && !data.confirmPassword) || data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});
exports.adminRegisterSchema = zod_1.z.object({
    adminToken: zod_1.z.string().min(32),
    fullName: zod_1.z.string().trim().min(2, 'Full name is required').max(120),
    email: zod_1.z.string().trim().email('Valid email address is required'),
    phone: zod_1.z.string().trim().min(10, 'Valid phone number is required').max(20),
    roleCodes: zod_1.z.array(zod_1.z.string().trim().min(2)).min(1).max(5),
    termsAccepted: zod_1.z.literal(true, { message: 'You must accept the terms and privacy policy' }),
});
exports.verifyEmailSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email(),
    otp: zod_1.z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});
exports.resendEmailOtpSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email(),
});
exports.verifyPhoneSchema = zod_1.z.object({
    phone: zod_1.z.string().trim().min(10).max(20),
    otp: zod_1.z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});
exports.resendPhoneOtpSchema = zod_1.z.object({
    phone: zod_1.z.string().trim().min(10).max(20),
});
exports.loginSchema = zod_1.z.object({
    identifier: zod_1.z.string().trim().min(3, 'Email or phone number is required'),
    password: zod_1.z.string().min(1, 'Password is required'),
});
exports.forgotPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email(),
});
exports.verifyResetOtpSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email(),
    otp: zod_1.z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});
exports.resetPasswordSchema = zod_1.z
    .object({
    email: zod_1.z.string().trim().email(),
    resetToken: zod_1.z.string().min(16),
    newPassword: zod_1.z.string().regex(password_1.PASSWORD_REGEX, password_1.PASSWORD_POLICY_MESSAGE),
    confirmPassword: zod_1.z.string(),
})
    .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});
exports.changePasswordSchema = zod_1.z
    .object({
    currentPassword: zod_1.z.string().min(1),
    newPassword: zod_1.z.string().regex(password_1.PASSWORD_REGEX, password_1.PASSWORD_POLICY_MESSAGE),
    confirmPassword: zod_1.z.string(),
})
    .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});
exports.changeEmailRequestSchema = zod_1.z.object({
    newEmail: zod_1.z.string().trim().email(),
    currentPassword: zod_1.z.string().min(1),
});
exports.verifyChangeEmailSchema = zod_1.z.object({
    newEmail: zod_1.z.string().trim().email(),
    otp: zod_1.z.string().trim().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});
exports.acceptStaffInvitationSchema = zod_1.z
    .object({
    token: zod_1.z.string().min(16),
    password: zod_1.z.string().regex(password_1.PASSWORD_REGEX, password_1.PASSWORD_POLICY_MESSAGE),
    confirmPassword: zod_1.z.string(),
})
    .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
});
