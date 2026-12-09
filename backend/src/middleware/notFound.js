"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.notFoundHandler = void 0;
const AppError_1 = require("../utils/AppError");
const notFoundHandler = (req, _res, next) => {
    next(AppError_1.AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`, 'ROUTE_NOT_FOUND'));
};
exports.notFoundHandler = notFoundHandler;
