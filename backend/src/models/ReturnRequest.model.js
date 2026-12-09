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
exports.ReturnRequestModel = exports.ReturnStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var ReturnStatus;
(function (ReturnStatus) {
    ReturnStatus["REQUESTED"] = "REQUESTED";
    ReturnStatus["APPROVED"] = "APPROVED";
    ReturnStatus["REJECTED"] = "REJECTED";
    ReturnStatus["PICKED_UP"] = "PICKED_UP";
    ReturnStatus["RECEIVED"] = "RECEIVED";
    ReturnStatus["COMPLETED"] = "COMPLETED";
})(ReturnStatus || (exports.ReturnStatus = ReturnStatus = {}));
const returnRequestSchema = new mongoose_1.Schema({
    returnNumber: { type: String, required: true, unique: true, uppercase: true },
    orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: [
        {
            productId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Product', required: true },
            sku: { type: String, required: true },
            productName: { type: String, required: true },
            quantity: { type: Number, required: true, min: 1 },
            refundAmount: { type: Number, required: true, min: 0 },
            reason: { type: String, required: true },
        },
    ],
    totalRefundAmount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, maxlength: 500 },
    status: {
        type: String,
        enum: Object.values(ReturnStatus),
        default: ReturnStatus.REQUESTED,
        index: true,
    },
    reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: String,
    notes: String,
}, { timestamps: true, collection: 'returnRequests' });
exports.ReturnRequestModel = mongoose_1.default.models.ReturnRequest ||
    mongoose_1.default.model('ReturnRequest', returnRequestSchema);
