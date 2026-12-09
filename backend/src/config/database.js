"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runInTransaction = exports.isDatabaseConnected = exports.disconnectDatabase = exports.connectDatabase = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./env");
const logger_1 = require("../utils/logger");
let isConnected = false;
const connectDatabase = async (uri) => {
    const mongoUri = uri ?? env_1.env.MONGODB_URI;
    if (!mongoUri) {
        logger_1.logger.warn('MONGODB_URI is not configured. Database-backed routes will return 503 until MONGODB_URI is provided.');
        return null;
    }
    if (isConnected && mongoose_1.default.connection.readyState === 1) {
        return mongoose_1.default;
    }
    mongoose_1.default.set('strictQuery', true);
    mongoose_1.default.connection.on('connected', () => {
        isConnected = true;
        logger_1.logger.info({ dbName: mongoose_1.default.connection.name }, 'MongoDB connected');
    });
    mongoose_1.default.connection.on('error', (err) => {
        logger_1.logger.error({ err }, 'MongoDB connection error');
    });
    mongoose_1.default.connection.on('disconnected', () => {
        isConnected = false;
        logger_1.logger.warn('MongoDB disconnected');
    });
    await mongoose_1.default.connect(mongoUri, {
        dbName: 'medicare',
        autoIndex: !env_1.env.IS_PROD,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 45000,
        maxPoolSize: 20,
    });
    isConnected = true;
    return mongoose_1.default;
};
exports.connectDatabase = connectDatabase;
const disconnectDatabase = async () => {
    if (mongoose_1.default.connection.readyState !== 0) {
        await mongoose_1.default.disconnect();
        isConnected = false;
    }
};
exports.disconnectDatabase = disconnectDatabase;
const isDatabaseConnected = () => mongoose_1.default.connection.readyState === 1;
exports.isDatabaseConnected = isDatabaseConnected;
/**
 * Executes a critical multi-document workflow inside a MongoDB transaction.
 * Does NOT silently fall back to non-transactional execution on failure.
 */
const runInTransaction = async (work) => {
    const session = await mongoose_1.default.startSession();
    try {
        let result;
        await session.withTransaction(async () => {
            result = await work(session);
        });
        return result;
    }
    finally {
        await session.endSession();
    }
};
exports.runInTransaction = runInTransaction;
