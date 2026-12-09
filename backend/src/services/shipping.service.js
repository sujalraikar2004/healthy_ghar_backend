"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.shippingProviderService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
exports.shippingProviderService = {
    async createShipment(params) {
        const isSimulated = !env_1.env.SHIPPING_API_KEY || env_1.env.SHIPPING_PROVIDER === 'dev_simulation';
        const trackingNumber = `MC${Date.now().toString(36).toUpperCase()}${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
        const estimatedDeliveryAt = new Date(Date.now() + (params.estimatedDays ?? 3) * 24 * 60 * 60 * 1000);
        return {
            trackingNumber,
            trackingUrl: isSimulated
                ? `/api/v1/shipments/track/${trackingNumber}`
                : `https://track.medicare.in/${trackingNumber}`,
            isSimulated,
            carrierName: params.carrierName,
            estimatedDeliveryAt,
        };
    },
};
