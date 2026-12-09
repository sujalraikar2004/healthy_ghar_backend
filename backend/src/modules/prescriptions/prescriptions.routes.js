"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminPrescriptionRoutes = exports.customerPrescriptionRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const upload_1 = require("../../middleware/upload");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const prescriptions_service_1 = require("./prescriptions.service");
const rxUpload = (0, upload_1.createUploadMiddleware)('prescription', 'files', 5);
exports.customerPrescriptionRoutes = (0, express_1.Router)();
exports.customerPrescriptionRoutes.use(authenticate_1.authenticate);
exports.customerPrescriptionRoutes.post('/upload', ...rxUpload.array, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const files = req.files ?? (req.file ? [req.file] : []);
    const rx = await prescriptions_service_1.prescriptionService.uploadPrescription(req.user.id, files, {
        patientName: req.body.patientName,
        doctorName: req.body.doctorName,
        doctorRegistrationNumber: req.body.doctorRegistrationNumber,
        notes: req.body.notes,
        orderId: req.body.orderId,
    });
    (0, response_1.sendCreated)(res, rx, 'Prescription uploaded and queued for pharmacist review');
}));
exports.customerPrescriptionRoutes.post('/:id/clarification', ...rxUpload.array, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const files = req.files ?? [];
    const rx = await prescriptions_service_1.prescriptionService.submitClarification(req.user.id, String(req.params.id), files, req.body.notes);
    (0, response_1.sendSuccess)(res, rx, 'Clarification documents submitted');
}));
exports.customerPrescriptionRoutes.get('/my-prescriptions', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await prescriptions_service_1.prescriptionService.listCustomerPrescriptions(req.user.id, req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Prescriptions fetched', 200, { pagination: result.meta });
}));
exports.customerPrescriptionRoutes.get('/documents/download', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const doc = await prescriptions_service_1.prescriptionService.getSignedDocumentDownload({
        key: String(req.query.key ?? ''),
        uid: String(req.query.uid ?? ''),
        exp: String(req.query.exp ?? ''),
        sig: String(req.query.sig ?? ''),
    }, req.user);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${doc.originalName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(doc.buffer);
}));
exports.adminPrescriptionRoutes = (0, express_1.Router)();
exports.adminPrescriptionRoutes.use(authenticate_1.authenticate);
exports.adminPrescriptionRoutes.get('/', (0, requirePermission_1.requirePermission)('prescriptions.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await prescriptions_service_1.prescriptionService.adminListPrescriptions(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Prescriptions fetched', 200, { pagination: result.meta });
}));
exports.adminPrescriptionRoutes.get('/:id', (0, requirePermission_1.requirePermission)('prescriptions.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await prescriptions_service_1.prescriptionService.adminGetPrescriptionById(String(req.params.id), req.user);
    (0, response_1.sendSuccess)(res, data, 'Prescription details fetched');
}));
exports.adminPrescriptionRoutes.post('/:id/assign', (0, requirePermission_1.requirePermission)('prescriptions.assign'), (0, validate_1.validate)({ body: zod_1.z.object({ pharmacistId: zod_1.z.string().min(12) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rx = await prescriptions_service_1.prescriptionService.assignPharmacist(String(req.params.id), req.body.pharmacistId, req.user);
    (0, response_1.sendSuccess)(res, rx, 'Pharmacist assigned');
}));
exports.adminPrescriptionRoutes.post('/:id/approve', (0, requirePermission_1.requirePermission)('prescriptions.approve'), (0, validate_1.validate)({
    body: zod_1.z.object({
        reviewNotes: zod_1.z.string().max(1500).optional(),
        validDays: zod_1.z.number().int().min(1).max(365).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rx = await prescriptions_service_1.prescriptionService.approvePrescription(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, rx, 'Prescription approved');
}));
exports.adminPrescriptionRoutes.post('/:id/reject', (0, requirePermission_1.requirePermission)('prescriptions.reject'), (0, validate_1.validate)({
    body: zod_1.z.object({
        rejectionReason: zod_1.z.string().trim().min(5).max(1000),
        reviewNotes: zod_1.z.string().max(1500).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rx = await prescriptions_service_1.prescriptionService.rejectPrescription(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, rx, 'Prescription rejected');
}));
exports.adminPrescriptionRoutes.post('/:id/request-clarification', (0, requirePermission_1.requirePermission)('prescriptions.reject'), (0, validate_1.validate)({
    body: zod_1.z.object({
        clarificationMessage: zod_1.z.string().trim().min(5).max(1000),
        reviewNotes: zod_1.z.string().max(1500).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rx = await prescriptions_service_1.prescriptionService.requestClarification(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, rx, 'Clarification requested from customer');
}));
