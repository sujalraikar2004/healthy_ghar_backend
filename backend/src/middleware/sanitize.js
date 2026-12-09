"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeRequest = void 0;
const sanitize_1 = require("../utils/sanitize");
const sanitizeRequest = (req, _res, next) => {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        req.body = (0, sanitize_1.stripNoSqlOperators)(req.body);
    }
    if (req.query && typeof req.query === 'object') {
        const cleanQuery = (0, sanitize_1.stripNoSqlOperators)(req.query);
        for (const key of Object.keys(req.query)) {
            if (key.startsWith('$') || key.includes('.')) {
                delete req.query[key];
            }
        }
        Object.assign(req.query, cleanQuery);
    }
    next();
};
exports.sanitizeRequest = sanitizeRequest;
