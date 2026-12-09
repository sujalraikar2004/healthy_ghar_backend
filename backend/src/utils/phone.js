"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEmailIdentifier = exports.normalizeEmail = exports.normalizePhone = void 0;
/**
 * Normalizes Indian and international phone numbers to E.164 format (+91XXXXXXXXXX for 10-digit Indian numbers).
 */
const normalizePhone = (raw) => {
    const cleaned = raw.replace(/[\s\-().]/g, '');
    if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
        return cleaned;
    }
    if (/^91[6-9]\d{9}$/.test(cleaned)) {
        return `+${cleaned}`;
    }
    if (/^0?[6-9]\d{9}$/.test(cleaned)) {
        const digits = cleaned.startsWith('0') ? cleaned.slice(1) : cleaned;
        return `+91${digits}`;
    }
    throw new Error('Invalid phone number format. Provide a valid 10-digit Indian mobile number or E.164 international format.');
};
exports.normalizePhone = normalizePhone;
const normalizeEmail = (raw) => {
    return raw.trim().toLowerCase();
};
exports.normalizeEmail = normalizeEmail;
const isEmailIdentifier = (identifier) => {
    return identifier.includes('@');
};
exports.isEmailIdentifier = isEmailIdentifier;
