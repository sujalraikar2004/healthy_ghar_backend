"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.customerService = void 0;
const models_1 = require("../../models");
const AppError_1 = require("../../utils/AppError");
const phone_1 = require("../../utils/phone");
const pagination_1 = require("../../utils/pagination");
const sanitize_1 = require("../../utils/sanitize");
const audit_service_1 = require("../../services/audit.service");
exports.customerService = {
    async getMyProfile(userId) {
        const [user, profile] = await Promise.all([
            models_1.UserModel.findById(userId).lean(),
            models_1.CustomerProfileModel.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true }).lean(),
        ]);
        if (!user)
            throw AppError_1.AppError.notFound('Customer not found');
        return { user, profile };
    },
    async updateMyProfile(userId, data) {
        const { fullName, ...profileUpdates } = data;
        if (typeof fullName === 'string') {
            await models_1.UserModel.findByIdAndUpdate(userId, { $set: { fullName } });
        }
        const profile = await models_1.CustomerProfileModel.findOneAndUpdate({ userId }, { $set: profileUpdates }, { upsert: true, new: true }).lean();
        const user = await models_1.UserModel.findById(userId).lean();
        return { user, profile };
    },
    async listMyAddresses(userId) {
        return models_1.AddressModel.find({ userId, isArchived: false })
            .sort({ isDefault: -1, createdAt: -1 })
            .lean();
    },
    async createMyAddress(userId, input) {
        const phone = (0, phone_1.normalizePhone)(String(input.phone));
        const existingCount = await models_1.AddressModel.countDocuments({ userId, isArchived: false });
        const shouldBeDefault = Boolean(input.isDefault) || existingCount === 0;
        if (shouldBeDefault) {
            await models_1.AddressModel.updateMany({ userId, isDefault: true }, { $set: { isDefault: false } });
        }
        return models_1.AddressModel.create({
            ...input,
            userId,
            phone,
            isDefault: shouldBeDefault,
        });
    },
    async updateMyAddress(userId, addressId, input) {
        const address = await models_1.AddressModel.findOne({ _id: addressId, userId, isArchived: false });
        if (!address)
            throw AppError_1.AppError.notFound('Address not found', 'ADDRESS_NOT_FOUND');
        if (typeof input.phone === 'string') {
            input.phone = (0, phone_1.normalizePhone)(input.phone);
        }
        if (input.isDefault === true) {
            await models_1.AddressModel.updateMany({ userId, _id: { $ne: addressId } }, { $set: { isDefault: false } });
        }
        Object.assign(address, input);
        await address.save();
        return address;
    },
    async deleteMyAddress(userId, addressId) {
        const address = await models_1.AddressModel.findOneAndUpdate({ _id: addressId, userId, isArchived: false }, { $set: { isArchived: true, isDefault: false } }, { new: true });
        if (!address)
            throw AppError_1.AppError.notFound('Address not found', 'ADDRESS_NOT_FOUND');
        return { deleted: true };
    },
    // Admin methods
    async adminListCustomers(query) {
        const { page, limit, skip, sortBy, sortOrder } = (0, pagination_1.parsePagination)(query, {
            allowedSortFields: ['createdAt', 'fullName', 'email', 'status'],
        });
        const filter = { accountType: models_1.AccountType.CUSTOMER };
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (typeof query.search === 'string' && query.search.trim()) {
            const rx = new RegExp((0, sanitize_1.escapeRegex)(query.search.trim()), 'i');
            filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }];
        }
        const [users, total] = await Promise.all([
            models_1.UserModel.find(filter).sort({ [sortBy]: sortOrder }).skip(skip).limit(limit).lean(),
            models_1.UserModel.countDocuments(filter),
        ]);
        const userIds = users.map((u) => u._id);
        const profiles = await models_1.CustomerProfileModel.find({ userId: { $in: userIds } }).lean();
        const profileMap = new Map(profiles.map((p) => [p.userId.toString(), p]));
        const items = users.map((u) => ({
            ...u,
            profile: profileMap.get(u._id.toString()) ?? null,
        }));
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminGetCustomerById(id) {
        const user = await models_1.UserModel.findOne({ _id: id, accountType: models_1.AccountType.CUSTOMER }).lean();
        if (!user)
            throw AppError_1.AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
        const [profile, addresses, reviewsCount, ticketsCount] = await Promise.all([
            models_1.CustomerProfileModel.findOne({ userId: id }).lean(),
            models_1.AddressModel.find({ userId: id, isArchived: false }).lean(),
            models_1.ProductReviewModel.countDocuments({ customerId: id }),
            models_1.SupportTicketModel.countDocuments({ customerId: id }),
        ]);
        return { user, profile, addresses, reviewsCount, ticketsCount };
    },
    async adminUpdateCustomer(id, input, actor) {
        const user = await models_1.UserModel.findOne({ _id: id, accountType: models_1.AccountType.CUSTOMER });
        if (!user)
            throw AppError_1.AppError.notFound('Customer not found', 'CUSTOMER_NOT_FOUND');
        const before = { status: user.status, fullName: user.fullName };
        if (input.fullName !== undefined)
            user.fullName = input.fullName;
        if (input.status !== undefined) {
            user.status = input.status;
            if (input.status !== models_1.AccountStatus.ACTIVE) {
                await models_1.UserSessionModel.updateMany({ userId: user._id, isRevoked: false }, { $set: { isRevoked: true, revokedAt: new Date(), revokedReason: `CUSTOMER_${input.status}` } });
            }
        }
        await user.save();
        if (input.segments !== undefined || input.notes !== undefined) {
            await models_1.CustomerProfileModel.findOneAndUpdate({ userId: user._id }, {
                $set: {
                    ...(input.segments !== undefined ? { segments: input.segments } : {}),
                    ...(input.notes !== undefined ? { notes: input.notes } : {}),
                },
            }, { upsert: true });
        }
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'CUSTOMER_UPDATED',
            resource: 'customers',
            resourceId: id,
            before,
            after: { status: user.status, segments: input.segments },
        });
        return this.adminGetCustomerById(id);
    },
    async adminGetCustomerOrders(customerId, query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [orders, total] = await Promise.all([
            models_1.OrderModel.find({ customerId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            models_1.OrderModel.countDocuments({ customerId }),
        ]);
        return { items: orders, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async adminGetCustomerActivity(customerId, query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [logs, total] = await Promise.all([
            models_1.ActivityLogModel.find({ actorId: customerId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            models_1.ActivityLogModel.countDocuments({ actorId: customerId }),
        ]);
        return { items: logs, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
};
