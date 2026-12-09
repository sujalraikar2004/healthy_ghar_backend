"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.auditRoutes = void 0;
const express_1 = require("express");
const models_1 = require("../../models");
const authenticate_1 = require("../../middleware/authenticate");
const requirePermission_1 = require("../../middleware/requirePermission");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const pagination_1 = require("../../utils/pagination");
const router = (0, express_1.Router)();
router.use(authenticate_1.authenticate, (0, requirePermission_1.requirePermission)('audit.read'));
// Audit logs are strictly read-only — no update or delete endpoints exposed
router.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const q = req.query;
    const { page, limit, skip } = (0, pagination_1.parsePagination)(q, { defaultLimit: 30, maxLimit: 100 });
    const filter = {};
    if (typeof q.action === 'string' && q.action)
        filter.action = q.action;
    if (typeof q.resource === 'string' && q.resource)
        filter.resource = q.resource;
    if (typeof q.actorId === 'string' && q.actorId)
        filter.actorId = q.actorId;
    if (typeof q.status === 'string' && q.status)
        filter.status = q.status;
    const [logs, total] = await Promise.all([
        models_1.ActivityLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
        models_1.ActivityLogModel.countDocuments(filter),
    ]);
    (0, response_1.sendSuccess)(res, logs, 'Audit logs fetched', 200, {
        pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit),
    });
}));
exports.auditRoutes = router;
