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
exports.BatchModel = exports.BatchStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var BatchStatus;
(function (BatchStatus) {
    BatchStatus["ACTIVE"] = "ACTIVE";
    BatchStatus["EXPIRED"] = "EXPIRED";
    BatchStatus["QUARANTINED"] = "QUARANTINED";
    BatchStatus["DEPLETED"] = "DEPLETED";
})(BatchStatus || (exports.BatchStatus = BatchStatus = {}));
const batchSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
    warehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    quantityReceived: { type: Number, required: true, min: 1 },
    availableQuantity: { type: Number, required: true, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    damagedQuantity: { type: Number, default: 0, min: 0 },
    manufacturingDate: { type: Date, required: true },
    expiryDate: { type: Date, required: true, index: true },
    purchasePrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, min: 0 },
    supplierId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Supplier' },
    goodsReceiptId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'GoodsReceipt' },
    status: {
        type: String,
        enum: Object.values(BatchStatus),
        default: BatchStatus.ACTIVE,
        index: true,
    },
}, { timestamps: true, collection: 'batches' });
batchSchema.index({ productId: 1, warehouseId: 1, batchNumber: 1 }, { unique: true });
batchSchema.index({ productId: 1, status: 1, availableQuantity: 1, expiryDate: 1 }); // FEFO index
exports.BatchModel = mongoose_1.default.models.Batch ||
    mongoose_1.default.model('Batch', batchSchema);
