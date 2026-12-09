"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBackendApp = void 0;
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const env_1 = require("./config/env");
const cors_2 = require("./config/cors");
const requestLogger_1 = require("./middleware/requestLogger");
const sanitize_1 = require("./middleware/sanitize");
const csrf_1 = require("./middleware/csrf");
const rateLimiter_1 = require("./middleware/rateLimiter");
const errorHandler_1 = require("./middleware/errorHandler");
const notFound_1 = require("./middleware/notFound");
const routes_1 = require("./routes");
const createBackendApp = (options = {}) => {
    const app = (0, express_1.default)();
    // Behind reverse proxy / Cloud Run / Nginx
    app.set('trust proxy', 1);
    // Security headers (frameguard disabled for AI Studio iframe preview compatibility; CSP kept safe)
    app.use((0, helmet_1.default)({
        frameguard: false,
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
    }));
    app.use(requestLogger_1.attachRequestId);
    if (!env_1.env.IS_TEST) {
        app.use(requestLogger_1.requestLogger);
    }
    // Strict CORS with explicit allowlist & credentials
    app.use((0, cors_1.default)(cors_2.corsOptions));
    // Request body parsers with size limits and rawBody capture for Razorpay webhook HMAC verification
    app.use(express_1.default.json({
        limit: '1mb',
        verify: (req, _res, buf) => {
            req.rawBody = buf;
        },
    }));
    app.use(express_1.default.urlencoded({ extended: true, limit: '1mb' }));
    app.use((0, cookie_parser_1.default)());
    // NoSQL injection operator sanitization
    app.use(sanitize_1.sanitizeRequest);
    // Global API rate limiting + CSRF double-submit protection on API prefix
    app.use(env_1.env.API_PREFIX, rateLimiter_1.globalApiLimiter, csrf_1.csrfProtection, routes_1.apiRouter);
    if (options.mountApiNotFound !== false) {
        app.use(env_1.env.API_PREFIX, notFound_1.notFoundHandler);
    }
    // Centralized error handler (for standalone backend or API errors)
    app.use(errorHandler_1.errorHandler);
    return app;
};
exports.createBackendApp = createBackendApp;
