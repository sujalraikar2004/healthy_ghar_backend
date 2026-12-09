"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getQueues = exports.runExpiryAlertScan = exports.enqueueEmailJob = exports.initializeQueues = void 0;
const bullmq_1 = require("bullmq");
const env_1 = require("../config/env");
const logger_1 = require("../utils/logger");
const email_service_1 = require("../services/email.service");
const models_1 = require("../models");
let emailQueue = null;
let expiryQueue = null;
const initializeQueues = () => {
    if (!env_1.env.HAS_REDIS) {
        logger_1.logger.info('REDIS_URL not configured — BullMQ workers disabled; jobs execute via safe inline fallback.');
        return;
    }
    const connection = { url: env_1.env.REDIS_URL };
    emailQueue = new bullmq_1.Queue('medicare-email', { connection });
    expiryQueue = new bullmq_1.Queue('medicare-expiry-alerts', { connection });
    new bullmq_1.Worker('medicare-email', async (job) => {
        await email_service_1.emailService.send(job.data);
    }, { connection, concurrency: 5 });
    new bullmq_1.Worker('medicare-expiry-alerts', async () => {
        await (0, exports.runExpiryAlertScan)();
    }, { connection, concurrency: 1 });
    logger_1.logger.info('BullMQ background queues and workers initialized');
};
exports.initializeQueues = initializeQueues;
const enqueueEmailJob = async (payload) => {
    if (emailQueue) {
        await emailQueue.add('send-email', payload, {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
        });
        return { queued: true };
    }
    await email_service_1.emailService.send(payload);
    return { queued: false };
};
exports.enqueueEmailJob = enqueueEmailJob;
const runExpiryAlertScan = async (daysAhead = 30) => {
    const now = new Date();
    const threshold = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
    // Mark already expired active batches as EXPIRED so they can never be allocated
    const expiredResult = await models_1.BatchModel.updateMany({
        status: models_1.BatchStatus.ACTIVE,
        expiryDate: { $lte: now },
    }, { $set: { status: models_1.BatchStatus.EXPIRED } });
    const expiringSoonCount = await models_1.BatchModel.countDocuments({
        status: models_1.BatchStatus.ACTIVE,
        availableQuantity: { $gt: 0 },
        expiryDate: { $gt: now, $lte: threshold },
    });
    logger_1.logger.info({ expiredMarked: expiredResult.modifiedCount, expiringSoonCount, daysAhead }, 'Batch expiry alert scan completed');
    return {
        expiredMarked: expiredResult.modifiedCount,
        expiringSoonCount,
    };
};
exports.runExpiryAlertScan = runExpiryAlertScan;
const getQueues = () => ({ emailQueue, expiryQueue });
exports.getQueues = getQueues;
