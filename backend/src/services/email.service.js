"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailService = void 0;
const env_1 = require("../config/env");
const mailer_1 = require("../config/mailer");
const logger_1 = require("../utils/logger");
exports.emailService = {
    async send(payload) {
        const transporter = (0, mailer_1.getMailTransporter)();
        if (!transporter) {
            // Development adapter: never log HTML body (which may contain OTP values)
            logger_1.logger.info({
                to: payload.to,
                subject: payload.subject,
                adapter: 'DEV_EMAIL_SIMULATION',
            }, 'SMTP not configured — email recorded via development adapter (not delivered over SMTP)');
            return {
                status: 'SIMULATED',
                messageId: `sim_${Date.now()}`,
            };
        }
        try {
            const info = await transporter.sendMail({
                from: `"${env_1.env.SMTP_FROM_NAME}" <${env_1.env.SMTP_FROM_EMAIL || env_1.env.SMTP_USER || env_1.env.EMAIL_USER}>`,
                to: payload.to,
                subject: payload.subject,
                html: payload.html,
                text: payload.text,
            });
            logger_1.logger.info({ to: payload.to, subject: payload.subject, messageId: info.messageId }, 'Email sent via SMTP');
            return { status: 'SENT', messageId: info.messageId };
        }
        catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'SMTP delivery failed';
            logger_1.logger.error({ err, to: payload.to, subject: payload.subject }, 'Email delivery failed');
            return { status: 'FAILED', error: errorMsg };
        }
    },
};
