"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminCustomerRoutes = exports.customerSelfRoutes = void 0;
const express_1 = require("express");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const customers_validation_1 = require("./customers.validation");
const customers_service_1 = require("./customers.service");
exports.customerSelfRoutes = (0, express_1.Router)();
exports.customerSelfRoutes.use(authenticate_1.authenticate);
exports.customerSelfRoutes.get('/me', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await customers_service_1.customerService.getMyProfile(req.user.id);
    (0, response_1.sendSuccess)(res, data, 'Customer profile fetched');
}));
exports.customerSelfRoutes.patch('/me', (0, validate_1.validate)({ body: customers_validation_1.updateCustomerProfileSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await customers_service_1.customerService.updateMyProfile(req.user.id, req.body);
    (0, response_1.sendSuccess)(res, data, 'Customer profile updated');
}));
exports.customerSelfRoutes.get('/me/addresses', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const addresses = await customers_service_1.customerService.listMyAddresses(req.user.id);
    (0, response_1.sendSuccess)(res, addresses, 'Addresses fetched');
}));
exports.customerSelfRoutes.post('/me/addresses', (0, validate_1.validate)({ body: customers_validation_1.addressSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const address = await customers_service_1.customerService.createMyAddress(req.user.id, req.body);
    (0, response_1.sendCreated)(res, address, 'Address created');
}));
exports.customerSelfRoutes.patch('/me/addresses/:id', (0, validate_1.validate)({ body: customers_validation_1.updateAddressSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const address = await customers_service_1.customerService.updateMyAddress(req.user.id, String(req.params.id), req.body);
    (0, response_1.sendSuccess)(res, address, 'Address updated');
}));
exports.customerSelfRoutes.delete('/me/addresses/:id', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await customers_service_1.customerService.deleteMyAddress(req.user.id, String(req.params.id));
    (0, response_1.sendSuccess)(res, result, 'Address deleted');
}));
exports.adminCustomerRoutes = (0, express_1.Router)();
exports.adminCustomerRoutes.use(authenticate_1.authenticate);
exports.adminCustomerRoutes.get('/', (0, requirePermission_1.requirePermission)('customers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await customers_service_1.customerService.adminListCustomers(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Customers fetched', 200, { pagination: result.meta });
}));
exports.adminCustomerRoutes.get('/:id', (0, requirePermission_1.requirePermission)('customers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await customers_service_1.customerService.adminGetCustomerById(String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Customer details fetched');
}));
exports.adminCustomerRoutes.patch('/:id', (0, requirePermission_1.requirePermission)('customers.update'), (0, validate_1.validate)({ body: customers_validation_1.adminUpdateCustomerSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await customers_service_1.customerService.adminUpdateCustomer(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, data, 'Customer updated');
}));
exports.adminCustomerRoutes.get('/:id/orders', (0, requirePermission_1.requirePermission)('customers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await customers_service_1.customerService.adminGetCustomerOrders(String(req.params.id), req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Customer orders fetched', 200, { pagination: result.meta });
}));
exports.adminCustomerRoutes.get('/:id/activity', (0, requirePermission_1.requirePermission)('customers.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await customers_service_1.customerService.adminGetCustomerActivity(String(req.params.id), req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Customer activity fetched', 200, { pagination: result.meta });
}));
