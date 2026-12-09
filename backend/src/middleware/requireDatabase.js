"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireDatabase = void 0;
const database_1 = require("../config/database");
const AppError_1 = require("../utils/AppError");
const requireDatabase = (_req, _res, next) => {
    if (!(0, database_1.isDatabaseConnected)()) {
        return next(AppError_1.AppError.serviceUnavailable('MongoDB is not connected. Configure MONGODB_URI in your environment to enable database operations.', 'DB_UNAVAILABLE'));
    }
    next();
};
exports.requireDatabase = requireDatabase;
