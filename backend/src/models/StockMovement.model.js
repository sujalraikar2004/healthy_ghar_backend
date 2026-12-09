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
exports.StockMovementModel = exports.StockMovementType = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var StockMovementType;
(function (StockMovementType) {
    StockMovementType["GOODS_RECEIPT"] = "GOODS_RECEIPT";
    StockMovementType["RESERVATION"] = "RESERVATION";
    StockMovementType["RESERVATION_RELEASE"] = "RESERVATION_RELEASE";
    StockMovementType["ORDER_DEDUCTION"] = "ORDER_DEDUCTION";
    StockMovementType["ORDER_CANCELLATION_RESTORE"] = "ORDER_CANCELLATION_RESTORE";
    StockMovementType["RETURN_RESTORE"] = "RETURN_RESTORE";
    StockMovementType["ADJUSTMENT_IN"] = "ADJUSTMENT_IN";
    StockMovementType["ADJUSTMENT_OUT"] = "ADJUSTMENT_OUT";
    StockMovementType["TRANSFER_OUT"] = "TRANSFER_OUT";
    StockMovementType["TRANSFER_IN"] = "TRANSFER_IN";
    StockMovementType["EXPIRY_WRITEOFF"] = "EXPIRY_WRITEOFF";
    StockMovementType["DAMAGE_WRITEOFF"] = "DAMAGE_WRITEOFF";
})(StockMovementType || (exports.StockMovementType = StockMovementType = {}));
const stockMovementSchema = new mongoose_1.Schema({
    productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
    warehouseId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    batchId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Batch', index: true },
    type: { type: String, enum: Object.values(StockMovementType), required: true, index: true },
    quantityDelta: { type: Number, required: true },
    previousAvailable: { type: Number, required: true },
    newAvailable: { type: Number, required: true },
    referenceType: { type: String, trim: true },
    referenceId: { type: mongoose_1.Schema.Types.ObjectId },
    reason: { type: String, maxlength: 500 },
    performedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: { createdAt: true, updatedAt: false }, collection: 'stockMovements' });
stockMovementSchema.index({ createdAt: -1 });
exports.StockMovementModel = mongoose_1.default.models.StockMovement ||
    mongoose_1.default.model('StockMovement', stockMovementSchema);
