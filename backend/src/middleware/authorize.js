"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireSuperAdmin = exports.requireStaff = exports.authorize = void 0;
const AppError_1 = require("../utils/AppError");
const models_1 = require("../models");
const authorize = (...allowedRoles) => {
    return (req, _res, next) => {
        if (!req.user) {
            return next(AppError_1.AppError.unauthorized('Authentication required'));
        }
        if (req.user.isSuperAdmin) {
            return next();
        }
        const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
        if (!hasRole) {
            return next(AppError_1.AppError.forbidden('You do not have the required role to access this resource', 'ROLE_FORBIDDEN'));
        }
        next();
    };
};
exports.authorize = authorize;
const requireStaff = (req, _res, next) => {
    if (!req.user) {
        return next(AppError_1.AppError.unauthorized('Authentication required'));
    }
    if (req.user.accountType !== 'STAFF' && !req.user.isSuperAdmin) {
        return next(AppError_1.AppError.forbidden('Administrative staff access required', 'STAFF_REQUIRED'));
    }
    next();
};
exports.requireStaff = requireStaff;
const requireSuperAdmin = (req, _res, next) => {
    if (!req.user) {
        return next(AppError_1.AppError.unauthorized('Authentication required'));
    }
    if (!req.user.roles.includes(models_1.SystemRoleCode.SUPER_ADMIN)) {
        return next(AppError_1.AppError.forbidden('Super Admin privileges required', 'SUPER_ADMIN_REQUIRED'));
    }
    next();
};
exports.requireSuperAdmin = requireSuperAdmin;
