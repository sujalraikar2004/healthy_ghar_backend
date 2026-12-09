"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiseaseModel = void 0;
const mongoose_1 = require("mongoose");
const diseaseSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    parentId: { type: mongoose_1.Schema.Types.ObjectId, ref: 'Disease', default: null, index: true },
    description: { type: String, maxlength: 2000 },
    symptoms: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true, collection: 'diseases' });
diseaseSchema.index({ name: 'text', description: 'text', tags: 'text' });
exports.DiseaseModel = mongoose_1.default.models.Disease || mongoose_1.default.model('Disease', diseaseSchema);
