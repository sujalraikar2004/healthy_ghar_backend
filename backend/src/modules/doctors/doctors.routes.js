"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminDoctorRoutes = exports.consultationRoutes = exports.publicDoctorRoutes = void 0;
const crypto_1 = __importDefault(require("crypto"));
const express_1 = require("express");
const zod_1 = require("zod");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const AppError_1 = require("../../utils/AppError");
const pagination_1 = require("../../utils/pagination");
const notification_service_1 = require("../../services/notification.service");
exports.publicDoctorRoutes = (0, express_1.Router)();
exports.publicDoctorRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const filter = {
        isActive: true,
        verificationStatus: models_1.DoctorVerificationStatus.VERIFIED,
    };
    if (typeof req.query.specialization === 'string' && req.query.specialization) {
        filter.specialization = req.query.specialization;
    }
    const [items, total] = await Promise.all([
        models_1.DoctorModel.find(filter).sort({ rating: -1, experienceYears: -1 }).skip(skip).limit(limit).lean(),
        models_1.DoctorModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Doctors fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.publicDoctorRoutes.get('/:id', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const doctor = await models_1.DoctorModel.findOne({
        _id: req.params.id,
        isActive: true,
        verificationStatus: models_1.DoctorVerificationStatus.VERIFIED,
    }).lean();
    if (!doctor)
        throw AppError_1.AppError.notFound('Doctor not found');
    const availability = await models_1.DoctorAvailabilityModel.find({
        doctorId: doctor._id,
        isAvailable: true,
    })
        .sort({ dayOfWeek: 1, startTime: 1 })
        .lean();
    (0, response_1.sendSuccess)(res, { doctor, availability }, 'Doctor profile fetched');
}));
// Customer consultations
exports.consultationRoutes = (0, express_1.Router)();
exports.consultationRoutes.use(authenticate_1.authenticate);
exports.consultationRoutes.get('/my', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const consultations = await models_1.ConsultationModel.find({ customerId: req.user.id })
        .populate('doctorId', 'fullName specialization consultationFee')
        .sort({ scheduledStart: -1 })
        .lean();
    (0, response_1.sendSuccess)(res, consultations, 'Consultations fetched');
}));
exports.consultationRoutes.post('/book', (0, validate_1.validate)({
    body: zod_1.z.object({
        doctorId: zod_1.z.string().min(12),
        scheduledStart: zod_1.z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start datetime'),
        durationMinutes: zod_1.z.number().int().min(15).max(90).default(30),
        consultationType: zod_1.z.enum(['VIDEO', 'AUDIO', 'CHAT']).default('VIDEO'),
        symptomsSummary: zod_1.z.string().trim().min(5).max(1500),
        patientName: zod_1.z.string().trim().min(2).max(120),
        patientAge: zod_1.z.number().int().min(0).max(130).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const doctor = await models_1.DoctorModel.findOne({
        _id: req.body.doctorId,
        isActive: true,
        verificationStatus: models_1.DoctorVerificationStatus.VERIFIED,
    }).lean();
    if (!doctor)
        throw AppError_1.AppError.notFound('Verified doctor not found');
    const start = new Date(req.body.scheduledStart);
    if (start.getTime() <= Date.now()) {
        throw AppError_1.AppError.badRequest('Consultation must be scheduled in the future');
    }
    const end = new Date(start.getTime() + req.body.durationMinutes * 60 * 1000);
    // Validate day-of-week availability
    const dayOfWeek = start.getUTCDay();
    const availSlots = await models_1.DoctorAvailabilityModel.find({
        doctorId: doctor._id,
        dayOfWeek,
        isAvailable: true,
    }).lean();
    if (availSlots.length > 0) {
        const hhmm = `${String(start.getUTCHours()).padStart(2, '0')}:${String(start.getUTCMinutes()).padStart(2, '0')}`;
        const withinSlot = availSlots.some((s) => hhmm >= s.startTime && hhmm < s.endTime);
        if (!withinSlot) {
            throw AppError_1.AppError.badRequest('Selected time is outside doctor availability hours', 'OUTSIDE_AVAILABILITY');
        }
    }
    // Prevent overlapping/conflicting bookings for the same doctor
    const conflict = await models_1.ConsultationModel.findOne({
        doctorId: doctor._id,
        status: { $nin: [models_1.ConsultationStatus.CANCELLED, models_1.ConsultationStatus.COMPLETED] },
        scheduledStart: { $lt: end },
        scheduledEnd: { $gt: start },
    }).lean();
    if (conflict) {
        throw AppError_1.AppError.conflict('This consultation slot is already booked', 'SLOT_CONFLICT');
    }
    const consultationNumber = `CON-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
    const consultation = await models_1.ConsultationModel.create({
        consultationNumber,
        customerId: req.user.id,
        doctorId: doctor._id,
        scheduledStart: start,
        scheduledEnd: end,
        consultationType: req.body.consultationType,
        symptomsSummary: req.body.symptomsSummary,
        patientName: req.body.patientName,
        patientAge: req.body.patientAge,
        fee: doctor.consultationFee,
        currency: 'INR',
        status: models_1.ConsultationStatus.SCHEDULED,
    });
    void notification_service_1.notificationService.notifyUser({
        userId: req.user.id,
        eventType: 'CONSULTATION_CONFIRMED',
        title: `Consultation ${consultationNumber} Scheduled`,
        body: `Your consultation with Dr. ${doctor.fullName} is scheduled for ${start.toISOString()}.`,
        sendEmail: true,
    });
    (0, response_1.sendCreated)(res, consultation, 'Consultation booked successfully');
}));
exports.consultationRoutes.post('/:id/cancel', (0, validate_1.validate)({ body: zod_1.z.object({ reason: zod_1.z.string().min(3).max(500).default('Cancelled by patient') }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const consultation = await models_1.ConsultationModel.findOne({
        _id: req.params.id,
        customerId: req.user.id,
    });
    if (!consultation)
        throw AppError_1.AppError.notFound('Consultation not found');
    if ([models_1.ConsultationStatus.COMPLETED, models_1.ConsultationStatus.CANCELLED].includes(consultation.status)) {
        throw AppError_1.AppError.badRequest(`Consultation is already ${consultation.status}`);
    }
    consultation.status = models_1.ConsultationStatus.CANCELLED;
    consultation.cancellationReason = req.body.reason;
    consultation.cancelledBy = req.user.id;
    consultation.cancelledAt = new Date();
    await consultation.save();
    (0, response_1.sendSuccess)(res, consultation, 'Consultation cancelled');
}));
// Admin Doctor & Consultation management
exports.adminDoctorRoutes = (0, express_1.Router)();
exports.adminDoctorRoutes.use(authenticate_1.authenticate);
exports.adminDoctorRoutes.post('/consultations', (0, requirePermission_1.requirePermission)('doctors.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        customerId: zod_1.z.string().min(12),
        doctorId: zod_1.z.string().min(12),
        scheduledStart: zod_1.z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start datetime'),
        durationMinutes: zod_1.z.number().int().min(15).max(90).default(30),
        consultationType: zod_1.z.enum(['VIDEO', 'AUDIO', 'CHAT']).default('VIDEO'),
        symptomsSummary: zod_1.z.string().trim().min(5).max(1500),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const [doctor, customer] = await Promise.all([
        models_1.DoctorModel.findOne({ _id: req.body.doctorId, isActive: true, verificationStatus: models_1.DoctorVerificationStatus.VERIFIED }).lean(),
        models_1.UserModel.findOne({ _id: req.body.customerId, accountType: 'CUSTOMER', status: 'ACTIVE' }).lean(),
    ]);
    if (!doctor)
        throw AppError_1.AppError.notFound('Verified doctor not found');
    if (!customer)
        throw AppError_1.AppError.notFound('Active customer not found');
    const start = new Date(req.body.scheduledStart);
    if (start.getTime() <= Date.now())
        throw AppError_1.AppError.badRequest('Consultation must be scheduled in the future');
    const end = new Date(start.getTime() + req.body.durationMinutes * 60 * 1000);
    const conflict = await models_1.ConsultationModel.findOne({ doctorId: doctor._id, status: { $nin: [models_1.ConsultationStatus.CANCELLED, models_1.ConsultationStatus.COMPLETED] }, scheduledStart: { $lt: end }, scheduledEnd: { $gt: start } }).lean();
    if (conflict)
        throw AppError_1.AppError.conflict('This consultation slot is already booked', 'SLOT_CONFLICT');
    const consultation = await models_1.ConsultationModel.create({
        consultationNumber: `CON-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`,
        customerId: customer._id,
        doctorId: doctor._id,
        scheduledStart: start,
        scheduledEnd: end,
        consultationType: req.body.consultationType,
        symptomsSummary: req.body.symptomsSummary,
        patientName: customer.fullName,
        fee: doctor.consultationFee,
        currency: 'INR',
        status: models_1.ConsultationStatus.SCHEDULED,
    });
    void notification_service_1.notificationService.notifyUser({ userId: customer._id, eventType: 'CONSULTATION_CONFIRMED', title: `Consultation ${consultation.consultationNumber} Scheduled`, body: `Your consultation is scheduled for ${start.toISOString()}.`, sendEmail: true });
    (0, response_1.sendCreated)(res, consultation, 'Consultation scheduled');
}));
exports.adminDoctorRoutes.get('/', (0, requirePermission_1.requirePermission)('doctors.read'), (0, asyncHandler_1.asyncHandler)(async (_req, res) => {
    const doctors = await models_1.DoctorModel.find().sort({ createdAt: -1 }).lean();
    (0, response_1.sendSuccess)(res, doctors, 'All doctors fetched');
}));
exports.adminDoctorRoutes.post('/', (0, requirePermission_1.requirePermission)('doctors.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        fullName: zod_1.z.string().min(2).max(120),
        email: zod_1.z.string().email(),
        phone: zod_1.z.string().min(10).max(20),
        specialization: zod_1.z.string().min(2).max(120),
        qualifications: zod_1.z.array(zod_1.z.string()).default([]),
        registrationNumber: zod_1.z.string().min(3).max(80),
        experienceYears: zod_1.z.number().int().min(0).default(0),
        languages: zod_1.z.array(zod_1.z.string()).default(['English', 'Hindi']),
        consultationFee: zod_1.z.number().nonnegative(),
        bio: zod_1.z.string().max(2000).optional(),
        verificationStatus: zod_1.z.nativeEnum(models_1.DoctorVerificationStatus).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const doctor = await models_1.DoctorModel.create({
        ...req.body,
        email: req.body.email.toLowerCase(),
        registrationNumber: req.body.registrationNumber.toUpperCase(),
    });
    (0, response_1.sendCreated)(res, doctor, 'Doctor profile created');
}));
exports.adminDoctorRoutes.patch('/:id/verify', (0, requirePermission_1.requirePermission)('doctors.manage'), (0, validate_1.validate)({ body: zod_1.z.object({ status: zod_1.z.nativeEnum(models_1.DoctorVerificationStatus) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const doctor = await models_1.DoctorModel.findByIdAndUpdate(req.params.id, {
        $set: {
            verificationStatus: req.body.status,
            verifiedBy: req.user.id,
            verifiedAt: new Date(),
        },
    }, { new: true });
    if (!doctor)
        throw AppError_1.AppError.notFound('Doctor not found');
    (0, response_1.sendSuccess)(res, doctor, 'Doctor verification status updated');
}));
exports.adminDoctorRoutes.post('/:id/availability', (0, requirePermission_1.requirePermission)('doctors.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        dayOfWeek: zod_1.z.number().int().min(0).max(6),
        startTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        endTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        slotDurationMinutes: zod_1.z.number().int().min(10).max(120).default(30),
        isAvailable: zod_1.z.boolean().default(true),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const slot = await models_1.DoctorAvailabilityModel.findOneAndUpdate({ doctorId: req.params.id, dayOfWeek: req.body.dayOfWeek, startTime: req.body.startTime }, { $set: { ...req.body, doctorId: req.params.id } }, { upsert: true, new: true });
    (0, response_1.sendCreated)(res, slot, 'Doctor availability updated');
}));
exports.adminDoctorRoutes.get('/consultations', (0, requirePermission_1.requirePermission)('doctors.read'), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { page, limit, skip } = (0, pagination_1.parsePagination)(req.query);
    const [items, total] = await Promise.all([
        models_1.ConsultationModel.find()
            .populate('doctorId', 'fullName specialization')
            .populate('customerId', 'fullName email phone')
            .sort({ scheduledStart: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        models_1.ConsultationModel.countDocuments(),
    ]);
    (0, response_1.sendSuccess)(res, items, 'Consultations fetched', 200, { pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit) });
}));
exports.adminDoctorRoutes.patch('/consultations/:id/status', (0, requirePermission_1.requirePermission)('doctors.manage'), (0, validate_1.validate)({
    body: zod_1.z.object({
        status: zod_1.z.nativeEnum(models_1.ConsultationStatus),
        clinicalNotes: zod_1.z.string().max(5000).optional(),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const consultation = await models_1.ConsultationModel.findByIdAndUpdate(req.params.id, {
        $set: {
            status: req.body.status,
            ...(req.body.clinicalNotes ? { clinicalNotes: req.body.clinicalNotes } : {}),
            ...(req.body.status === models_1.ConsultationStatus.COMPLETED ? { completedAt: new Date() } : {}),
        },
    }, { new: true });
    if (!consultation)
        throw AppError_1.AppError.notFound('Consultation not found');
    (0, response_1.sendSuccess)(res, consultation, 'Consultation updated');
}));
