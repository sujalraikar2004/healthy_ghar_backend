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
exports.PurchaseOrderModel = exports.PurchaseOrderStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var PurchaseOrderStatus;
(function (PurchaseOrderStatus) {
    PurchaseOrderStatus["DRAFT"] = "DRAFT";
    PurchaseOrderStatus["PENDING_APPROVAL"] = "PENDING_APPROVAL";
    PurchaseOrderStatus["APPROVED"] = "APPROVED";
    PurchaseOrderStatus["REJECTED"] = "REJECTED";
    PurchaseOrderStatus["PARTIALLY_RECEIVED"] = "PARTIALLY_RECEIVED";
    PurchaseOrderStatus["RECEIVED"] = "RECEIVED";
    PurchaseOrderStatus["CANCELLED"] = "CANCELLED";
})(PurchaseOrderStatus || (exports.PurchaseOrderStatus = PurchaseOrderStatus = {}));
const purchaseOrderSchema = new mongoose_1.Schema({
    poNumber: { type: String, required: true, unique: true, uppercase: true },
    supplierId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Supplier', required: true, index: true },
    warehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    items: [
        {
            productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
            variantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
            sku: { type: String, required: true },
            productName: { type: String, required: true },
            orderedQuantity: { type: Number, required: true, min: 1 },
            receivedQuantity: { type: Number, default: 0, min: 0 },
            unitCost: { type: Number, required: true, min: 0 },
            taxRatePercent: { type: Number, default: 12, min: 0 },
            lineTotal: { type: Number, required: true, min: 0 },
        },
    ],
    subtotal: { type: Number, required: true, min: 0 },
    taxTotal: { type: Number, required: true, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    status: {
        type: String,
        enum: Object.values(PurchaseOrderStatus),
        default: PurchaseOrderStatus.DRAFT,
        index: true,
    },
    expectedDeliveryDate: Date,
    notes: { type: String, maxlength: 1000 },
    rejectionReason: { type: String, maxlength: 500 },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    approvedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    rejectedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    rejectedAt: Date,
}, { timestamps: true, collection: 'purchaseOrders' });
exports.PurchaseOrderModel = mongoose_1.default.models.PurchaseOrder ||
    mongoose_1.default.model('PurchaseOrder', purchaseOrderSchema);
