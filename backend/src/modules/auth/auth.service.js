"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.clearAuthCookies = exports.setAuthCookies = void 0;
const crypto_1 = __importDefault(require("crypto"));
const models_1 = require("../../models");
const env_1 = require("../../config/env");
const AppError_1 = require("../../utils/AppError");
const password_1 = require("../../utils/password");
const jwt_1 = require("../../utils/jwt");
const phone_1 = require("../../utils/phone");
const otp_service_1 = require("../../services/otp.service");
const email_service_1 = require("../../services/email.service");
const emailTemplates_1 = require("../../services/emailTemplates");
const whatsapp_otp_service_1 = require("../../services/whatsapp-otp.service");
const audit_service_1 = require("../../services/audit.service");
const rbac_service_1 = require("../rbac/rbac.service");
const csrf_1 = require("../../middleware/csrf");
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCK_MINUTES = 15;
const setAuthCookies = (res, accessToken, refreshToken) => {
    const isSecure = env_1.env.IS_PROD || env_1.env.COOKIE_SECURE;
    const sameSite = isSecure && env_1.env.COOKIE_SAME_SITE === 'none' ? 'none' : env_1.env.COOKIE_SAME_SITE;
    const accessMaxAge = (0, jwt_1.parseDurationMs)(env_1.env.JWT_ACCESS_EXPIRES_IN, 15 * 60 * 1000);
    const refreshMaxAge = (0, jwt_1.parseDurationMs)(env_1.env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
    res.cookie('accessToken', accessToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite,
        domain: env_1.env.COOKIE_DOMAIN || undefined,
        path: '/',
        maxAge: accessMaxAge,
    });
    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite,
        domain: env_1.env.COOKIE_DOMAIN || undefined,
        path: `${env_1.env.API_PREFIX}/auth`,
        maxAge: refreshMaxAge,
    });
    const csrfToken = (0, csrf_1.generateCsrfToken)();
    (0, csrf_1.setCsrfCookie)(res, csrfToken);
    return csrfToken;
};
exports.setAuthCookies = setAuthCookies;
const clearAuthCookies = (res) => {
    const isSecure = env_1.env.IS_PROD || env_1.env.COOKIE_SECURE;
    const sameSite = isSecure && env_1.env.COOKIE_SAME_SITE === 'none' ? 'none' : env_1.env.COOKIE_SAME_SITE;
    res.clearCookie('accessToken', {
        httpOnly: true,
        secure: isSecure,
        sameSite,
        domain: env_1.env.COOKIE_DOMAIN || undefined,
        path: '/',
    });
    res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: isSecure,
        sameSite,
        domain: env_1.env.COOKIE_DOMAIN || undefined,
        path: `${env_1.env.API_PREFIX}/auth`,
    });
};
exports.clearAuthCookies = clearAuthCookies;
const formatSafeUser = (user) => {
    const populatedRoles = user.roles ?? [];
    const roleCodes = populatedRoles.map((r) => r.code).filter(Boolean);
    const permSet = new Set();
    for (const r of populatedRoles) {
        for (const p of r.permissions ?? []) {
            if (p && typeof p === 'object' && 'key' in p)
                permSet.add(p.key);
        }
    }
    for (const p of user.directPermissions ?? []) {
        if (p && typeof p === 'object' && 'key' in p)
            permSet.add(p.key);
    }
    return {
        id: String(user._id),
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        accountType: user.accountType,
        emailVerified: user.emailVerified,
        status: user.status,
        roles: roleCodes,
        permissions: Array.from(permSet),
        isSuperAdmin: roleCodes.includes(models_1.SystemRoleCode.SUPER_ADMIN),
        createdAt: user.createdAt,
    };
};
exports.authService = {
    async registerCustomer(input, meta) {
        const email = (0, phone_1.normalizeEmail)(input.email);
        let phone;
        try {
            phone = (0, phone_1.normalizePhone)(input.phone);
        }
        catch (err) {
            throw AppError_1.AppError.badRequest(err instanceof Error ? err.message : 'Invalid phone number', 'INVALID_PHONE');
        }
        const existing = await models_1.UserModel.findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            const sameEmail = existing.email === email;
            const samePhone = existing.phone === phone;
            const isAbandonedRegistration = existing.accountType === models_1.AccountType.CUSTOMER &&
                existing.status === models_1.AccountStatus.PENDING_VERIFICATION &&
                !existing.emailVerified && !existing.phoneVerified;
            if (!isAbandonedRegistration || (!sameEmail && !samePhone)) {
                if (sameEmail) {
                    throw AppError_1.AppError.conflict('An account with this email already exists', 'EMAIL_EXISTS');
                }
                throw AppError_1.AppError.conflict('An account with this phone number already exists', 'PHONE_EXISTS');
            }
            // Reuse the unverified record instead of permanently blocking a retry.
            const conflicting = await models_1.UserModel.findOne({
                _id: { $ne: existing._id },
                $or: [{ email }, { phone }],
            }).lean();
            if (conflicting) {
                throw AppError_1.AppError.conflict(conflicting.email === email ? 'An account with this email already exists' : 'An account with this phone number already exists', conflicting.email === email ? 'EMAIL_EXISTS' : 'PHONE_EXISTS');
            }
            await models_1.OTPVerificationModel.deleteMany({ userId: existing._id, isUsed: false });
            existing.fullName = input.fullName;
            existing.email = email;
            existing.phone = phone;
            existing.passwordHash = await (0, password_1.hashPassword)(input.password || crypto_1.default.randomBytes(32).toString('hex'));
            existing.emailVerified = false;
            existing.phoneVerified = false;
            existing.emailVerifiedAt = undefined;
            existing.status = models_1.AccountStatus.PENDING_VERIFICATION;
            existing.termsAcceptedAt = new Date();
            await existing.save();
        }
        let customerRole = await models_1.RoleModel.findOne({ code: models_1.SystemRoleCode.CUSTOMER });
        if (!customerRole) {
            await rbac_service_1.rbacService.ensureDefaultRolesAndPermissions();
            customerRole = await models_1.RoleModel.findOne({ code: models_1.SystemRoleCode.CUSTOMER });
        }
        const passwordHash = await (0, password_1.hashPassword)(input.password || crypto_1.default.randomBytes(32).toString('hex'));
        // Explicitly enforce CUSTOMER accountType and CUSTOMER role; never accept role from client
        const user = existing || await models_1.UserModel.create({
            fullName: input.fullName,
            email,
            phone,
            passwordHash,
            accountType: models_1.AccountType.CUSTOMER,
            roles: customerRole ? [customerRole._id] : [],
            emailVerified: false,
            status: models_1.AccountStatus.PENDING_VERIFICATION,
            termsAcceptedAt: new Date(),
        });
        await models_1.CustomerProfileModel.updateOne({ userId: user._id }, { $setOnInsert: { userId: user._id } }, { upsert: true });
        const { otp, expiresAt } = await otp_service_1.otpService.issueOtp({
            userId: user._id,
            targetEmail: email,
            purpose: models_1.OtpPurpose.EMAIL_VERIFICATION,
            enforceCooldown: false,
        });
        const phoneOtp = await otp_service_1.otpService.issuePhoneOtp({ userId: user._id, phone, enforceCooldown: false });
        const template = emailTemplates_1.emailTemplates.emailVerificationOtp({
            fullName: user.fullName,
            otp,
            expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES,
        });
        const emailResult = await email_service_1.emailService.send({
            to: email,
            subject: template.subject,
            html: template.html,
        });
        const phoneResult = await whatsapp_otp_service_1.whatsappOtpService.send(phone, phoneOtp.otp);
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: email,
            actorRole: models_1.SystemRoleCode.CUSTOMER,
            action: 'CUSTOMER_REGISTERED',
            resource: 'users',
            resourceId: user._id.toString(),
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        });
        return {
            userId: user._id.toString(),
            email: user.email,
            phone: user.phone,
            emailVerified: false,
            otpExpiresAt: expiresAt,
            emailDeliveryStatus: emailResult.status,
            phoneOtpExpiresAt: phoneOtp.expiresAt,
            phoneDeliveryStatus: phoneResult.status,
        };
    },
    async registerStaffWithBootstrapToken(input, meta) {
        const configuredToken = env_1.env.ADMIN_BOOTSTRAP_TOKEN;
        const suppliedToken = String(input.adminToken || '');
        if (!configuredToken || suppliedToken.length !== configuredToken.length || !crypto_1.default.timingSafeEqual(Buffer.from(suppliedToken), Buffer.from(configuredToken))) {
            throw AppError_1.AppError.forbidden('Invalid admin registration token', 'ADMIN_BOOTSTRAP_TOKEN_INVALID');
        }
        const email = (0, phone_1.normalizeEmail)(input.email);
        let phone;
        try {
            phone = (0, phone_1.normalizePhone)(input.phone);
        }
        catch (err) {
            throw AppError_1.AppError.badRequest(err instanceof Error ? err.message : 'Invalid phone number', 'INVALID_PHONE');
        }
        const roleCodes = [...new Set(input.roleCodes.map((code) => code.trim().toUpperCase()))];
        if (roleCodes.includes(models_1.SystemRoleCode.CUSTOMER)) {
            throw AppError_1.AppError.badRequest('CUSTOMER cannot be assigned through admin registration', 'INVALID_STAFF_ROLE');
        }
        await rbac_service_1.rbacService.ensureDefaultRolesAndPermissions();
        const roles = await models_1.RoleModel.find({ code: { $in: roleCodes }, isStaffRole: true, isActive: true });
        if (roles.length !== roleCodes.length) {
            throw AppError_1.AppError.badRequest('One or more staff role codes are invalid', 'INVALID_STAFF_ROLE');
        }
        const existing = await models_1.UserModel.findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            const reusable = existing.accountType === models_1.AccountType.STAFF &&
                existing.status === models_1.AccountStatus.PENDING_VERIFICATION &&
                !existing.emailVerified && !existing.phoneVerified &&
                (existing.email === email || existing.phone === phone);
            if (!reusable) {
                throw AppError_1.AppError.conflict(existing.email === email ? 'An account with this email already exists' : 'An account with this phone number already exists', existing.email === email ? 'EMAIL_EXISTS' : 'PHONE_EXISTS');
            }
            const conflicting = await models_1.UserModel.findOne({ _id: { $ne: existing._id }, $or: [{ email }, { phone }] }).lean();
            if (conflicting) {
                throw AppError_1.AppError.conflict('An account with this email or phone already exists', 'ACCOUNT_EXISTS');
            }
            await models_1.OTPVerificationModel.deleteMany({ userId: existing._id, isUsed: false });
            existing.fullName = input.fullName;
            existing.email = email;
            existing.phone = phone;
            existing.roles = roles.map((role) => role._id);
            existing.emailVerified = false;
            existing.phoneVerified = false;
            existing.emailVerifiedAt = undefined;
            existing.phoneVerifiedAt = undefined;
            existing.status = models_1.AccountStatus.PENDING_VERIFICATION;
            existing.termsAcceptedAt = new Date();
            await existing.save();
        }
        const user = existing || await models_1.UserModel.create({
            fullName: input.fullName,
            email,
            phone,
            // Password authentication is intentionally disabled for staff created by this flow.
            passwordHash: await (0, password_1.hashPassword)(crypto_1.default.randomBytes(48).toString('base64')),
            accountType: models_1.AccountType.STAFF,
            roles: roles.map((role) => role._id),
            emailVerified: false,
            phoneVerified: false,
            status: models_1.AccountStatus.PENDING_VERIFICATION,
            termsAcceptedAt: new Date(),
        });
        const { otp, expiresAt } = await otp_service_1.otpService.issueOtp({ userId: user._id, targetEmail: email, purpose: models_1.OtpPurpose.EMAIL_VERIFICATION, enforceCooldown: false });
        const phoneOtp = await otp_service_1.otpService.issuePhoneOtp({ userId: user._id, phone, enforceCooldown: false });
        const template = emailTemplates_1.emailTemplates.emailVerificationOtp({ fullName: user.fullName, otp, expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES });
        const emailResult = await email_service_1.emailService.send({ to: email, subject: template.subject, html: template.html });
        if (emailResult.status !== 'SENT') {
            throw AppError_1.AppError.serviceUnavailable('Email OTP could not be delivered. Check SMTP configuration and try again.', 'EMAIL_OTP_DELIVERY_FAILED');
        }
        const phoneResult = await whatsapp_otp_service_1.whatsappOtpService.send(phone, phoneOtp.otp);
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: email,
            actorRole: roleCodes.join(','),
            action: 'STAFF_REGISTERED_WITH_BOOTSTRAP_TOKEN',
            resource: 'users',
            resourceId: user._id.toString(),
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            after: { roleCodes },
        });
        return {
            userId: user._id.toString(),
            email,
            phone,
            roles: roleCodes,
            emailVerified: false,
            phoneVerified: false,
            otpExpiresAt: expiresAt,
            emailDeliveryStatus: emailResult.status,
            phoneOtpExpiresAt: phoneOtp.expiresAt,
            phoneDeliveryStatus: phoneResult.status,
        };
    },
    async verifyEmail(input) {
        const email = (0, phone_1.normalizeEmail)(input.email);
        await otp_service_1.otpService.verifyOtp({
            targetEmail: email,
            purpose: models_1.OtpPurpose.EMAIL_VERIFICATION,
            otp: input.otp,
        });
        const user = await models_1.UserModel.findOne({ email });
        if (!user) {
            throw AppError_1.AppError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
        }
        user.emailVerified = true;
        user.emailVerifiedAt = new Date();
        if (user.phoneVerified && user.status === models_1.AccountStatus.PENDING_VERIFICATION) {
            user.status = models_1.AccountStatus.ACTIVE;
        }
        await user.save();
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: user.accountType,
            action: 'EMAIL_VERIFIED',
            resource: 'users',
            resourceId: user._id.toString(),
        });
        return { verified: true, email: user.email };
    },
    async verifyPhone(input, meta = {}) {
        let phone;
        try {
            phone = (0, phone_1.normalizePhone)(input.phone);
        }
        catch (err) {
            throw AppError_1.AppError.badRequest(err instanceof Error ? err.message : 'Invalid phone number', 'INVALID_PHONE');
        }
        await otp_service_1.otpService.verifyPhoneOtp(phone, input.otp);
        const user = await models_1.UserModel.findOne({ phone });
        if (!user)
            throw AppError_1.AppError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
        user.phoneVerified = true;
        if (user.emailVerified && user.status === models_1.AccountStatus.PENDING_VERIFICATION) {
            user.status = models_1.AccountStatus.ACTIVE;
        }
        let auth = null;
        if (user.emailVerified && user.status === models_1.AccountStatus.ACTIVE) {
            user.lastLoginAt = new Date();
            user.lastLoginIp = meta.ipAddress;
            const refreshMs = (0, jwt_1.parseDurationMs)(env_1.env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
            const tokenFamilyId = crypto_1.default.randomUUID();
            const session = await models_1.UserSessionModel.create({ userId: user._id, refreshTokenHash: 'pending', tokenFamilyId, userAgent: meta.userAgent, ipAddress: meta.ipAddress, expiresAt: new Date(Date.now() + refreshMs) });
            const { token: accessToken } = (0, jwt_1.signAccessToken)(user._id.toString(), session._id.toString());
            const { token: refreshToken } = (0, jwt_1.signRefreshToken)(user._id.toString(), session._id.toString());
            session.refreshTokenHash = (0, jwt_1.hashToken)(refreshToken);
            await session.save();
            auth = { user: formatSafeUser(user), accessToken, refreshToken };
        }
        await user.save();
        return { verified: true, phone: user.phone, ...(auth ? { auth } : {}) };
    },
    async resendPhoneOtp(phoneInput) {
        let phone;
        try {
            phone = (0, phone_1.normalizePhone)(phoneInput);
        }
        catch (err) {
            throw AppError_1.AppError.badRequest(err instanceof Error ? err.message : 'Invalid phone number', 'INVALID_PHONE');
        }
        const user = await models_1.UserModel.findOne({ phone });
        if (!user || user.phoneVerified)
            return { sent: true, message: 'If an unverified account exists, a new OTP has been dispatched.' };
        const { otp, expiresAt } = await otp_service_1.otpService.issuePhoneOtp({ userId: user._id, phone });
        const delivery = await whatsapp_otp_service_1.whatsappOtpService.send(phone, otp);
        return { sent: true, otpExpiresAt: expiresAt, phoneDeliveryStatus: delivery.status };
    },
    async resendEmailOtp(emailInput) {
        const email = (0, phone_1.normalizeEmail)(emailInput);
        const user = await models_1.UserModel.findOne({ email }).lean();
        // Avoid enumerating whether an email exists if already verified or missing
        if (!user || user.emailVerified) {
            return { sent: true, message: 'If an unverified account exists, a new OTP has been dispatched.' };
        }
        const { otp, expiresAt } = await otp_service_1.otpService.issueOtp({
            userId: user._id,
            targetEmail: email,
            purpose: models_1.OtpPurpose.EMAIL_VERIFICATION,
            enforceCooldown: true,
        });
        const template = emailTemplates_1.emailTemplates.emailVerificationOtp({
            fullName: user.fullName,
            otp,
            expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES,
        });
        const emailResult = await email_service_1.emailService.send({
            to: email,
            subject: template.subject,
            html: template.html,
        });
        return { sent: true, otpExpiresAt: expiresAt, emailDeliveryStatus: emailResult.status };
    },
    async requestLoginOtp(identifier) {
        const raw = identifier.trim();
        let query;
        let target;
        if ((0, phone_1.isEmailIdentifier)(raw)) {
            target = (0, phone_1.normalizeEmail)(raw);
            query = { email: target };
        }
        else {
            try {
                target = (0, phone_1.normalizePhone)(raw);
                query = { phone: target };
            }
            catch {
                return { sent: true };
            }
        }
        const user = await models_1.UserModel.findOne(query).lean();
        if (!user || user.status !== models_1.AccountStatus.ACTIVE || !user.emailVerified || !user.phoneVerified) {
            return { sent: true };
        }
        const { otp, expiresAt } = await otp_service_1.otpService.issueOtp({ userId: user._id, targetEmail: target, purpose: models_1.OtpPurpose.LOGIN, enforceCooldown: true });
        if ((0, phone_1.isEmailIdentifier)(raw)) {
            const template = emailTemplates_1.emailTemplates.emailVerificationOtp({ fullName: user.fullName, otp, expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES });
            await email_service_1.emailService.send({ to: user.email, subject: 'Your Healthy Ghar login code', html: template.html });
        }
        else {
            await whatsapp_otp_service_1.whatsappOtpService.send(user.phone, otp);
        }
        return { sent: true, otpExpiresAt: expiresAt };
    },
    async verifyLoginOtp(input, meta) {
        const raw = input.identifier.trim();
        let query;
        let target;
        if ((0, phone_1.isEmailIdentifier)(raw)) {
            target = (0, phone_1.normalizeEmail)(raw);
            query = { email: target };
        }
        else {
            target = (0, phone_1.normalizePhone)(raw);
            query = { phone: target };
        }
        const user = await models_1.UserModel.findOne(query)
            .populate({ path: 'roles', match: { isActive: true }, populate: { path: 'permissions' } })
            .populate('directPermissions');
        if (!user || user.status !== models_1.AccountStatus.ACTIVE || !user.emailVerified || !user.phoneVerified) {
            throw AppError_1.AppError.unauthorized('Account is not active or verified', 'ACCOUNT_NOT_VERIFIED');
        }
        await otp_service_1.otpService.verifyOtp({ targetEmail: target, purpose: models_1.OtpPurpose.LOGIN, otp: input.otp });
        const refreshMs = (0, jwt_1.parseDurationMs)(env_1.env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
        const tokenFamilyId = crypto_1.default.randomUUID();
        const session = await models_1.UserSessionModel.create({ userId: user._id, refreshTokenHash: 'pending', tokenFamilyId, userAgent: meta.userAgent, ipAddress: meta.ipAddress, expiresAt: new Date(Date.now() + refreshMs) });
        const { token: accessToken } = (0, jwt_1.signAccessToken)(user._id.toString(), session._id.toString());
        const { token: refreshToken } = (0, jwt_1.signRefreshToken)(user._id.toString(), session._id.toString());
        session.refreshTokenHash = (0, jwt_1.hashToken)(refreshToken);
        await session.save();
        return { user: formatSafeUser(user), accessToken, refreshToken, sessionId: session._id.toString() };
    },
    async login(input, meta) {
        const rawId = input.identifier.trim();
        let query;
        if ((0, phone_1.isEmailIdentifier)(rawId)) {
            query = { email: (0, phone_1.normalizeEmail)(rawId) };
        }
        else {
            try {
                query = { phone: (0, phone_1.normalizePhone)(rawId) };
            }
            catch {
                throw AppError_1.AppError.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
            }
        }
        const user = await models_1.UserModel.findOne(query)
            .select('+passwordHash')
            .populate({ path: 'roles', match: { isActive: true }, populate: { path: 'permissions' } })
            .populate('directPermissions');
        if (!user) {
            await audit_service_1.auditService.record({
                actorRole: 'ANONYMOUS',
                action: 'LOGIN_FAILED',
                resource: 'auth',
                status: 'FAILURE',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
                metadata: { reason: 'UNKNOWN_IDENTIFIER' },
            });
            throw AppError_1.AppError.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
        }
        if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
            throw AppError_1.AppError.tooManyRequests('Account temporarily locked due to repeated failed login attempts. Try again later.', 'ACCOUNT_LOCKED');
        }
        const isPasswordValid = await (0, password_1.comparePassword)(input.password, user.passwordHash);
        if (!isPasswordValid) {
            user.failedLoginAttempts += 1;
            if (user.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
                user.lockUntil = new Date(Date.now() + ACCOUNT_LOCK_MINUTES * 60 * 1000);
                user.failedLoginAttempts = 0;
            }
            await user.save();
            await audit_service_1.auditService.record({
                actorId: user._id,
                actorEmail: user.email,
                actorRole: user.accountType,
                action: 'LOGIN_FAILED',
                resource: 'auth',
                status: 'FAILURE',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            });
            throw AppError_1.AppError.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
        }
        if (!user.emailVerified || !user.phoneVerified || user.status === models_1.AccountStatus.PENDING_VERIFICATION) {
            throw AppError_1.AppError.forbidden('Please verify your email address and phone number before logging in.', 'CONTACT_NOT_VERIFIED');
        }
        if (user.status === models_1.AccountStatus.SUSPENDED) {
            throw AppError_1.AppError.forbidden('Your account has been suspended. Please contact support.', 'ACCOUNT_SUSPENDED');
        }
        if (user.status === models_1.AccountStatus.DEACTIVATED) {
            throw AppError_1.AppError.forbidden('Your account is deactivated.', 'ACCOUNT_DEACTIVATED');
        }
        user.failedLoginAttempts = 0;
        user.lockUntil = undefined;
        user.lastLoginAt = new Date();
        user.lastLoginIp = meta.ipAddress;
        await user.save();
        const refreshMs = (0, jwt_1.parseDurationMs)(env_1.env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000);
        const tokenFamilyId = crypto_1.default.randomUUID();
        const session = await models_1.UserSessionModel.create({
            userId: user._id,
            refreshTokenHash: 'pending',
            tokenFamilyId,
            userAgent: meta.userAgent,
            ipAddress: meta.ipAddress,
            expiresAt: new Date(Date.now() + refreshMs),
        });
        const { token: accessToken } = (0, jwt_1.signAccessToken)(user._id.toString(), session._id.toString());
        const { token: refreshToken } = (0, jwt_1.signRefreshToken)(user._id.toString(), session._id.toString());
        session.refreshTokenHash = (0, jwt_1.hashToken)(refreshToken);
        await session.save();
        const safeUser = formatSafeUser(user);
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: safeUser.roles.join(',') || user.accountType,
            action: 'LOGIN_SUCCESS',
            resource: 'auth',
            resourceId: session._id.toString(),
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
        });
        return {
            user: safeUser,
            accessToken,
            refreshToken,
            sessionId: session._id.toString(),
        };
    },
    async refreshSession(rawRefreshToken, meta) {
        if (!rawRefreshToken) {
            throw AppError_1.AppError.unauthorized('Refresh token missing', 'REFRESH_TOKEN_MISSING');
        }
        let payload;
        try {
            payload = (0, jwt_1.verifyRefreshToken)(rawRefreshToken);
        }
        catch {
            throw AppError_1.AppError.unauthorized('Invalid or expired refresh token', 'REFRESH_TOKEN_INVALID');
        }
        const tokenHash = (0, jwt_1.hashToken)(rawRefreshToken);
        const session = await models_1.UserSessionModel.findById(payload.sid);
        if (!session) {
            throw AppError_1.AppError.unauthorized('Session not found', 'SESSION_NOT_FOUND');
        }
        // Refresh token reuse detection: if an already rotated token is replayed, revoke entire session family!
        if (session.previousTokenHashes.includes(tokenHash)) {
            await models_1.UserSessionModel.updateMany({ tokenFamilyId: session.tokenFamilyId }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'REFRESH_TOKEN_REUSE_DETECTED' } });
            await audit_service_1.auditService.record({
                actorId: session.userId,
                actorRole: 'SECURITY',
                action: 'REFRESH_TOKEN_REUSE_DETECTED',
                resource: 'userSessions',
                resourceId: session._id.toString(),
                status: 'FAILURE',
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            });
            throw AppError_1.AppError.unauthorized('Refresh token reuse detected. All related sessions revoked.', 'TOKEN_REUSE_DETECTED');
        }
        if (session.isRevoked || session.expiresAt.getTime() < Date.now() || session.refreshTokenHash !== tokenHash) {
            throw AppError_1.AppError.unauthorized('Session expired or revoked', 'SESSION_REVOKED');
        }
        const user = await models_1.UserModel.findById(session.userId)
            .populate({ path: 'roles', match: { isActive: true }, populate: { path: 'permissions' } })
            .populate('directPermissions')
            .lean();
        if (!user || user.status !== models_1.AccountStatus.ACTIVE) {
            session.isRevoked = true;
            session.revokedAt = new Date();
            session.revokedReason = 'ACCOUNT_INACTIVE';
            await session.save();
            throw AppError_1.AppError.unauthorized('Account is no longer active', 'ACCOUNT_INACTIVE');
        }
        // Rotate refresh token
        const { token: newAccessToken } = (0, jwt_1.signAccessToken)(user._id.toString(), session._id.toString());
        const { token: newRefreshToken } = (0, jwt_1.signRefreshToken)(user._id.toString(), session._id.toString());
        const newRefreshHash = (0, jwt_1.hashToken)(newRefreshToken);
        session.previousTokenHashes.push(tokenHash);
        if (session.previousTokenHashes.length > 20) {
            session.previousTokenHashes = session.previousTokenHashes.slice(-20);
        }
        session.refreshTokenHash = newRefreshHash;
        session.lastUsedAt = new Date();
        session.expiresAt = new Date(Date.now() + (0, jwt_1.parseDurationMs)(env_1.env.JWT_REFRESH_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000));
        await session.save();
        return {
            user: formatSafeUser(user),
            accessToken: newAccessToken,
            refreshToken: newRefreshToken,
        };
    },
    async logout(sessionId, userId, actorEmail) {
        await models_1.UserSessionModel.findOneAndUpdate({ _id: sessionId, userId }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'USER_LOGOUT' } });
        await audit_service_1.auditService.record({
            actorId: userId,
            actorEmail,
            actorRole: 'USER',
            action: 'LOGOUT',
            resource: 'userSessions',
            resourceId: sessionId,
        });
    },
    async logoutAll(userId, actorEmail) {
        await models_1.UserSessionModel.updateMany({ userId, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'LOGOUT_ALL_DEVICES' } });
        await audit_service_1.auditService.record({
            actorId: userId,
            actorEmail,
            actorRole: 'USER',
            action: 'LOGOUT_ALL',
            resource: 'userSessions',
            resourceId: userId,
        });
    },
    async listSessions(userId) {
        return models_1.UserSessionModel.find({
            userId,
            isRevoked: false,
            expiresAt: { $gt: new Date() },
        })
            .sort({ lastUsedAt: -1 })
            .lean();
    },
    async revokeSession(userId, sessionId) {
        const updated = await models_1.UserSessionModel.findOneAndUpdate({ _id: sessionId, userId }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'MANUAL_REVOCATION' } }, { new: true });
        if (!updated) {
            throw AppError_1.AppError.notFound('Session not found', 'SESSION_NOT_FOUND');
        }
        return updated;
    },
    async forgotPassword(emailInput) {
        const email = (0, phone_1.normalizeEmail)(emailInput);
        const user = await models_1.UserModel.findOne({ email }).lean();
        // Never reveal whether account exists
        if (!user || user.status === models_1.AccountStatus.DEACTIVATED) {
            return { message: 'If an account matches this email, a password reset code has been sent.' };
        }
        const { otp } = await otp_service_1.otpService.issueOtp({
            userId: user._id,
            targetEmail: email,
            purpose: models_1.OtpPurpose.PASSWORD_RESET,
            enforceCooldown: true,
        });
        const template = emailTemplates_1.emailTemplates.passwordResetOtp({
            fullName: user.fullName,
            otp,
            expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES,
        });
        await email_service_1.emailService.send({ to: email, subject: template.subject, html: template.html });
        return { message: 'If an account matches this email, a password reset code has been sent.' };
    },
    async verifyResetOtp(input) {
        const result = await otp_service_1.otpService.verifyOtp({
            targetEmail: (0, phone_1.normalizeEmail)(input.email),
            purpose: models_1.OtpPurpose.PASSWORD_RESET,
            otp: input.otp,
            issueResetToken: true,
        });
        return { verified: true, resetToken: result.resetToken };
    },
    async resetPassword(input) {
        const email = (0, phone_1.normalizeEmail)(input.email);
        await otp_service_1.otpService.consumeResetToken(email, input.resetToken);
        const user = await models_1.UserModel.findOne({ email });
        if (!user) {
            throw AppError_1.AppError.notFound('Account not found', 'ACCOUNT_NOT_FOUND');
        }
        user.passwordHash = await (0, password_1.hashPassword)(input.newPassword);
        user.passwordChangedAt = new Date();
        user.failedLoginAttempts = 0;
        user.lockUntil = undefined;
        await user.save();
        // Revoke all existing sessions after password reset
        await models_1.UserSessionModel.updateMany({ userId: user._id, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'PASSWORD_RESET' } });
        const template = emailTemplates_1.emailTemplates.passwordChanged({ fullName: user.fullName });
        await email_service_1.emailService.send({ to: user.email, subject: template.subject, html: template.html });
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: user.accountType,
            action: 'PASSWORD_RESET',
            resource: 'users',
            resourceId: user._id.toString(),
        });
        return { reset: true };
    },
    async changePassword(userId, currentSessionId, input) {
        const user = await models_1.UserModel.findById(userId).select('+passwordHash');
        if (!user)
            throw AppError_1.AppError.notFound('User not found');
        const valid = await (0, password_1.comparePassword)(input.currentPassword, user.passwordHash);
        if (!valid) {
            throw AppError_1.AppError.unauthorized('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
        }
        user.passwordHash = await (0, password_1.hashPassword)(input.newPassword);
        user.passwordChangedAt = new Date();
        await user.save();
        // Revoke all other sessions
        await models_1.UserSessionModel.updateMany({ userId: user._id, _id: { $ne: currentSessionId }, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'PASSWORD_CHANGED' } });
        const template = emailTemplates_1.emailTemplates.passwordChanged({ fullName: user.fullName });
        await email_service_1.emailService.send({ to: user.email, subject: template.subject, html: template.html });
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: user.accountType,
            action: 'PASSWORD_CHANGED',
            resource: 'users',
            resourceId: user._id.toString(),
        });
        return { changed: true };
    },
    async requestEmailChange(userId, input) {
        const newEmail = (0, phone_1.normalizeEmail)(input.newEmail);
        const user = await models_1.UserModel.findById(userId).select('+passwordHash');
        if (!user)
            throw AppError_1.AppError.notFound('User not found');
        const valid = await (0, password_1.comparePassword)(input.currentPassword, user.passwordHash);
        if (!valid)
            throw AppError_1.AppError.unauthorized('Password is incorrect', 'INVALID_PASSWORD');
        const existing = await models_1.UserModel.findOne({ email: newEmail }).lean();
        if (existing)
            throw AppError_1.AppError.conflict('Email address is already in use', 'EMAIL_EXISTS');
        user.pendingEmail = newEmail;
        await user.save();
        const { otp, expiresAt } = await otp_service_1.otpService.issueOtp({
            userId: user._id,
            targetEmail: newEmail,
            purpose: models_1.OtpPurpose.EMAIL_CHANGE,
            enforceCooldown: true,
        });
        const template = emailTemplates_1.emailTemplates.emailVerificationOtp({
            fullName: user.fullName,
            otp,
            expiryMinutes: env_1.env.OTP_EXPIRY_MINUTES,
        });
        await email_service_1.emailService.send({ to: newEmail, subject: 'Confirm your new MediCare email', html: template.html });
        return { pendingEmail: newEmail, otpExpiresAt: expiresAt };
    },
    async verifyEmailChange(userId, input) {
        const newEmail = (0, phone_1.normalizeEmail)(input.newEmail);
        const user = await models_1.UserModel.findById(userId);
        if (!user || user.pendingEmail !== newEmail) {
            throw AppError_1.AppError.badRequest('No pending email change matches this address', 'INVALID_EMAIL_CHANGE');
        }
        await otp_service_1.otpService.verifyOtp({
            targetEmail: newEmail,
            purpose: models_1.OtpPurpose.EMAIL_CHANGE,
            otp: input.otp,
        });
        const oldEmail = user.email;
        user.email = newEmail;
        user.pendingEmail = undefined;
        user.emailVerified = true;
        user.emailVerifiedAt = new Date();
        await user.save();
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: user.accountType,
            action: 'EMAIL_CHANGED',
            resource: 'users',
            resourceId: user._id.toString(),
            before: { email: oldEmail },
            after: { email: newEmail },
        });
        return { email: user.email };
    },
    async acceptStaffInvitation(input) {
        const tokenHash = (0, jwt_1.hashToken)(input.token);
        const invite = await models_1.StaffInvitationModel.findOne({
            tokenHash,
            status: models_1.InvitationStatus.PENDING,
        });
        if (!invite) {
            throw AppError_1.AppError.badRequest('Invalid or already used invitation token', 'INVITATION_INVALID');
        }
        if (invite.expiresAt.getTime() < Date.now()) {
            invite.status = models_1.InvitationStatus.EXPIRED;
            await invite.save();
            throw AppError_1.AppError.badRequest('Staff invitation has expired', 'INVITATION_EXPIRED');
        }
        const existing = await models_1.UserModel.findOne({
            $or: [{ email: invite.email }, { phone: invite.phone }],
        }).lean();
        if (existing) {
            throw AppError_1.AppError.conflict('A user with this email or phone already exists', 'USER_EXISTS');
        }
        const passwordHash = await (0, password_1.hashPassword)(input.password);
        const user = await models_1.UserModel.create({
            fullName: invite.fullName,
            email: invite.email,
            phone: invite.phone,
            passwordHash,
            accountType: models_1.AccountType.STAFF,
            roles: invite.roles,
            directPermissions: invite.directPermissions,
            emailVerified: true,
            emailVerifiedAt: new Date(),
            phoneVerified: true,
            phoneVerifiedAt: new Date(),
            status: models_1.AccountStatus.ACTIVE,
            createdBy: invite.invitedBy,
        });
        invite.status = models_1.InvitationStatus.ACCEPTED;
        invite.acceptedAt = new Date();
        invite.acceptedUserId = user._id;
        await invite.save();
        await audit_service_1.auditService.record({
            actorId: user._id,
            actorEmail: user.email,
            actorRole: 'STAFF',
            action: 'STAFF_INVITATION_ACCEPTED',
            resource: 'staffInvitations',
            resourceId: invite._id.toString(),
        });
        return { userId: user._id.toString(), email: user.email };
    },
};
