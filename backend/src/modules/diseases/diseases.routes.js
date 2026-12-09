"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminDiseaseRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const sanitize_1 = require("../../utils/sanitize");
const diseaseBodySchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(160),
    slug: zod_1.z.string().trim().optional(),
    parentId: zod_1.z.string().nullable().optional(),
    description: zod_1.z.string().max(2000).optional(),
    symptoms: zod_1.z.array(zod_1.z.string().trim().max(160)).optional().default([]),
    tags: zod_1.z.array(zod_1.z.string().trim().max(80)).optional().default([]),
    isActive: zod_1.z.boolean().optional(),
});
exports.adminDiseaseRoutes = (0, express_1.Router)();
exports.adminDiseaseRoutes.use(authenticate_1.authenticate);
exports.adminDiseaseRoutes.get('/', (0, requirePermission_1.requirePermission)('categories.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const diseases = await models_1.DiseaseModel.find().sort({ name: 1 }).lean();
    (0, response_1.sendSuccess)(res, diseases, 'Diseases fetched');
}));
exports.adminDiseaseRoutes.post('/', (0, requirePermission_1.requirePermission)('categories.create'), (0, validate_1.validate)({ body: diseaseBodySchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const slug = req.body.slug ? (0, sanitize_1.slugify)(req.body.slug) : (0, sanitize_1.slugify)(req.body.name);
    const disease = await models_1.DiseaseModel.create({ ...req.body, slug });
    (0, response_1.sendCreated)(res, disease, 'Disease created');
}));
exports.adminDiseaseRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('categories.update'), (0, validate_1.validate)({ body: diseaseBodySchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payload = { ...req.body };
    if (payload.slug) payload.slug = (0, sanitize_1.slugify)(payload.slug);
    const disease = await models_1.DiseaseModel.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true });
    if (!disease) return res.status(404).json({ success: false, message: 'Disease not found' });
    (0, response_1.sendSuccess)(res, disease, 'Disease updated');
}));
exports.adminDiseaseRoutes.delete('/:id', (0, requirePermission_1.requirePermission)('categories.delete'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const disease = await models_1.DiseaseModel.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
    if (!disease) return res.status(404).json({ success: false, message: 'Disease not found' });
    (0, response_1.sendSuccess)(res, disease, 'Disease archived');
}));
