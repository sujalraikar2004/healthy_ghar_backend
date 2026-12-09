"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConsultationModel = exports.ConsultationStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var ConsultationStatus;
(function (ConsultationStatus) {
    ConsultationStatus["REQUESTED"] = "REQUESTED";
    ConsultationStatus["SCHEDULED"] = "SCHEDULED";
    ConsultationStatus["CONFIRMED"] = "CONFIRMED";
    ConsultationStatus["IN_PROGRESS"] = "IN_PROGRESS";
    ConsultationStatus["COMPLETED"] = "COMPLETED";
    ConsultationStatus["CANCELLED"] = "CANCELLED";
})(ConsultationStatus || (exports.ConsultationStatus = ConsultationStatus = {}));
const consultationSchema = new mongoose_1.Schema({
    consultationNumber: { type: String, required: true, unique: true, uppercase: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctorId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    scheduledStart: { type: Date, required: true, index: true },
    scheduledEnd: { type: Date, required: true },
    consultationType: { type: String, enum: ['VIDEO', 'AUDIO', 'CHAT'], default: 'VIDEO' },
    symptomsSummary: { type: String, required: true, maxlength: 1500 },
    patientName: { type: String, required: true, trim: true },
    patientAge: { type: Number, min: 0, max: 130 },
    fee: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
        type: String,
        enum: Object.values(ConsultationStatus),
        default: ConsultationStatus.SCHEDULED,
        index: true,
    },
    meetingLink: String,
    clinicalNotes: { type: String, maxlength: 5000 },
    cancellationReason: String,
    cancelledBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: Date,
    completedAt: Date,
}, { timestamps: true, collection: 'consultations' });
consultationSchema.index({ doctorId: 1, scheduledStart: 1, status: 1 });
exports.ConsultationModel = mongoose_1.default.models.Consultation ||
    mongoose_1.default.model('Consultation', consultationSchema);
