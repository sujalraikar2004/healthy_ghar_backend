"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supplierPaymentSchema = exports.receiveGoodsSchema = exports.createPurchaseOrderSchema = exports.createSupplierSchema = void 0;
const zod_1 = require("zod");
exports.createSupplierSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(160),
    code: zod_1.z.string().trim().min(2).max(40),
    contactPerson: zod_1.z.string().trim().min(2).max(120),
    email: zod_1.z.string().trim().email(),
    phone: zod_1.z.string().trim().min(10).max(20),
    gstNumber: zod_1.z.string().max(30).optional(),
    drugLicenseNumber: zod_1.z.string().max(60).optional(),
    address: zod_1.z.object({
        line1: zod_1.z.string().min(3),
        line2: zod_1.z.string().optional(),
        city: zod_1.z.string().min(2),
        state: zod_1.z.string().min(2),
        pincode: zod_1.z.string().regex(/^[1-9][0-9]{5}$/),
        country: zod_1.z.string().default('India'),
    }),
    paymentTermsDays: zod_1.z.number().int().min(0).max(180).default(30),
});
exports.createPurchaseOrderSchema = zod_1.z.object({
    supplierId: zod_1.z.string().min(12),
    warehouseId: zod_1.z.string().min(12),
    expectedDeliveryDate: zod_1.z.string().optional(),
    notes: zod_1.z.string().max(1000).optional(),
    submitForApproval: zod_1.z.boolean().optional().default(true),
    items: zod_1.z
        .array(zod_1.z.object({
        productId: zod_1.z.string().min(12),
        variantId: zod_1.z.string().nullable().optional(),
        orderedQuantity: zod_1.z.number().int().positive(),
        unitCost: zod_1.z.number().nonnegative(),
        taxRatePercent: zod_1.z.number().min(0).max(28).default(12),
    }))
        .min(1),
});
exports.receiveGoodsSchema = zod_1.z.object({
    idempotencyKey: zod_1.z.string().min(8).max(120),
    supplierInvoiceNumber: zod_1.z.string().trim().min(2).max(100),
    notes: zod_1.z.string().max(1000).optional(),
    items: zod_1.z
        .array(zod_1.z.object({
        productId: zod_1.z.string().min(12),
        variantId: zod_1.z.string().nullable().optional(),
        batchNumber: zod_1.z.string().trim().min(2).max(60),
        receivedQuantity: zod_1.z.number().int().positive(),
        rejectedQuantity: zod_1.z.number().int().min(0).default(0),
        manufacturingDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
        expiryDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
        unitCost: zod_1.z.number().nonnegative(),
    }))
        .min(1),
});
exports.supplierPaymentSchema = zod_1.z.object({
    amount: zod_1.z.number().positive(),
    referenceNumber: zod_1.z.string().trim().min(2).max(100),
    notes: zod_1.z.string().max(500).optional(),
});
