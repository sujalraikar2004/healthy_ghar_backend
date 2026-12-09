"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const database_1 = require("../src/config/database");
const models_1 = require("../src/models");
const rbac_service_1 = require("../src/modules/rbac/rbac.service");
const password_1 = require("../src/utils/password");
const phone_1 = require("../src/utils/phone");
dotenv_1.default.config();
const bootstrapSuperAdmin = async () => {
    const emailRaw = process.env.SUPER_ADMIN_EMAIL;
    const phoneRaw = process.env.SUPER_ADMIN_PHONE;
    const fullName = process.env.SUPER_ADMIN_NAME || 'MediCare Super Admin';
    const password = process.env.SUPER_ADMIN_PASSWORD;
    if (!emailRaw || !phoneRaw || !password) {
        console.error('Missing required bootstrap environment variables: SUPER_ADMIN_EMAIL, SUPER_ADMIN_PHONE, SUPER_ADMIN_PASSWORD.');
        console.error('Refusing to create a Super Admin with hardcoded default credentials.');
        process.exit(1);
    }
    if (!password_1.PASSWORD_REGEX.test(password)) {
        console.error(`SUPER_ADMIN_PASSWORD does not meet policy: ${password_1.PASSWORD_POLICY_MESSAGE}`);
        process.exit(1);
    }
    const db = await (0, database_1.connectDatabase)();
    if (!db) {
        console.error('MONGODB_URI is required to bootstrap Super Admin.');
        process.exit(1);
    }
    try {
        await rbac_service_1.rbacService.ensureDefaultRolesAndPermissions();
        const superAdminRole = await models_1.RoleModel.findOne({ code: models_1.SystemRoleCode.SUPER_ADMIN });
        if (!superAdminRole) {
            throw new Error('SUPER_ADMIN role was not initialized');
        }
        const email = (0, phone_1.normalizeEmail)(emailRaw);
        const phone = (0, phone_1.normalizePhone)(phoneRaw);
        const existing = await models_1.UserModel.findOne({ $or: [{ email }, { phone }] });
        if (existing) {
            if (!existing.roles.some((r) => r.toString() === superAdminRole._id.toString())) {
                existing.roles.push(superAdminRole._id);
            }
            existing.accountType = models_1.AccountType.STAFF;
            existing.emailVerified = true;
            existing.emailVerifiedAt = existing.emailVerifiedAt || new Date();
            existing.phoneVerified = true;
            existing.phoneVerifiedAt = existing.phoneVerifiedAt || new Date();
            existing.status = models_1.AccountStatus.ACTIVE;
            await existing.save();
            console.log(`Updated existing account (${email}) with SUPER_ADMIN role.`);
        }
        else {
            const passwordHash = await (0, password_1.hashPassword)(password);
            await models_1.UserModel.create({
                fullName,
                email,
                phone,
                passwordHash,
                accountType: models_1.AccountType.STAFF,
                roles: [superAdminRole._id],
                emailVerified: true,
                emailVerifiedAt: new Date(),
                phoneVerified: true,
                phoneVerifiedAt: new Date(),
                status: models_1.AccountStatus.ACTIVE,
            });
            console.log(`Super Admin account created successfully for ${email}.`);
        }
    }
    finally {
        await (0, database_1.disconnectDatabase)();
    }
};
bootstrapSuperAdmin().catch((err) => {
    console.error('Failed to bootstrap Super Admin:', err);
    process.exit(1);
});
