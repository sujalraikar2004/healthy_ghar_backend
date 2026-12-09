"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffRoutes = void 0;
const express_1 = require("express");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const staff_validation_1 = require("./staff.validation");
const staff_service_1 = require("./staff.service");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
router.get('/', (0, requirePermission_1.requirePermission)('staff.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const result = await staff_service_1.staffService.listStaff(req.query);
    (0, response_1.sendSuccess)(res, result.items, 'Staff list fetched', 200, { pagination: result.meta });
}));
router.get('/:id', (0, requirePermission_1.requirePermission)('staff.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const data = await staff_service_1.staffService.getStaffById(String(req.params.id));
    (0, response_1.sendSuccess)(res, data, 'Staff details fetched');
}));
router.post('/', (0, requirePermission_1.requirePermission)('staff.create'), (0, validate_1.validate)({ body: staff_validation_1.createStaffSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const staff = await staff_service_1.staffService.createStaff(req.body, req.user);
    (0, response_1.sendCreated)(res, staff, 'Staff member created successfully');
}));
router.post('/invite', (0, requirePermission_1.requirePermission)('staff.create'), (0, validate_1.validate)({ body: staff_validation_1.inviteStaffSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const invite = await staff_service_1.staffService.inviteStaff(req.body, req.user);
    (0, response_1.sendCreated)(res, invite, 'Staff invitation sent');
}));
router.patch('/:id', (0, requirePermission_1.requirePermission)('staff.update'), (0, validate_1.validate)({ body: staff_validation_1.updateStaffSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const updated = await staff_service_1.staffService.updateStaff(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, updated, 'Staff member updated successfully');
}));
router.post('/:id/revoke-sessions', (0, requirePermission_1.requirePermission)('staff.deactivate'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await staff_service_1.staffService.revokeAllStaffSessions(String(req.params.id), req.user);
    (0, response_1.sendSuccess)(res, { revoked: true }, 'All staff sessions revoked');
}));
exports.staffRoutes = router;
