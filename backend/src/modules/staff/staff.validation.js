"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateStaffSchema = exports.inviteStaffSchema = exports.createStaffSchema = void 0;
const zod_1 = require("zod");
const password_1 = require("../../utils/password");
exports.createStaffSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120),
    email: zod_1.z.string().trim().email(),
    phone: zod_1.z.string().trim().min(10).max(20),
    password: zod_1.z.string().regex(password_1.PASSWORD_REGEX, password_1.PASSWORD_POLICY_MESSAGE),
    roleCodes: zod_1.z.array(zod_1.z.string()).min(1, 'At least one staff role is required'),
    directPermissionKeys: zod_1.z.array(zod_1.z.string()).optional().default([]),
});
exports.inviteStaffSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120),
    email: zod_1.z.string().trim().email(),
    phone: zod_1.z.string().trim().min(10).max(20),
    roleCodes: zod_1.z.array(zod_1.z.string()).min(1, 'At least one staff role is required'),
    directPermissionKeys: zod_1.z.array(zod_1.z.string()).optional().default([]),
    expiresHours: zod_1.z.number().int().min(1).max(168).default(48),
});
exports.updateStaffSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120).optional(),
    phone: zod_1.z.string().trim().min(10).max(20).optional(),
    roleCodes: zod_1.z.array(zod_1.z.string()).min(1).optional(),
    directPermissionKeys: zod_1.z.array(zod_1.z.string()).optional(),
    status: zod_1.z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
});
