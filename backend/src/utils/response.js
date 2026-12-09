"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendError = exports.sendCreated = exports.sendSuccess = void 0;
const sendSuccess = (res, data, message = 'Operation completed successfully', statusCode = 200, meta) => {
    const payload = {
        success: true,
        message,
        data,
        ...(meta ? { meta } : {}),
    };
    return res.status(statusCode).json(payload);
};
exports.sendSuccess = sendSuccess;
const sendCreated = (res, data, message = 'Resource created successfully', meta) => (0, exports.sendSuccess)(res, data, message, 201, meta);
exports.sendCreated = sendCreated;
const sendError = (res, message, statusCode = 400, code = 'ERROR', errors = []) => {
    const payload = {
        success: false,
        message,
        code,
        errors,
    };
    return res.status(statusCode).json(payload);
};
exports.sendError = sendError;
