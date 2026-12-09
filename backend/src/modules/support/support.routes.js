"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminSupportRoutes = exports.customerSupportRoutes = void 0;
const crypto_1 = __importDefault(require("crypto"));
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const notification_service_1 = require("../../services/notification.service");
const pagination_1 = require("../../utils/pagination");
exports.customerSupportRoutes = (0, express_1.Router)();
exports.customerSupportRoutes.use(authenticate_1.authenticate);
exports.customerSupportRoutes.post('/tickets', (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().optional(),
        category: zod_1.z.enum(['ORDER', 'PAYMENT', 'PRESCRIPTION', 'DELIVERY', 'CONSULTATION', 'ACCOUNT', 'OTHER']).default('OTHER'),
        subject: zod_1.z.string().trim().min(4).max(200),
        description: zod_1.z.string().trim().min(10).max(4000),
        priority: zod_1.z.nativeEnum(models_1.TicketPriority).optional().default(models_1.TicketPriority.MEDIUM),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ticketNumber = `TKT-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
    const ticket = await models_1.SupportTicketModel.create({
        ...req.body,
        ticketNumber,
        customerId: req.user.id,
        status: models_1.TicketStatus.OPEN,
    });
    await models_1.SupportMessageModel.create({
        ticketId: ticket._id,
        senderId: req.user.id,
        senderType: 'CUSTOMER',
        message: req.body.description,
        isInternalNote: false,
    });
    (0, response_1.sendCreated)(res, ticket, 'Support ticket created');
}));
exports.customerSupportRoutes.get('/tickets', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = { customerId: req.user.id };
    const [items, total] = await Promise.all([
        models_1.SupportTicketModel.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
        models_1.SupportTicketModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Support tickets fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.customerSupportRoutes.get('/tickets/:id', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ticket = await models_1.SupportTicketModel.findOne({ _id: req.params.id, customerId: req.user.id }).lean();
    if (!ticket)
        throw AppError_1.AppError.notFound('Support ticket not found');
    // NEVER expose internal support notes to customers
    const messages = await models_1.SupportMessageModel.find({
        ticketId: ticket._id,
        isInternalNote: false,
    })
        .populate('senderId', 'fullName')
        .sort({ createdAt: 1 })
        .lean();
    (0, response_1.sendSuccess)(res, { ticket, messages }, 'Ticket details fetched');
}));
exports.customerSupportRoutes.post('/tickets/:id/messages', (0, validate_1.validate)({ body: zod_1.z.object({ message: zod_1.z.string().trim().min(1).max(4000) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ticket = await models_1.SupportTicketModel.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!ticket)
        throw AppError_1.AppError.notFound('Support ticket not found');
    if (ticket.status === models_1.TicketStatus.CLOSED) {
        throw AppError_1.AppError.badRequest('Closed tickets cannot receive new messages');
    }
    const msg = await models_1.SupportMessageModel.create({
        ticketId: ticket._id,
        senderId: req.user.id,
        senderType: 'CUSTOMER',
        message: req.body.message,
        isInternalNote: false,
    });
    if (ticket.status === models_1.TicketStatus.WAITING_FOR_CUSTOMER) {
        ticket.status = models_1.TicketStatus.IN_PROGRESS;
        await ticket.save();
    }
    (0, response_1.sendCreated)(res, msg, 'Reply posted');
}));
// Admin Support routes
exports.adminSupportRoutes = (0, express_1.Router)();
exports.adminSupportRoutes.use(authenticate_1.authenticate);
exports.adminSupportRoutes.get('/tickets', (0, requirePermission_1.requirePermission)('support.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status)
        filter.status = req.query.status;
    if (typeof req.query.priority === 'string' && req.query.priority)
        filter.priority = req.query.priority;
    if (typeof req.query.assignedTo === 'string' && req.query.assignedTo)
        filter.assignedTo = req.query.assignedTo;
    const [items, total] = await Promise.all([
        models_1.SupportTicketModel.find(filter)
            .populate('customerId', 'fullName email phone')
            .populate('assignedTo', 'fullName email')
            .sort({ priority: -1, updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        models_1.SupportTicketModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Support tickets fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.adminSupportRoutes.get('/tickets/:id', (0, requirePermission_1.requirePermission)('support.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ticket = await models_1.SupportTicketModel.findById(req.params.id)
        .populate('customerId', 'fullName email phone')
        .populate('assignedTo', 'fullName email')
        .lean();
    if (!ticket)
        throw AppError_1.AppError.notFound('Support ticket not found');
    const messages = await models_1.SupportMessageModel.find({ ticketId: ticket._id })
        .populate('senderId', 'fullName email')
        .sort({ createdAt: 1 })
        .lean();
    (0, response_1.sendSuccess)(res, { ticket, messages }, 'Ticket details fetched');
}));
exports.adminSupportRoutes.patch('/tickets/:id', (0, requirePermission_1.requirePermission)('support.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        status: zod_1.z.nativeEnum(models_1.TicketStatus).optional(),
        priority: zod_1.z.nativeEnum(models_1.TicketPriority).optional(),
        assignedTo: zod_1.z.string().nullable().optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const update = { ...req.body };
    if (req.body.status === models_1.TicketStatus.RESOLVED)
        update.resolvedAt = new Date();
    if (req.body.status === models_1.TicketStatus.CLOSED)
        update.closedAt = new Date();
    const ticket = await models_1.SupportTicketModel.findByIdAndUpdate(req.params.id, { $set: update }, { new: true });
    if (!ticket)
        throw AppError_1.AppError.notFound('Ticket not found');
    if (req.body.status) {
        void notification_service_1.notificationService.notifyUser({
            userId: ticket.customerId,
            eventType: 'SUPPORT_TICKET_UPDATED',
            title: `Support Ticket ${ticket.ticketNumber} Updated`,
            body: `Your support ticket status is now ${ticket.status}.`,
            sendEmail: true,
        });
    }
    (0, response_1.sendSuccess)(res, ticket, 'Support ticket updated');
}));
exports.adminSupportRoutes.post('/tickets/:id/messages', (0, requirePermission_1.requirePermission)('support.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        message: zod_1.z.string().trim().min(1).max(4000),
        isInternalNote: zod_1.z.boolean().default(false),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const ticket = await models_1.SupportTicketModel.findById(req.params.id);
    if (!ticket)
        throw AppError_1.AppError.notFound('Ticket not found');
    const msg = await models_1.SupportMessageModel.create({
        ticketId: ticket._id,
        senderId: req.user.id,
        senderType: 'STAFF',
        message: req.body.message,
        isInternalNote: req.body.isInternalNote,
    });
    if (!req.body.isInternalNote) {
        ticket.status = models_1.TicketStatus.WAITING_FOR_CUSTOMER;
        await ticket.save();
        void notification_service_1.notificationService.notifyUser({
            userId: ticket.customerId,
            eventType: 'SUPPORT_TICKET_REPLY',
            title: `New Reply on Ticket ${ticket.ticketNumber}`,
            body: 'MediCare support has replied to your ticket.',
            sendEmail: true,
        });
    }
    (0, response_1.sendCreated)(res, msg, req.body.isInternalNote ? 'Internal note added' : 'Reply sent to customer');
}));
