"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.whatsappOtpService = void 0;
const env_1 = require("../config/env");
const AppError_1 = require("../utils/AppError");
const logger_1 = require("../utils/logger");
/** Sends a 6-digit OTP using Fast2SMS' WhatsApp template endpoint. */
exports.whatsappOtpService = {
    async send(phoneNumber, otp) {
        if (!env_1.env.HAS_FAST2SMS) {
            if (env_1.env.IS_PROD) {
                throw AppError_1.AppError.serviceUnavailable('Fast2SMS credentials are not configured in production', 'OTP_PROVIDER_UNCONFIGURED');
            }
            logger_1.logger.info({ phoneNumber: '[redacted]', adapter: 'DEV_OTP_SIMULATION' }, 'WhatsApp OTP simulated');
            return { status: 'SIMULATED' };
        }
        try {
            const params = new URLSearchParams({
                authorization: env_1.env.FAST2SMS_API_KEY,
                message_id: env_1.env.FAST2SMS_WHATSAPP_MESSAGE_ID,
                phone_number_id: env_1.env.FAST2SMS_WHATSAPP_PHONE_NUMBER_ID,
                numbers: phoneNumber.replace(/^\+/, ''),
                variables_values: otp,
            });
            const response = await fetch(`https://www.fast2sms.com/dev/whatsapp?${params.toString()}`, {
                method: 'GET',
                headers: { Accept: 'application/json' },
            });
            const data = (await response.json());
            if (!response.ok || data.return !== true) {
                throw new Error(data.message || `Fast2SMS HTTP ${response.status}`);
            }
            logger_1.logger.info({ phoneNumber: '[redacted]' }, 'WhatsApp OTP sent via Fast2SMS');
            return { status: 'SENT', providerResponse: data };
        }
        catch (err) {
            logger_1.logger.error({ err }, 'Fast2SMS WhatsApp OTP delivery failed');
            throw AppError_1.AppError.serviceUnavailable('Failed to send WhatsApp OTP', 'OTP_DELIVERY_FAILED');
        }
    },
};
