"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildPaginationMeta = exports.parsePagination = void 0;
const parsePagination = (query, options = {}) => {
    const defaultLimit = options.defaultLimit ?? 20;
    const maxLimit = options.maxLimit ?? 100;
    const page = Math.max(1, Number.parseInt(String(query.page ?? '1'), 10) || 1);
    const rawLimit = Number.parseInt(String(query.limit ?? String(defaultLimit)), 10) || defaultLimit;
    const limit = Math.min(maxLimit, Math.max(1, rawLimit));
    const skip = (page - 1) * limit;
    const requestedSortBy = typeof query.sortBy === 'string' ? query.sortBy : options.defaultSortBy ?? 'createdAt';
    const sortBy = options.allowedSortFields && !options.allowedSortFields.includes(requestedSortBy)
        ? options.defaultSortBy ?? 'createdAt'
        : requestedSortBy;
    const sortOrder = String(query.sortOrder ?? 'desc').toLowerCase() === 'asc' ? 1 : -1;
    return { page, limit, skip, sortBy, sortOrder };
};
exports.parsePagination = parsePagination;
const buildPaginationMeta = (total, page, limit) => {
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
    };
};
exports.buildPaginationMeta = buildPaginationMeta;
