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
exports.ProductVariantModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const productVariantSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    parentVariantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null, index: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    variantGroups: [{
            name: { type: String, required: true, trim: true },
            value: { type: String, required: true, trim: true },
        }],
    attributes: { type: Map, of: String, default: {} },
    properties: { type: Map, of: String, default: {} },
    details: {
        name: { type: String, trim: true, maxlength: 220 },
        slug: { type: String, lowercase: true, trim: true },
        shortDescription: { type: String, maxlength: 400 },
        description: { type: String, maxlength: 10000 },
        categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Category' },
        brandId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Brand' },
        manufacturer: { type: String, trim: true },
        composition: { type: String, trim: true },
        ingredients: [{ type: String }],
        productType: { type: String, trim: true },
        dosageForm: { type: String, trim: true },
        strength: { type: String, trim: true },
        unit: { type: String, trim: true },
        taxRatePercent: { type: Number, min: 0, max: 28 },
        requiresPrescription: Boolean,
        scheduleClass: { type: String, trim: true },
        storageInstructions: { type: String, maxlength: 1000 },
        usageInformation: { type: String, maxlength: 2000 },
        sideEffectsInformation: { type: String, maxlength: 2000 },
        warnings: [{ type: String, maxlength: 300 }],
        tags: [{ type: String, maxlength: 50 }],
        specifications: { type: Map, of: String, default: {} },
    },
    packSize: { type: String, trim: true },
    strength: { type: String, trim: true },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, select: false },
    images: [{
        url: { type: String, required: true },
        publicId: String,
        alt: String,
        isPrimary: { type: Boolean, default: false },
        sortOrder: { type: Number, default: 0 },
    }],
    imageUrl: { type: String },
    isDefault: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true, collection: 'productVariants' });
productVariantSchema.index({ productId: 1, 'variantGroups.name': 1, 'variantGroups.value': 1 });
exports.ProductVariantModel = mongoose_1.default.models.ProductVariant ||
    mongoose_1.default.model('ProductVariant', productVariantSchema);
