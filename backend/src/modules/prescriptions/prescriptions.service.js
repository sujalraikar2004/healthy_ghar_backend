"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.prescriptionService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const models_1 = require("../../models");
const AppError_1 = require("../../utils/AppError");
const storage_service_1 = require("../../services/storage.service");
const notification_service_1 = require("../../services/notification.service");
const audit_service_1 = require("../../services/audit.service");
const pagination_1 = require("../../utils/pagination");
exports.prescriptionService = {
    /**
     * Customer prescription upload — ALWAYS stored privately and set to PENDING_REVIEW.
     * Never automatically approved.
     */
    async uploadPrescription(customerId, files, metadata) {
        if (!files || files.length === 0) {
            throw AppError_1.AppError.badRequest('At least one prescription document (JPG, PNG, WEBP, or PDF) is required', 'FILE_REQUIRED');
        }
        const storedDocs = [];
        for (const file of files) {
            const saved = await storage_service_1.storageService.uploadPrivateObject({
                folder: 'prescriptions',
                buffer: file.buffer,
                originalName: file.originalname,
                mimeType: file.mimetype,
            });
            storedDocs.push({
                storageKey: saved.storageKey,
                originalName: saved.originalName,
                mimeType: saved.mimeType,
                sizeBytes: saved.sizeBytes,
                uploadedAt: new Date(),
            });
        }
        const prescriptionCode = `RX-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
        const prescription = await models_1.PrescriptionModel.create({
            prescriptionCode,
            customerId,
            orderId: metadata.orderId,
            documents: storedDocs,
            patientName: metadata.patientName,
            doctorName: metadata.doctorName,
            doctorRegistrationNumber: metadata.doctorRegistrationNumber,
            notes: metadata.notes,
            status: models_1.PrescriptionStatus.PENDING_REVIEW, // Never auto-approve
        });
        void notification_service_1.notificationService.notifyUser({
            userId: customerId,
            eventType: 'PRESCRIPTION_RECEIVED',
            title: `Prescription ${prescriptionCode} Received`,
            body: 'Your prescription has been uploaded securely and queued for pharmacist review.',
            sendEmail: true,
        });
        return prescription;
    },
    async submitClarification(customerId, prescriptionId, files, notes) {
        const prescription = await models_1.PrescriptionModel.findOne({ _id: prescriptionId, customerId });
        if (!prescription)
            throw AppError_1.AppError.notFound('Prescription not found');
        if (prescription.status !== models_1.PrescriptionStatus.CLARIFICATION_REQUESTED) {
            throw AppError_1.AppError.badRequest('Clarification is not currently requested for this prescription');
        }
        if (!files || files.length === 0) {
            throw AppError_1.AppError.badRequest('Clarification document file is required');
        }
        const prevStatus = prescription.status;
        for (const file of files) {
            const saved = await storage_service_1.storageService.uploadPrivateObject({
                folder: 'prescriptions',
                buffer: file.buffer,
                originalName: file.originalname,
                mimeType: file.mimetype,
            });
            prescription.documents.push({
                storageKey: saved.storageKey,
                originalName: saved.originalName,
                mimeType: saved.mimeType,
                sizeBytes: saved.sizeBytes,
                uploadedAt: new Date(),
                isClarification: true,
            });
        }
        prescription.status = models_1.PrescriptionStatus.PENDING_REVIEW;
        if (notes)
            prescription.notes = notes;
        await prescription.save();
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: prescription._id,
            reviewerId: customerId,
            action: 'CLARIFICATION_SUBMITTED',
            previousStatus: prevStatus,
            newStatus: prescription.status,
            notes,
        });
        return prescription;
    },
    async listCustomerPrescriptions(customerId, query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [items, total] = await Promise.all([
            models_1.PrescriptionModel.find({ customerId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            models_1.PrescriptionModel.countDocuments({ customerId }),
        ]);
        const enriched = items.map((rx) => ({
            ...rx,
            documents: rx.documents.map((doc) => ({
                originalName: doc.originalName,
                mimeType: doc.mimeType,
                sizeBytes: doc.sizeBytes,
                uploadedAt: doc.uploadedAt,
                isClarification: doc.isClarification,
                signedDownload: storage_service_1.storageService.generateSignedDownloadUrl({
                    storageKey: doc.storageKey,
                    actorId: customerId,
                }),
            })),
        }));
        return { items: enriched, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async getSignedDocumentDownload(params, actor) {
        if (params.uid !== actor.id) {
            throw AppError_1.AppError.forbidden('Signed URL is not valid for this user', 'SIGNED_URL_USER_MISMATCH');
        }
        if (!storage_service_1.storageService.verifySignedDownloadParams(params)) {
            throw AppError_1.AppError.forbidden('Signed download URL is invalid or expired', 'SIGNED_URL_INVALID');
        }
        // Verify ownership or pharmacist/staff read permission against MongoDB
        const rx = await models_1.PrescriptionModel.findOne({ 'documents.storageKey': params.key }).lean();
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription document not found');
        const isOwner = rx.customerId.toString() === actor.id;
        const isAuthorizedStaff = actor.isSuperAdmin || actor.permissions.includes('prescriptions.read');
        if (!isOwner && !isAuthorizedStaff) {
            throw AppError_1.AppError.forbidden('Unauthorized access to prescription document');
        }
        const docMeta = rx.documents.find((d) => d.storageKey === params.key);
        const buffer = await storage_service_1.storageService.readPrivateObject(params.key);
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: rx._id,
            reviewerId: actor.id,
            action: 'DOCUMENT_ACCESSED',
            previousStatus: rx.status,
            newStatus: rx.status,
            notes: `Document accessed by ${actor.roles.join(',') || actor.accountType}`,
        });
        return { buffer, mimeType: docMeta.mimeType, originalName: docMeta.originalName };
    },
    // Admin & Pharmacist review workflow
    async adminListPrescriptions(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (typeof query.assignedPharmacistId === 'string' && query.assignedPharmacistId) {
            filter.assignedPharmacistId = query.assignedPharmacistId;
        }
        const [items, total] = await Promise.all([
            models_1.PrescriptionModel.find(filter)
                .populate('customerId', 'fullName email phone')
                .populate('assignedPharmacistId', 'fullName email')
                .populate('reviewedBy', 'fullName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.PrescriptionModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminGetPrescriptionById(id, actor) {
        const rx = await models_1.PrescriptionModel.findById(id)
            .populate('customerId', 'fullName email phone')
            .populate('assignedPharmacistId', 'fullName email')
            .populate('reviewedBy', 'fullName email')
            .lean();
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription not found');
        const history = await models_1.PrescriptionReviewModel.find({ prescriptionId: id })
            .populate('reviewerId', 'fullName email')
            .sort({ createdAt: 1 })
            .lean();
        const documentsWithUrls = rx.documents.map((doc) => ({
            originalName: doc.originalName,
            mimeType: doc.mimeType,
            sizeBytes: doc.sizeBytes,
            uploadedAt: doc.uploadedAt,
            isClarification: doc.isClarification,
            signedDownload: storage_service_1.storageService.generateSignedDownloadUrl({
                storageKey: doc.storageKey,
                actorId: actor.id,
            }),
        }));
        return { prescription: { ...rx, documents: documentsWithUrls }, history };
    },
    async assignPharmacist(prescriptionId, pharmacistId, actor) {
        const pharmacist = await models_1.UserModel.findById(pharmacistId).populate('roles', 'code').lean();
        if (!pharmacist)
            throw AppError_1.AppError.notFound('Pharmacist user not found');
        const roleCodes = pharmacist.roles.map((r) => r.code);
        if (!roleCodes.includes(models_1.SystemRoleCode.PHARMACIST) && !roleCodes.includes(models_1.SystemRoleCode.SUPER_ADMIN)) {
            throw AppError_1.AppError.badRequest('Assigned user must hold PHARMACIST role', 'INVALID_PHARMACIST');
        }
        const rx = await models_1.PrescriptionModel.findById(prescriptionId);
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription not found');
        const prevStatus = rx.status;
        rx.assignedPharmacistId = pharmacist._id;
        rx.assignedAt = new Date();
        if (rx.status === models_1.PrescriptionStatus.PENDING_REVIEW || rx.status === models_1.PrescriptionStatus.UPLOADED) {
            rx.status = models_1.PrescriptionStatus.UNDER_REVIEW;
        }
        await rx.save();
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: rx._id,
            reviewerId: actor.id,
            action: 'ASSIGNED',
            previousStatus: prevStatus,
            newStatus: rx.status,
            notes: `Assigned to pharmacist ${pharmacist.fullName}`,
        });
        return rx;
    },
    async approvePrescription(prescriptionId, input, actor) {
        // Defense-in-depth service boundary check: only PHARMACIST or SUPER_ADMIN with prescriptions.approve
        if (!actor.isSuperAdmin && !actor.permissions.includes('prescriptions.approve')) {
            throw AppError_1.AppError.forbidden('Only an authorized pharmacist can approve prescriptions', 'PHARMACIST_REQUIRED');
        }
        const rx = await models_1.PrescriptionModel.findById(prescriptionId);
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription not found');
        if (rx.status === models_1.PrescriptionStatus.APPROVED) {
            return rx;
        }
        const prevStatus = rx.status;
        rx.status = models_1.PrescriptionStatus.APPROVED;
        rx.reviewedBy = actor.id;
        rx.reviewedAt = new Date();
        rx.reviewNotes = input.reviewNotes;
        rx.validUntil = new Date(Date.now() + (input.validDays ?? 180) * 24 * 60 * 60 * 1000);
        await rx.save();
        if (rx.orderId) {
            await models_1.OrderModel.updateOne({ _id: rx.orderId }, { $set: { prescriptionApproved: true } });
        }
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: rx._id,
            reviewerId: actor.id,
            action: 'APPROVED',
            previousStatus: prevStatus,
            newStatus: models_1.PrescriptionStatus.APPROVED,
            notes: input.reviewNotes,
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PRESCRIPTION_APPROVED',
            resource: 'prescriptions',
            resourceId: rx._id.toString(),
        });
        void notification_service_1.notificationService.notifyUser({
            userId: rx.customerId,
            eventType: 'PRESCRIPTION_APPROVED',
            title: `Prescription ${rx.prescriptionCode} Approved`,
            body: 'Your prescription has been reviewed and approved by our licensed pharmacist.',
            sendEmail: true,
        });
        return rx;
    },
    async rejectPrescription(prescriptionId, input, actor) {
        if (!actor.isSuperAdmin && !actor.permissions.includes('prescriptions.reject')) {
            throw AppError_1.AppError.forbidden('Only an authorized pharmacist can reject prescriptions');
        }
        const rx = await models_1.PrescriptionModel.findById(prescriptionId);
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription not found');
        const prevStatus = rx.status;
        rx.status = models_1.PrescriptionStatus.REJECTED;
        rx.reviewedBy = actor.id;
        rx.reviewedAt = new Date();
        rx.rejectionReason = input.rejectionReason;
        rx.reviewNotes = input.reviewNotes;
        await rx.save();
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: rx._id,
            reviewerId: actor.id,
            action: 'REJECTED',
            previousStatus: prevStatus,
            newStatus: models_1.PrescriptionStatus.REJECTED,
            rejectionReason: input.rejectionReason,
            notes: input.reviewNotes,
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PRESCRIPTION_REJECTED',
            resource: 'prescriptions',
            resourceId: rx._id.toString(),
            after: { rejectionReason: input.rejectionReason },
        });
        void notification_service_1.notificationService.notifyUser({
            userId: rx.customerId,
            eventType: 'PRESCRIPTION_REJECTED',
            title: `Prescription ${rx.prescriptionCode} Rejected`,
            body: `Your prescription could not be approved. Reason: ${input.rejectionReason}`,
            sendEmail: true,
        });
        return rx;
    },
    async requestClarification(prescriptionId, input, actor) {
        const rx = await models_1.PrescriptionModel.findById(prescriptionId);
        if (!rx)
            throw AppError_1.AppError.notFound('Prescription not found');
        const prevStatus = rx.status;
        rx.status = models_1.PrescriptionStatus.CLARIFICATION_REQUESTED;
        rx.clarificationMessage = input.clarificationMessage;
        rx.reviewNotes = input.reviewNotes;
        rx.reviewedBy = actor.id;
        rx.reviewedAt = new Date();
        await rx.save();
        await models_1.PrescriptionReviewModel.create({
            prescriptionId: rx._id,
            reviewerId: actor.id,
            action: 'CLARIFICATION_REQUESTED',
            previousStatus: prevStatus,
            newStatus: models_1.PrescriptionStatus.CLARIFICATION_REQUESTED,
            notes: input.clarificationMessage,
        });
        void notification_service_1.notificationService.notifyUser({
            userId: rx.customerId,
            eventType: 'PRESCRIPTION_CLARIFICATION',
            title: `Clarification Needed for Prescription ${rx.prescriptionCode}`,
            body: input.clarificationMessage,
            sendEmail: true,
        });
        return rx;
    },
};
