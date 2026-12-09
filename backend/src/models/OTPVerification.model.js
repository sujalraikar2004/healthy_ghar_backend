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
exports.OTPVerificationModel = exports.OtpPurpose = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var OtpPurpose;
(function (OtpPurpose) {
    OtpPurpose["EMAIL_VERIFICATION"] = "EMAIL_VERIFICATION";
    OtpPurpose["PASSWORD_RESET"] = "PASSWORD_RESET";
    OtpPurpose["EMAIL_CHANGE"] = "EMAIL_CHANGE";
    OtpPurpose["PHONE_VERIFICATION"] = "PHONE_VERIFICATION";
    OtpPurpose["LOGIN"] = "LOGIN";
    OtpPurpose["STAFF_INVITATION"] = "STAFF_INVITATION";
})(OtpPurpose || (exports.OtpPurpose = OtpPurpose = {}));
const otpVerificationSchema = new mongoose_1.Schema({
    userId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', index: true },
    targetEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: { type: String, enum: Object.values(OtpPurpose), required: true, index: true },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 5 },
    isUsed: { type: Boolean, default: false },
    usedAt: { type: Date },
    isInvalidated: { type: Boolean, default: false },
    verifiedTokenHash: { type: String },
    expiresAt: { type: Date, required: true },
}, { timestamps: true, collection: 'otpVerifications' });
otpVerificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 }); // auto-cleanup 24h after expiry
otpVerificationSchema.index({ targetEmail: 1, purpose: 1, isUsed: 1, isInvalidated: 1 });
exports.OTPVerificationModel = mongoose_1.default.models.OTPVerification ||
    mongoose_1.default.model('OTPVerification', otpVerificationSchema);
