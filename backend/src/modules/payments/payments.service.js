"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentModuleService = void 0;
const models_1 = require("../../models");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const payment_service_1 = require("../../services/payment.service");
const inventory_service_1 = require("../inventory/inventory.service");
const invoice_service_1 = require("../../services/invoice.service");
const notification_service_1 = require("../../services/notification.service");
const audit_service_1 = require("../../services/audit.service");
const pagination_1 = require("../../utils/pagination");
const markPaymentCapturedTx = async (paymentId, providerPaymentId, signatureVerified, actorId) => {
    return (0, database_1.runInTransaction)(async (session) => {
        const payment = await models_1.PaymentModel.findById(paymentId).session(session);
        if (!payment)
            throw AppError_1.AppError.notFound('Payment record not found');
        // Idempotent: already captured
        if (payment.status === models_1.PaymentStatus.CAPTURED) {
            return { payment, alreadyProcessed: true };
        }
        const order = await models_1.OrderModel.findById(payment.orderId).session(session);
        if (!order)
            throw AppError_1.AppError.notFound('Order not found');
        payment.providerPaymentId = providerPaymentId;
        payment.providerSignatureVerified = signatureVerified;
        payment.status = models_1.PaymentStatus.CAPTURED;
        payment.capturedAt = new Date();
        await payment.save({ session });
        const prevOrderStatus = order.status;
        order.paymentStatus = models_1.OrderPaymentStatus.CAPTURED;
        if (order.status === models_1.OrderStatus.PAYMENT_PENDING || order.status === models_1.OrderStatus.PLACED) {
            order.status = models_1.OrderStatus.CONFIRMED;
        }
        // Commit reserved FEFO stock exactly once
        if (order.inventoryState === 'RESERVED') {
            await inventory_service_1.inventoryService.commitReservedAllocations(order.items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                batchAllocations: i.allocations,
            })), order._id, actorId, session);
            order.inventoryState = 'DEDUCTED';
            for (const item of order.items) {
                await models_1.ProductModel.updateOne({ _id: item.productId }, { $inc: { totalSold: item.quantity } }, { session });
            }
        }
        await order.save({ session });
        await models_1.OrderStatusHistoryModel.create([
            {
                orderId: order._id,
                fromStatus: prevOrderStatus,
                toStatus: order.status,
                note: payment.isSimulated
                    ? 'Payment captured via development simulation provider (not a real financial charge)'
                    : `Payment captured via ${payment.provider} (${providerPaymentId})`,
                changedBy: actorId,
                changedByRole: actorId ? 'CUSTOMER' : 'SYSTEM_WEBHOOK',
            },
        ], { session });
        await models_1.CustomerProfileModel.updateOne({ userId: order.customerId }, { $inc: { totalSpent: order.grandTotal } }, { session });
        const invoice = await invoice_service_1.invoiceService.generateForOrder(order, session);
        return { payment, order, invoice, alreadyProcessed: false };
    });
};
const markPaymentFailedTx = async (paymentId, failureReason, failureCode) => {
    return (0, database_1.runInTransaction)(async (session) => {
        const payment = await models_1.PaymentModel.findById(paymentId).session(session);
        if (!payment)
            throw AppError_1.AppError.notFound('Payment not found');
        if (payment.status === models_1.PaymentStatus.CAPTURED) {
            throw AppError_1.AppError.conflict('Cannot mark an already captured payment as failed');
        }
        payment.status = models_1.PaymentStatus.FAILED;
        payment.failureReason = failureReason;
        payment.failureCode = failureCode;
        await payment.save({ session });
        const order = await models_1.OrderModel.findById(payment.orderId).session(session);
        if (order && order.status === models_1.OrderStatus.PAYMENT_PENDING) {
            order.paymentStatus = models_1.OrderPaymentStatus.FAILED;
            order.status = models_1.OrderStatus.CANCELLED;
            order.cancellationReason = `Payment failed: ${failureReason}`;
            order.cancelledAt = new Date();
            if (order.inventoryState === 'RESERVED') {
                await inventory_service_1.inventoryService.restoreAllocations(order.items.map((i) => ({
                    productId: i.productId,
                    variantId: i.variantId,
                    batchAllocations: i.allocations,
                })), 'RESERVED', order._id, undefined, `Payment failed: ${failureReason}`, session);
                order.inventoryState = 'RESTORED';
            }
            await order.save({ session });
            await models_1.OrderStatusHistoryModel.create([
                {
                    orderId: order._id,
                    fromStatus: models_1.OrderStatus.PAYMENT_PENDING,
                    toStatus: models_1.OrderStatus.CANCELLED,
                    note: `Payment failed (${failureReason}); reserved stock restored`,
                    changedByRole: 'PAYMENT_SYSTEM',
                },
            ], { session });
        }
        return { payment, order };
    });
};
exports.paymentModuleService = {
    async verifyClientPayment(customerId, input) {
        const payment = await models_1.PaymentModel.findOne({
            orderId: input.orderId,
            customerId,
            providerOrderId: input.providerOrderId,
        });
        if (!payment) {
            throw AppError_1.AppError.notFound('Matching payment transaction not found', 'PAYMENT_NOT_FOUND');
        }
        // Server-side cryptographic HMAC verification — never trust frontend payment success alone
        const isSignatureValid = payment_service_1.paymentProviderService.verifyCheckoutSignature({
            providerOrderId: input.providerOrderId,
            providerPaymentId: input.providerPaymentId,
            signature: input.signature,
            isSimulated: payment.isSimulated,
        });
        if (!isSignatureValid) {
            await audit_service_1.auditService.record({
                actorId: customerId,
                actorRole: 'CUSTOMER',
                action: 'PAYMENT_SIGNATURE_FAILED',
                resource: 'payments',
                resourceId: payment._id.toString(),
                status: 'FAILURE',
            });
            throw AppError_1.AppError.badRequest('Payment signature verification failed', 'INVALID_PAYMENT_SIGNATURE');
        }
        const result = await markPaymentCapturedTx(payment._id.toString(), input.providerPaymentId, true, customerId);
        if (!result.alreadyProcessed && result.order) {
            void notification_service_1.notificationService.notifyUser({
                userId: customerId,
                eventType: 'PAYMENT_CONFIRMED',
                title: `Payment Confirmed for ${result.order.orderNumber}`,
                body: `Your payment of INR ${result.payment.amount.toFixed(2)} has been verified and your order is confirmed.`,
                sendEmail: true,
            });
        }
        return result;
    },
    async reportPaymentFailure(customerId, orderId, reason) {
        const payment = await models_1.PaymentModel.findOne({ orderId, customerId });
        if (!payment)
            throw AppError_1.AppError.notFound('Payment not found');
        const result = await markPaymentFailedTx(payment._id.toString(), reason, 'CLIENT_REPORTED_FAILURE');
        void notification_service_1.notificationService.notifyUser({
            userId: customerId,
            eventType: 'PAYMENT_FAILED',
            title: 'Payment Failed',
            body: `Your payment could not be completed (${reason}). Reserved inventory has been released.`,
            sendEmail: true,
        });
        return result;
    },
    async handleRazorpayWebhook(params) {
        const verified = payment_service_1.paymentProviderService.verifyWebhookSignature(params.rawBody, params.signatureHeader);
        if (!verified) {
            throw AppError_1.AppError.unauthorized('Invalid webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
        }
        const eventType = String(params.parsedBody.event ?? 'unknown');
        const eventId = params.eventIdHeader ||
            String(params.parsedBody.event_id ?? `${eventType}:${Date.now()}`);
        // Prevent duplicate webhook processing via unique eventId
        const existingEvent = await models_1.WebhookEventModel.findOne({ eventId }).lean();
        if (existingEvent) {
            return { deduplicated: true, eventId };
        }
        const payload = params.parsedBody.payload ?? {};
        const paymentEntity = payload.payment?.entity;
        let status = 'IGNORED';
        if (paymentEntity && typeof paymentEntity.order_id === 'string') {
            const payment = await models_1.PaymentModel.findOne({ providerOrderId: paymentEntity.order_id });
            if (payment) {
                if (eventType === 'payment.captured' || eventType === 'order.paid') {
                    await markPaymentCapturedTx(payment._id.toString(), String(paymentEntity.id ?? 'webhook_captured'), true);
                    status = 'PROCESSED';
                }
                else if (eventType === 'payment.failed') {
                    await markPaymentFailedTx(payment._id.toString(), String(paymentEntity.error_description ?? 'Gateway payment failed'), String(paymentEntity.error_code ?? 'GATEWAY_FAILED'));
                    status = 'PROCESSED';
                }
            }
        }
        await models_1.WebhookEventModel.create({
            provider: 'RAZORPAY',
            eventId,
            eventType,
            signatureVerified: true,
            status,
            payloadSummary: { event: eventType },
        });
        return { deduplicated: false, eventId, status };
    },
    async listCustomerPayments(customerId, query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [items, total] = await Promise.all([
            models_1.PaymentModel.find({ customerId })
                .populate('orderId', 'orderNumber status grandTotal')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.PaymentModel.countDocuments({ customerId }),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminListPayments(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (typeof query.provider === 'string' && query.provider)
            filter.provider = query.provider;
        const [items, total] = await Promise.all([
            models_1.PaymentModel.find(filter)
                .populate('orderId', 'orderNumber status grandTotal')
                .populate('customerId', 'fullName email phone')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.PaymentModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminReconcilePayment(paymentId, status, actor) {
        const payment = await models_1.PaymentModel.findById(paymentId);
        if (!payment)
            throw AppError_1.AppError.notFound('Payment not found');
        const before = { status: payment.status };
        payment.status = status;
        await payment.save();
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PAYMENT_RECONCILED',
            resource: 'payments',
            resourceId: paymentId,
            before,
            after: { status },
        });
        return payment;
    },
};
