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
exports.StockTransferModel = exports.StockTransferStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var StockTransferStatus;
(function (StockTransferStatus) {
    StockTransferStatus["PENDING"] = "PENDING";
    StockTransferStatus["IN_TRANSIT"] = "IN_TRANSIT";
    StockTransferStatus["COMPLETED"] = "COMPLETED";
    StockTransferStatus["CANCELLED"] = "CANCELLED";
})(StockTransferStatus || (exports.StockTransferStatus = StockTransferStatus = {}));
const stockTransferSchema = new mongoose_1.Schema({
    transferNumber: { type: String, required: true, unique: true, uppercase: true },
    fromWarehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    toWarehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    items: [
        {
            productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
            variantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
            sourceBatchId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Batch', required: true },
            batchNumber: { type: String, required: true },
            quantity: { type: Number, required: true, min: 1 },
        },
    ],
    status: {
        type: String,
        enum: Object.values(StockTransferStatus),
        default: StockTransferStatus.PENDING,
        index: true,
    },
    notes: { type: String, maxlength: 1000 },
    initiatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true },
    completedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    completedAt: { type: Date },
}, { timestamps: true, collection: 'stockTransfers' });
exports.StockTransferModel = mongoose_1.default.models.StockTransfer ||
    mongoose_1.default.model('StockTransfer', stockTransferSchema);
