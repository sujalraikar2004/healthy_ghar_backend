"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rbacRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const rbac_service_1 = require("./rbac.service");
const createRoleSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(80),
    code: zod_1.z.string().min(2).max(50),
    description: zod_1.z.string().max(400).optional(),
    permissionKeys: zod_1.z.array(zod_1.z.string()).default([]),
});
const updateRoleSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(80).optional(),
    description: zod_1.z.string().max(400).optional(),
    permissionKeys: zod_1.z.array(zod_1.z.string()).optional(),
    isActive: zod_1.z.boolean().optional(),
});
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate);
router.get('/permissions', (0, requirePermission_1.requirePermission)('roles.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const permissions = await rbac_service_1.rbacService.listPermissions();
    (0, response_1.sendSuccess)(res, permissions, 'Permissions fetched successfully');
}));
router.get('/roles', (0, requirePermission_1.requirePermission)('roles.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const roles = await rbac_service_1.rbacService.listRoles();
    (0, response_1.sendSuccess)(res, roles, 'Roles fetched successfully');
}));
router.post('/roles', (0, requirePermission_1.requirePermission)('roles.create'), (0, validate_1.validate)({ body: createRoleSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const role = await rbac_service_1.rbacService.createRole(req.body, req.user);
    (0, response_1.sendCreated)(res, role, 'Role created successfully');
}));
router.patch('/roles/:id', (0, requirePermission_1.requirePermission)('roles.update'), (0, validate_1.validate)({ body: updateRoleSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const role = await rbac_service_1.rbacService.updateRolePermissions(String(req.params.id), req.body, req.user);
    (0, response_1.sendSuccess)(res, role, 'Role updated successfully');
}));
exports.rbacRoutes = router;
