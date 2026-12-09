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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderService = exports.ALLOWED_ORDER_TRANSITIONS = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = __importStar(require("mongoose"));
const models_1 = require("../../models");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const calculations_1 = require("../../utils/calculations");
const pagination_1 = require("../../utils/pagination");
const cart_service_1 = require("../cart/cart.service");
const inventory_service_1 = require("../inventory/inventory.service");
const invoice_service_1 = require("../../services/invoice.service");
const payment_service_1 = require("../../services/payment.service");
const notification_service_1 = require("../../services/notification.service");
const audit_service_1 = require("../../services/audit.service");
exports.ALLOWED_ORDER_TRANSITIONS = {
    [models_1.OrderStatus.PLACED]: [models_1.OrderStatus.CONFIRMED, models_1.OrderStatus.PROCESSING, models_1.OrderStatus.CANCELLED],
    [models_1.OrderStatus.PAYMENT_PENDING]: [models_1.OrderStatus.CONFIRMED, models_1.OrderStatus.CANCELLED],
    [models_1.OrderStatus.CONFIRMED]: [models_1.OrderStatus.PROCESSING, models_1.OrderStatus.CANCELLED],
    [models_1.OrderStatus.PROCESSING]: [models_1.OrderStatus.PACKED, models_1.OrderStatus.CANCELLED],
    [models_1.OrderStatus.PACKED]: [models_1.OrderStatus.SHIPPED, models_1.OrderStatus.CANCELLED],
    [models_1.OrderStatus.SHIPPED]: [models_1.OrderStatus.OUT_FOR_DELIVERY, models_1.OrderStatus.DELIVERED],
    [models_1.OrderStatus.OUT_FOR_DELIVERY]: [models_1.OrderStatus.DELIVERED],
    [models_1.OrderStatus.DELIVERED]: [models_1.OrderStatus.RETURN_REQUESTED],
    [models_1.OrderStatus.RETURN_REQUESTED]: [models_1.OrderStatus.RETURNED, models_1.OrderStatus.DELIVERED],
    [models_1.OrderStatus.RETURNED]: [],
    [models_1.OrderStatus.CANCELLED]: [],
};
exports.orderService = {
    /**
     * Complete transactional checkout workflow:
     * - Idempotent via idempotencyKey
     * - Server-side price, coupon, tax, delivery fee, prescription, and FEFO stock validation
     * - Atomic stock reservation inside MongoDB transaction
     * - Payment initiation (COD vs Razorpay/Dev Simulation)
     */
    async checkout(customerId, input) {
        // 1. Idempotency check — return existing order instead of duplicating
        const existingOrder = await models_1.OrderModel.findOne({
            idempotencyKey: input.idempotencyKey,
            customerId,
        }).lean();
        if (existingOrder) {
            const payment = await models_1.PaymentModel.findOne({ orderId: existingOrder._id }).lean();
            return { order: existingOrder, payment, idempotentReplay: true };
        }
        const address = await models_1.AddressModel.findOne({
            _id: input.addressId,
            userId: customerId,
            isArchived: false,
        }).lean();
        if (!address) {
            throw AppError_1.AppError.badRequest('Delivery address not found', 'ADDRESS_NOT_FOUND');
        }
        const shippingPolicy = await (0, cart_service_1.getShippingPolicy)();
        const txResult = await (0, database_1.runInTransaction)(async (session) => {
            const cart = await models_1.CartModel.findOne({ userId: customerId }).session(session);
            if (!cart || cart.items.length === 0) {
                throw AppError_1.AppError.badRequest('Your cart is empty', 'CART_EMPTY');
            }
            const orderId = new mongoose_1.default.Types.ObjectId();
            const orderNumber = `ORD-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
            let requiresPrescription = false;
            const pricedLines = [];
            for (const cartItem of cart.items) {
                const product = await models_1.ProductModel.findOne({
                    _id: cartItem.productId,
                    isPublished: true,
                    isActive: true,
                    isArchived: false,
                })
                    .session(session)
                    .lean();
                if (!product) {
                    throw AppError_1.AppError.badRequest('One or more products in your cart are no longer available', 'PRODUCT_UNAVAILABLE');
                }
                let unitPrice = product.sellingPrice;
                let unitMrp = product.mrp;
                let sku = product.sku;
                // Treat the old fallback value (product ID) as the base pack,
                // not as a ProductVariant ID.
                let effectiveVariantId = cartItem.variantId && cartItem.variantId.toString() !== product._id.toString()
                    ? cartItem.variantId
                    : null;
                if (effectiveVariantId) {
                    const variant = await models_1.ProductVariantModel.findOne({
                        _id: effectiveVariantId,
                        productId: product._id,
                        isActive: true,
                    })
                        .session(session)
                        .lean();
                    if (variant) {
                        unitPrice = variant.sellingPrice;
                        unitMrp = variant.mrp;
                        sku = variant.sku;
                    }
                    else {
                        // A stale cart variant is recovered as the product's
                        // base pack instead of blocking checkout.
                        effectiveVariantId = null;
                    }
                }
                if (product.requiresPrescription) {
                    requiresPrescription = true;
                }
                // Reserve FEFO non-expired stock atomically inside transaction
                const allocations = await inventory_service_1.inventoryService.reserveFefoStock({
                    productId: product._id,
                    variantId: effectiveVariantId,
                    quantity: cartItem.quantity,
                    orderId,
                    actorId: customerId,
                }, session);
                pricedLines.push({
                    productId: product._id,
                    variantId: effectiveVariantId,
                    categoryId: product.categoryId.toString(),
                    productName: product.name,
                    sku,
                    imageUrl: product.images?.[0]?.url,
                    requiresPrescription: product.requiresPrescription,
                    unitMrp,
                    unitPrice,
                    quantity: cartItem.quantity,
                    taxRatePercent: product.taxRatePercent,
                    lineSubtotal: (0, calculations_1.roundCurrency)(unitPrice * cartItem.quantity),
                    allocations,
                });
            }
            // Prescription validation
            let linkedPrescriptionId;
            let prescriptionApproved = false;
            if (requiresPrescription) {
                if (!input.prescriptionId) {
                    throw AppError_1.AppError.badRequest('A valid uploaded prescription is required for one or more medicines in your cart', 'PRESCRIPTION_REQUIRED');
                }
                const rx = await models_1.PrescriptionModel.findOne({
                    _id: input.prescriptionId,
                    customerId,
                }).session(session);
                if (!rx) {
                    throw AppError_1.AppError.badRequest('Prescription not found or does not belong to you', 'PRESCRIPTION_NOT_FOUND');
                }
                if (rx.status === models_1.PrescriptionStatus.REJECTED) {
                    throw AppError_1.AppError.badRequest('Rejected prescription cannot be used for checkout', 'PRESCRIPTION_REJECTED');
                }
                linkedPrescriptionId = rx._id;
                prescriptionApproved = rx.status === models_1.PrescriptionStatus.APPROVED;
                rx.orderId = orderId;
                await rx.save({ session });
            }
            // Server-side coupon validation
            const rawSubtotal = (0, calculations_1.roundCurrency)(pricedLines.reduce((s, l) => s + l.lineSubtotal, 0));
            const effectiveCouponCode = input.couponCode ?? cart.couponCode;
            let appliedCoupon = null;
            if (effectiveCouponCode) {
                appliedCoupon = await (0, cart_service_1.evaluateCouponServerSide)({
                    code: effectiveCouponCode,
                    customerId,
                    items: pricedLines.map((l) => ({
                        productId: l.productId.toString(),
                        categoryId: l.categoryId,
                        lineSubtotal: l.lineSubtotal,
                    })),
                    subtotal: rawSubtotal,
                });
            }
            const discount = appliedCoupon?.discountAmount ?? 0;
            const deliveryFee = rawSubtotal - discount >= shippingPolicy.freeDeliveryThreshold ? 0 : shippingPolicy.baseFee;
            const pricing = (0, calculations_1.calculateOrderTotals)(pricedLines.map((l) => ({
                unitPrice: l.unitPrice,
                quantity: l.quantity,
                taxRatePercent: l.taxRatePercent,
            })), discount, deliveryFee);
            const isCod = input.paymentMethod === models_1.PaymentMethod.COD;
            const initialOrderStatus = isCod ? models_1.OrderStatus.PLACED : models_1.OrderStatus.PAYMENT_PENDING;
            const [order] = await models_1.OrderModel.create([
                {
                    _id: orderId,
                    orderNumber,
                    idempotencyKey: input.idempotencyKey,
                    customerId: new mongoose_1.Types.ObjectId(customerId),
                    items: pricedLines.map((line, idx) => ({
                        productId: line.productId,
                        variantId: line.variantId ?? undefined,
                        productName: line.productName,
                        sku: line.sku,
                        imageUrl: line.imageUrl,
                        requiresPrescription: line.requiresPrescription,
                        unitMrp: line.unitMrp,
                        unitPrice: line.unitPrice,
                        quantity: line.quantity,
                        taxRatePercent: line.taxRatePercent,
                        lineSubtotal: pricing.itemBreakdowns[idx].lineSubtotal,
                        lineDiscount: pricing.itemBreakdowns[idx].lineDiscount,
                        lineTax: pricing.itemBreakdowns[idx].lineTax,
                        lineTotal: pricing.itemBreakdowns[idx].lineTotal,
                        allocations: line.allocations,
                    })),
                    deliveryAddress: {
                        recipientName: address.recipientName,
                        phone: address.phone,
                        alternatePhone: address.alternatePhone,
                        line1: address.line1,
                        line2: address.line2,
                        landmark: address.landmark,
                        city: address.city,
                        state: address.state,
                        pincode: address.pincode,
                        country: address.country,
                        location: address.location,
                    },
                    subtotal: pricing.subtotal,
                    discountTotal: pricing.discountTotal,
                    taxTotal: pricing.taxTotal,
                    deliveryFee: pricing.deliveryFee,
                    grandTotal: pricing.grandTotal,
                    currency: 'INR',
                    couponId: appliedCoupon?.couponId,
                    couponCode: appliedCoupon?.code,
                    requiresPrescription,
                    prescriptionId: linkedPrescriptionId,
                    prescriptionApproved,
                    paymentMethod: input.paymentMethod,
                    paymentStatus: models_1.OrderPaymentStatus.PENDING,
                    status: initialOrderStatus,
                    inventoryState: 'RESERVED',
                    notes: input.notes,
                },
            ], { session });
            await models_1.OrderStatusHistoryModel.create([
                {
                    orderId: order._id,
                    toStatus: initialOrderStatus,
                    note: isCod ? 'Order placed with Cash on Delivery' : 'Order created, awaiting online payment confirmation',
                    changedBy: customerId,
                    changedByRole: 'CUSTOMER',
                },
            ], { session });
            if (appliedCoupon) {
                await models_1.CouponModel.updateOne({ _id: appliedCoupon.couponId }, { $inc: { usageCount: 1 } }, { session });
                await models_1.CouponUsageModel.create([
                    {
                        couponId: appliedCoupon.couponId,
                        customerId,
                        orderId: order._id,
                        discountApplied: appliedCoupon.discountAmount,
                    },
                ], { session });
            }
            // Clear customer cart
            cart.items = [];
            cart.couponCode = undefined;
            await cart.save({ session });
            await models_1.CustomerProfileModel.findOneAndUpdate({ userId: customerId }, { $inc: { totalOrdersCount: 1 } }, { upsert: true, session });
            let paymentRecord;
            if (isCod) {
                const [codPayment] = await models_1.PaymentModel.create([
                    {
                        orderId: order._id,
                        customerId,
                        idempotencyKey: `pay_${input.idempotencyKey}`,
                        provider: 'COD',
                        isSimulated: false,
                        method: 'COD',
                        amount: order.grandTotal,
                        currency: 'INR',
                        status: models_1.PaymentStatus.PENDING,
                    },
                ], { session });
                paymentRecord = codPayment;
                await invoice_service_1.invoiceService.generateForOrder(order, session);
            }
            return { order, paymentRecord, isCod };
        });
        // If online payment, initiate provider order outside the DB transaction (external HTTP call)
        let providerCheckout = null;
        let payment = txResult.paymentRecord;
        if (!txResult.isCod) {
            const providerOrder = await payment_service_1.paymentProviderService.createOrder({
                amountInr: txResult.order.grandTotal,
                currency: txResult.order.currency,
                receipt: txResult.order.orderNumber,
                notes: { orderId: txResult.order._id.toString() },
            });
            payment = await models_1.PaymentModel.create({
                orderId: txResult.order._id,
                customerId,
                idempotencyKey: `pay_${input.idempotencyKey}`,
                provider: providerOrder.provider,
                isSimulated: providerOrder.isSimulated,
                method: input.paymentMethod,
                amount: txResult.order.grandTotal,
                currency: txResult.order.currency,
                providerOrderId: providerOrder.providerOrderId,
                status: models_1.PaymentStatus.PENDING,
            });
            providerCheckout = {
                provider: providerOrder.provider,
                isSimulated: providerOrder.isSimulated,
                providerOrderId: providerOrder.providerOrderId,
                amountPaise: providerOrder.amountPaise,
                currency: providerOrder.currency,
                keyId: providerOrder.keyId,
                warning: providerOrder.warning,
            };
        }
        // Non-blocking notification
        void notification_service_1.notificationService.notifyUser({
            userId: customerId,
            eventType: 'ORDER_PLACED',
            title: `Order ${txResult.order.orderNumber} Placed`,
            body: `Your MediCare order ${txResult.order.orderNumber} totaling INR ${txResult.order.grandTotal.toFixed(2)} has been placed.`,
            sendEmail: true,
            data: { orderId: txResult.order._id.toString(), orderNumber: txResult.order.orderNumber },
        });
        return {
            order: txResult.order,
            payment,
            providerCheckout,
            idempotentReplay: false,
        };
    },
    async listCustomerOrders(customerId, query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = { customerId };
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        const [items, total] = await Promise.all([
            models_1.OrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            models_1.OrderModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async getCustomerOrderById(customerId, orderId) {
        const order = await models_1.OrderModel.findOne({ _id: orderId, customerId }).lean();
        if (!order)
            throw AppError_1.AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
        const [history, payment, shipment, invoice] = await Promise.all([
            models_1.OrderStatusHistoryModel.find({ orderId }).sort({ createdAt: 1 }).lean(),
            models_1.PaymentModel.findOne({ orderId }).lean(),
            models_1.ShipmentModel.findOne({ orderId }).lean(),
            models_1.InvoiceModel.findOne({ orderId }).lean(),
        ]);
        return { order, history, payment, shipment, invoice };
    },
    async getOrderTracking(customerId, orderId) {
        const order = await models_1.OrderModel.findOne({ _id: orderId, customerId })
            .select('orderNumber status paymentStatus createdAt deliveredAt')
            .lean();
        if (!order)
            throw AppError_1.AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
        const [history, shipment] = await Promise.all([
            models_1.OrderStatusHistoryModel.find({ orderId }).sort({ createdAt: 1 }).lean(),
            models_1.ShipmentModel.findOne({ orderId }).populate('deliveryPartnerId', 'name code').lean(),
        ]);
        return { order, history, shipment };
    },
    async cancelOrder(orderId, actor, reason, isAdmin = false) {
        const updatedOrder = await (0, database_1.runInTransaction)(async (session) => {
            const filter = { _id: orderId };
            if (!isAdmin)
                filter.customerId = actor.id;
            const order = await models_1.OrderModel.findOne(filter).session(session);
            if (!order)
                throw AppError_1.AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
            if (!exports.ALLOWED_ORDER_TRANSITIONS[order.status].includes(models_1.OrderStatus.CANCELLED)) {
                throw AppError_1.AppError.badRequest(`Order in status ${order.status} cannot be cancelled`, 'ORDER_CANCELLATION_NOT_ALLOWED');
            }
            const prevStatus = order.status;
            // Restore inventory exactly ONCE — prevent duplicate stock restoration
            if (order.inventoryState === 'RESERVED' || order.inventoryState === 'DEDUCTED') {
                await inventory_service_1.inventoryService.restoreAllocations(order.items.map((i) => ({
                    productId: i.productId,
                    variantId: i.variantId,
                    batchAllocations: i.allocations,
                })), order.inventoryState, order._id, actor.id, `Order ${order.orderNumber} cancelled: ${reason}`, session);
                order.inventoryState = 'RESTORED';
            }
            order.status = models_1.OrderStatus.CANCELLED;
            order.cancellationReason = reason;
            order.cancelledAt = new Date();
            order.cancelledBy = actor.id;
            await order.save({ session });
            await models_1.OrderStatusHistoryModel.create([
                {
                    orderId: order._id,
                    fromStatus: prevStatus,
                    toStatus: models_1.OrderStatus.CANCELLED,
                    note: reason,
                    changedBy: actor.id,
                    changedByRole: isAdmin ? actor.roles.join(',') : 'CUSTOMER',
                },
            ], { session });
            return order;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'ORDER_CANCELLED',
            resource: 'orders',
            resourceId: orderId,
            after: { reason },
        });
        void notification_service_1.notificationService.notifyUser({
            userId: updatedOrder.customerId,
            eventType: 'ORDER_CANCELLED',
            title: `Order ${updatedOrder.orderNumber} Cancelled`,
            body: `Your order ${updatedOrder.orderNumber} has been cancelled. Reason: ${reason}`,
            sendEmail: true,
        });
        return updatedOrder;
    },
    // Admin methods
    async adminListOrders(query) {
        const { page, limit, skip, sortBy, sortOrder } = (0, pagination_1.parsePagination)(query, {
            allowedSortFields: ['createdAt', 'grandTotal', 'status', 'paymentStatus'],
        });
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (typeof query.paymentStatus === 'string' && query.paymentStatus)
            filter.paymentStatus = query.paymentStatus;
        if (typeof query.customerId === 'string' && query.customerId)
            filter.customerId = query.customerId;
        if (typeof query.orderNumber === 'string' && query.orderNumber) {
            filter.orderNumber = query.orderNumber.toUpperCase();
        }
        const [items, total] = await Promise.all([
            models_1.OrderModel.find(filter)
                .populate('customerId', 'fullName email phone')
                .sort({ [sortBy]: sortOrder })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.OrderModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminGetOrderById(orderId) {
        const order = await models_1.OrderModel.findById(orderId)
            .populate('customerId', 'fullName email phone')
            .populate('prescriptionId')
            .lean();
        if (!order)
            throw AppError_1.AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
        const [history, payments, shipment, invoice] = await Promise.all([
            models_1.OrderStatusHistoryModel.find({ orderId }).sort({ createdAt: 1 }).lean(),
            models_1.PaymentModel.find({ orderId }).lean(),
            models_1.ShipmentModel.findOne({ orderId }).lean(),
            models_1.InvoiceModel.findOne({ orderId }).lean(),
        ]);
        return { order, history, payments, shipment, invoice };
    },
    async adminTransitionOrderStatus(orderId, targetStatus, note, actor) {
        if (targetStatus === models_1.OrderStatus.CANCELLED) {
            return this.cancelOrder(orderId, actor, note || 'Cancelled by administrator', true);
        }
        const updated = await (0, database_1.runInTransaction)(async (session) => {
            const order = await models_1.OrderModel.findById(orderId).session(session);
            if (!order)
                throw AppError_1.AppError.notFound('Order not found', 'ORDER_NOT_FOUND');
            const allowed = exports.ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
            if (!allowed.includes(targetStatus)) {
                throw AppError_1.AppError.badRequest(`Invalid order status transition from ${order.status} to ${targetStatus}`, 'INVALID_ORDER_TRANSITION');
            }
            // Enforce prescription approval before packing/shipping Rx orders
            if (order.requiresPrescription &&
                !order.prescriptionApproved &&
                [models_1.OrderStatus.PROCESSING, models_1.OrderStatus.PACKED, models_1.OrderStatus.SHIPPED].includes(targetStatus)) {
                throw AppError_1.AppError.badRequest('Prescription must be approved by a licensed pharmacist before fulfilling this order', 'PRESCRIPTION_APPROVAL_REQUIRED');
            }
            const prevStatus = order.status;
            order.status = targetStatus;
            // Commit reserved stock to permanent deduction when confirmed/processing (never deduct twice)
            if (order.inventoryState === 'RESERVED' &&
                [models_1.OrderStatus.CONFIRMED, models_1.OrderStatus.PROCESSING, models_1.OrderStatus.PACKED].includes(targetStatus)) {
                await inventory_service_1.inventoryService.commitReservedAllocations(order.items.map((i) => ({
                    productId: i.productId,
                    variantId: i.variantId,
                    batchAllocations: i.allocations,
                })), order._id, actor.id, session);
                order.inventoryState = 'DEDUCTED';
                // Increment product totalSold counters
                for (const item of order.items) {
                    await models_1.ProductModel.updateOne({ _id: item.productId }, { $inc: { totalSold: item.quantity } }, { session });
                }
            }
            if (targetStatus === models_1.OrderStatus.DELIVERED) {
                order.deliveredAt = new Date();
                if (order.paymentMethod === models_1.PaymentMethod.COD && order.paymentStatus === models_1.OrderPaymentStatus.PENDING) {
                    order.paymentStatus = models_1.OrderPaymentStatus.CAPTURED;
                    await models_1.PaymentModel.updateOne({ orderId: order._id, provider: 'COD' }, { $set: { status: models_1.PaymentStatus.CAPTURED, capturedAt: new Date() } }, { session });
                    await models_1.CustomerProfileModel.updateOne({ userId: order.customerId }, { $inc: { totalSpent: order.grandTotal } }, { session });
                }
            }
            await order.save({ session });
            await invoice_service_1.invoiceService.generateForOrder(order, session);
            await models_1.OrderStatusHistoryModel.create([
                {
                    orderId: order._id,
                    fromStatus: prevStatus,
                    toStatus: targetStatus,
                    note,
                    changedBy: actor.id,
                    changedByRole: actor.roles.join(','),
                },
            ], { session });
            return order;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'ORDER_STATUS_UPDATED',
            resource: 'orders',
            resourceId: orderId,
            after: { status: targetStatus, note },
        });
        void notification_service_1.notificationService.notifyUser({
            userId: updated.customerId,
            eventType: 'ORDER_STATUS_CHANGED',
            title: `Order ${updated.orderNumber} is now ${targetStatus}`,
            body: note || `Your MediCare order ${updated.orderNumber} status has been updated to ${targetStatus}.`,
            sendEmail: true,
        });
        return updated;
    },
    async getOrderHistory(orderId) {
        return models_1.OrderStatusHistoryModel.find({ orderId })
            .populate('changedBy', 'fullName email')
            .sort({ createdAt: 1 })
            .lean();
    },
    async getOrCreateInvoice(orderId) {
        const order = await models_1.OrderModel.findById(orderId);
        if (!order)
            throw AppError_1.AppError.notFound('Order not found');
        return invoice_service_1.invoiceService.generateForOrder(order);
    },
};
