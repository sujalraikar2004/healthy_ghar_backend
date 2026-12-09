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
exports.ProductModel = exports.ProductType = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var ProductType;
(function (ProductType) {
    ProductType["MEDICINE"] = "MEDICINE";
    ProductType["HEALTHCARE_PRODUCT"] = "HEALTHCARE_PRODUCT";
    ProductType["MEDICAL_EQUIPMENT"] = "MEDICAL_EQUIPMENT";
    ProductType["HEALTHCARE_ESSENTIAL"] = "HEALTHCARE_ESSENTIAL";
    ProductType["SUPPLEMENT"] = "SUPPLEMENT";
})(ProductType || (exports.ProductType = ProductType = {}));
const productSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, maxlength: 220 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    shortDescription: { type: String, maxlength: 400 },
    description: { type: String, required: true, maxlength: 10000 },
    categoryId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brandId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    diseaseIds: [{ type: mongoose_1.Schema.Types.ObjectId, ref: 'Disease', index: true }],
    vendorId: { type: mongoose_1.Schema.Types.ObjectId, index: true },
    images: [
        {
            url: { type: String, required: true },
            alt: String,
            isPrimary: { type: Boolean, default: false },
            sortOrder: { type: Number, default: 0 },
        },
    ],
    manufacturer: { type: String, trim: true },
    composition: { type: String, trim: true },
    ingredients: { type: [String], default: [] },
    productType: {
        type: String,
        enum: Object.values(ProductType),
        default: ProductType.MEDICINE,
        index: true,
    },
    dosageForm: { type: String, trim: true },
    strength: { type: String, trim: true },
    packSize: { type: String, trim: true },
    unit: { type: String, trim: true },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, select: false },
    hsnCode: { type: String, trim: true },
    taxRatePercent: { type: Number, default: 12, min: 0, max: 28 },
    requiresPrescription: { type: Boolean, default: false, index: true },
    scheduleClass: { type: String, trim: true },
    storageInstructions: { type: String, maxlength: 1000 },
    usageInformation: { type: String, maxlength: 2000 },
    sideEffectsInformation: { type: String, maxlength: 2000 },
    warnings: { type: [String], default: [] },
    isReturnable: { type: Boolean, default: true },
    minSaleableDaysBeforeExpiry: { type: Number, default: 30, min: 0 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0, min: 0 },
    totalSold: { type: Number, default: 0, min: 0 },
    tags: { type: [String], default: [], index: true },
    isActive: { type: Boolean, default: true, index: true },
    isPublished: { type: Boolean, default: false, index: true },
    isArchived: { type: Boolean, default: false, index: true },
    seo: {
        title: String,
        description: String,
        keywords: [String],
    },
}, { timestamps: true, collection: 'products' });
productSchema.index({ name: 'text', composition: 'text', shortDescription: 'text', tags: 'text' });
productSchema.index({ isPublished: 1, isActive: 1, isArchived: 1, categoryId: 1, sellingPrice: 1 });
exports.ProductModel = mongoose_1.default.models.Product ||
    mongoose_1.default.model('Product', productSchema);
