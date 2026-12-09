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
exports.SystemSettingModel = exports.SettingCategory = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var SettingCategory;
(function (SettingCategory) {
    SettingCategory["BUSINESS"] = "BUSINESS";
    SettingCategory["STORE"] = "STORE";
    SettingCategory["CONTACT"] = "CONTACT";
    SettingCategory["CURRENCY"] = "CURRENCY";
    SettingCategory["TAX"] = "TAX";
    SettingCategory["SHIPPING"] = "SHIPPING";
    SettingCategory["PAYMENT"] = "PAYMENT";
    SettingCategory["PRESCRIPTION_POLICY"] = "PRESCRIPTION_POLICY";
    SettingCategory["NOTIFICATIONS"] = "NOTIFICATIONS";
    SettingCategory["SECURITY"] = "SECURITY";
    SettingCategory["SEO"] = "SEO";
    SettingCategory["INTEGRATIONS"] = "INTEGRATIONS";
    SettingCategory["OPERATIONAL"] = "OPERATIONAL";
})(SettingCategory || (exports.SettingCategory = SettingCategory = {}));
const systemSettingSchema = new mongoose_1.Schema({
    key: { type: String, required: true, unique: true, trim: true },
    category: { type: String, enum: Object.values(SettingCategory), required: true, index: true },
    value: { type: mongoose_1.Schema.Types.Mixed, required: true },
    description: { type: String, maxlength: 500 },
    isPublic: { type: Boolean, default: false, index: true },
    isSensitive: { type: Boolean, default: false },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'systemSettings' });
exports.SystemSettingModel = mongoose_1.default.models.SystemSetting ||
    mongoose_1.default.model('SystemSetting', systemSettingSchema);
