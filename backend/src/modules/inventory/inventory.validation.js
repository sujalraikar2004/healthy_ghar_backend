"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createStockTransferSchema = exports.adjustStockSchema = exports.createBatchSchema = exports.createWarehouseSchema = void 0;
const zod_1 = require("zod");
exports.createWarehouseSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(150),
    code: zod_1.z.string().trim().min(2).max(30),
    address: zod_1.z.object({
        line1: zod_1.z.string().min(3),
        line2: zod_1.z.string().optional(),
        city: zod_1.z.string().min(2),
        state: zod_1.z.string().min(2),
        pincode: zod_1.z.string().regex(/^[1-9][0-9]{5}$/),
        country: zod_1.z.string().default('India'),
    }),
    contactName: zod_1.z.string().optional(),
    contactPhone: zod_1.z.string().optional(),
    contactEmail: zod_1.z.string().email().optional(),
    drugLicenseNumber: zod_1.z.string().optional(),
    gstNumber: zod_1.z.string().optional(),
    isDefault: zod_1.z.boolean().optional().default(false),
});
exports.createBatchSchema = zod_1.z.object({
    productId: zod_1.z.string().min(12),
    variantId: zod_1.z.string().nullable().optional(),
    warehouseId: zod_1.z.string().min(12),
    batchNumber: zod_1.z.string().trim().min(2).max(60),
    quantityReceived: zod_1.z.number().int().positive(),
    manufacturingDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d)), 'Invalid manufacturing date'),
    expiryDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d)), 'Invalid expiry date'),
    purchasePrice: zod_1.z.number().nonnegative(),
    mrp: zod_1.z.number().nonnegative().optional(),
    supplierId: zod_1.z.string().optional(),
});
exports.adjustStockSchema = zod_1.z.object({
    batchId: zod_1.z.string().min(12),
    quantityDelta: zod_1.z.number().int().refine((n) => n !== 0, 'Adjustment delta cannot be zero'),
    reason: zod_1.z.string().trim().min(3).max(500),
    movementType: zod_1.z.enum(['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGE_WRITEOFF', 'EXPIRY_WRITEOFF']).optional(),
});
exports.createStockTransferSchema = zod_1.z.object({
    fromWarehouseId: zod_1.z.string().min(12),
    toWarehouseId: zod_1.z.string().min(12),
    items: zod_1.z
        .array(zod_1.z.object({
        sourceBatchId: zod_1.z.string().min(12),
        quantity: zod_1.z.number().int().positive(),
    }))
        .min(1),
    notes: zod_1.z.string().max(1000).optional(),
});
