"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminReviewRoutes = exports.reviewRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const pagination_1 = require("../../utils/pagination");
const recomputeProductRating = async (productId) => {
    const agg = await models_1.ProductReviewModel.aggregate([
        { $match: { productId, status: models_1.ReviewStatus.APPROVED } },
        {
            $group: {
                _id: '$productId',
                avgRating: { $avg: '$rating' },
                count: { $sum: 1 },
            },
        },
    ]);
    const stats = agg[0] ?? { avgRating: 0, count: 0 };
    await models_1.ProductModel.updateOne({ _id: productId }, { $set: { averageRating: Math.round(stats.avgRating * 10) / 10, reviewCount: stats.count } });
};
exports.reviewRoutes = (0, express_1.Router)();
// Public approved reviews for a product
exports.reviewRoutes.get('/product/:productId', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = { productId: req.params.productId, status: models_1.ReviewStatus.APPROVED };
    const [items, total] = await Promise.all([
        models_1.ProductReviewModel.find(filter)
            .populate('customerId', 'fullName')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        models_1.ProductReviewModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Product reviews fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
// Customer submit review
exports.reviewRoutes.post('/', authenticate_1.authenticate, (0, validate_1.validate)({
    body: zod_1.z.object({
        productId: zod_1.z.string().min(12),
        rating: zod_1.z.number().int().min(1).max(5),
        title: zod_1.z.string().trim().max(150).optional(),
        comment: zod_1.z.string().trim().min(5).max(2000),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const deliveredOrder = await models_1.OrderModel.findOne({
        customerId: req.user.id,
        status: models_1.OrderStatus.DELIVERED,
        'items.productId': req.body.productId,
    }).lean();
    const review = await models_1.ProductReviewModel.create({
        productId: req.body.productId,
        customerId: req.user.id,
        orderId: deliveredOrder?._id,
        rating: req.body.rating,
        title: req.body.title,
        comment: req.body.comment,
        isVerifiedPurchase: Boolean(deliveredOrder),
        status: models_1.ReviewStatus.PENDING,
    });
    (0, response_1.sendCreated)(res, review, 'Review submitted for moderation');
}));
// Customer edit own review
exports.reviewRoutes.patch('/:id', authenticate_1.authenticate, (0, validate_1.validate)({
    body: zod_1.z.object({
        rating: zod_1.z.number().int().min(1).max(5).optional(),
        title: zod_1.z.string().trim().max(150).optional(),
        comment: zod_1.z.string().trim().min(5).max(2000).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const review = await models_1.ProductReviewModel.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!review)
        throw AppError_1.AppError.notFound('Review not found or access denied');
    Object.assign(review, req.body, { status: models_1.ReviewStatus.PENDING });
    await review.save();
    await recomputeProductRating(review.productId);
    (0, response_1.sendSuccess)(res, review, 'Review updated and queued for moderation');
}));
// Customer report review
exports.reviewRoutes.post('/:id/report', authenticate_1.authenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const review = await models_1.ProductReviewModel.findOneAndUpdate({ _id: req.params.id, reportedBy: { $ne: req.user.id } }, { $inc: { reportCount: 1 }, $addToSet: { reportedBy: req.user.id } }, { new: true });
    if (!review)
        throw AppError_1.AppError.notFound('Review not found or already reported by you');
    (0, response_1.sendSuccess)(res, { reported: true, reportCount: review.reportCount }, 'Review reported');
}));
// Admin Review moderation
exports.adminReviewRoutes = (0, express_1.Router)();
exports.adminReviewRoutes.use(authenticate_1.authenticate, (0, requirePermission_1.requirePermission)('reviews.moderate'));
exports.adminReviewRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status)
        filter.status = req.query.status;
    const [items, total] = await Promise.all([
        models_1.ProductReviewModel.find(filter)
            .populate('productId', 'name sku')
            .populate('customerId', 'fullName email')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        models_1.ProductReviewModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Reviews fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.adminReviewRoutes.post('/:id/moderate', (0, validate_1.validate)({
    body: zod_1.z.object({
        decision: zod_1.z.enum(['APPROVED', 'REJECTED']),
        note: zod_1.z.string().max(500).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const review = await models_1.ProductReviewModel.findByIdAndUpdate(req.params.id, {
        $set: {
            status: req.body.decision,
            moderatedBy: req.user.id,
            moderatedAt: new Date(),
            moderationNote: req.body.note,
        },
    }, { new: true });
    if (!review)
        throw AppError_1.AppError.notFound('Review not found');
    await recomputeProductRating(review.productId);
    (0, response_1.sendSuccess)(res, review, `Review ${req.body.decision.toLowerCase()}`);
}));
