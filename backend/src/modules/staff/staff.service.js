"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const models_1 = require("../../models");
const AppError_1 = require("../../utils/AppError");
const phone_1 = require("../../utils/phone");
const password_1 = require("../../utils/password");
const jwt_1 = require("../../utils/jwt");
const env_1 = require("../../config/env");
const email_service_1 = require("../../services/email.service");
const emailTemplates_1 = require("../../services/emailTemplates");
const audit_service_1 = require("../../services/audit.service");
const pagination_1 = require("../../utils/pagination");
const sanitize_1 = require("../../utils/sanitize");
const resolveAndGuardRolesAndPermissions = async (roleCodes, directPermissionKeys, actor) => {
    const upperCodes = roleCodes.map((c) => c.toUpperCase());
    if (upperCodes.includes(models_1.SystemRoleCode.CUSTOMER)) {
        throw AppError_1.AppError.badRequest('CUSTOMER role cannot be assigned to staff accounts', 'INVALID_STAFF_ROLE');
    }
    // Prevent non-Super-Admin from assigning SUPER_ADMIN or SUB_ADMIN privileges they do not hold
    if (!actor.isSuperAdmin && upperCodes.includes(models_1.SystemRoleCode.SUPER_ADMIN)) {
        throw AppError_1.AppError.forbidden('Only Super Admin can assign SUPER_ADMIN role', 'PRIVILEGE_ESCALATION_BLOCKED');
    }
    const roles = await models_1.RoleModel.find({ code: { $in: upperCodes }, isActive: true, isStaffRole: true }).populate('permissions');
    if (roles.length !== upperCodes.length) {
        throw AppError_1.AppError.badRequest('One or more staff role codes are invalid or inactive', 'INVALID_ROLE');
    }
    if (!actor.isSuperAdmin) {
        for (const r of roles) {
            const rolePermKeys = r.permissions.map((p) => p.key);
            const unauthorized = rolePermKeys.filter((k) => !actor.permissions.includes(k));
            if (unauthorized.length > 0) {
                throw AppError_1.AppError.forbidden('Cannot assign a role containing permissions you do not possess', 'PRIVILEGE_ESCALATION_BLOCKED');
            }
        }
    }
    let directPermIds = [];
    if (directPermissionKeys.length > 0) {
        if (!actor.isSuperAdmin) {
            const disallowed = directPermissionKeys.filter((k) => !actor.permissions.includes(k));
            if (disallowed.length > 0) {
                throw AppError_1.AppError.forbidden('Cannot assign permissions you do not possess', 'PRIVILEGE_ESCALATION_BLOCKED');
            }
        }
        const perms = await models_1.PermissionModel.find({ key: { $in: directPermissionKeys } }).lean();
        if (perms.length !== directPermissionKeys.length) {
            throw AppError_1.AppError.badRequest('Invalid permission key in directPermissionKeys', 'INVALID_PERMISSION');
        }
        directPermIds = perms.map((p) => p._id);
    }
    return { roles, directPermIds };
};
const ensureNotRemovingLastSuperAdmin = async (targetUserId) => {
    const superAdminRole = await models_1.RoleModel.findOne({ code: models_1.SystemRoleCode.SUPER_ADMIN }).lean();
    if (!superAdminRole)
        return;
    const target = await models_1.UserModel.findById(targetUserId).lean();
    if (!target)
        return;
    const targetIsSuperAdmin = target.roles.some((r) => r.toString() === superAdminRole._id.toString());
    if (!targetIsSuperAdmin)
        return;
    const otherActiveSuperAdmins = await models_1.UserModel.countDocuments({
        _id: { $ne: targetUserId },
        roles: superAdminRole._id,
        status: models_1.AccountStatus.ACTIVE,
    });
    if (otherActiveSuperAdmins === 0) {
        throw AppError_1.AppError.forbidden('Cannot deactivate or remove SUPER_ADMIN role from the last active Super Admin', 'LAST_SUPER_ADMIN_PROTECTED');
    }
};
exports.staffService = {
    async listStaff(query) {
        const { page, limit, skip, sortBy, sortOrder } = (0, pagination_1.parsePagination)(query, {
            allowedSortFields: ['createdAt', 'fullName', 'email', 'status'],
        });
        const filter = { accountType: models_1.AccountType.STAFF };
        if (typeof query.status === 'string' && query.status) {
            filter.status = query.status;
        }
        if (typeof query.search === 'string' && query.search.trim()) {
            const regex = new RegExp((0, sanitize_1.escapeRegex)(query.search.trim()), 'i');
            filter.$or = [{ fullName: regex }, { email: regex }, { phone: regex }];
        }
        const [items, total] = await Promise.all([
            models_1.UserModel.find(filter)
                .populate('roles', 'name code')
                .populate('directPermissions', 'key')
                .sort({ [sortBy]: sortOrder })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.UserModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async getStaffById(id) {
        const user = await models_1.UserModel.findOne({ _id: id, accountType: models_1.AccountType.STAFF })
            .populate({ path: 'roles', populate: { path: 'permissions', select: 'key resource action' } })
            .populate('directPermissions', 'key resource action')
            .lean();
        if (!user)
            throw AppError_1.AppError.notFound('Staff member not found', 'STAFF_NOT_FOUND');
        const [sessions, recentActivity] = await Promise.all([
            models_1.UserSessionModel.find({ userId: id, isRevoked: false }).sort({ lastUsedAt: -1 }).limit(10).lean(),
            models_1.ActivityLogModel.find({ actorId: id }).sort({ createdAt: -1 }).limit(25).lean(),
        ]);
        return { staff: user, sessions, recentActivity };
    },
    async createStaff(input, actor) {
        const email = (0, phone_1.normalizeEmail)(input.email);
        const phone = (0, phone_1.normalizePhone)(input.phone);
        const existing = await models_1.UserModel.findOne({ $or: [{ email }, { phone }] }).lean();
        if (existing)
            throw AppError_1.AppError.conflict('User with this email or phone already exists', 'USER_EXISTS');
        const { roles, directPermIds } = await resolveAndGuardRolesAndPermissions(input.roleCodes, input.directPermissionKeys, actor);
        const passwordHash = await (0, password_1.hashPassword)(input.password);
        const staff = await models_1.UserModel.create({
            fullName: input.fullName,
            email,
            phone,
            passwordHash,
            accountType: models_1.AccountType.STAFF,
            roles: roles.map((r) => r._id),
            directPermissions: directPermIds,
            emailVerified: true,
            emailVerifiedAt: new Date(),
            phoneVerified: true,
            phoneVerifiedAt: new Date(),
            status: models_1.AccountStatus.ACTIVE,
            createdBy: actor.id,
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'STAFF_CREATED',
            resource: 'users',
            resourceId: staff._id.toString(),
            after: { email, roleCodes: input.roleCodes },
        });
        return staff.populate('roles', 'name code');
    },
    async inviteStaff(input, actor) {
        const email = (0, phone_1.normalizeEmail)(input.email);
        const phone = (0, phone_1.normalizePhone)(input.phone);
        const existing = await models_1.UserModel.findOne({ $or: [{ email }, { phone }] }).lean();
        if (existing)
            throw AppError_1.AppError.conflict('User with this email or phone already exists', 'USER_EXISTS');
        const { roles, directPermIds } = await resolveAndGuardRolesAndPermissions(input.roleCodes, input.directPermissionKeys, actor);
        const rawToken = crypto_1.default.randomBytes(32).toString('hex');
        const tokenHash = (0, jwt_1.hashToken)(rawToken);
        const expiresAt = new Date(Date.now() + input.expiresHours * 60 * 60 * 1000);
        const invitation = await models_1.StaffInvitationModel.create({
            fullName: input.fullName,
            email,
            phone,
            roles: roles.map((r) => r._id),
            directPermissions: directPermIds,
            tokenHash,
            invitedBy: actor.id,
            status: models_1.InvitationStatus.PENDING,
            expiresAt,
        });
        const inviteUrl = `${env_1.env.ADMIN_FRONTEND_URL}/staff/accept-invite?token=${rawToken}`;
        const template = emailTemplates_1.emailTemplates.staffInvitation({
            fullName: input.fullName,
            roleNames: roles.map((r) => r.name),
            inviteUrl,
            expiresHours: input.expiresHours,
        });
        const emailResult = await email_service_1.emailService.send({ to: email, subject: template.subject, html: template.html });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'STAFF_INVITED',
            resource: 'staffInvitations',
            resourceId: invitation._id.toString(),
            after: { email, roleCodes: input.roleCodes, expiresAt },
        });
        return {
            invitationId: invitation._id.toString(),
            email,
            expiresAt,
            emailDeliveryStatus: emailResult.status,
        };
    },
    async updateStaff(id, input, actor) {
        const staff = await models_1.UserModel.findOne({ _id: id, accountType: models_1.AccountType.STAFF });
        if (!staff)
            throw AppError_1.AppError.notFound('Staff member not found', 'STAFF_NOT_FOUND');
        const before = { status: staff.status, roles: staff.roles.map(String) };
        if (input.status && input.status !== models_1.AccountStatus.ACTIVE) {
            await ensureNotRemovingLastSuperAdmin(id);
        }
        if (input.roleCodes) {
            if (!input.roleCodes.map((c) => c.toUpperCase()).includes(models_1.SystemRoleCode.SUPER_ADMIN)) {
                await ensureNotRemovingLastSuperAdmin(id);
            }
            const { roles } = await resolveAndGuardRolesAndPermissions(input.roleCodes, [], actor);
            staff.roles = roles.map((r) => r._id);
        }
        if (input.directPermissionKeys !== undefined) {
            const { directPermIds } = await resolveAndGuardRolesAndPermissions(input.roleCodes ?? [models_1.SystemRoleCode.ANALYST], input.directPermissionKeys, actor);
            staff.directPermissions = directPermIds;
        }
        if (input.fullName !== undefined)
            staff.fullName = input.fullName;
        if (input.phone !== undefined)
            staff.phone = (0, phone_1.normalizePhone)(input.phone);
        if (input.status !== undefined) {
            staff.status = input.status;
            if (input.status !== models_1.AccountStatus.ACTIVE) {
                await models_1.UserSessionModel.updateMany({ userId: staff._id, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: `STAFF_${input.status}` } });
            }
        }
        await staff.save();
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'STAFF_UPDATED',
            resource: 'users',
            resourceId: staff._id.toString(),
            before,
            after: { status: staff.status, roleCodes: input.roleCodes },
        });
        return staff.populate('roles', 'name code');
    },
    async revokeAllStaffSessions(staffId, actor) {
        await models_1.UserSessionModel.updateMany({ userId: staffId, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: 'ADMIN_REVOKED' } });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'STAFF_SESSIONS_REVOKED',
            resource: 'userSessions',
            resourceId: staffId,
        });
    },
};
