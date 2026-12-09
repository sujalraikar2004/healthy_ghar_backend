"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppError = void 0;
class AppError extends Error {
    statusCode;
    code;
    errors;
    isOperational;
    constructor(message, statusCode = 400, code = 'BAD_REQUEST', errors = []) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.errors = errors;
        this.isOperational = true;
        Error.captureStackTrace(this, this.constructor);
    }
    static badRequest(message, code = 'BAD_REQUEST', errors = []) {
        return new AppError(message, 400, code, errors);
    }
    static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED') {
        return new AppError(message, 401, code);
    }
    static forbidden(message = 'You do not have permission to perform this action', code = 'FORBIDDEN') {
        return new AppError(message, 403, code);
    }
    static notFound(message = 'Resource not found', code = 'NOT_FOUND') {
        return new AppError(message, 404, code);
    }
    static conflict(message, code = 'CONFLICT') {
        return new AppError(message, 409, code);
    }
    static tooManyRequests(message = 'Too many requests, please try again later', code = 'RATE_LIMITED') {
        return new AppError(message, 429, code);
    }
    static serviceUnavailable(message = 'Service temporarily unavailable', code = 'SERVICE_UNAVAILABLE') {
        return new AppError(message, 503, code);
    }
}
exports.AppError = AppError;
