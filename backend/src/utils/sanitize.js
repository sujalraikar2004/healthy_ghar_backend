"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slugify = exports.stripNoSqlOperators = exports.escapeRegex = void 0;
/**
 * Escapes user-provided regex characters to prevent ReDoS and regex injection.
 */
const escapeRegex = (input) => {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
exports.escapeRegex = escapeRegex;
/**
 * Recursively strips MongoDB operator keys ($-prefixed or containing dots) from untrusted objects.
 */
const stripNoSqlOperators = (value) => {
    if (Array.isArray(value)) {
        return value.map((item) => (0, exports.stripNoSqlOperators)(item));
    }
    if (value !== null && typeof value === 'object') {
        const clean = {};
        for (const [key, val] of Object.entries(value)) {
            if (key.startsWith('$') || key.includes('.')) {
                continue;
            }
            clean[key] = (0, exports.stripNoSqlOperators)(val);
        }
        return clean;
    }
    return value;
};
exports.stripNoSqlOperators = stripNoSqlOperators;
const slugify = (text) => {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
};
exports.slugify = slugify;
