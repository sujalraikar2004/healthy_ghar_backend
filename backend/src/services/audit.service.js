"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditService = void 0;
const models_1 = require("../models");
const logger_1 = require("../utils/logger");
const SENSITIVE_KEYS = new Set([
    'password',
    'passwordHash',
    'confirmPassword',
    'currentPassword',
    'newPassword',
    'otp',
    'otpHash',
    'accessToken',
    'refreshToken',
    'refreshTokenHash',
    'token',
    'secret',
    'cvv',
    'cardNumber',
]);
const redactObject = (input) => {
    if (!input)
        return undefined;
    const out = {};
    for (const [k, v] of Object.entries(input)) {
        if (SENSITIVE_KEYS.has(k)) {
            out[k] = '[REDACTED]';
        }
        else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
            out[k] = redactObject(v);
        }
        else {
            out[k] = v;
        }
    }
    return out;
};
exports.auditService = {
    async record(input) {
        try {
            await models_1.ActivityLogModel.create({
                actorId: input.actorId,
                actorEmail: input.actorEmail,
                actorRole: input.actorRole,
                action: input.action,
                resource: input.resource,
                resourceId: input.resourceId,
                status: input.status ?? 'SUCCESS',
                ipAddress: input.ipAddress,
                userAgent: input.userAgent,
                before: redactObject(input.before),
                after: redactObject(input.after),
                metadata: redactObject(input.metadata),
            });
        }
        catch (err) {
            logger_1.logger.error({ err, action: input.action, resource: input.resource }, 'Failed to persist audit log');
        }
    },
};
