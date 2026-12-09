"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = void 0;
const zod_1 = require("zod");
const AppError_1 = require("../utils/AppError");
const validate = (schemas) => {
    return (req, _res, next) => {
        try {
            if (schemas.body) {
                req.body = schemas.body.parse(req.body);
            }
            if (schemas.query) {
                const parsedQuery = schemas.query.parse(req.query);
                Object.assign(req.query, parsedQuery);
            }
            if (schemas.params) {
                const parsedParams = schemas.params.parse(req.params);
                Object.assign(req.params, parsedParams);
            }
            next();
        }
        catch (err) {
            if (err instanceof zod_1.ZodError) {
                const formatted = err.issues.map((issue) => ({
                    field: issue.path.join('.'),
                    message: issue.message,
                }));
                return next(AppError_1.AppError.badRequest('Validation failed', 'VALIDATION_ERROR', formatted));
            }
            next(err);
        }
    };
};
exports.validate = validate;
