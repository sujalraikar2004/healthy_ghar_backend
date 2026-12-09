"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserModel = exports.AccountType = exports.AccountStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var AccountStatus;
(function (AccountStatus) {
    AccountStatus["PENDING_VERIFICATION"] = "PENDING_VERIFICATION";
    AccountStatus["ACTIVE"] = "ACTIVE";
    AccountStatus["SUSPENDED"] = "SUSPENDED";
    AccountStatus["DEACTIVATED"] = "DEACTIVATED";
})(AccountStatus || (exports.AccountStatus = AccountStatus = {}));
var AccountType;
(function (AccountType) {
    AccountType["CUSTOMER"] = "CUSTOMER";
    AccountType["STAFF"] = "STAFF";
})(AccountType || (exports.AccountType = AccountType = {}));
const userSchema = new mongoose_1.Schema({
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    accountType: {
        type: String,
        enum: Object.values(AccountType),
        default: AccountType.CUSTOMER,
        index: true,
    },
    roles: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Role' }],
    directPermissions: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Permission' }],
    emailVerified: { type: Boolean, default: false, index: true },
    emailVerifiedAt: { type: Date },
    phoneVerified: { type: Boolean, default: false },
    phoneVerifiedAt: { type: Date },
    status: {
        type: String,
        enum: Object.values(AccountStatus),
        default: AccountStatus.PENDING_VERIFICATION,
        index: true,
    },
    termsAcceptedAt: { type: Date },
    avatarKey: { type: String },
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    lastLoginAt: { type: Date },
    lastLoginIp: { type: String },
    passwordChangedAt: { type: Date },
    pendingEmail: { type: String, lowercase: true, trim: true },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
}, {
    timestamps: true,
    collection: 'users',
    toJSON: {
        transform(_doc, ret) {
            delete ret.passwordHash;
            delete ret.__v;
            return ret;
        },
    },
});
userSchema.index({ accountType: 1, status: 1 });
userSchema.index({ createdAt: -1 });
exports.UserModel = mongoose_1.default.models.User ||
    mongoose_1.default.model('User', userSchema);
