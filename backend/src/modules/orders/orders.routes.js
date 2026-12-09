"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminOrderRoutes = exports.customerOrderRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const orders_service_1 = require("./orders.service");
const checkoutSchema = zod_1.z.object({
    addressId: zod_1.z.string().min(12),
    paymentMethod: zod_1.z.nativeEnum(models_1.PaymentMethod),
    prescriptionId: zod_1.z.string().min(12).optional(),
    couponCode: zod_1.z.string().trim().max(40).optional(),
    notes: zod_1.z.string().max(1000).optional(),
    idempotencyKey: zod_1.z.string().min(8).max(120).optional(),
});
exports.customerOrderRoutes = (0, express_1.Router)();
exports.customerOrderRoutes.use(authenticate_1.authenticate);
exports.customerOrderRoutes.post('/checkout', (0, validate_1.validate)({ body: checkoutSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const headerKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    const idempotencyKey = headerKey || req.body.idempotencyKey;
    if (!idempotencyKey) {
        res.status(400).json({
            success: false,
            message: 'Idempotency-Key header or idempotencyKey body field is required for checkout',
            code: 'IDEMPOTENCY_KEY_REQUIRED',
            errors: [],
        });
        return;
    }
    const result = await orders_service_1.orderService.checkout(req.user.id, {
        ...req.body,
        idempotencyKey,
    });
    (0, response_1.sendCreated)(res, result, result.idempotentReplay ? 'Existing order returned' : 'Order placed successfully');
}));
exports.customerOrderRoutes.get('/my-orders', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await orders_service_1.orderService.listCustomerOrders(req.user.id, req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Orders fetched', 200, { pagination: result.meta });
}));
exports.customerOrderRoutes.get('/:id', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await orders_service_1.orderService.getCustomerOrderById(req.user.id, String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Order details fetched');
}));
exports.customerOrderRoutes.get('/:id/tracking', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await orders_service_1.orderService.getOrderTracking(req.user.id, String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Order tracking fetched');
}));
exports.customerOrderRoutes.post('/:id/cancel', (0, validate_1.validate)({ body: zod_1.z.object({ reason: zod_1.z.string().trim().min(3).max(500).default('Cancelled by customer') }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const order = await orders_service_1.orderService.cancelOrder(String(req.params.id), req.user, req.body.reason, false);
    (0, response_1.sendSuccess)(res, order, 'Order cancelled successfully');
}));
exports.adminOrderRoutes = (0, express_1.Router)();
exports.adminOrderRoutes.use(authenticate_1.authenticate);
exports.adminOrderRoutes.get('/', (0, requirePermission_1.requirePermission)('orders.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await orders_service_1.orderService.adminListOrders(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Admin orders fetched', 200, { pagination: result.meta });
}));
exports.adminOrderRoutes.get('/:id', (0, requirePermission_1.requirePermission)('orders.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await orders_service_1.orderService.adminGetOrderById(String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Order details fetched');
}));
exports.adminOrderRoutes.patch('/:id/status', (0, requirePermission_1.requirePermission)('orders.update'), (0, validate_1.validate)({
    body: zod_1.z.object({
        status: zod_1.z.nativeEnum(models_1.OrderStatus),
        note: zod_1.z.string().max(500).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const order = await orders_service_1.orderService.adminTransitionOrderStatus(String(req.params.id), req.body.status, req.body.note, req.user);
    (0, response_1.sendSuccess)(res, order, 'Order status updated');
}));
exports.adminOrderRoutes.get('/:id/history', (0, requirePermission_1.requirePermission)('orders.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const history = await orders_service_1.orderService.getOrderHistory(String(req.params.id));
    (0, response_1.sendSuccess)(res, history, 'Order history fetched');
}));
exports.adminOrderRoutes.get('/:id/invoice', (0, requirePermission_1.requirePermission)('orders.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const invoice = await orders_service_1.orderService.getOrCreateInvoice(String(req.params.id));
    (0, response_1.sendSuccess)(res, invoice, 'Invoice fetched');
}));
