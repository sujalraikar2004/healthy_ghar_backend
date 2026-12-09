"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.refundReturnService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const models_1 = require("../../models");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const calculations_1 = require("../../utils/calculations");
const payment_service_1 = require("../../services/payment.service");
const notification_service_1 = require("../../services/notification.service");
const audit_service_1 = require("../../services/audit.service");
const pagination_1 = require("../../utils/pagination");
exports.refundReturnService = {
    async requestReturn(customerId, input) {
        const order = await models_1.OrderModel.findOne({ _id: input.orderId, customerId });
        if (!order)
            throw AppError_1.AppError.notFound('Order not found');
        if (order.status !== models_1.OrderStatus.DELIVERED) {
            throw AppError_1.AppError.badRequest('Returns can only be requested for delivered orders', 'RETURN_NOT_ELIGIBLE');
        }
        const returnItems = [];
        let totalRefundAmount = 0;
        for (const reqItem of input.items) {
            const orderLine = order.items.find((l) => l.productId.toString() === reqItem.productId);
            if (!orderLine)
                throw AppError_1.AppError.badRequest(`Product ${reqItem.productId} not found in this order`);
            if (reqItem.quantity > orderLine.quantity) {
                throw AppError_1.AppError.badRequest('Return quantity exceeds purchased quantity');
            }
            const product = await models_1.ProductModel.findById(reqItem.productId).lean();
            if (product) {
                const category = await models_1.CategoryModel.findById(product.categoryId).lean();
                if (!product.isReturnable || (category && !category.isReturnable)) {
                    throw AppError_1.AppError.badRequest(`${orderLine.productName} is non-returnable per pharmacy policy`, 'ITEM_NON_RETURNABLE');
                }
                const windowDays = category?.returnWindowDays ?? 7;
                if (order.deliveredAt) {
                    const daysSinceDelivery = (Date.now() - order.deliveredAt.getTime()) / (1000 * 60 * 60 * 24);
                    if (daysSinceDelivery > windowDays) {
                        throw AppError_1.AppError.badRequest(`Return window of ${windowDays} days has expired for ${orderLine.productName}`, 'RETURN_WINDOW_EXPIRED');
                    }
                }
            }
            const perUnitTotal = orderLine.lineTotal / orderLine.quantity;
            const refundAmount = (0, calculations_1.roundCurrency)(perUnitTotal * reqItem.quantity);
            totalRefundAmount = (0, calculations_1.roundCurrency)(totalRefundAmount + refundAmount);
            returnItems.push({
                productId: orderLine.productId,
                sku: orderLine.sku,
                productName: orderLine.productName,
                quantity: reqItem.quantity,
                refundAmount,
                reason: reqItem.reason,
            });
        }
        const returnNumber = `RET-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
        const returnReq = await models_1.ReturnRequestModel.create({
            returnNumber,
            orderId: order._id,
            customerId,
            items: returnItems,
            totalRefundAmount,
            reason: input.reason,
            status: models_1.ReturnStatus.REQUESTED,
        });
        order.status = models_1.OrderStatus.RETURN_REQUESTED;
        await order.save();
        return returnReq;
    },
    async reviewReturn(returnId, decision, note, actor) {
        const ret = await models_1.ReturnRequestModel.findById(returnId);
        if (!ret)
            throw AppError_1.AppError.notFound('Return request not found');
        if (ret.status !== models_1.ReturnStatus.REQUESTED) {
            throw AppError_1.AppError.badRequest(`Return request already ${ret.status}`);
        }
        ret.status = decision === 'APPROVED' ? models_1.ReturnStatus.APPROVED : models_1.ReturnStatus.REJECTED;
        ret.reviewedBy = actor.id;
        ret.reviewedAt = new Date();
        if (decision === 'REJECTED')
            ret.rejectionReason = note;
        else
            ret.notes = note;
        await ret.save();
        await models_1.OrderModel.updateOne({ _id: ret.orderId }, { $set: { status: decision === 'APPROVED' ? models_1.OrderStatus.RETURNED : models_1.OrderStatus.DELIVERED } });
        return ret;
    },
    /**
     * Transactional idempotent refund creation enforcing totalRefunded <= eligible paid amount.
     */
    async createRefund(input, actor) {
        const existing = await models_1.RefundModel.findOne({ idempotencyKey: input.idempotencyKey }).lean();
        if (existing) {
            return existing;
        }
        const refund = await (0, database_1.runInTransaction)(async (session) => {
            const order = await models_1.OrderModel.findById(input.orderId).session(session);
            if (!order)
                throw AppError_1.AppError.notFound('Order not found');
            const payment = await models_1.PaymentModel.findOne({
                orderId: order._id,
                status: { $in: [models_1.PaymentStatus.CAPTURED, models_1.PaymentStatus.PARTIALLY_REFUNDED] },
            }).session(session);
            if (!payment) {
                throw AppError_1.AppError.badRequest('No eligible captured payment found for this order', 'NO_ELIGIBLE_PAYMENT');
            }
            const pendingAndCompletedAgg = await models_1.RefundModel.aggregate([
                {
                    $match: {
                        paymentId: payment._id,
                        status: { $in: [models_1.RefundStatus.PENDING, models_1.RefundStatus.APPROVED, models_1.RefundStatus.PROCESSING, models_1.RefundStatus.COMPLETED] },
                    },
                },
                { $group: { _id: null, total: { $sum: '$amount' } } },
            ]).session(session);
            const alreadyAllocated = pendingAndCompletedAgg[0]?.total ?? 0;
            const remainingEligible = (0, calculations_1.roundCurrency)(payment.amount - alreadyAllocated);
            if (input.amount > remainingEligible) {
                throw AppError_1.AppError.badRequest(`Refund amount (${input.amount}) exceeds remaining refundable paid amount (${remainingEligible})`, 'REFUND_EXCEEDS_PAID_AMOUNT');
            }
            const refundNumber = `RFD-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
            const [created] = await models_1.RefundModel.create([
                {
                    refundNumber,
                    idempotencyKey: input.idempotencyKey,
                    orderId: order._id,
                    paymentId: payment._id,
                    returnRequestId: input.returnRequestId,
                    customerId: order.customerId,
                    amount: (0, calculations_1.roundCurrency)(input.amount),
                    currency: order.currency,
                    reason: input.reason,
                    status: models_1.RefundStatus.PENDING,
                    isSimulated: payment.isSimulated,
                    initiatedBy: actor.id,
                },
            ], { session });
            return created;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'REFUND_CREATED',
            resource: 'refunds',
            resourceId: refund._id.toString(),
            after: { amount: refund.amount, orderId: input.orderId },
        });
        return refund;
    },
    async approveAndProcessRefund(refundId, actor) {
        const refund = await models_1.RefundModel.findById(refundId);
        if (!refund)
            throw AppError_1.AppError.notFound('Refund not found');
        if (refund.status === models_1.RefundStatus.COMPLETED) {
            return refund; // Idempotent guard against duplicate refund execution
        }
        if (refund.status !== models_1.RefundStatus.PENDING && refund.status !== models_1.RefundStatus.APPROVED) {
            throw AppError_1.AppError.badRequest(`Cannot approve refund in status ${refund.status}`);
        }
        const payment = await models_1.PaymentModel.findById(refund.paymentId);
        if (!payment)
            throw AppError_1.AppError.notFound('Associated payment not found');
        const providerResult = await payment_service_1.paymentProviderService.createRefund({
            providerPaymentId: payment.providerPaymentId || `cod_${payment._id.toString()}`,
            amountInr: refund.amount,
            isSimulated: payment.isSimulated || payment.provider === 'COD',
        });
        const updated = await (0, database_1.runInTransaction)(async (session) => {
            const r = await models_1.RefundModel.findOneAndUpdate({ _id: refundId, status: { $in: [models_1.RefundStatus.PENDING, models_1.RefundStatus.APPROVED] } }, {
                $set: {
                    status: providerResult.status === 'COMPLETED' ? models_1.RefundStatus.COMPLETED : models_1.RefundStatus.PROCESSING,
                    providerRefundId: providerResult.providerRefundId,
                    isSimulated: providerResult.isSimulated,
                    approvedBy: actor.id,
                    approvedAt: new Date(),
                    processedAt: new Date(),
                },
            }, { new: true, session });
            if (!r) {
                throw AppError_1.AppError.conflict('Refund has already been processed', 'DUPLICATE_REFUND_BLOCKED');
            }
            const p = await models_1.PaymentModel.findById(r.paymentId).session(session);
            if (p) {
                p.refundedAmount = (0, calculations_1.roundCurrency)(p.refundedAmount + r.amount);
                p.status = p.refundedAmount >= p.amount ? models_1.PaymentStatus.REFUNDED : models_1.PaymentStatus.PARTIALLY_REFUNDED;
                await p.save({ session });
                await models_1.OrderModel.updateOne({ _id: r.orderId }, {
                    $set: {
                        paymentStatus: p.refundedAmount >= p.amount
                            ? models_1.OrderPaymentStatus.REFUNDED
                            : models_1.OrderPaymentStatus.PARTIALLY_REFUNDED,
                    },
                }, { session });
            }
            return r;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'REFUND_APPROVED',
            resource: 'refunds',
            resourceId: refundId,
            after: { amount: updated.amount, providerRefundId: updated.providerRefundId },
        });
        void notification_service_1.notificationService.notifyUser({
            userId: updated.customerId,
            eventType: 'REFUND_PROCESSED',
            title: `Refund ${updated.refundNumber} Processed`,
            body: `Your refund of INR ${updated.amount.toFixed(2)} has been approved and initiated.`,
            sendEmail: true,
        });
        return updated;
    },
    async listCustomerRefundsAndReturns(customerId) {
        const [returns, refunds] = await Promise.all([
            models_1.ReturnRequestModel.find({ customerId }).sort({ createdAt: -1 }).lean(),
            models_1.RefundModel.find({ customerId }).sort({ createdAt: -1 }).lean(),
        ]);
        return { returns, refunds };
    },
    async adminListRefunds(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        const [items, total] = await Promise.all([
            models_1.RefundModel.find(filter)
                .populate('orderId', 'orderNumber grandTotal')
                .populate('customerId', 'fullName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.RefundModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminListReturns(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        const [items, total] = await Promise.all([
            models_1.ReturnRequestModel.find(filter)
                .populate('orderId', 'orderNumber grandTotal')
                .populate('customerId', 'fullName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.ReturnRequestModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
};
