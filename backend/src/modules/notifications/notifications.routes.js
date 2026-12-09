"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminNotificationTemplateRoutes = exports.notificationRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const pagination_1 = require("../../utils/pagination");
exports.notificationRoutes = (0, express_1.Router)();
exports.notificationRoutes.use(authenticate_1.authenticate);
exports.notificationRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = { userId: req.user.id, channel: models_1.NotificationChannel.IN_APP };
    const [items, total, unreadCount] = await Promise.all([
        models_1.NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        models_1.NotificationModel.countDocuments(filter),
        models_1.NotificationModel.countDocuments({ ...filter, isRead: false }),
    ]);
    (0, response_1.sendSuccess)(res, { items, unreadCount }, 'Notifications fetched', 200, {
        pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit),
    });
}));
exports.notificationRoutes.patch('/:id/read', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const notif = await models_1.NotificationModel.findOneAndUpdate({ _id: req.params.id, userId: req.user.id }, { $set: { isRead: true, readAt: new Date() } }, { new: true });
    (0, response_1.sendSuccess)(res, notif, 'Notification marked as read');
}));
exports.notificationRoutes.post('/read-all', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    await models_1.NotificationModel.updateMany({ userId: req.user.id, isRead: false }, { $set: { isRead: true, readAt: new Date() } });
    (0, response_1.sendSuccess)(res, { markedAllRead: true }, 'All notifications marked as read');
}));
exports.adminNotificationTemplateRoutes = (0, express_1.Router)();
exports.adminNotificationTemplateRoutes.use(authenticate_1.authenticate, (0, requirePermission_1.requirePermission)('notifications.manage'));
exports.adminNotificationTemplateRoutes.get('/templates', (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const templates = await models_1.NotificationTemplateModel.find().sort({ key: 1 }).lean();
    (0, response_1.sendSuccess)(res, templates, 'Notification templates fetched');
}));
exports.adminNotificationTemplateRoutes.post('/templates', (0, validate_1.validate)({
    body: zod_1.z.object({
        key: zod_1.z.string().trim().min(3).max(80),
        name: zod_1.z.string().trim().min(2).max(120),
        channel: zod_1.z.enum(['EMAIL', 'IN_APP', 'SMS']).default('EMAIL'),
        subjectTemplate: zod_1.z.string().min(2).max(300),
        bodyTemplate: zod_1.z.string().min(5).max(10000),
        variables: zod_1.z.array(zod_1.z.string()).default([]),
        isActive: zod_1.z.boolean().default(true),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const template = await models_1.NotificationTemplateModel.findOneAndUpdate({ key: req.body.key.toUpperCase() }, { $set: { ...req.body, key: req.body.key.toUpperCase() } }, { upsert: true, new: true });
    (0, response_1.sendCreated)(res, template, 'Notification template saved');
}));
