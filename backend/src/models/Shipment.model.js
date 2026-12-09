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
exports.ShipmentModel = exports.ShipmentStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var ShipmentStatus;
(function (ShipmentStatus) {
    ShipmentStatus["CREATED"] = "CREATED";
    ShipmentStatus["PICKED_UP"] = "PICKED_UP";
    ShipmentStatus["IN_TRANSIT"] = "IN_TRANSIT";
    ShipmentStatus["OUT_FOR_DELIVERY"] = "OUT_FOR_DELIVERY";
    ShipmentStatus["DELIVERED"] = "DELIVERED";
    ShipmentStatus["FAILED"] = "FAILED";
    ShipmentStatus["RETURNED"] = "RETURNED";
})(ShipmentStatus || (exports.ShipmentStatus = ShipmentStatus = {}));
const shipmentSchema = new mongoose_1.Schema({
    orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    deliveryPartnerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'DeliveryPartner' },
    carrierName: { type: String, required: true, trim: true },
    trackingNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    trackingUrl: String,
    isSimulated: { type: Boolean, default: true },
    status: {
        type: String,
        enum: Object.values(ShipmentStatus),
        default: ShipmentStatus.CREATED,
        index: true,
    },
    estimatedDeliveryAt: Date,
    deliveredAt: Date,
    assignedAgentName: String,
    assignedAgentPhone: String,
    history: [
        {
            status: { type: String, enum: Object.values(ShipmentStatus), required: true },
            location: String,
            note: String,
            timestamp: { type: Date, default: Date.now },
            updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
        },
    ],
}, { timestamps: true, collection: 'shipments' });
exports.ShipmentModel = mongoose_1.default.models.Shipment ||
    mongoose_1.default.model('Shipment', shipmentSchema);
