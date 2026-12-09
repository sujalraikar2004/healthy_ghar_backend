"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = void 0;
const auth_service_1 = require("./auth.service");
const response_1 = require("../../utils/response");
const csrf_1 = require("../../middleware/csrf");
exports.authController = {
    getCsrfToken: async (_req, res) => {
        const csrfToken = (0, csrf_1.generateCsrfToken)();
        (0, csrf_1.setCsrfCookie)(res, csrfToken);
        (0, response_1.sendSuccess)(res, { csrfToken }, 'CSRF token issued');
    },
    register: async (req, res) => {
        const result = await auth_service_1.authService.registerCustomer(req.body, {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
        (0, response_1.sendCreated)(res, result, 'Registration successful. Please verify your email using the 6-digit OTP sent to your inbox.');
    },
    adminRegister: async (req, res) => {
        const result = await auth_service_1.authService.registerStaffWithBootstrapToken(req.body, {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
        (0, response_1.sendCreated)(res, result, 'Staff registration successful. Verify the email and phone OTPs to activate the account.');
    },
    verifyEmail: async (req, res) => {
        const result = await auth_service_1.authService.verifyEmail(req.body);
        (0, response_1.sendSuccess)(res, result, 'Email verified successfully. You may now log in.');
    },
    resendEmailOtp: async (req, res) => {
        const result = await auth_service_1.authService.resendEmailOtp(req.body.email);
        (0, response_1.sendSuccess)(res, result, 'Verification OTP processed.');
    },
    verifyPhone: async (req, res) => {
        const result = await auth_service_1.authService.verifyPhone(req.body, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
        if (result.auth) {
            const csrfToken = (0, auth_service_1.setAuthCookies)(res, result.auth.accessToken, result.auth.refreshToken);
            (0, response_1.sendSuccess)(res, { verified: result.verified, phone: result.phone, user: result.auth.user, csrfToken }, 'Phone verified and account activated.');
            return;
        }
        (0, response_1.sendSuccess)(res, result, 'Phone number verified successfully.');
    },
    resendPhoneOtp: async (req, res) => {
        const result = await auth_service_1.authService.resendPhoneOtp(req.body.phone);
        (0, response_1.sendSuccess)(res, result, 'Phone verification OTP processed.');
    },
    requestLoginOtp: async (req, res) => {
        const result = await auth_service_1.authService.requestLoginOtp(req.body.identifier);
        (0, response_1.sendSuccess)(res, result, 'If the account is eligible, a login OTP has been sent.');
    },
    verifyLoginOtp: async (req, res) => {
        const result = await auth_service_1.authService.verifyLoginOtp(req.body, { ipAddress: req.ip, userAgent: req.headers['user-agent'] });
        const csrfToken = (0, auth_service_1.setAuthCookies)(res, result.accessToken, result.refreshToken);
        (0, response_1.sendSuccess)(res, { user: result.user, csrfToken }, 'Logged in successfully');
    },
    login: async (req, res) => {
        const result = await auth_service_1.authService.login(req.body, {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
        const csrfToken = (0, auth_service_1.setAuthCookies)(res, result.accessToken, result.refreshToken);
        (0, response_1.sendSuccess)(res, {
            user: result.user,
            csrfToken,
        }, 'Logged in successfully');
    },
    refresh: async (req, res) => {
        const rawRefresh = req.cookies?.refreshToken || req.body?.refreshToken;
        const result = await auth_service_1.authService.refreshSession(rawRefresh, {
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
        const csrfToken = (0, auth_service_1.setAuthCookies)(res, result.accessToken, result.refreshToken);
        (0, response_1.sendSuccess)(res, { user: result.user, csrfToken }, 'Session refreshed successfully');
    },
    me: async (req, res) => {
        (0, response_1.sendSuccess)(res, { user: req.user }, 'Authenticated user profile');
    },
    logout: async (req, res) => {
        if (req.user) {
            await auth_service_1.authService.logout(req.user.sessionId, req.user.id, req.user.email);
        }
        (0, auth_service_1.clearAuthCookies)(res);
        (0, response_1.sendSuccess)(res, { loggedOut: true }, 'Logged out successfully');
    },
    logoutAll: async (req, res) => {
        await auth_service_1.authService.logoutAll(req.user.id, req.user.email);
        (0, auth_service_1.clearAuthCookies)(res);
        (0, response_1.sendSuccess)(res, { loggedOutAll: true }, 'Logged out from all devices');
    },
    listSessions: async (req, res) => {
        const sessions = await auth_service_1.authService.listSessions(req.user.id);
        (0, response_1.sendSuccess)(res, sessions, 'Active sessions fetched');
    },
    revokeSession: async (req, res) => {
        await auth_service_1.authService.revokeSession(req.user.id, String(req.params.sessionId));
        (0, response_1.sendSuccess)(res, { revoked: true }, 'Session revoked successfully');
    },
    forgotPassword: async (req, res) => {
        const result = await auth_service_1.authService.forgotPassword(req.body.email);
        (0, response_1.sendSuccess)(res, result, result.message);
    },
    verifyResetOtp: async (req, res) => {
        const result = await auth_service_1.authService.verifyResetOtp(req.body);
        (0, response_1.sendSuccess)(res, result, 'OTP verified. You may now reset your password.');
    },
    resetPassword: async (req, res) => {
        const result = await auth_service_1.authService.resetPassword(req.body);
        (0, auth_service_1.clearAuthCookies)(res);
        (0, response_1.sendSuccess)(res, result, 'Password reset successfully. Please log in with your new password.');
    },
    changePassword: async (req, res) => {
        const result = await auth_service_1.authService.changePassword(req.user.id, req.user.sessionId, req.body);
        (0, response_1.sendSuccess)(res, result, 'Password changed successfully');
    },
    changeEmailRequest: async (req, res) => {
        const result = await auth_service_1.authService.requestEmailChange(req.user.id, req.body);
        (0, response_1.sendSuccess)(res, result, 'Verification code sent to your new email address');
    },
    changeEmailVerify: async (req, res) => {
        const result = await auth_service_1.authService.verifyEmailChange(req.user.id, req.body);
        (0, response_1.sendSuccess)(res, result, 'Email address updated successfully');
    },
    acceptInvitation: async (req, res) => {
        const result = await auth_service_1.authService.acceptStaffInvitation(req.body);
        (0, response_1.sendCreated)(res, result, 'Staff account activated successfully');
    },
};
