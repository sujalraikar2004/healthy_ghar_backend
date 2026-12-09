"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.optionalAuthenticate = exports.authenticate = void 0;
const models_1 = require("../models");
const jwt_1 = require("../utils/jwt");
const AppError_1 = require("../utils/AppError");
const database_1 = require("../config/database");
const extractAccessToken = (req) => {
    if (req.cookies?.accessToken && typeof req.cookies.accessToken === 'string') {
        return req.cookies.accessToken;
    }
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    return null;
};
const authenticate = async (req, _res, next) => {
    try {
        if (!(0, database_1.isDatabaseConnected)()) {
            return next(AppError_1.AppError.serviceUnavailable('Database connection is not active', 'DB_UNAVAILABLE'));
        }
        const token = extractAccessToken(req);
        if (!token) {
            return next(AppError_1.AppError.unauthorized('Authentication required', 'AUTH_TOKEN_MISSING'));
        }
        let payload;
        try {
            payload = (0, jwt_1.verifyAccessToken)(token);
        }
        catch {
            return next(AppError_1.AppError.unauthorized('Invalid or expired access token', 'AUTH_TOKEN_INVALID'));
        }
        const session = await models_1.UserSessionModel.findById(payload.sid).lean();
        if (!session || session.isRevoked || session.expiresAt.getTime() < Date.now()) {
            return next(AppError_1.AppError.unauthorized('Session has expired or been revoked', 'SESSION_REVOKED'));
        }
        const user = await models_1.UserModel.findById(payload.sub)
            .populate({
            path: 'roles',
            match: { isActive: true },
            populate: { path: 'permissions' },
        })
            .populate('directPermissions')
            .lean();
        if (!user) {
            return next(AppError_1.AppError.unauthorized('Account not found', 'ACCOUNT_NOT_FOUND'));
        }
        if (user.status === models_1.AccountStatus.SUSPENDED) {
            return next(AppError_1.AppError.forbidden('Account is suspended. Contact support.', 'ACCOUNT_SUSPENDED'));
        }
        if (user.status === models_1.AccountStatus.DEACTIVATED) {
            return next(AppError_1.AppError.forbidden('Account is deactivated.', 'ACCOUNT_DEACTIVATED'));
        }
        if (user.status !== models_1.AccountStatus.ACTIVE) {
            return next(AppError_1.AppError.forbidden('Account is not active or email is unverified', 'ACCOUNT_INACTIVE'));
        }
        const populatedRoles = user.roles ?? [];
        const roleCodes = populatedRoles.map((r) => r.code);
        const permissionSet = new Set();
        for (const role of populatedRoles) {
            for (const perm of role.permissions ?? []) {
                if (perm && typeof perm === 'object' && 'key' in perm) {
                    permissionSet.add(perm.key);
                }
            }
        }
        const directPerms = user.directPermissions ?? [];
        for (const perm of directPerms) {
            if (perm && typeof perm === 'object' && 'key' in perm) {
                permissionSet.add(perm.key);
            }
        }
        const isSuperAdmin = roleCodes.includes(models_1.SystemRoleCode.SUPER_ADMIN);
        req.user = {
            id: user._id.toString(),
            email: user.email,
            phone: user.phone,
            fullName: user.fullName,
            accountType: user.accountType,
            roles: roleCodes,
            permissions: Array.from(permissionSet),
            sessionId: session._id.toString(),
            isSuperAdmin,
        };
        next();
    }
    catch (err) {
        next(err);
    }
};
exports.authenticate = authenticate;
const optionalAuthenticate = async (req, res, next) => {
    const token = extractAccessToken(req);
    if (!token || !(0, database_1.isDatabaseConnected)()) {
        return next();
    }
    return (0, exports.authenticate)(req, res, (err) => {
        // Ignore auth error for optional auth endpoints (e.g. guest cart)
        if (err) {
            req.user = undefined;
        }
        next();
    });
};
exports.optionalAuthenticate = optionalAuthenticate;
