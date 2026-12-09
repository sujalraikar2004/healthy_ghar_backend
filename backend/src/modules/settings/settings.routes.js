"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSettingsRoutes = exports.publicSettingsRoutes = exports.DEFAULT_SYSTEM_SETTINGS = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const audit_service_1 = require("../../services/audit.service");
exports.DEFAULT_SYSTEM_SETTINGS = [
    { key: 'business.name', category: models_1.SettingCategory.BUSINESS, value: 'MediCare', description: 'Brand name', isPublic: true, isSensitive: false },
    { key: 'business.tagline', category: models_1.SettingCategory.BUSINESS, value: 'Your Health, Our Priority.', description: 'Tagline', isPublic: true, isSensitive: false },
    { key: 'business.country', category: models_1.SettingCategory.BUSINESS, value: 'India', description: 'Operating country', isPublic: true, isSensitive: false },
    { key: 'currency.code', category: models_1.SettingCategory.CURRENCY, value: 'INR', description: 'Default store currency', isPublic: true, isSensitive: false },
    { key: 'currency.symbol', category: models_1.SettingCategory.CURRENCY, value: '₹', description: 'Currency symbol', isPublic: true, isSensitive: false },
    { key: 'store.legalName', category: models_1.SettingCategory.STORE, value: 'MediCare Healthcare Pvt. Ltd.', description: 'Legal entity name', isPublic: true, isSensitive: false },
    { key: 'store.gstNumber', category: models_1.SettingCategory.TAX, value: '27AABCM1234F1Z5', description: 'GSTIN for invoicing', isPublic: false, isSensitive: false },
    { key: 'store.drugLicenseNumber', category: models_1.SettingCategory.STORE, value: 'MH-MZ4-2026-001234', description: 'Pharmacy retail/wholesale drug license', isPublic: true, isSensitive: false },
    { key: 'contact.email', category: models_1.SettingCategory.CONTACT, value: 'support@medicare.in', description: 'Customer support email', isPublic: true, isSensitive: false },
    { key: 'contact.phone', category: models_1.SettingCategory.CONTACT, value: '+91 1800-102-6334', description: 'Customer support helpline', isPublic: true, isSensitive: false },
    { key: 'shipping.baseFee', category: models_1.SettingCategory.SHIPPING, value: 49, description: 'Standard delivery fee in INR', isPublic: true, isSensitive: false },
    { key: 'shipping.freeDeliveryThreshold', category: models_1.SettingCategory.SHIPPING, value: 499, description: 'Minimum subtotal for free delivery in INR', isPublic: true, isSensitive: false },
    { key: 'tax.defaultMedicineGstPercent', category: models_1.SettingCategory.TAX, value: 12, description: 'Default GST percentage for medicines', isPublic: false, isSensitive: false },
    { key: 'prescription.requirePharmacistApproval', category: models_1.SettingCategory.PRESCRIPTION_POLICY, value: true, description: 'Enforce licensed pharmacist approval for Rx orders', isPublic: true, isSensitive: false },
    { key: 'prescription.defaultValidityDays', category: models_1.SettingCategory.PRESCRIPTION_POLICY, value: 180, description: 'Default approved prescription validity in days', isPublic: false, isSensitive: false },
    { key: 'payment.codEnabled', category: models_1.SettingCategory.PAYMENT, value: true, description: 'Enable Cash on Delivery', isPublic: true, isSensitive: false },
    { key: 'security.maxFailedLoginAttempts', category: models_1.SettingCategory.SECURITY, value: 5, description: 'Failed login lockout threshold', isPublic: false, isSensitive: false },
];
exports.publicSettingsRoutes = (0, express_1.Router)();
exports.publicSettingsRoutes.get('/public', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const settings = await models_1.SystemSettingModel.find({ isPublic: true, isSensitive: false })
        .select('key category value')
        .lean();
    const map = {};
    for (const s of settings)
        map[s.key] = s.value;
    (0, response_1.sendSuccess)(res, map, 'Public store settings fetched');
}));
exports.adminSettingsRoutes = (0, express_1.Router)();
exports.adminSettingsRoutes.use(authenticate_1.authenticate);
exports.adminSettingsRoutes.get('/', (0, requirePermission_1.requirePermission)('settings.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const filter = { isSensitive: false };
    if (typeof req.query.category === 'string' && req.query.category) {
        filter.category = req.query.category;
    }
    const settings = await models_1.SystemSettingModel.find(filter).sort({ category: 1, key: 1 }).lean();
    (0, response_1.sendSuccess)(res, settings, 'Settings fetched');
}));
exports.adminSettingsRoutes.put('/', (0, requirePermission_1.requirePermission)('settings.update'), (0, validate_1.validate)({
    body: zod_1.z.object({
        settings: zod_1.z
            .array(zod_1.z.object({
            key: zod_1.z.string().trim().min(2).max(120),
            category: zod_1.z.nativeEnum(models_1.SettingCategory),
            value: zod_1.z.unknown(),
            description: zod_1.z.string().max(500).optional(),
            isPublic: zod_1.z.boolean().optional(),
        }))
            .min(1),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const updated = [];
    for (const item of req.body.settings) {
        // Never allow secrets to be stored as ordinary publicly readable settings
        if (item.isPublic && /secret|password|key|token/i.test(item.key)) {
            continue;
        }
        const doc = await models_1.SystemSettingModel.findOneAndUpdate({ key: item.key }, {
            $set: {
                category: item.category,
                value: item.value,
                description: item.description,
                isPublic: item.isPublic ?? false,
                updatedBy: req.user.id,
            },
        }, { upsert: true, new: true });
        updated.push(doc);
    }
    await audit_service_1.auditService.record({
        actorId: req.user.id,
        actorEmail: req.user.email,
        actorRole: req.user.roles.join(','),
        action: 'SETTINGS_UPDATED',
        resource: 'systemSettings',
        after: { keys: updated.map((u) => u.key) },
    });
    (0, response_1.sendSuccess)(res, updated, 'Settings updated successfully');
}));
