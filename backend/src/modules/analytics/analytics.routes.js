"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminDashboardRoutes = void 0;
const express_1 = require("express");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const analytics_service_1 = require("./analytics.service");
exports.adminDashboardRoutes = (0, express_1.Router)();
exports.adminDashboardRoutes.use(authenticate_1.authenticate, (0, requirePermission_1.requirePermission)('reports.read'));
exports.adminDashboardRoutes.get('/overview', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getOverview(req.query);
    (0, response_1.sendSuccess)(res, data, 'Dashboard overview fetched');
}));
exports.adminDashboardRoutes.get('/revenue', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getRevenueSeries(req.query);
    (0, response_1.sendSuccess)(res, data, 'Revenue analytics fetched');
}));
exports.adminDashboardRoutes.get('/orders', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getOrderAnalytics(req.query);
    (0, response_1.sendSuccess)(res, data, 'Order analytics fetched');
}));
exports.adminDashboardRoutes.get('/top-products', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getTopProducts(req.query);
    (0, response_1.sendSuccess)(res, data, 'Top products analytics fetched');
}));
exports.adminDashboardRoutes.get('/pending-actions', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const data = await analytics_service_1.analyticsService.getPendingActions();
    (0, response_1.sendSuccess)(res, data, 'Pending actions fetched');
}));
exports.adminDashboardRoutes.get('/inventory', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const data = await analytics_service_1.analyticsService.getInventoryAnalytics();
    (0, response_1.sendSuccess)(res, data, 'Inventory analytics fetched');
}));
exports.adminDashboardRoutes.get('/prescriptions', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getPrescriptionAnalytics(req.query);
    (0, response_1.sendSuccess)(res, data, 'Prescription analytics fetched');
}));
exports.adminDashboardRoutes.get('/customers', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await analytics_service_1.analyticsService.getCustomerAnalytics(req.query);
    (0, response_1.sendSuccess)(res, data, 'Customer analytics fetched');
}));
