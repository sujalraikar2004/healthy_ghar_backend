"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminPaymentRoutes = exports.paymentRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const payments_service_1 = require("./payments.service");
exports.paymentRoutes = (0, express_1.Router)();
// Public webhook endpoint (authenticated strictly via HMAC-SHA256 signature on raw body)
exports.paymentRoutes.post('/webhook/razorpay', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const eventIdHeader = typeof req.headers['x-razorpay-event-id'] === 'string'
        ? req.headers['x-razorpay-event-id']
        : undefined;
    const result = await payments_service_1.paymentModuleService.handleRazorpayWebhook({
        rawBody,
        signatureHeader: signature,
        eventIdHeader,
        parsedBody: req.body,
    });
    (0, response_1.sendSuccess)(res, result, 'Webhook processed');
}));
exports.paymentRoutes.post('/verify', authenticate_1.authenticate, (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().min(12),
        providerOrderId: zod_1.z.string().min(4),
        providerPaymentId: zod_1.z.string().min(4),
        signature: zod_1.z.string().min(16),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await payments_service_1.paymentModuleService.verifyClientPayment(req.user.id, req.body);
    (0, response_1.sendSuccess)(res, result, 'Payment verified and order confirmed');
}));
exports.paymentRoutes.post('/failure', authenticate_1.authenticate, (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().min(12),
        reason: zod_1.z.string().min(2).max(500).default('Payment declined or abandoned'),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await payments_service_1.paymentModuleService.reportPaymentFailure(req.user.id, req.body.orderId, req.body.reason);
    (0, response_1.sendSuccess)(res, result, 'Payment failure recorded and reserved stock released');
}));
exports.paymentRoutes.get('/my-payments', authenticate_1.authenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await payments_service_1.paymentModuleService.listCustomerPayments(req.user.id, req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Payments fetched', 200, { pagination: result.meta });
}));
exports.adminPaymentRoutes = (0, express_1.Router)();
exports.adminPaymentRoutes.use(authenticate_1.authenticate);
exports.adminPaymentRoutes.get('/', (0, requirePermission_1.requirePermission)('payments.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await payments_service_1.paymentModuleService.adminListPayments(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Payments fetched', 200, { pagination: result.meta });
}));
exports.adminPaymentRoutes.patch('/:id/reconcile', (0, requirePermission_1.requirePermission)('payments.reconcile'), (0, validate_1.validate)({ body: zod_1.z.object({ status: zod_1.z.nativeEnum(models_1.PaymentStatus) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payment = await payments_service_1.paymentModuleService.adminReconcilePayment(String(req.params.id), req.body.status, req.user);
    (0, response_1.sendSuccess)(res, payment, 'Payment reconciled');
}));
