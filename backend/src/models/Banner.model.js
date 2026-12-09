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
exports.BannerModel = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const bannerSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true, maxlength: 200 },
    subtitle: { type: String, maxlength: 400 },
    imageUrl: { type: String, required: true },
    mobileImageUrl: String,
    ctaText: { type: String, maxlength: 60 },
    ctaUrl: { type: String, maxlength: 500 },
    placement: {
        type: String,
        enum: ['HOME_HERO', 'HOME_MIDDLE', 'CATEGORY_TOP', 'CHECKOUT'],
        default: 'HOME_HERO',
        index: true,
    },
    sortOrder: { type: Number, default: 0 },
    campaignId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Campaign' },
    startDate: Date,
    endDate: Date,
    isPublished: { type: Boolean, default: false, index: true },
}, { timestamps: true, collection: 'banners' });
bannerSchema.index({ placement: 1, isPublished: 1, sortOrder: 1 });
exports.BannerModel = mongoose_1.default.models.Banner ||
    mongoose_1.default.model('Banner', bannerSchema);
