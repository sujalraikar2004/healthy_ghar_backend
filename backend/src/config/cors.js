"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.corsOptions = void 0;
const env_1 = require("./env");
exports.corsOptions = {
    origin: (origin, callback) => {
        // Allow non-browser / same-origin requests without Origin header (e.g., server-to-server, curl, tests)
        if (!origin) {
            return callback(null, true);
        }
        if (env_1.env.CORS_ORIGIN_LIST.includes(origin)) {
            return callback(null, true);
        }
        // Local Vite/preview ports are useful during development even when a
        // stale .env file only lists port 3000. Never enable this shortcut in
        // production.
        if (!env_1.env.IS_PROD && /^https?:\/\/(localhost|127\.0\.0\.1):(3000|3001|4173|5173)$/.test(origin)) {
            return callback(null, true);
        }
        // Allow AI Studio Cloud Run preview origins that match APP_URL host
        try {
            const appHost = new URL(env_1.env.APP_URL).host;
            const reqHost = new URL(origin).host;
            if (appHost && reqHost === appHost) {
                return callback(null, true);
            }
        }
        catch {
            // ignore invalid URL
        }
        return callback(new Error(`Origin ${origin} is not allowed by CORS policy`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-CSRF-Token',
        'X-Guest-Token',
        'X-Requested-With',
        'Idempotency-Key',
    ],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 600,
};
