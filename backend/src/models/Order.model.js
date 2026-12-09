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
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderModel = exports.OrderPaymentStatus = exports.PaymentMethod = exports.OrderStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["PLACED"] = "PLACED";
    OrderStatus["PAYMENT_PENDING"] = "PAYMENT_PENDING";
    OrderStatus["CONFIRMED"] = "CONFIRMED";
    OrderStatus["PROCESSING"] = "PROCESSING";
    OrderStatus["PACKED"] = "PACKED";
    OrderStatus["SHIPPED"] = "SHIPPED";
    OrderStatus["OUT_FOR_DELIVERY"] = "OUT_FOR_DELIVERY";
    OrderStatus["DELIVERED"] = "DELIVERED";
    OrderStatus["CANCELLED"] = "CANCELLED";
    OrderStatus["RETURN_REQUESTED"] = "RETURN_REQUESTED";
    OrderStatus["RETURNED"] = "RETURNED";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
var PaymentMethod;
(function (PaymentMethod) {
    PaymentMethod["UPI"] = "UPI";
    PaymentMethod["CARD"] = "CARD";
    PaymentMethod["NET_BANKING"] = "NET_BANKING";
    PaymentMethod["WALLET"] = "WALLET";
    PaymentMethod["COD"] = "COD";
    PaymentMethod["RAZORPAY"] = "RAZORPAY";
})(PaymentMethod || (exports.PaymentMethod = PaymentMethod = {}));
var OrderPaymentStatus;
(function (OrderPaymentStatus) {
    OrderPaymentStatus["PENDING"] = "PENDING";
    OrderPaymentStatus["AUTHORIZED"] = "AUTHORIZED";
    OrderPaymentStatus["CAPTURED"] = "CAPTURED";
    OrderPaymentStatus["FAILED"] = "FAILED";
    OrderPaymentStatus["REFUND_PENDING"] = "REFUND_PENDING";
    OrderPaymentStatus["PARTIALLY_REFUNDED"] = "PARTIALLY_REFUNDED";
    OrderPaymentStatus["REFUNDED"] = "REFUNDED";
})(OrderPaymentStatus || (exports.OrderPaymentStatus = OrderPaymentStatus = {}));
const orderSchema = new mongoose_1.Schema({
    orderNumber: { type: String, required: true, unique: true, uppercase: true },
    idempotencyKey: { type: String, required: true, unique: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
        {
            productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
            variantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
            productName: { type: String, required: true },
            sku: { type: String, required: true },
            imageUrl: String,
            requiresPrescription: { type: Boolean, default: false },
            unitMrp: { type: Number, required: true, min: 0 },
            unitPrice: { type: Number, required: true, min: 0 },
            quantity: { type: Number, required: true, min: 1 },
            taxRatePercent: { type: Number, required: true, min: 0 },
            lineSubtotal: { type: Number, required: true, min: 0 },
            lineDiscount: { type: Number, default: 0, min: 0 },
            lineTax: { type: Number, required: true, min: 0 },
            lineTotal: { type: Number, required: true, min: 0 },
            allocations: [
                {
                    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Batch', required: true },
                    warehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
                    batchNumber: { type: String, required: true },
                    quantity: { type: Number, required: true, min: 1 },
                    expiryDate: { type: Date, required: true },
                },
            ],
        },
    ],
    deliveryAddress: {
        recipientName: { type: String, required: true },
        phone: { type: String, required: true },
        alternatePhone: String,
        line1: { type: String, required: true },
        line2: String,
        landmark: String,
        city: { type: String, required: true },
        state: { type: String, required: true },
        pincode: { type: String, required: true },
        country: { type: String, default: 'India' },
        location: {
            latitude: Number,
            longitude: Number,
            accuracy: Number,
        },
    },
    subtotal: { type: Number, required: true, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    taxTotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    couponId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Coupon' },
    couponCode: { type: String, uppercase: true },
    requiresPrescription: { type: Boolean, default: false },
    prescriptionId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Prescription' },
    prescriptionApproved: { type: Boolean, default: false },
    paymentMethod: { type: String, enum: Object.values(PaymentMethod), required: true },
    paymentStatus: {
        type: String,
        enum: Object.values(OrderPaymentStatus),
        default: OrderPaymentStatus.PENDING,
        index: true,
    },
    status: {
        type: String,
        enum: Object.values(OrderStatus),
        default: OrderStatus.PLACED,
        index: true,
    },
    inventoryState: {
        type: String,
        enum: ['NONE', 'RESERVED', 'DEDUCTED', 'RESTORED'],
        default: 'NONE',
    },
    cancellationReason: { type: String, maxlength: 500 },
    cancelledAt: Date,
    cancelledBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    deliveredAt: Date,
    notes: { type: String, maxlength: 1000 },
}, { timestamps: true, collection: 'orders' });
orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
exports.OrderModel = mongoose_1.default.models.Order ||
    mongoose_1.default.model('Order', orderSchema);
