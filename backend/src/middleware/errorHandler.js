"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const multer_1 = __importDefault(require("multer"));
const zod_1 = require("zod");
const AppError_1 = require("../utils/AppError");
const env_1 = require("../config/env");
const logger_1 = require("../utils/logger");
const errorHandler = (err, req, res, _next) => {
    let statusCode = 500;
    let message = 'An unexpected internal error occurred';
    let code = 'INTERNAL_SERVER_ERROR';
    let errors = [];
    if (err instanceof AppError_1.AppError) {
        statusCode = err.statusCode;
        message = err.message;
        code = err.code;
        errors = err.errors;
    }
    else if (err instanceof zod_1.ZodError) {
        statusCode = 400;
        message = 'Validation failed';
        code = 'VALIDATION_ERROR';
        errors = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    }
    else if (err instanceof multer_1.default.MulterError) {
        statusCode = 400;
        code = `UPLOAD_${err.code}`;
        message =
            err.code === 'LIMIT_FILE_SIZE'
                ? 'Uploaded file exceeds the maximum allowed size'
                : err.message;
    }
    else if (err instanceof mongoose_1.default.Error.ValidationError) {
        statusCode = 400;
        code = 'MONGOOSE_VALIDATION_ERROR';
        message = 'Database validation failed';
        errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    }
    else if (err instanceof mongoose_1.default.Error.CastError) {
        statusCode = 400;
        code = 'INVALID_IDENTIFIER';
        message = `Invalid identifier format for field "${err.path}"`;
    }
    else if (typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        err.code === 11000) {
        statusCode = 409;
        code = 'DUPLICATE_KEY';
        const keyValue = err.keyValue;
        const fields = keyValue ? Object.keys(keyValue).join(', ') : 'resource';
        message = `A record with the same ${fields} already exists`;
    }
    else if (err instanceof Error && err.message.includes('not allowed by CORS')) {
        statusCode = 403;
        code = 'CORS_ORIGIN_DENIED';
        message = 'Origin not allowed';
    }
    if (statusCode >= 500) {
        logger_1.logger.error({
            err,
            requestId: req.requestId,
            method: req.method,
            path: req.originalUrl,
        }, 'Unhandled server error');
    }
    res.status(statusCode).json({
        success: false,
        message: env_1.env.IS_PROD && statusCode >= 500 ? 'Internal server error' : message,
        code,
        errors,
        ...(!env_1.env.IS_PROD && err instanceof Error && statusCode >= 500 ? { stack: err.stack } : {}),
    });
};
exports.errorHandler = errorHandler;
