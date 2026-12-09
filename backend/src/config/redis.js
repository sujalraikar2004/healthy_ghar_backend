"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyRedisConnection = exports.closeRedisConnection = exports.getRedisConnection = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
const logger_1 = require("../utils/logger");
let redisClient = null;
const getRedisConnection = () => {
    if (!env_1.env.HAS_REDIS) {
        return null;
    }
    if (!redisClient) {
        redisClient = new ioredis_1.default(env_1.env.REDIS_URL, {
            maxRetriesPerRequest: null,
            enableReadyCheck: false,
        });
        redisClient.on('connect', () => logger_1.logger.info('Redis connected'));
        redisClient.on('error', (err) => logger_1.logger.warn({ err }, 'Redis error'));
    }
    return redisClient;
};
exports.getRedisConnection = getRedisConnection;
const closeRedisConnection = async () => {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
    }
};
exports.closeRedisConnection = closeRedisConnection;
const verifyRedisConnection = async () => {
    const client = (0, exports.getRedisConnection)();
    if (!client)
        return false;
    try {
        await Promise.race([
            client.ping(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Redis health check timed out')), 1500)),
        ]);
        logger_1.logger.info('Redis connection verified');
        return true;
    }
    catch (err) {
        logger_1.logger.warn({ err }, 'Redis connection verification failed');
        client.disconnect();
        redisClient = null;
        return false;
    }
};
exports.verifyRedisConnection = verifyRedisConnection;
