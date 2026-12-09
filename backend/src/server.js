"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
const env_1 = require("./config/env");
const database_1 = require("./config/database");
const mailer_1 = require("./config/mailer");
const queue_1 = require("./jobs/queue");
const redis_1 = require("./config/redis");
const rbac_service_1 = require("./modules/rbac/rbac.service");
const logger_1 = require("./utils/logger");
const startStandaloneServer = async () => {
    // Keep the HTTP service alive when MongoDB is temporarily unavailable so
    // clients receive a structured DB_UNAVAILABLE response instead of a
    // browser-level "Network error". Database-backed routes are guarded by
    // requireDatabase and will become available once the connection recovers.
    const db = await (0, database_1.connectDatabase)().catch((err) => {
        logger_1.logger.error({ err }, 'MongoDB unavailable; starting API in degraded mode');
        return null;
    });
    if (db) {
        await rbac_service_1.rbacService.ensureDefaultRolesAndPermissions();
    }
    await (0, mailer_1.verifyMailTransport)();
    await (0, redis_1.verifyRedisConnection)();
    (0, queue_1.initializeQueues)();
    const app = (0, app_1.createBackendApp)({ mountApiNotFound: true });
    const server = app.listen(env_1.env.PORT, '0.0.0.0', () => {
        logger_1.logger.info({ port: env_1.env.PORT, apiPrefix: env_1.env.API_PREFIX, docs: `http://localhost:${env_1.env.PORT}${env_1.env.API_PREFIX}/docs` }, 'MediCare standalone backend listening');
    });
    const shutdown = async (signal) => {
        logger_1.logger.info({ signal }, 'Shutting down MediCare backend gracefully');
        server.close(async () => {
            await (0, database_1.disconnectDatabase)();
            await (0, redis_1.closeRedisConnection)();
            process.exit(0);
        });
    };
    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
};
void startStandaloneServer();
