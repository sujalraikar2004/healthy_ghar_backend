"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAnyPermission = exports.requirePermission = void 0;
const AppError_1 = require("../utils/AppError");
/**
 * Enforces fine-grained dynamic RBAC permissions resolved from MongoDB.
 * SUPER_ADMIN implicitly has all permissions.
 */
const requirePermission = (...requiredPermissions) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(AppError_1.AppError.unauthorized('Authentication required'));
        }
        if (req.user.isSuperAdmin) {
            return next();
        }
        if (req.user.accountType !== 'STAFF') {
            return next(AppError_1.AppError.forbidden('Staff permissions required', 'STAFF_REQUIRED'));
        }
        const hasAll = requiredPermissions.every((perm) => req.user.permissions.includes(perm));
        if (!hasAll) {
            return next(AppError_1.AppError.forbidden(`Missing required permission: ${requiredPermissions.join(', ')}`, 'PERMISSION_DENIED'));
        }
        next();
    };
};
exports.requirePermission = requirePermission;
const requireAnyPermission = (...permissions) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(AppError_1.AppError.unauthorized('Authentication required'));
        }
        if (req.user.isSuperAdmin) {
            return next();
        }
        const hasAny = permissions.some((perm) => req.user.permissions.includes(perm));
        if (!hasAny) {
            return next(AppError_1.AppError.forbidden('Insufficient permissions', 'PERMISSION_DENIED'));
        }
        next();
    };
};
exports.requireAnyPermission = requireAnyPermission;
