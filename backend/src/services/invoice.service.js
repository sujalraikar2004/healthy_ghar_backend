"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.invoiceService = void 0;
const models_1 = require("../models");
exports.invoiceService = {
    async generateForOrder(order, session) {
        const existing = await models_1.InvoiceModel.findOne({ orderId: order._id }).session(session ?? null);
        if (existing) {
            return existing;
        }
        const [settings, customer] = await Promise.all([
            models_1.SystemSettingModel.find({
                key: { $in: ['store.legalName', 'store.gstNumber', 'store.drugLicenseNumber', 'store.address', 'contact.email', 'contact.phone'] },
            })
                .session(session ?? null)
                .lean(),
            models_1.UserModel.findById(order.customerId).select('email fullName').session(session ?? null).lean(),
        ]);
        const settingMap = new Map(settings.map((s) => [s.key, String(s.value ?? '')]));
        const invoiceNumber = `INV-${new Date().getFullYear()}-${order.orderNumber.replace(/^ORD-/, '')}`;
        const addr = order.deliveryAddress;
        const formattedBuyerAddress = [addr.line1, addr.line2, addr.landmark, addr.city, addr.state, addr.pincode, addr.country]
            .filter(Boolean)
            .join(', ');
        const [created] = await models_1.InvoiceModel.create([
            {
                invoiceNumber,
                orderId: order._id,
                customerId: order.customerId,
                sellerSnapshot: {
                    legalName: settingMap.get('store.legalName') || 'MediCare Healthcare Pvt. Ltd.',
                    gstNumber: settingMap.get('store.gstNumber') || '27AABCM1234F1Z5',
                    drugLicenseNumber: settingMap.get('store.drugLicenseNumber') || 'MH-MZ4-2026-001234',
                    address: settingMap.get('store.address') || 'Mumbai, Maharashtra, India',
                    email: settingMap.get('contact.email') || 'support@medicare.in',
                    phone: settingMap.get('contact.phone') || '+91 1800-102-6334',
                },
                buyerSnapshot: {
                    name: addr.recipientName || customer?.fullName || 'Customer',
                    email: customer?.email,
                    phone: addr.phone,
                    address: formattedBuyerAddress,
                },
                items: order.items.map((item) => ({
                    productName: item.productName,
                    sku: item.sku,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                    discount: item.lineDiscount,
                    taxRatePercent: item.taxRatePercent,
                    taxAmount: item.lineTax,
                    total: item.lineTotal,
                })),
                subtotal: order.subtotal,
                discountTotal: order.discountTotal,
                taxTotal: order.taxTotal,
                deliveryFee: order.deliveryFee,
                grandTotal: order.grandTotal,
                currency: order.currency,
                issuedAt: new Date(),
            },
        ], { session });
        return created;
    },
};
