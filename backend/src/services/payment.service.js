"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentProviderService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const AppError_1 = require("../utils/AppError");
exports.paymentProviderService = {
    async createOrder(input) {
        const amountPaise = Math.round(input.amountInr * 100);
        if (!env_1.env.HAS_RAZORPAY) {
            if (env_1.env.IS_PROD) {
                throw AppError_1.AppError.serviceUnavailable('Razorpay credentials are not configured in production', 'PAYMENT_PROVIDER_UNCONFIGURED');
            }
            return {
                provider: 'DEV_SIMULATED_RAZORPAY',
                isSimulated: true,
                providerOrderId: `sim_order_${crypto_1.default.randomBytes(8).toString('hex')}`,
                amountPaise,
                currency: input.currency || 'INR',
                keyId: 'rzp_test_dev_simulation_only',
                warning: 'Development simulation adapter active — no real Razorpay charge is created.',
            };
        }
        const auth = Buffer.from(`${env_1.env.RAZORPAY_KEY_ID}:${env_1.env.RAZORPAY_KEY_SECRET}`).toString('base64');
        const response = await fetch('https://api.razorpay.com/v1/orders', {
            method: 'POST',
            headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                amount: amountPaise,
                currency: input.currency || 'INR',
                receipt: input.receipt,
                notes: input.notes ?? {},
            }),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw AppError_1.AppError.serviceUnavailable(`Payment gateway rejected order creation: ${errorText}`, 'RAZORPAY_ORDER_FAILED');
        }
        const data = (await response.json());
        return {
            provider: 'RAZORPAY',
            isSimulated: false,
            providerOrderId: data.id,
            amountPaise: data.amount,
            currency: data.currency,
            keyId: env_1.env.RAZORPAY_KEY_ID,
        };
    },
    verifyCheckoutSignature(params) {
        const secret = params.isSimulated
            ? env_1.env.RAZORPAY_KEY_SECRET || 'dev_simulation_secret'
            : env_1.env.RAZORPAY_KEY_SECRET;
        if (!secret)
            return false;
        const expected = crypto_1.default
            .createHmac('sha256', secret)
            .update(`${params.providerOrderId}|${params.providerPaymentId}`)
            .digest('hex');
        const a = Buffer.from(params.signature);
        const b = Buffer.from(expected);
        if (a.length !== b.length)
            return false;
        return crypto_1.default.timingSafeEqual(a, b);
    },
    verifyWebhookSignature(rawBody, signatureHeader) {
        const secret = env_1.env.RAZORPAY_WEBHOOK_SECRET || (!env_1.env.IS_PROD ? 'dev_webhook_secret' : '');
        if (!secret || !signatureHeader)
            return false;
        const expected = crypto_1.default.createHmac('sha256', secret).update(rawBody).digest('hex');
        const a = Buffer.from(signatureHeader);
        const b = Buffer.from(expected);
        if (a.length !== b.length)
            return false;
        return crypto_1.default.timingSafeEqual(a, b);
    },
    async createRefund(params) {
        if (params.isSimulated || !env_1.env.HAS_RAZORPAY) {
            return {
                providerRefundId: `sim_rfnd_${crypto_1.default.randomBytes(8).toString('hex')}`,
                isSimulated: true,
                status: 'COMPLETED',
            };
        }
        const auth = Buffer.from(`${env_1.env.RAZORPAY_KEY_ID}:${env_1.env.RAZORPAY_KEY_SECRET}`).toString('base64');
        const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(params.providerPaymentId)}/refund`, {
            method: 'POST',
            headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                amount: Math.round(params.amountInr * 100),
            }),
        });
        if (!response.ok) {
            const errorText = await response.text();
            throw AppError_1.AppError.serviceUnavailable(`Payment provider refund failed: ${errorText}`, 'RAZORPAY_REFUND_FAILED');
        }
        const data = (await response.json());
        return {
            providerRefundId: data.id,
            isSimulated: false,
            status: 'PROCESSING',
        };
    },
};
