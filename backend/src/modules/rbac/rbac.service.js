"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rbacService = void 0;
const models_1 = require("../../models");
const rbac_constants_1 = require("./rbac.constants");
const AppError_1 = require("../../utils/AppError");
const audit_service_1 = require("../../services/audit.service");
exports.rbacService = {
    /**
     * Idempotently ensures all canonical permissions and system roles exist in MongoDB.
     */
    async ensureDefaultRolesAndPermissions() {
        const permIdByKey = new Map();
        for (const perm of rbac_constants_1.SYSTEM_PERMISSIONS) {
            const doc = await models_1.PermissionModel.findOneAndUpdate({ key: perm.key }, { $setOnInsert: { ...perm, isSystem: true } }, { upsert: true, new: true });
            permIdByKey.set(perm.key, doc._id);
        }
        for (const roleDef of rbac_constants_1.DEFAULT_ROLE_DEFINITIONS) {
            const permissionIds = roleDef.permissionKeys
                .map((k) => permIdByKey.get(k))
                .filter(Boolean);
            await models_1.RoleModel.findOneAndUpdate({ code: roleDef.code }, {
                $setOnInsert: {
                    name: roleDef.name,
                    code: roleDef.code,
                    description: roleDef.description,
                    isSystem: true,
                    isStaffRole: roleDef.isStaffRole,
                    isActive: true,
                    permissions: permissionIds,
                },
            }, { upsert: true, new: true });
        }
    },
    async listPermissions() {
        return models_1.PermissionModel.find().sort({ resource: 1, action: 1 }).lean();
    },
    async listRoles() {
        return models_1.RoleModel.find().populate('permissions', 'key resource action description').sort({ code: 1 }).lean();
    },
    async createRole(data, actor) {
        const normalizedCode = data.code.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        if (normalizedCode === models_1.SystemRoleCode.SUPER_ADMIN) {
            throw AppError_1.AppError.forbidden('Cannot create a duplicate SUPER_ADMIN role', 'SUPER_ADMIN_PROTECTED');
        }
        const perms = await models_1.PermissionModel.find({ key: { $in: data.permissionKeys } }).lean();
        if (perms.length !== data.permissionKeys.length) {
            throw AppError_1.AppError.badRequest('One or more permission keys are invalid', 'INVALID_PERMISSION_KEY');
        }
        const role = await models_1.RoleModel.create({
            name: data.name,
            code: normalizedCode,
            description: data.description ?? '',
            permissions: perms.map((p) => p._id),
            isSystem: false,
            isStaffRole: true,
            isActive: true,
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'ROLE_CREATED',
            resource: 'roles',
            resourceId: role._id.toString(),
            after: { code: role.code, permissions: data.permissionKeys },
        });
        return role.populate('permissions', 'key resource action description');
    },
    async updateRolePermissions(roleId, data, actor) {
        const role = await models_1.RoleModel.findById(roleId);
        if (!role) {
            throw AppError_1.AppError.notFound('Role not found', 'ROLE_NOT_FOUND');
        }
        if (role.code === models_1.SystemRoleCode.SUPER_ADMIN) {
            throw AppError_1.AppError.forbidden('SUPER_ADMIN role permissions cannot be modified', 'SUPER_ADMIN_PROTECTED');
        }
        if (role.code === models_1.SystemRoleCode.CUSTOMER && data.permissionKeys && data.permissionKeys.length > 0) {
            throw AppError_1.AppError.forbidden('CUSTOMER role cannot be granted administrative permissions', 'CUSTOMER_ROLE_PROTECTED');
        }
        const before = { name: role.name, isActive: role.isActive, permissionCount: role.permissions.length };
        if (data.name !== undefined)
            role.name = data.name;
        if (data.description !== undefined)
            role.description = data.description;
        if (data.isActive !== undefined && !role.isSystem)
            role.isActive = data.isActive;
        if (data.permissionKeys) {
            // Non-super-admins cannot grant permissions they do not possess themselves
            if (!actor.isSuperAdmin) {
                const disallowed = data.permissionKeys.filter((k) => !actor.permissions.includes(k));
                if (disallowed.length > 0) {
                    throw AppError_1.AppError.forbidden(`Cannot grant permissions you do not hold: ${disallowed.join(', ')}`, 'PRIVILEGE_ESCALATION_BLOCKED');
                }
            }
            const perms = await models_1.PermissionModel.find({ key: { $in: data.permissionKeys } }).lean();
            if (perms.length !== data.permissionKeys.length) {
                throw AppError_1.AppError.badRequest('One or more permission keys are invalid', 'INVALID_PERMISSION_KEY');
            }
            role.permissions = perms.map((p) => p._id);
        }
        await role.save();
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'ROLE_UPDATED',
            resource: 'roles',
            resourceId: role._id.toString(),
            before,
            after: { name: role.name, isActive: role.isActive, permissionKeys: data.permissionKeys },
        });
        return role.populate('permissions', 'key resource action description');
    },
};
