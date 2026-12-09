"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminShipmentRoutes = exports.publicShipmentRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const shipping_service_1 = require("../../services/shipping.service");
const notification_service_1 = require("../../services/notification.service");
const pagination_1 = require("../../utils/pagination");
exports.publicShipmentRoutes = (0, express_1.Router)();
exports.publicShipmentRoutes.get('/track/:trackingNumber', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const shipment = await models_1.ShipmentModel.findOne({
        trackingNumber: String(req.params.trackingNumber).toUpperCase(),
    })
        .select('trackingNumber carrierName status estimatedDeliveryAt deliveredAt history isSimulated')
        .lean();
    if (!shipment)
        throw AppError_1.AppError.notFound('Tracking number not found');
    (0, response_1.sendSuccess)(res, shipment, 'Tracking details fetched');
}));
exports.adminShipmentRoutes = (0, express_1.Router)();
exports.adminShipmentRoutes.use(authenticate_1.authenticate);
exports.adminShipmentRoutes.get('/partners', (0, requirePermission_1.requirePermission)('shipments.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const partners = await models_1.DeliveryPartnerModel.find().sort({ name: 1 }).lean();
    (0, response_1.sendSuccess)(res, partners, 'Delivery partners fetched');
}));
exports.adminShipmentRoutes.post('/partners', (0, requirePermission_1.requirePermission)('shipments.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).max(120),
        code: zod_1.z.string().min(2).max(40),
        providerType: zod_1.z.enum(['IN_HOUSE', 'THIRD_PARTY']).default('THIRD_PARTY'),
        contactName: zod_1.z.string().optional(),
        contactPhone: zod_1.z.string().optional(),
        contactEmail: zod_1.z.string().email().optional(),
        serviceablePincodes: zod_1.z.array(zod_1.z.string()).default([]),
        baseDeliveryFee: zod_1.z.number().nonnegative().default(49),
        freeDeliveryThreshold: zod_1.z.number().nonnegative().default(499),
        estimatedDeliveryDays: zod_1.z.number().int().min(1).default(3),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const partner = await models_1.DeliveryPartnerModel.create({
        ...req.body,
        code: req.body.code.toUpperCase(),
    });
    (0, response_1.sendCreated)(res, partner, 'Delivery partner created');
}));
exports.adminShipmentRoutes.get('/', (0, requirePermission_1.requirePermission)('shipments.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status)
        filter.status = req.query.status;
    const [items, total] = await Promise.all([
        models_1.ShipmentModel.find(filter)
            .populate('orderId', 'orderNumber status deliveryAddress')
            .populate('deliveryPartnerId', 'name code')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        models_1.ShipmentModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Shipments fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.adminShipmentRoutes.post('/', (0, requirePermission_1.requirePermission)('shipments.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        orderId: zod_1.z.string().min(12),
        deliveryPartnerId: zod_1.z.string().optional(),
        carrierName: zod_1.z.string().min(2).max(120).optional(),
        assignedAgentName: zod_1.z.string().optional(),
        assignedAgentPhone: zod_1.z.string().optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const order = await models_1.OrderModel.findById(req.body.orderId);
    if (!order)
        throw AppError_1.AppError.notFound('Order not found');
    if (order.requiresPrescription && !order.prescriptionApproved) {
        throw AppError_1.AppError.badRequest('Cannot ship a prescription order before pharmacist approval');
    }
    let partner = null;
    if (req.body.deliveryPartnerId) {
        partner = await models_1.DeliveryPartnerModel.findById(req.body.deliveryPartnerId).lean();
    }
    const carrierInfo = await shipping_service_1.shippingProviderService.createShipment({
        orderNumber: order.orderNumber,
        carrierName: req.body.carrierName || partner?.name || 'MediCare Express',
        estimatedDays: partner?.estimatedDeliveryDays ?? 3,
    });
    const shipment = await models_1.ShipmentModel.create({
        orderId: order._id,
        deliveryPartnerId: partner?._id,
        carrierName: carrierInfo.carrierName,
        trackingNumber: carrierInfo.trackingNumber,
        trackingUrl: carrierInfo.trackingUrl,
        isSimulated: carrierInfo.isSimulated,
        status: models_1.ShipmentStatus.CREATED,
        estimatedDeliveryAt: carrierInfo.estimatedDeliveryAt,
        assignedAgentName: req.body.assignedAgentName,
        assignedAgentPhone: req.body.assignedAgentPhone,
        history: [
            {
                status: models_1.ShipmentStatus.CREATED,
                note: carrierInfo.isSimulated
                    ? 'Shipment created via development simulation adapter'
                    : 'Shipment created with carrier',
                timestamp: new Date(),
                updatedBy: req.user.id,
            },
        ],
    });
    (0, response_1.sendCreated)(res, shipment, 'Shipment created');
}));
exports.adminShipmentRoutes.patch('/:id/status', (0, requirePermission_1.requirePermission)('shipments.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        status: zod_1.z.nativeEnum(models_1.ShipmentStatus),
        location: zod_1.z.string().max(150).optional(),
        note: zod_1.z.string().max(500).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const shipment = await models_1.ShipmentModel.findById(req.params.id);
    if (!shipment)
        throw AppError_1.AppError.notFound('Shipment not found');
    shipment.status = req.body.status;
    if (req.body.status === models_1.ShipmentStatus.DELIVERED) {
        shipment.deliveredAt = new Date();
    }
    shipment.history.push({
        status: req.body.status,
        location: req.body.location,
        note: req.body.note,
        timestamp: new Date(),
        updatedBy: req.user.id,
    });
    await shipment.save();
    const order = await models_1.OrderModel.findById(shipment.orderId);
    if (order) {
        if (req.body.status === models_1.ShipmentStatus.PICKED_UP || req.body.status === models_1.ShipmentStatus.IN_TRANSIT) {
            order.status = models_1.OrderStatus.SHIPPED;
        }
        else if (req.body.status === models_1.ShipmentStatus.OUT_FOR_DELIVERY) {
            order.status = models_1.OrderStatus.OUT_FOR_DELIVERY;
        }
        else if (req.body.status === models_1.ShipmentStatus.DELIVERED) {
            order.status = models_1.OrderStatus.DELIVERED;
            order.deliveredAt = new Date();
        }
        await order.save();
        void notification_service_1.notificationService.notifyUser({
            userId: order.customerId,
            eventType: 'SHIPMENT_UPDATED',
            title: `Shipment Update: ${req.body.status}`,
            body: `Your order ${order.orderNumber} shipment (${shipment.trackingNumber}) is now ${req.body.status}.`,
            sendEmail: true,
        });
    }
    (0, response_1.sendSuccess)(res, shipment, 'Shipment status updated');
}));
