"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyMailTransport = exports.getMailTransporter = void 0;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("./env");
const logger_1 = require("../utils/logger");
let transporter = null;
const getMailTransporter = () => {
    if (!env_1.env.HAS_SMTP) {
        return null;
    }
    if (!transporter) {
        transporter = nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST,
            port: env_1.env.SMTP_PORT,
            secure: env_1.env.SMTP_SECURE,
            auth: {
                user: env_1.env.SMTP_USER || env_1.env.EMAIL_USER,
                pass: env_1.env.SMTP_PASS || env_1.env.EMAIL_PASSWORD,
            },
        });
    }
    return transporter;
};
exports.getMailTransporter = getMailTransporter;
const verifyMailTransport = async () => {
    if (!env_1.env.HAS_SMTP) {
        return {
            configured: false,
            verified: false,
            message: 'SMTP credentials not configured; email delivery will use development queue adapter.',
        };
    }
    try {
        const client = (0, exports.getMailTransporter)();
        if (!client) {
            return { configured: false, verified: false, message: 'Transporter unavailable' };
        }
        await client.verify();
        logger_1.logger.info({ host: env_1.env.SMTP_HOST, port: env_1.env.SMTP_PORT }, 'SMTP mail transporter verified');
        return { configured: true, verified: true, message: 'SMTP transport verified' };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown SMTP verification error';
        logger_1.logger.warn({ err }, 'SMTP transport verification failed — check SMTP_HOST/PORT/USER/PASS');
        return { configured: true, verified: false, message };
    }
};
exports.verifyMailTransport = verifyMailTransport;
