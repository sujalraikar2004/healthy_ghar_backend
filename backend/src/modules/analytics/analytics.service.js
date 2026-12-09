"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyticsService = exports.resolveDateRange = void 0;
const models_1 = require("../../models");
const resolveDateRange = (query) => {
    const now = new Date();
    const preset = typeof query.range === 'string' ? query.range.toLowerCase() : '30d';
    const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
    const endOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
    if (preset === 'custom' && typeof query.startDate === 'string' && typeof query.endDate === 'string') {
        const s = new Date(query.startDate);
        const e = new Date(query.endDate);
        if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime())) {
            return { startDate: s, endDate: e, preset: 'custom' };
        }
    }
    switch (preset) {
        case 'today':
            return { startDate: startOfDay(now), endDate: endOfDay(now), preset };
        case 'yesterday': {
            const y = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            return { startDate: startOfDay(y), endDate: endOfDay(y), preset };
        }
        case '7d':
            return { startDate: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), endDate: now, preset };
        case '90d':
            return { startDate: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000), endDate: now, preset };
        case 'this_month':
            return {
                startDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
                endDate: now,
                preset,
            };
        case 'previous_month': {
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
            const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
            return { startDate: start, endDate: end, preset };
        }
        case '30d':
        default:
            return { startDate: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), endDate: now, preset: '30d' };
    }
};
exports.resolveDateRange = resolveDateRange;
exports.analyticsService = {
    /**
     * Dashboard Overview computed purely via MongoDB aggregation pipelines.
     * Revenue rule: netRevenue = sum(captured non-cancelled order grandTotals) - sum(completed refunds).
     */
    async getOverview(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const now = new Date();
        const thirtyDaysAhead = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const [orderMetrics, refundMetrics, totalCustomers, newCustomers, pendingPrescriptions, lowStockCount, expiringBatchesCount,] = await Promise.all([
            models_1.OrderModel.aggregate([
                { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        grossRevenue: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $ne: ['$status', models_1.OrderStatus.CANCELLED] },
                                            { $in: ['$paymentStatus', [models_1.OrderPaymentStatus.CAPTURED, models_1.OrderPaymentStatus.PARTIALLY_REFUNDED]] },
                                        ],
                                    },
                                    '$grandTotal',
                                    0,
                                ],
                            },
                        },
                        taxCollected: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$paymentStatus', models_1.OrderPaymentStatus.CAPTURED] },
                                    '$taxTotal',
                                    0,
                                ],
                            },
                        },
                        paidOrdersCount: {
                            $sum: {
                                $cond: [{ $eq: ['$paymentStatus', models_1.OrderPaymentStatus.CAPTURED] }, 1, 0],
                            },
                        },
                        pendingOrders: {
                            $sum: {
                                $cond: [
                                    { $in: ['$status', [models_1.OrderStatus.PLACED, models_1.OrderStatus.PAYMENT_PENDING, models_1.OrderStatus.CONFIRMED, models_1.OrderStatus.PROCESSING]] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        deliveredOrders: {
                            $sum: { $cond: [{ $eq: ['$status', models_1.OrderStatus.DELIVERED] }, 1, 0] },
                        },
                        cancelledOrders: {
                            $sum: { $cond: [{ $eq: ['$status', models_1.OrderStatus.CANCELLED] }, 1, 0] },
                        },
                    },
                },
            ]),
            models_1.RefundModel.aggregate([
                { $match: { status: models_1.RefundStatus.COMPLETED, createdAt: { $gte: startDate, $lte: endDate } } },
                { $group: { _id: null, totalRefunded: { $sum: '$amount' }, refundCount: { $sum: 1 } } },
            ]),
            models_1.UserModel.countDocuments({ accountType: models_1.AccountType.CUSTOMER }),
            models_1.UserModel.countDocuments({
                accountType: models_1.AccountType.CUSTOMER,
                createdAt: { $gte: startDate, $lte: endDate },
            }),
            models_1.PrescriptionModel.countDocuments({
                status: { $in: [models_1.PrescriptionStatus.UPLOADED, models_1.PrescriptionStatus.PENDING_REVIEW, models_1.PrescriptionStatus.UNDER_REVIEW] },
            }),
            models_1.InventoryModel.countDocuments({ $expr: { $lte: ['$availableQuantity', '$lowStockThreshold'] } }),
            models_1.BatchModel.countDocuments({
                status: models_1.BatchStatus.ACTIVE,
                availableQuantity: { $gt: 0 },
                expiryDate: { $gt: now, $lte: thirtyDaysAhead },
            }),
        ]);
        const om = orderMetrics[0] ?? {
            totalOrders: 0,
            grossRevenue: 0,
            taxCollected: 0,
            paidOrdersCount: 0,
            pendingOrders: 0,
            deliveredOrders: 0,
            cancelledOrders: 0,
        };
        const rm = refundMetrics[0] ?? { totalRefunded: 0, refundCount: 0 };
        const netRevenue = Math.max(0, Math.round((om.grossRevenue - rm.totalRefunded) * 100) / 100);
        const averageOrderValue = om.paidOrdersCount > 0 ? Math.round((om.grossRevenue / om.paidOrdersCount) * 100) / 100 : 0;
        return {
            dateRange: { preset, startDate, endDate },
            revenue: {
                grossRevenue: om.grossRevenue,
                totalRefunded: rm.totalRefunded,
                netRevenue,
                taxCollected: om.taxCollected,
                averageOrderValue,
                currency: 'INR',
            },
            orders: {
                total: om.totalOrders,
                pending: om.pendingOrders,
                delivered: om.deliveredOrders,
                cancelled: om.cancelledOrders,
            },
            customers: {
                total: totalCustomers,
                newInPeriod: newCustomers,
            },
            operations: {
                pendingPrescriptions,
                lowStockProducts: lowStockCount,
                expiringBatchesNext30Days: expiringBatchesCount,
                refundCount: rm.refundCount,
            },
        };
    },
    async getRevenueSeries(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const [dailySeries, paymentMethodBreakdown] = await Promise.all([
            models_1.OrderModel.aggregate([
                {
                    $match: {
                        createdAt: { $gte: startDate, $lte: endDate },
                        status: { $ne: models_1.OrderStatus.CANCELLED },
                        paymentStatus: { $in: [models_1.OrderPaymentStatus.CAPTURED, models_1.OrderPaymentStatus.PARTIALLY_REFUNDED] },
                    },
                },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        revenue: { $sum: '$grandTotal' },
                        tax: { $sum: '$taxTotal' },
                        orders: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
            models_1.PaymentModel.aggregate([
                { $match: { createdAt: { $gte: startDate, $lte: endDate }, status: 'CAPTURED' } },
                {
                    $group: {
                        _id: '$method',
                        totalAmount: { $sum: '$amount' },
                        count: { $sum: 1 },
                    },
                },
                { $sort: { totalAmount: -1 } },
            ]),
        ]);
        return { dateRange: { preset, startDate, endDate }, dailySeries, paymentMethodBreakdown };
    },
    async getOrderAnalytics(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const byStatus = await models_1.OrderModel.aggregate([
            { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                    totalValue: { $sum: '$grandTotal' },
                },
            },
            { $sort: { count: -1 } },
        ]);
        return { dateRange: { preset, startDate, endDate }, byStatus };
    },
    async getTopProducts(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
        const [topProducts, topCategories, topBrands] = await Promise.all([
            models_1.OrderModel.aggregate([
                { $match: { createdAt: { $gte: startDate, $lte: endDate }, status: { $ne: models_1.OrderStatus.CANCELLED } } },
                { $unwind: '$items' },
                {
                    $group: {
                        _id: '$items.productId',
                        productName: { $first: '$items.productName' },
                        sku: { $first: '$items.sku' },
                        unitsSold: { $sum: '$items.quantity' },
                        revenue: { $sum: '$items.lineTotal' },
                    },
                },
                { $sort: { revenue: -1 } },
                { $limit: limit },
            ]),
            models_1.OrderModel.aggregate([
                { $match: { createdAt: { $gte: startDate, $lte: endDate }, status: { $ne: models_1.OrderStatus.CANCELLED } } },
                { $unwind: '$items' },
                { $lookup: { from: 'products', localField: 'items.productId', foreignField: '_id', as: 'product' } },
                { $unwind: '$product' },
                { $lookup: { from: 'categories', localField: 'product.categoryId', foreignField: '_id', as: 'category' } },
                { $unwind: '$category' },
                {
                    $group: {
                        _id: '$category._id',
                        categoryName: { $first: '$category.name' },
                        unitsSold: { $sum: '$items.quantity' },
                        revenue: { $sum: '$items.lineTotal' },
                    },
                },
                { $sort: { revenue: -1 } },
                { $limit: limit },
            ]),
            models_1.OrderModel.aggregate([
                { $match: { createdAt: { $gte: startDate, $lte: endDate }, status: { $ne: models_1.OrderStatus.CANCELLED } } },
                { $unwind: '$items' },
                { $lookup: { from: 'products', localField: 'items.productId', foreignField: '_id', as: 'product' } },
                { $unwind: '$product' },
                { $lookup: { from: 'brands', localField: 'product.brandId', foreignField: '_id', as: 'brand' } },
                { $unwind: '$brand' },
                {
                    $group: {
                        _id: '$brand._id',
                        brandName: { $first: '$brand.name' },
                        unitsSold: { $sum: '$items.quantity' },
                        revenue: { $sum: '$items.lineTotal' },
                    },
                },
                { $sort: { revenue: -1 } },
                { $limit: limit },
            ]),
        ]);
        return { dateRange: { preset, startDate, endDate }, topProducts, topCategories, topBrands };
    },
    async getPendingActions() {
        const [pendingPrescriptions, pendingOrders, openTickets, pendingRefunds, pendingPurchaseOrders] = await Promise.all([
            models_1.PrescriptionModel.countDocuments({
                status: { $in: [models_1.PrescriptionStatus.UPLOADED, models_1.PrescriptionStatus.PENDING_REVIEW, models_1.PrescriptionStatus.UNDER_REVIEW] },
            }),
            models_1.OrderModel.countDocuments({ status: { $in: [models_1.OrderStatus.PLACED, models_1.OrderStatus.CONFIRMED] } }),
            models_1.SupportTicketModel.countDocuments({ status: { $in: [models_1.TicketStatus.OPEN, models_1.TicketStatus.IN_PROGRESS] } }),
            models_1.RefundModel.countDocuments({ status: models_1.RefundStatus.PENDING }),
            models_1.PurchaseOrderModel.countDocuments({ status: models_1.PurchaseOrderStatus.PENDING_APPROVAL }),
        ]);
        return {
            pendingPrescriptions,
            pendingOrders,
            openSupportTickets: openTickets,
            pendingRefunds,
            pendingPurchaseOrders,
        };
    },
    async getInventoryAnalytics() {
        const now = new Date();
        const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        const [valuation, lowStock, outOfStock, expiringBatches, supplierPerformance] = await Promise.all([
            models_1.BatchModel.aggregate([
                { $match: { status: models_1.BatchStatus.ACTIVE, availableQuantity: { $gt: 0 }, expiryDate: { $gt: now } } },
                {
                    $group: {
                        _id: null,
                        totalUnits: { $sum: '$availableQuantity' },
                        totalCostValuation: { $sum: { $multiply: ['$availableQuantity', '$purchasePrice'] } },
                        activeBatches: { $sum: 1 },
                    },
                },
            ]),
            models_1.InventoryModel.countDocuments({ $expr: { $lte: ['$availableQuantity', '$lowStockThreshold'] } }),
            models_1.InventoryModel.countDocuments({ availableQuantity: 0 }),
            models_1.BatchModel.find({
                status: models_1.BatchStatus.ACTIVE,
                availableQuantity: { $gt: 0 },
                expiryDate: { $gt: now, $lte: soon },
            })
                .populate('productId', 'name sku')
                .populate('warehouseId', 'name code')
                .sort({ expiryDate: 1 })
                .limit(20)
                .lean(),
            models_1.PurchaseOrderModel.aggregate([
                {
                    $group: {
                        _id: '$supplierId',
                        totalPOs: { $sum: 1 },
                        receivedPOs: { $sum: { $cond: [{ $eq: ['$status', 'RECEIVED'] }, 1, 0] } },
                        totalSpend: { $sum: '$grandTotal' },
                    },
                },
                { $lookup: { from: 'suppliers', localField: '_id', foreignField: '_id', as: 'supplier' } },
                { $unwind: { path: '$supplier', preserveNullAndEmptyArrays: true } },
                { $sort: { totalSpend: -1 } },
                { $limit: 10 },
            ]),
        ]);
        return {
            valuation: valuation[0] ?? { totalUnits: 0, totalCostValuation: 0, activeBatches: 0 },
            lowStockCount: lowStock,
            outOfStockCount: outOfStock,
            expiringBatchesNext30Days: expiringBatches,
            supplierPerformance,
        };
    },
    async getPrescriptionAnalytics(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const byStatus = await models_1.PrescriptionModel.aggregate([
            { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
        ]);
        return { dateRange: { preset, startDate, endDate }, byStatus };
    },
    async getCustomerAnalytics(query) {
        const { startDate, endDate, preset } = (0, exports.resolveDateRange)(query);
        const [signupsByDay, topCustomers] = await Promise.all([
            models_1.UserModel.aggregate([
                { $match: { accountType: models_1.AccountType.CUSTOMER, createdAt: { $gte: startDate, $lte: endDate } } },
                {
                    $group: {
                        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
                        count: { $sum: 1 },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
            models_1.OrderModel.aggregate([
                { $match: { status: { $ne: models_1.OrderStatus.CANCELLED }, paymentStatus: models_1.OrderPaymentStatus.CAPTURED } },
                {
                    $group: {
                        _id: '$customerId',
                        orderCount: { $sum: 1 },
                        totalSpent: { $sum: '$grandTotal' },
                    },
                },
                { $sort: { totalSpent: -1 } },
                { $limit: 10 },
                { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
                { $unwind: '$user' },
                {
                    $project: {
                        customerId: '$_id',
                        fullName: '$user.fullName',
                        email: '$user.email',
                        orderCount: 1,
                        totalSpent: 1,
                    },
                },
            ]),
        ]);
        return { dateRange: { preset, startDate, endDate }, signupsByDay, topCustomers };
    },
};
