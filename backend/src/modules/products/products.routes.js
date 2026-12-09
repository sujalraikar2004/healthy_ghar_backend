"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminProductRoutes = exports.publicProductRoutes = void 0;
const express_1 = require("express");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const upload_1 = require("../../middleware/upload");
const cloudinary_service_1 = require("../../services/cloudinary.service");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const products_validation_1 = require("./products.validation");
const products_service_1 = require("./products.service");
const models_1 = require("../../models");
const productImageUpload = (0, upload_1.createUploadMiddleware)('image', 'file', 10);
exports.publicProductRoutes = (0, express_1.Router)();
exports.publicProductRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await products_service_1.productService.listPublicProducts(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Products fetched', 200, { pagination: result.meta, facets: result.facets });
}));
exports.publicProductRoutes.get('/:slug', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.getPublicProductBySlug(String(req.params.slug));
    (0, response_1.sendSuccess)(res, product, 'Product details fetched');
}));
exports.adminProductRoutes = (0, express_1.Router)();
exports.adminProductRoutes.use(authenticate_1.authenticate);
exports.adminProductRoutes.post('/images', (0, requirePermission_1.requireAnyPermission)('products.create', 'products.update'), ...productImageUpload.single, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (!req.file) {
        throw AppError_1.AppError.badRequest('An image file is required', 'IMAGE_REQUIRED');
    }
    const uploaded = await cloudinary_service_1.cloudinaryService.upload({
        buffer: req.file.buffer,
        folder: 'healthy-ghar/products',
    });
    (0, response_1.sendCreated)(res, uploaded, 'Product image uploaded');
}));
exports.adminProductRoutes.post('/images/bulk', (0, requirePermission_1.requireAnyPermission)('products.create', 'products.update'), ...productImageUpload.array, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    if (!files.length)
        throw AppError_1.AppError.badRequest('At least one image file is required', 'IMAGES_REQUIRED');
    const uploaded = await Promise.all(files.map((file) => cloudinary_service_1.cloudinaryService.upload({ buffer: file.buffer, folder: 'healthy-ghar/products' })));
    (0, response_1.sendCreated)(res, uploaded, 'Product images uploaded');
}));
exports.adminProductRoutes.get('/', (0, requirePermission_1.requirePermission)('products.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await products_service_1.productService.adminListProducts(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Admin products fetched', 200, { pagination: result.meta });
}));
exports.adminProductRoutes.get('/export', (0, requirePermission_1.requirePermission)('products.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const items = await products_service_1.productService.bulkExport();
    (0, response_1.sendSuccess)(res, items, 'Products exported');
}));
exports.adminProductRoutes.post('/bulk-import', (0, requirePermission_1.requirePermission)('products.create'), (0, validate_1.validate)({ body: products_validation_1.bulkImportProductsSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await products_service_1.productService.bulkImport(req.body.products, req.user);
    (0, response_1.sendCreated)(res, result, 'Bulk product import processed');
}));
exports.adminProductRoutes.post('/', (0, requirePermission_1.requirePermission)('products.create'), (0, validate_1.validate)({ body: products_validation_1.createProductSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.createProduct(req.body, req.user);
    (0, response_1.sendCreated)(res, product, 'Product created');
}));
exports.adminProductRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('products.update'), (0, validate_1.validate)({ body: products_validation_1.updateProductSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.updateProduct(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, product, 'Product updated');
}));
exports.adminProductRoutes.patch('/:id/publish', (0, requirePermission_1.requirePermission)('products.update'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.updateProduct(String(req.params.id), { isPublished: true, isActive: true }, req.user);
    (0, response_1.sendSuccess)(res, product, 'Product published');
}));
exports.adminProductRoutes.patch('/:id/unpublish', (0, requirePermission_1.requirePermission)('products.update'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.updateProduct(String(req.params.id), { isPublished: false }, req.user);
    (0, response_1.sendSuccess)(res, product, 'Product unpublished');
}));
exports.adminProductRoutes.delete('/:id', (0, requirePermission_1.requirePermission)('products.delete'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const product = await products_service_1.productService.archiveProduct(String(req.params.id), req.user);
    (0, response_1.sendSuccess)(res, product, 'Product archived');
}));
exports.adminProductRoutes.post('/:id/variants', (0, requirePermission_1.requirePermission)('products.update'), (0, validate_1.validate)({ body: products_validation_1.createVariantSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const variant = await products_service_1.productService.createVariant(String(req.params.id), req.body);
    (0, response_1.sendCreated)(res, variant, 'Product variant created');
}));
exports.adminProductRoutes.patch('/:id/variants/:variantId', (0, requirePermission_1.requirePermission)('products.update'), (0, validate_1.validate)({ body: products_validation_1.updateVariantSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const variant = await products_service_1.productService.updateVariant(String(req.params.id), String(req.params.variantId), req.body);
    (0, response_1.sendSuccess)(res, variant, 'Product variant updated');
}));
exports.adminProductRoutes.delete('/:id/variants/:variantId', (0, requirePermission_1.requirePermission)('products.update'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const variant = await products_service_1.productService.archiveVariant(String(req.params.id), String(req.params.variantId));
    (0, response_1.sendSuccess)(res, variant, 'Product variant archived');
}));
exports.adminProductRoutes.post('/:id/variants/:variantId/images', (0, requirePermission_1.requirePermission)('products.update'), ...productImageUpload.array, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const files = Array.isArray(req.files) ? req.files : [];
    if (!files.length)
        throw AppError_1.AppError.badRequest('At least one image file is required', 'IMAGES_REQUIRED');
    const uploaded = await Promise.all(files.map((file) => cloudinary_service_1.cloudinaryService.upload({ buffer: file.buffer, folder: `healthy-ghar/products/variants/${req.params.variantId}` })));
    const existingVariant = await models_1.ProductVariantModel.findOne({ _id: req.params.variantId, productId: req.params.id }).lean();
    if (!existingVariant)
        throw AppError_1.AppError.notFound('Product variant not found', 'VARIANT_NOT_FOUND');
    const currentImages = existingVariant.images?.length ? existingVariant.images : (existingVariant.imageUrl ? [{ url: existingVariant.imageUrl, isPrimary: true, sortOrder: 0 }] : []);
    const variant = await products_service_1.productService.updateVariant(String(req.params.id), String(req.params.variantId), {
        images: [...currentImages, ...uploaded.map((item, index) => ({ url: item.secureUrl, publicId: item.publicId, isPrimary: currentImages.length === 0 && index === 0, sortOrder: currentImages.length + index }))],
    });
    (0, response_1.sendCreated)(res, variant, 'Variant images uploaded');
}));
