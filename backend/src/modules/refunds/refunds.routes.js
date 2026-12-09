"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRefundReturnRoutes = exports.customerReturnRefundRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const refunds_service_1 = require("./refunds.service");
exports.customerReturnRefundRoutes = (0, express_1.Router)();
exports.customerReturnRefundRoutes.use(authenticate_1.authenticate);
exports.customerReturnRefundRoutes.get('/my', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await refunds_service_1.refundReturnService.listCustomerRefundsAndReturns(req.user.id);
    (0, response_1.sendSuccess)(res, data, 'Returns and refunds fetched');
}));
exports.customerReturnRefundRoutes.post('/request', (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().min(12),
        reason: zod_1.z.string().trim().min(5).max(500),
        items: zod_1.z
            .array(zod_1.z.object({
            productId: zod_1.z.string().min(12),
            quantity: zod_1.z.number().int().positive(),
            reason: zod_1.z.string().min(3).max(300),
        }))
            .min(1),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ret = await refunds_service_1.refundReturnService.requestReturn(req.user.id, req.body);
    (0, response_1.sendCreated)(res, ret, 'Return request submitted');
}));
exports.adminRefundReturnRoutes = (0, express_1.Router)();
exports.adminRefundReturnRoutes.use(authenticate_1.authenticate);
exports.adminRefundReturnRoutes.get('/returns', (0, requirePermission_1.requirePermission)('refunds.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await refunds_service_1.refundReturnService.adminListReturns(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Return requests fetched', 200, { pagination: result.meta });
}));
exports.adminRefundReturnRoutes.post('/returns/:id/approve', (0, requirePermission_1.requirePermission)('refunds.approve'), (0, validate_1.validate)({ body: zod_1.z.object({ note: zod_1.z.string().max(500).optional() }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ret = await refunds_service_1.refundReturnService.reviewReturn(String(req.params.id), 'APPROVED', req.body.note, req.user);
    (0, response_1.sendSuccess)(res, ret, 'Return request approved');
}));
exports.adminRefundReturnRoutes.post('/returns/:id/reject', (0, requirePermission_1.requirePermission)('refunds.approve'), (0, validate_1.validate)({ body: zod_1.z.object({ reason: zod_1.z.string().min(3).max(500) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ret = await refunds_service_1.refundReturnService.reviewReturn(String(req.params.id), 'REJECTED', req.body.reason, req.user);
    (0, response_1.sendSuccess)(res, ret, 'Return request rejected');
}));
exports.adminRefundReturnRoutes.get('/refunds', (0, requirePermission_1.requirePermission)('refunds.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await refunds_service_1.refundReturnService.adminListRefunds(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Refunds fetched', 200, { pagination: result.meta });
}));
exports.adminRefundReturnRoutes.post('/refunds', (0, requirePermission_1.requirePermission)('refunds.create'), (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().min(12),
        amount: zod_1.z.number().positive(),
        reason: zod_1.z.string().trim().min(3).max(500),
        returnRequestId: zod_1.z.string().optional(),
        idempotencyKey: zod_1.z.string().min(8).max(120),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const refund = await refunds_service_1.refundReturnService.createRefund(req.body, req.user);
    (0, response_1.sendCreated)(res, refund, 'Refund created');
}));
exports.adminRefundReturnRoutes.post('/refunds/:id/approve', (0, requirePermission_1.requirePermission)('refunds.approve'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const refund = await refunds_service_1.refundReturnService.approveAndProcessRefund(String(req.params.id), req.user);
    (0, response_1.sendSuccess)(res, refund, 'Refund approved and processed');
}));
