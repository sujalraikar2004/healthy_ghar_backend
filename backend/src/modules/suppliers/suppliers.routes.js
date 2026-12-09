"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSupplierRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const suppliers_validation_1 = require("./suppliers.validation");
const suppliers_service_1 = require("./suppliers.service");
exports.adminSupplierRoutes = (0, express_1.Router)();
exports.adminSupplierRoutes.use(authenticate_1.authenticate);
// Suppliers
exports.adminSupplierRoutes.get('/', (0, requirePermission_1.requirePermission)('suppliers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await suppliers_service_1.supplierService.listSuppliers(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Suppliers fetched', 200, { pagination: result.meta });
}));
exports.adminSupplierRoutes.post('/', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, validate_1.validate)({ body: suppliers_validation_1.createSupplierSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const supplier = await suppliers_service_1.supplierService.createSupplier(req.body);
    (0, response_1.sendCreated)(res, supplier, 'Supplier created');
}));
exports.adminSupplierRoutes.get('/purchase-orders', (0, requirePermission_1.requirePermission)('suppliers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await suppliers_service_1.supplierService.listPurchaseOrders(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Purchase orders fetched', 200, { pagination: result.meta });
}));
exports.adminSupplierRoutes.post('/purchase-orders', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, validate_1.validate)({ body: suppliers_validation_1.createPurchaseOrderSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const po = await suppliers_service_1.supplierService.createPurchaseOrder(req.body, req.user);
    (0, response_1.sendCreated)(res, po, 'Purchase order created');
}));
exports.adminSupplierRoutes.post('/purchase-orders/:poId/approve', (0, requirePermission_1.requirePermission)('purchase_orders.approve'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const po = await suppliers_service_1.supplierService.approvePurchaseOrder(String(req.params.poId), req.user);
    (0, response_1.sendSuccess)(res, po, 'Purchase order approved');
}));
exports.adminSupplierRoutes.post('/purchase-orders/:poId/reject', (0, requirePermission_1.requirePermission)('purchase_orders.approve'), (0, validate_1.validate)({ body: zod_1.z.object({ reason: zod_1.z.string().min(3).max(500) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const po = await suppliers_service_1.supplierService.rejectPurchaseOrder(String(req.params.poId), req.body.reason, req.user);
    (0, response_1.sendSuccess)(res, po, 'Purchase order rejected');
}));
exports.adminSupplierRoutes.post('/purchase-orders/:poId/receive', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, validate_1.validate)({ body: suppliers_validation_1.receiveGoodsSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const grn = await suppliers_service_1.supplierService.receiveGoodsReceipt(String(req.params.poId), req.body, req.user);
    (0, response_1.sendCreated)(res, grn, 'Goods receipt recorded and inventory updated');
}));
exports.adminSupplierRoutes.get('/goods-receipts', (0, requirePermission_1.requirePermission)('suppliers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await suppliers_service_1.supplierService.listGoodsReceipts(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Goods receipts fetched', 200, { pagination: result.meta });
}));
exports.adminSupplierRoutes.get('/:id', (0, requirePermission_1.requirePermission)('suppliers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await suppliers_service_1.supplierService.getSupplierById(String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Supplier details fetched');
}));
exports.adminSupplierRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, validate_1.validate)({ body: suppliers_validation_1.createSupplierSchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const supplier = await suppliers_service_1.supplierService.updateSupplier(String(req.params.id), req.body);
    (0, response_1.sendSuccess)(res, supplier, 'Supplier updated');
}));
exports.adminSupplierRoutes.delete('/:id', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const supplier = await suppliers_service_1.supplierService.archiveSupplier(String(req.params.id));
    (0, response_1.sendSuccess)(res, supplier, 'Supplier archived');
}));
exports.adminSupplierRoutes.post('/:id/payments', (0, requirePermission_1.requirePermission)('suppliers.manage'), (0, validate_1.validate)({ body: suppliers_validation_1.supplierPaymentSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const supplier = await suppliers_service_1.supplierService.recordSupplierPayment(String(req.params.id), req.body);
    (0, response_1.sendCreated)(res, supplier, 'Supplier payment recorded');
}));
