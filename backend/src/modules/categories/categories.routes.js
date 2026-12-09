"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminCategoryRoutes = exports.publicCategoryRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const sanitize_1 = require("../../utils/sanitize");
const audit_service_1 = require("../../services/audit.service");
const categoryBodySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(120),
    slug: zod_1.z.string().trim().optional(),
    description: zod_1.z.string().max(1000).optional(),
    parentId: zod_1.z.string().nullable().optional(),
    imageUrl: zod_1.z.string().url().optional().or(zod_1.z.literal('')),
    icon: zod_1.z.string().max(80).optional(),
    sortOrder: zod_1.z.number().int().optional(),
    isReturnable: zod_1.z.boolean().optional(),
    returnWindowDays: zod_1.z.number().int().min(0).max(90).optional(),
    isActive: zod_1.z.boolean().optional(),
});
exports.publicCategoryRoutes = (0, express_1.Router)();
exports.publicCategoryRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const categories = await models_1.CategoryModel.find({ isActive: true })
        .sort({ sortOrder: 1, name: 1 })
        .lean();
    (0, response_1.sendSuccess)(res, categories, 'Categories fetched');
}));
exports.publicCategoryRoutes.get('/:slug', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const category = await models_1.CategoryModel.findOne({ slug: String(req.params.slug), isActive: true }).lean();
    if (!category)
        throw AppError_1.AppError.notFound('Category not found');
    (0, response_1.sendSuccess)(res, category, 'Category fetched');
}));
exports.adminCategoryRoutes = (0, express_1.Router)();
exports.adminCategoryRoutes.use(authenticate_1.authenticate);
exports.adminCategoryRoutes.get('/', (0, requirePermission_1.requirePermission)('categories.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const categories = await models_1.CategoryModel.find().sort({ sortOrder: 1, name: 1 }).lean();
    (0, response_1.sendSuccess)(res, categories, 'Categories fetched');
}));
exports.adminCategoryRoutes.post('/', (0, requirePermission_1.requirePermission)('categories.create'), (0, validate_1.validate)({ body: categoryBodySchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const slug = req.body.slug ? (0, sanitize_1.slugify)(req.body.slug) : (0, sanitize_1.slugify)(req.body.name);
    const category = await models_1.CategoryModel.create({ ...req.body, slug });
    await audit_service_1.auditService.record({
        actorId: req.user.id,
        actorEmail: req.user.email,
        actorRole: req.user.roles.join(','),
        action: 'CATEGORY_CREATED',
        resource: 'categories',
        resourceId: category._id.toString(),
    });
    (0, response_1.sendCreated)(res, category, 'Category created');
}));
exports.adminCategoryRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('categories.update'), (0, validate_1.validate)({ body: categoryBodySchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payload = { ...req.body };
    if (payload.slug)
        payload.slug = (0, sanitize_1.slugify)(payload.slug);
    const category = await models_1.CategoryModel.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true });
    if (!category)
        throw AppError_1.AppError.notFound('Category not found');
    (0, response_1.sendSuccess)(res, category, 'Category updated');
}));
exports.adminCategoryRoutes.delete('/:id', (0, requirePermission_1.requirePermission)('categories.delete'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const category = await models_1.CategoryModel.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
    if (!category)
        throw AppError_1.AppError.notFound('Category not found');
    (0, response_1.sendSuccess)(res, category, 'Category archived');
}));
