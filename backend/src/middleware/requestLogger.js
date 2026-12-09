"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLogger = exports.attachRequestId = void 0;
const crypto_1 = __importDefault(require("crypto"));
const pino_http_1 = __importDefault(require("pino-http"));
const logger_1 = require("../utils/logger");
const attachRequestId = (req, res, next) => {
    const existing = req.headers['x-request-id'];
    const requestId = typeof existing === 'string' && existing.length <= 64 ? existing : crypto_1.default.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
};
exports.attachRequestId = attachRequestId;
exports.requestLogger = (0, pino_http_1.default)({
    logger: logger_1.logger,
    genReqId: (req) => req.requestId ?? crypto_1.default.randomUUID(),
    customLogLevel: (_req, res, err) => {
        if (res.statusCode >= 500 || err)
            return 'error';
        if (res.statusCode >= 400)
            return 'warn';
        return 'info';
    },
});
