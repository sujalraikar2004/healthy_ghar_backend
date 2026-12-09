"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminMarketingRoutes = exports.publicMarketingRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const sanitize_1 = require("../../utils/sanitize");
// Public banners & active campaigns
exports.publicMarketingRoutes = (0, express_1.Router)();
exports.publicMarketingRoutes.get('/banners', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const now = new Date();
    const filter = {
        isPublished: true,
        $and: [
            { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
            { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
        ],
    };
    if (typeof req.query.placement === 'string' && req.query.placement) {
        filter.placement = req.query.placement;
    }
    const banners = await models_1.BannerModel.find(filter).sort({ sortOrder: 1, createdAt: -1 }).lean();
    (0, response_1.sendSuccess)(res, banners, 'Banners fetched');
}));
exports.publicMarketingRoutes.get('/coupons/active', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const now = new Date();
    const coupons = await models_1.CouponModel.find({
        isActive: true,
        isArchived: false,
        startDate: { $lte: now },
        expiryDate: { $gte: now },
    })
        .select('code description discountType discountValue minOrderAmount maxDiscountAmount expiryDate')
        .lean();
    (0, response_1.sendSuccess)(res, coupons, 'Active coupons fetched');
}));
// Admin Coupons, Campaigns, Banners
exports.adminMarketingRoutes = (0, express_1.Router)();
exports.adminMarketingRoutes.use(authenticate_1.authenticate);
const couponSchema = zod_1.z.object({
    code: zod_1.z.string().trim().min(3).max(40),
    description: zod_1.z.string().max(500).optional(),
    discountType: zod_1.z.nativeEnum(models_1.DiscountType),
    discountValue: zod_1.z.number().positive(),
    minOrderAmount: zod_1.z.number().nonnegative().default(0),
    maxDiscountAmount: zod_1.z.number().positive().optional(),
    startDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
    expiryDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
    usageLimit: zod_1.z.number().int().positive().optional(),
    perCustomerLimit: zod_1.z.number().int().positive().default(1),
    applicableProductIds: zod_1.z.array(zod_1.z.string()).default([]),
    applicableCategoryIds: zod_1.z.array(zod_1.z.string()).default([]),
    isActive: zod_1.z.boolean().default(true),
});
exports.adminMarketingRoutes.get('/coupons', (0, requirePermission_1.requirePermission)('marketing.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const coupons = await models_1.CouponModel.find({ isArchived: false }).sort({ createdAt: -1 }).lean();
    (0, response_1.sendSuccess)(res, coupons, 'Coupons fetched');
}));
exports.adminMarketingRoutes.post('/coupons', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: couponSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    if (req.body.discountType === models_1.DiscountType.PERCENTAGE && req.body.discountValue > 100) {
        throw AppError_1.AppError.badRequest('Percentage discount cannot exceed 100%');
    }
    const coupon = await models_1.CouponModel.create({
        ...req.body,
        code: req.body.code.toUpperCase(),
        startDate: new Date(req.body.startDate),
        expiryDate: new Date(req.body.expiryDate),
        createdBy: req.user.id,
    });
    (0, response_1.sendCreated)(res, coupon, 'Coupon created');
}));
exports.adminMarketingRoutes.patch('/coupons/:id', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: couponSchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const payload = { ...req.body };
    if (payload.code)
        payload.code = payload.code.toUpperCase();
    const coupon = await models_1.CouponModel.findByIdAndUpdate(req.params.id, { $set: payload }, { new: true });
    if (!coupon)
        throw AppError_1.AppError.notFound('Coupon not found');
    (0, response_1.sendSuccess)(res, coupon, 'Coupon updated');
}));
exports.adminMarketingRoutes.delete('/coupons/:id', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const coupon = await models_1.CouponModel.findByIdAndUpdate(req.params.id, { $set: { isArchived: true, isActive: false } }, { new: true });
    if (!coupon)
        throw AppError_1.AppError.notFound('Coupon not found');
    (0, response_1.sendSuccess)(res, coupon, 'Coupon archived');
}));
// Campaigns
const campaignSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(160),
    slug: zod_1.z.string().optional(),
    description: zod_1.z.string().max(2000).optional(),
    type: zod_1.z.enum(['SEASONAL', 'HEALTH_AWARENESS', 'FLASH_SALE', 'LOYALTY', 'CATEGORY_PROMO']).default('HEALTH_AWARENESS'),
    startDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
    endDate: zod_1.z.string().refine((d) => !Number.isNaN(Date.parse(d))),
    status: zod_1.z.nativeEnum(models_1.CampaignStatus).default(models_1.CampaignStatus.DRAFT),
    couponIds: zod_1.z.array(zod_1.z.string()).default([]),
    targetSegments: zod_1.z.array(zod_1.z.string()).default([]),
    budget: zod_1.z.number().nonnegative().optional(),
});
exports.adminMarketingRoutes.get('/campaigns', (0, requirePermission_1.requirePermission)('marketing.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const campaigns = await models_1.CampaignModel.find().populate('couponIds', 'code discountValue').sort({ createdAt: -1 }).lean();
    (0, response_1.sendSuccess)(res, campaigns, 'Campaigns fetched');
}));
exports.adminMarketingRoutes.post('/campaigns', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: campaignSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const slug = req.body.slug ? (0, sanitize_1.slugify)(req.body.slug) : (0, sanitize_1.slugify)(`${req.body.name}-${Date.now()}`);
    const campaign = await models_1.CampaignModel.create({
        ...req.body,
        slug,
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        createdBy: req.user.id,
    });
    (0, response_1.sendCreated)(res, campaign, 'Campaign created');
}));
exports.adminMarketingRoutes.patch('/campaigns/:id', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: campaignSchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const campaign = await models_1.CampaignModel.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!campaign)
        throw AppError_1.AppError.notFound('Campaign not found');
    (0, response_1.sendSuccess)(res, campaign, 'Campaign updated');
}));
// Banners
const bannerSchema = zod_1.z.object({
    title: zod_1.z.string().min(2).max(200),
    subtitle: zod_1.z.string().max(400).optional(),
    imageUrl: zod_1.z.string().url(),
    mobileImageUrl: zod_1.z.string().url().optional(),
    ctaText: zod_1.z.string().max(60).optional(),
    ctaUrl: zod_1.z.string().max(500).optional(),
    placement: zod_1.z.enum(['HOME_HERO', 'HOME_MIDDLE', 'CATEGORY_TOP', 'CHECKOUT']).default('HOME_HERO'),
    sortOrder: zod_1.z.number().int().default(0),
    campaignId: zod_1.z.string().optional(),
    startDate: zod_1.z.string().optional(),
    endDate: zod_1.z.string().optional(),
    isPublished: zod_1.z.boolean().default(false),
});
exports.adminMarketingRoutes.get('/banners', (0, requirePermission_1.requirePermission)('marketing.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const banners = await models_1.BannerModel.find().sort({ placement: 1, sortOrder: 1 }).lean();
    (0, response_1.sendSuccess)(res, banners, 'Banners fetched');
}));
exports.adminMarketingRoutes.post('/banners', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: bannerSchema }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const banner = await models_1.BannerModel.create(req.body);
    (0, response_1.sendCreated)(res, banner, 'Banner created');
}));
exports.adminMarketingRoutes.patch('/banners/:id', (0, requirePermission_1.requirePermission)('marketing.manage'), (0, validate_1.validate)({ body: bannerSchema.partial() }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const banner = await models_1.BannerModel.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!banner)
        throw AppError_1.AppError.notFound('Banner not found');
    (0, response_1.sendSuccess)(res, banner, 'Banner updated');
}));
