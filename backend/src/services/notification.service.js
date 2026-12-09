"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notificationService = void 0;
const models_1 = require("../models");
const email_service_1 = require("./email.service");
const emailTemplates_1 = require("./emailTemplates");
const logger_1 = require("../utils/logger");
exports.notificationService = {
    async notifyUser(params) {
        try {
            await models_1.NotificationModel.create({
                userId: params.userId,
                channel: models_1.NotificationChannel.IN_APP,
                eventType: params.eventType,
                title: params.title,
                body: params.body,
                data: params.data,
                deliveryStatus: models_1.NotificationDeliveryStatus.SENT,
                sentAt: new Date(),
            });
            if (params.sendEmail) {
                const user = await models_1.UserModel.findById(params.userId).select('email fullName').lean();
                if (!user)
                    return;
                const emailNotif = await models_1.NotificationModel.create({
                    userId: params.userId,
                    channel: models_1.NotificationChannel.EMAIL,
                    eventType: params.eventType,
                    title: params.title,
                    body: params.body,
                    data: params.data,
                    deliveryStatus: models_1.NotificationDeliveryStatus.QUEUED,
                });
                const template = emailTemplates_1.emailTemplates.genericNotification({
                    fullName: user.fullName,
                    title: params.title,
                    message: params.body,
                });
                const result = await email_service_1.emailService.send({
                    to: user.email,
                    subject: params.emailSubject ?? template.subject,
                    html: params.emailHtml ?? template.html,
                });
                emailNotif.attempts += 1;
                if (result.status === 'SENT') {
                    emailNotif.deliveryStatus = models_1.NotificationDeliveryStatus.SENT;
                    emailNotif.sentAt = new Date();
                }
                else if (result.status === 'SIMULATED') {
                    emailNotif.deliveryStatus = models_1.NotificationDeliveryStatus.SIMULATED;
                    emailNotif.sentAt = new Date();
                }
                else {
                    emailNotif.deliveryStatus = models_1.NotificationDeliveryStatus.FAILED;
                    emailNotif.errorMessage = result.error;
                }
                await emailNotif.save();
            }
        }
        catch (err) {
            // A failed non-critical notification must never invalidate an already successful order/action
            logger_1.logger.error({ err, eventType: params.eventType }, 'Non-critical notification dispatch failed');
        }
    },
};
