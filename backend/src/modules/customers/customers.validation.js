"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminUpdateCustomerSchema = exports.updateAddressSchema = exports.addressSchema = exports.updateCustomerProfileSchema = void 0;
const zod_1 = require("zod");
exports.updateCustomerProfileSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120).optional(),
    dateOfBirth: zod_1.z.string().datetime().optional().or(zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
    gender: zod_1.z.enum(['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY']).optional(),
    bloodGroup: zod_1.z.string().max(10).optional(),
    allergies: zod_1.z.array(zod_1.z.string().max(80)).max(30).optional(),
    chronicConditions: zod_1.z.array(zod_1.z.string().max(80)).max(30).optional(),
    emergencyContact: zod_1.z
        .object({
        name: zod_1.z.string().min(2).max(100),
        phone: zod_1.z.string().min(10).max(20),
        relation: zod_1.z.string().min(2).max(50),
    })
        .optional(),
    notificationPreferences: zod_1.z
        .object({
        emailOrderUpdates: zod_1.z.boolean().optional(),
        emailPromotions: zod_1.z.boolean().optional(),
        smsUpdates: zod_1.z.boolean().optional(),
    })
        .optional(),
});
exports.addressSchema = zod_1.z.object({
    label: zod_1.z.enum(['HOME', 'WORK', 'OTHER']).default('HOME'),
    recipientName: zod_1.z.string().trim().min(2).max(120),
    phone: zod_1.z.string().trim().min(10).max(20),
    alternatePhone: zod_1.z.string().trim().min(10).max(20).optional(),
    line1: zod_1.z.string().trim().min(3).max(200),
    line2: zod_1.z.string().trim().max(200).optional(),
    landmark: zod_1.z.string().trim().max(150).optional(),
    city: zod_1.z.string().trim().min(2).max(100),
    state: zod_1.z.string().trim().min(2).max(100),
    pincode: zod_1.z.string().trim().regex(/^[1-9][0-9]{5}$/, 'Valid 6-digit Indian pincode required'),
    country: zod_1.z.string().trim().default('India'),
    location: zod_1.z.object({
        latitude: zod_1.z.number().min(-90).max(90),
        longitude: zod_1.z.number().min(-180).max(180),
        accuracy: zod_1.z.number().nonnegative().optional(),
    }).optional(),
    isDefault: zod_1.z.boolean().optional().default(false),
});
exports.updateAddressSchema = exports.addressSchema.partial();
exports.adminUpdateCustomerSchema = zod_1.z.object({
    fullName: zod_1.z.string().trim().min(2).max(120).optional(),
    status: zod_1.z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
    segments: zod_1.z.array(zod_1.z.string().max(50)).optional(),
    notes: zod_1.z.string().max(2000).optional(),
});
