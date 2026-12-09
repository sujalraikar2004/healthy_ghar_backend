"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminBrandRoutes = exports.publicBrandRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const upload_1 = require("../../middleware/upload");
const cloudinary_service_1 = require("../../services/cloudinary.service");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const sanitize_1 = require("../../utils/sanitize");
const brandBodySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(120),
    slug: zod_1.z.string().trim().optional(),
    description: zod_1.z.string().max(1000).optional(),
    logoUrl: zod_1.z.string().url().optional().or(zod_1.z.literal('')),
    manufacturerName: zod_1.z.string().max(160).optional(),
    licenseNumber: zod_1.z.string().max(160).optional(),
    countryOfOrigin: zod_1.z.string().max(80).optional(),
    website: zod_1.z.string().url().optional().or(zod_1.z.literal('')),
    isFeatured: zod_1.z.boolean().optional(),
    isActive: zod_1.z.boolean().optional(),
    images: zod_1.z.array(zod_1.z.object({ url: zod_1.z.string().url(), alt: zod_1.z.string().max(200).optional(), isPrimary: zod_1.z.boolean().optional(), sortOrder: zod_1.z.number().int().optional() })).optional(),
});
exports.publicBrandRoutes = (0, express_1.Router)();
exports.publicBrandRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const brands = await models_1.BrandModel.find({ isActive: true }).sort({ isFeatured: -1, name: 1 }).lean();
    (0, response_1.sendSuccess)(res, brands, 'Brands fetched');
}));
exports.adminBrandRoutes = (0, express_1.Router)();
exports.adminBrandRoutes.use(authenticate_1.authenticate);
exports.adminBrandRoutes.post('/images', (0, requirePermission_1.requireAnyPermission)('brands.create', 'brands.update'), ...(0, upload_1.createUploadMiddleware)('image', 'file', 1).single, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'An image file is required' });
    const uploaded = await cloudinary_service_1.cloudinaryService.upload({ buffer: req.file.buffer, folder: 'healthy-ghar/brands' });
    (0, response_1.sendCreated)(res, uploaded, 'Brand image uploaded');
}));
exports.adminBrandRoutes.get('/', (0, requirePermission_1.requirePermission)('brands.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const brands = await models_1.BrandModel.find().sort({ name: 1 }).lean();
    (0, response_1.sendSuccess)(res, brands, 'Brands fetched');
}));
exports.adminBrandRoutes.post('/', (0, requirePermission_1.requirePermission)('brands.create'), (0, validate_1.validate)({ body: brandBodySchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const slug = req.body.slug ? (0, sanitize_1.slugify)(req.body.slug) : (0, sanitize_1.slugify)(req.body.name);
    const brand = await models_1.BrandModel.create({ ...req.body, slug });
    (0, response_1.sendCreated)(res, brand, 'Brand created');
}));
exports.adminBrandRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('brands.update'), (0, validate_1.validate)({ body: brandBodySchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payload = { ...req.body };
    if (payload.slug)
        payload.slug = (0, sanitize_1.slugify)(payload.slug);
    const brand = await models_1.BrandModel.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true });
    if (!brand)
        throw AppError_1.AppError.notFound('Brand not found');
    (0, response_1.sendSuccess)(res, brand, 'Brand updated');
}));
exports.adminBrandRoutes.delete('/:id', (0, requirePermission_1.requirePermission)('brands.delete'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const brand = await models_1.BrandModel.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
    if (!brand)
        throw AppError_1.AppError.notFound('Brand not found');
    (0, response_1.sendSuccess)(res, brand, 'Brand archived');
}));
