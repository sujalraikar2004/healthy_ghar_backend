"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminInventoryRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const inventory_validation_1 = require("./inventory.validation");
const inventory_service_1 = require("./inventory.service");
exports.adminInventoryRoutes = (0, express_1.Router)();
exports.adminInventoryRoutes.use(authenticate_1.authenticate);
// Warehouses
exports.adminInventoryRoutes.get('/warehouses', (0, requirePermission_1.requirePermission)('warehouses.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const warehouses = await inventory_service_1.inventoryService.listWarehouses();
    (0, response_1.sendSuccess)(res, warehouses, 'Warehouses fetched');
}));
exports.adminInventoryRoutes.post('/warehouses', (0, requirePermission_1.requirePermission)('warehouses.manage'), (0, validate_1.validate)({ body: inventory_validation_1.createWarehouseSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const warehouse = await inventory_service_1.inventoryService.createWarehouse(req.body, req.user);
    (0, response_1.sendCreated)(res, warehouse, 'Warehouse created');
}));
exports.adminInventoryRoutes.patch('/warehouses/:id', (0, requirePermission_1.requirePermission)('warehouses.manage'), (0, validate_1.validate)({ body: inventory_validation_1.createWarehouseSchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const warehouse = await inventory_service_1.inventoryService.updateWarehouse(String(req.params.id), req.body);
    (0, response_1.sendSuccess)(res, warehouse, 'Warehouse updated');
}));
// Inventory Overview & Valuation
exports.adminInventoryRoutes.get('/', (0, requirePermission_1.requirePermission)('inventory.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await inventory_service_1.inventoryService.getOverview(req.query);
    (0, response_1.sendSuccess)(res, { items: result.items, valuation: result.valuation }, 'Inventory overview fetched', 200, {
        pagination: result.meta,
    });
}));
// Batches & Expiry tracking
exports.adminInventoryRoutes.get('/batches', (0, requirePermission_1.requirePermission)('inventory.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await inventory_service_1.inventoryService.listBatches(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Batches fetched', 200, { pagination: result.meta });
}));
exports.adminInventoryRoutes.post('/batches', (0, requirePermission_1.requirePermission)('inventory.adjust'), (0, validate_1.validate)({ body: inventory_validation_1.createBatchSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const batch = await inventory_service_1.inventoryService.createBatch(req.body, req.user);
    (0, response_1.sendCreated)(res, batch, 'Batch created');
}));
// Adjustments
exports.adminInventoryRoutes.post('/adjust', (0, requirePermission_1.requirePermission)('inventory.adjust'), (0, validate_1.validate)({ body: inventory_validation_1.adjustStockSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const batch = await inventory_service_1.inventoryService.adjustBatchStock(req.body, req.user);
    (0, response_1.sendSuccess)(res, batch, 'Inventory adjusted');
}));
exports.adminInventoryRoutes.post('/batches/:id/quarantine', (0, requirePermission_1.requirePermission)('inventory.adjust'), (0, validate_1.validate)({ body: zod_1.z.object({ reason: zod_1.z.string().trim().min(3).max(500) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const batch = await inventory_service_1.inventoryService.quarantineBatch(String(req.params.id), req.body.reason, req.user);
    (0, response_1.sendSuccess)(res, batch, 'Batch quarantined');
}));
// Stock Movements
exports.adminInventoryRoutes.get('/movements', (0, requirePermission_1.requirePermission)('inventory.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await inventory_service_1.inventoryService.listStockMovements(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Stock movements fetched', 200, { pagination: result.meta });
}));
// Stock Transfers
exports.adminInventoryRoutes.get('/transfers', (0, requirePermission_1.requirePermission)('inventory.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await inventory_service_1.inventoryService.listStockTransfers(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Stock transfers fetched', 200, { pagination: result.meta });
}));
exports.adminInventoryRoutes.post('/transfers', (0, requirePermission_1.requirePermission)('inventory.transfer'), (0, validate_1.validate)({ body: inventory_validation_1.createStockTransferSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const transfer = await inventory_service_1.inventoryService.transferStock(req.body, req.user);
    (0, response_1.sendCreated)(res, transfer, 'Stock transfer completed');
}));
