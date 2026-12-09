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
exports.PrescriptionModel = exports.PrescriptionStatus = void 0;
const mongoose_1 = __importStar(require("mongoose"));
var PrescriptionStatus;
(function (PrescriptionStatus) {
    PrescriptionStatus["UPLOADED"] = "UPLOADED";
    PrescriptionStatus["PENDING_REVIEW"] = "PENDING_REVIEW";
    PrescriptionStatus["UNDER_REVIEW"] = "UNDER_REVIEW";
    PrescriptionStatus["APPROVED"] = "APPROVED";
    PrescriptionStatus["REJECTED"] = "REJECTED";
    PrescriptionStatus["CLARIFICATION_REQUESTED"] = "CLARIFICATION_REQUESTED";
})(PrescriptionStatus || (exports.PrescriptionStatus = PrescriptionStatus = {}));
const prescriptionSchema = new mongoose_1.Schema({
    prescriptionCode: { type: String, required: true, unique: true, uppercase: true },
    customerId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Order', index: true },
    documents: [
        {
            storageKey: { type: String, required: true },
            originalName: { type: String, required: true },
            mimeType: { type: String, required: true },
            sizeBytes: { type: Number, required: true },
            uploadedAt: { type: Date, default: Date.now },
            isClarification: { type: Boolean, default: false },
        },
    ],
    patientName: { type: String, trim: true },
    doctorName: { type: String, trim: true },
    doctorRegistrationNumber: { type: String, trim: true },
    notes: { type: String, maxlength: 1000 },
    status: {
        type: String,
        enum: Object.values(PrescriptionStatus),
        default: PrescriptionStatus.PENDING_REVIEW,
        index: true,
    },
    assignedPharmacistId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User', index: true },
    assignedAt: Date,
    reviewedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    reviewNotes: { type: String, maxlength: 1500 },
    rejectionReason: { type: String, maxlength: 1000 },
    clarificationMessage: { type: String, maxlength: 1000 },
    validUntil: Date,
}, { timestamps: true, collection: 'prescriptions' });
prescriptionSchema.index({ customerId: 1, createdAt: -1 });
prescriptionSchema.index({ status: 1, assignedPharmacistId: 1 });
exports.PrescriptionModel = mongoose_1.default.models.Prescription ||
    mongoose_1.default.model('Prescription', prescriptionSchema);
