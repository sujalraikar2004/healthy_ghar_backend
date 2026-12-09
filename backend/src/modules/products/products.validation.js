"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bulkImportProductsSchema = exports.updateVariantSchema = exports.createVariantSchema = exports.updateProductSchema = exports.createProductSchema = void 0;
const zod_1 = require("zod");
const models_1 = require("../../models");
exports.createProductSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(220),
    slug: zod_1.z.string().trim().optional(),
    sku: zod_1.z.string().trim().min(2).max(60),
    shortDescription: zod_1.z.string().max(400).optional(),
    description: zod_1.z.string().min(5).max(10000),
    categoryId: zod_1.z.string().min(12),
    brandId: zod_1.z.string().min(12),
    diseaseIds: zod_1.z.array(zod_1.z.string().min(12)).optional().default([]),
    images: zod_1.z
        .array(zod_1.z.object({
        url: zod_1.z.string().url(),
        alt: zod_1.z.string().max(200).optional(),
        isPrimary: zod_1.z.boolean().optional(),
        sortOrder: zod_1.z.number().int().optional(),
    }))
        .optional()
        .default([]),
    manufacturer: zod_1.z.string().max(200).optional(),
    composition: zod_1.z.string().max(500).optional(),
    ingredients: zod_1.z.array(zod_1.z.string().max(120)).optional().default([]),
    productType: zod_1.z.nativeEnum(models_1.ProductType).default(models_1.ProductType.MEDICINE),
    dosageForm: zod_1.z.string().max(100).optional(),
    strength: zod_1.z.string().max(100).optional(),
    packSize: zod_1.z.string().max(100).optional(),
    unit: zod_1.z.string().max(50).optional(),
    mrp: zod_1.z.number().nonnegative(),
    sellingPrice: zod_1.z.number().nonnegative(),
    costPrice: zod_1.z.number().nonnegative().optional(),
    hsnCode: zod_1.z.string().max(30).optional(),
    taxRatePercent: zod_1.z.number().min(0).max(28).default(12),
    requiresPrescription: zod_1.z.boolean().default(false),
    scheduleClass: zod_1.z.string().max(50).optional(),
    storageInstructions: zod_1.z.string().max(1000).optional(),
    usageInformation: zod_1.z.string().max(2000).optional(),
    sideEffectsInformation: zod_1.z.string().max(2000).optional(),
    warnings: zod_1.z.array(zod_1.z.string().max(300)).optional().default([]),
    isReturnable: zod_1.z.boolean().optional().default(true),
    minSaleableDaysBeforeExpiry: zod_1.z.number().int().min(0).default(30),
    tags: zod_1.z.array(zod_1.z.string().max(50)).optional().default([]),
    isActive: zod_1.z.boolean().optional().default(true),
    isPublished: zod_1.z.boolean().optional().default(false),
    seo: zod_1.z
        .object({
        title: zod_1.z.string().max(160).optional(),
        description: zod_1.z.string().max(320).optional(),
        keywords: zod_1.z.array(zod_1.z.string()).optional(),
    })
        .optional(),
});
exports.updateProductSchema = exports.createProductSchema.partial();
exports.createVariantSchema = zod_1.z.object({
    parentVariantId: zod_1.z.string().min(12).nullable().optional(),
    sku: zod_1.z.string().trim().min(2).max(60),
    label: zod_1.z.string().trim().min(2).max(140),
    variantGroups: zod_1.z.array(zod_1.z.object({ name: zod_1.z.string().trim().min(1).max(60), value: zod_1.z.string().trim().min(1).max(120) })).optional().default([]),
    attributes: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional().default({}),
    properties: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional().default({}),
    details: zod_1.z.object({
        name: zod_1.z.string().trim().max(220).optional(), slug: zod_1.z.string().trim().max(240).optional(),
        shortDescription: zod_1.z.string().max(400).optional(), description: zod_1.z.string().max(10000).optional(),
        categoryId: zod_1.z.string().min(12).optional(), brandId: zod_1.z.string().min(12).optional(),
        manufacturer: zod_1.z.string().max(200).optional(), composition: zod_1.z.string().max(500).optional(),
        ingredients: zod_1.z.array(zod_1.z.string().max(120)).optional(), productType: zod_1.z.string().max(80).optional(),
        dosageForm: zod_1.z.string().max(100).optional(), strength: zod_1.z.string().max(100).optional(), unit: zod_1.z.string().max(50).optional(),
        taxRatePercent: zod_1.z.number().min(0).max(28).optional(), requiresPrescription: zod_1.z.boolean().optional(), scheduleClass: zod_1.z.string().max(50).optional(),
        storageInstructions: zod_1.z.string().max(1000).optional(), usageInformation: zod_1.z.string().max(2000).optional(), sideEffectsInformation: zod_1.z.string().max(2000).optional(),
        warnings: zod_1.z.array(zod_1.z.string().max(300)).optional(), tags: zod_1.z.array(zod_1.z.string().max(50)).optional(), specifications: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
    }).optional().default({}),
    packSize: zod_1.z.string().max(80).optional(),
    strength: zod_1.z.string().max(80).optional(),
    mrp: zod_1.z.number().nonnegative(),
    sellingPrice: zod_1.z.number().nonnegative(),
    costPrice: zod_1.z.number().nonnegative().optional(),
    imageUrl: zod_1.z.string().url().optional(),
    images: zod_1.z.array(zod_1.z.object({ url: zod_1.z.string().url(), publicId: zod_1.z.string().optional(), alt: zod_1.z.string().max(200).optional(), isPrimary: zod_1.z.boolean().optional(), sortOrder: zod_1.z.number().int().optional() })).optional().default([]),
    isDefault: zod_1.z.boolean().optional().default(false),
    isActive: zod_1.z.boolean().optional().default(true),
});
exports.updateVariantSchema = exports.createVariantSchema.partial();
exports.bulkImportProductsSchema = zod_1.z.object({
    products: zod_1.z.array(exports.createProductSchema).min(1).max(200),
});
