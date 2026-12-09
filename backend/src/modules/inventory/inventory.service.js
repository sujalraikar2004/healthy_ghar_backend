"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.inventoryService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = __importStar(require("mongoose"));
const models_1 = require("../../models");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const pagination_1 = require("../../utils/pagination");
const audit_service_1 = require("../../services/audit.service");
const syncInventoryTotals = async (productId, variantId, warehouseId, session) => {
    const now = new Date();
    const batches = await models_1.BatchModel.find({
        productId,
        variantId: variantId ?? null,
        warehouseId,
        status: { $in: [models_1.BatchStatus.ACTIVE, models_1.BatchStatus.DEPLETED] },
    })
        .session(session ?? null)
        .lean();
    let available = 0;
    let reserved = 0;
    let damaged = 0;
    for (const b of batches) {
        if (new Date(b.expiryDate).getTime() > now.getTime()) {
            available += b.availableQuantity;
        }
        reserved += b.reservedQuantity;
        damaged += b.damagedQuantity;
    }
    const total = available + reserved;
    return models_1.InventoryModel.findOneAndUpdate({ productId, variantId: variantId ?? null, warehouseId }, {
        $set: {
            totalQuantity: total,
            availableQuantity: available,
            reservedQuantity: reserved,
            damagedQuantity: damaged,
        },
        $setOnInsert: {
            lowStockThreshold: 20,
            reorderQuantity: 100,
        },
    }, { upsert: true, new: true, session });
};
exports.inventoryService = {
    syncInventoryTotals,
    async listWarehouses() {
        return models_1.WarehouseModel.find().sort({ isDefault: -1, name: 1 }).lean();
    },
    async createWarehouse(input, actor) {
        if (input.isDefault === true) {
            await models_1.WarehouseModel.updateMany({ isDefault: true }, { $set: { isDefault: false } });
        }
        const warehouse = await models_1.WarehouseModel.create({
            ...input,
            code: String(input.code).toUpperCase(),
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'WAREHOUSE_CREATED',
            resource: 'warehouses',
            resourceId: warehouse._id.toString(),
        });
        return warehouse;
    },
    async updateWarehouse(id, input) {
        if (input.isDefault === true) {
            await models_1.WarehouseModel.updateMany({ _id: { $ne: id }, isDefault: true }, { $set: { isDefault: false } });
        }
        const updated = await models_1.WarehouseModel.findByIdAndUpdate(id, { $set: input }, { new: true });
        if (!updated)
            throw AppError_1.AppError.notFound('Warehouse not found');
        return updated;
    },
    async getOverview(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.warehouseId === 'string' && query.warehouseId)
            filter.warehouseId = query.warehouseId;
        if (typeof query.productId === 'string' && query.productId)
            filter.productId = query.productId;
        if (query.lowStockOnly === 'true') {
            filter.$expr = { $lte: ['$availableQuantity', '$lowStockThreshold'] };
        }
        if (query.outOfStockOnly === 'true') {
            filter.availableQuantity = 0;
        }
        const [items, total, valuation] = await Promise.all([
            models_1.InventoryModel.find(filter)
                .populate('productId', 'name sku sellingPrice mrp requiresPrescription')
                .populate('warehouseId', 'name code')
                .sort({ availableQuantity: 1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.InventoryModel.countDocuments(filter),
            models_1.BatchModel.aggregate([
                { $match: { status: models_1.BatchStatus.ACTIVE, availableQuantity: { $gt: 0 }, expiryDate: { $gt: new Date() } } },
                {
                    $group: {
                        _id: null,
                        totalUnits: { $sum: '$availableQuantity' },
                        totalCostValue: { $sum: { $multiply: ['$availableQuantity', '$purchasePrice'] } },
                        activeBatches: { $sum: 1 },
                    },
                },
            ]),
        ]);
        return {
            items,
            valuation: valuation[0] ?? { totalUnits: 0, totalCostValue: 0, activeBatches: 0 },
            meta: (0, pagination_1.buildPaginationMeta)(total, page, limit),
        };
    },
    async listBatches(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.productId === 'string' && query.productId)
            filter.productId = query.productId;
        if (typeof query.warehouseId === 'string' && query.warehouseId)
            filter.warehouseId = query.warehouseId;
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (query.expiringWithinDays) {
            const days = Math.max(1, Number(query.expiringWithinDays) || 30);
            filter.expiryDate = { $gt: new Date(), $lte: new Date(Date.now() + days * 24 * 60 * 60 * 1000) };
            filter.status = models_1.BatchStatus.ACTIVE;
            filter.availableQuantity = { $gt: 0 };
        }
        const [items, total] = await Promise.all([
            models_1.BatchModel.find(filter)
                .populate('productId', 'name sku')
                .populate('warehouseId', 'name code')
                .populate('supplierId', 'name code')
                .sort({ expiryDate: 1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.BatchModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async createBatch(input, actor) {
        const mfg = new Date(input.manufacturingDate);
        const exp = new Date(input.expiryDate);
        if (exp.getTime() <= mfg.getTime()) {
            throw AppError_1.AppError.badRequest('Expiry date must be after manufacturing date', 'INVALID_EXPIRY_DATE');
        }
        if (exp.getTime() <= Date.now()) {
            throw AppError_1.AppError.badRequest('Cannot receive an already expired batch into active stock', 'BATCH_EXPIRED');
        }
        return (0, database_1.runInTransaction)(async (session) => {
            const [batch] = await models_1.BatchModel.create([
                {
                    productId: new mongoose_1.Types.ObjectId(input.productId),
                    variantId: input.variantId ? new mongoose_1.Types.ObjectId(input.variantId) : undefined,
                    warehouseId: new mongoose_1.Types.ObjectId(input.warehouseId),
                    batchNumber: input.batchNumber.toUpperCase(),
                    quantityReceived: input.quantityReceived,
                    availableQuantity: input.quantityReceived,
                    reservedQuantity: 0,
                    manufacturingDate: mfg,
                    expiryDate: exp,
                    purchasePrice: input.purchasePrice,
                    mrp: input.mrp,
                    supplierId: input.supplierId ? new mongoose_1.Types.ObjectId(input.supplierId) : undefined,
                    status: models_1.BatchStatus.ACTIVE,
                },
            ], { session });
            await models_1.StockMovementModel.create([
                {
                    productId: batch.productId,
                    variantId: batch.variantId,
                    warehouseId: batch.warehouseId,
                    batchId: batch._id,
                    type: models_1.StockMovementType.ADJUSTMENT_IN,
                    quantityDelta: input.quantityReceived,
                    previousAvailable: 0,
                    newAvailable: input.quantityReceived,
                    reason: 'Initial batch intake',
                    performedBy: actor.id,
                },
            ], { session });
            await syncInventoryTotals(batch.productId, batch.variantId, batch.warehouseId, session);
            await models_1.InventoryModel.updateOne({ productId: batch.productId, variantId: batch.variantId ?? null, warehouseId: batch.warehouseId }, { $set: { lastRestockedAt: new Date() } }, { session });
            return batch;
        });
    },
    async adjustBatchStock(input, actor) {
        const result = await (0, database_1.runInTransaction)(async (session) => {
            const batch = await models_1.BatchModel.findById(input.batchId).session(session);
            if (!batch)
                throw AppError_1.AppError.notFound('Batch not found', 'BATCH_NOT_FOUND');
            const prevAvailable = batch.availableQuantity;
            const nextAvailable = prevAvailable + input.quantityDelta;
            if (nextAvailable < 0) {
                throw AppError_1.AppError.badRequest(`Adjustment would result in negative stock (available: ${prevAvailable}, delta: ${input.quantityDelta})`, 'NEGATIVE_STOCK_FORBIDDEN');
            }
            // Atomic conditional update to guarantee concurrency safety
            const filter = { _id: batch._id };
            if (input.quantityDelta < 0) {
                filter.availableQuantity = { $gte: Math.abs(input.quantityDelta) };
            }
            const updateDoc = {
                $inc: {
                    availableQuantity: input.quantityDelta,
                    ...(input.movementType === 'DAMAGE_WRITEOFF' && input.quantityDelta < 0
                        ? { damagedQuantity: Math.abs(input.quantityDelta) }
                        : {}),
                },
            };
            if (nextAvailable === 0 && batch.reservedQuantity === 0) {
                updateDoc.$set = { status: models_1.BatchStatus.DEPLETED };
            }
            else if (nextAvailable > 0 && batch.status === models_1.BatchStatus.DEPLETED) {
                updateDoc.$set = { status: models_1.BatchStatus.ACTIVE };
            }
            const updated = await models_1.BatchModel.findOneAndUpdate(filter, updateDoc, { new: true, session });
            if (!updated) {
                throw AppError_1.AppError.conflict('Concurrent stock update detected. Please retry.', 'CONCURRENT_STOCK_CONFLICT');
            }
            const movementType = input.movementType ??
                (input.quantityDelta > 0 ? models_1.StockMovementType.ADJUSTMENT_IN : models_1.StockMovementType.ADJUSTMENT_OUT);
            await models_1.StockMovementModel.create([
                {
                    productId: updated.productId,
                    variantId: updated.variantId,
                    warehouseId: updated.warehouseId,
                    batchId: updated._id,
                    type: movementType,
                    quantityDelta: input.quantityDelta,
                    previousAvailable: prevAvailable,
                    newAvailable: updated.availableQuantity,
                    reason: input.reason,
                    performedBy: new mongoose_1.Types.ObjectId(actor.id),
                },
            ], { session });
            await syncInventoryTotals(updated.productId, updated.variantId, updated.warehouseId, session);
            return updated;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'INVENTORY_ADJUSTED',
            resource: 'batches',
            resourceId: input.batchId,
            after: { quantityDelta: input.quantityDelta, reason: input.reason },
        });
        return result;
    },
    async quarantineBatch(batchId, reason, actor) {
        const result = await (0, database_1.runInTransaction)(async (session) => {
            const batch = await models_1.BatchModel.findById(batchId).session(session);
            if (!batch)
                throw AppError_1.AppError.notFound('Batch not found', 'BATCH_NOT_FOUND');
            if (batch.status === models_1.BatchStatus.QUARANTINED)
                throw AppError_1.AppError.conflict('Batch is already quarantined', 'BATCH_ALREADY_QUARANTINED');
            const previousAvailable = batch.availableQuantity;
            batch.status = models_1.BatchStatus.QUARANTINED;
            batch.availableQuantity = 0;
            batch.damagedQuantity += previousAvailable;
            await batch.save({ session });
            await models_1.StockMovementModel.create([{
                    productId: batch.productId,
                    variantId: batch.variantId,
                    warehouseId: batch.warehouseId,
                    batchId: batch._id,
                    type: models_1.StockMovementType.EXPIRY_WRITEOFF,
                    quantityDelta: -previousAvailable,
                    previousAvailable,
                    newAvailable: 0,
                    reason,
                    performedBy: new mongoose_1.Types.ObjectId(actor.id),
                }], { session });
            await syncInventoryTotals(batch.productId, batch.variantId, batch.warehouseId, session);
            return batch;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'BATCH_QUARANTINED',
            resource: 'batches',
            resourceId: batchId,
            after: { reason },
        });
        return result;
    },
    /**
     * FEFO (First Expiry, First Out) atomic stock reservation inside a MongoDB transaction.
     * Excludes expired batches and batches violating minSaleableDaysBeforeExpiry.
     */
    async reserveFefoStock(params, session) {
        const product = await models_1.ProductModel.findById(params.productId).session(session).lean();
        if (!product)
            throw AppError_1.AppError.notFound('Product not found');
        const minSaleableMs = (product.minSaleableDaysBeforeExpiry ?? 0) * 24 * 60 * 60 * 1000;
        const minExpiryDate = new Date(Date.now() + minSaleableMs);
        const eligibleBatches = await models_1.BatchModel.find({
            productId: params.productId,
            variantId: params.variantId ?? null,
            status: models_1.BatchStatus.ACTIVE,
            availableQuantity: { $gt: 0 },
            expiryDate: { $gt: minExpiryDate },
        })
            .sort({ expiryDate: 1 }) // FEFO: earliest expiry date first
            .session(session);
        let remaining = params.quantity;
        const allocations = [];
        for (const batch of eligibleBatches) {
            if (remaining <= 0)
                break;
            const take = Math.min(remaining, batch.availableQuantity);
            // Atomic conditional decrement to prevent overselling under concurrency
            const updated = await models_1.BatchModel.findOneAndUpdate({
                _id: batch._id,
                status: models_1.BatchStatus.ACTIVE,
                availableQuantity: { $gte: take },
                expiryDate: { $gt: minExpiryDate },
            }, {
                $inc: { availableQuantity: -take, reservedQuantity: take },
            }, { new: true, session });
            if (!updated) {
                throw AppError_1.AppError.conflict(`Insufficient concurrent stock for ${product.name}. Please retry checkout.`, 'INSUFFICIENT_STOCK');
            }
            allocations.push({
                batchId: updated._id,
                warehouseId: updated.warehouseId,
                batchNumber: updated.batchNumber,
                quantity: take,
                expiryDate: updated.expiryDate,
            });
            await models_1.StockMovementModel.create([
                {
                    productId: updated.productId,
                    variantId: updated.variantId,
                    warehouseId: updated.warehouseId,
                    batchId: updated._id,
                    type: models_1.StockMovementType.RESERVATION,
                    quantityDelta: -take,
                    previousAvailable: updated.availableQuantity + take,
                    newAvailable: updated.availableQuantity,
                    referenceType: 'Order',
                    referenceId: params.orderId,
                    reason: 'FEFO checkout stock reservation',
                    performedBy: params.actorId,
                },
            ], { session });
            await syncInventoryTotals(updated.productId, updated.variantId, updated.warehouseId, session);
            remaining -= take;
        }
        if (remaining > 0) {
            throw AppError_1.AppError.conflict(`Insufficient non-expired saleable stock for "${product.name}". Requested: ${params.quantity}, short by ${remaining}.`, 'INSUFFICIENT_STOCK');
        }
        return allocations;
    },
    /**
     * Commits reserved stock to permanent deduction once payment/order is confirmed.
     */
    async commitReservedAllocations(allocations, orderId, actorId, session) {
        for (const item of allocations) {
            for (const alloc of item.batchAllocations) {
                const updated = await models_1.BatchModel.findOneAndUpdate({ _id: alloc.batchId, reservedQuantity: { $gte: alloc.quantity } }, { $inc: { reservedQuantity: -alloc.quantity } }, { new: true, session });
                if (!updated) {
                    throw AppError_1.AppError.conflict('Reserved stock state mismatch during commit', 'RESERVATION_MISMATCH');
                }
                if (updated.availableQuantity === 0 && updated.reservedQuantity === 0) {
                    updated.status = models_1.BatchStatus.DEPLETED;
                    await updated.save({ session });
                }
                await models_1.StockMovementModel.create([
                    {
                        productId: item.productId,
                        variantId: item.variantId ?? undefined,
                        warehouseId: alloc.warehouseId,
                        batchId: alloc.batchId,
                        type: models_1.StockMovementType.ORDER_DEDUCTION,
                        quantityDelta: 0, // already subtracted from availableQuantity at reservation
                        previousAvailable: updated.availableQuantity,
                        newAvailable: updated.availableQuantity,
                        referenceType: 'Order',
                        referenceId: orderId,
                        reason: 'Committed reserved stock on order confirmation',
                        performedBy: actorId ? new mongoose_1.Types.ObjectId(actorId) : undefined,
                    },
                ], { session });
                await syncInventoryTotals(item.productId, item.variantId, alloc.warehouseId, session);
            }
        }
    },
    /**
     * Restores reserved or deducted allocations safely when an order is cancelled or payment fails.
     */
    async restoreAllocations(allocations, fromState, orderId, actorId, reason, session) {
        for (const item of allocations) {
            for (const alloc of item.batchAllocations) {
                const incDoc = fromState === 'RESERVED'
                    ? { availableQuantity: alloc.quantity, reservedQuantity: -alloc.quantity }
                    : { availableQuantity: alloc.quantity };
                const filter = fromState === 'RESERVED'
                    ? { _id: alloc.batchId, reservedQuantity: { $gte: alloc.quantity } }
                    : { _id: alloc.batchId };
                const updated = await models_1.BatchModel.findOneAndUpdate(filter, { $inc: incDoc }, { new: true, session });
                if (!updated)
                    continue;
                if (updated.status === models_1.BatchStatus.DEPLETED && updated.expiryDate.getTime() > Date.now()) {
                    updated.status = models_1.BatchStatus.ACTIVE;
                    await updated.save({ session });
                }
                await models_1.StockMovementModel.create([
                    {
                        productId: item.productId,
                        variantId: item.variantId ?? undefined,
                        warehouseId: alloc.warehouseId,
                        batchId: alloc.batchId,
                        type: fromState === 'RESERVED'
                            ? models_1.StockMovementType.RESERVATION_RELEASE
                            : models_1.StockMovementType.ORDER_CANCELLATION_RESTORE,
                        quantityDelta: alloc.quantity,
                        previousAvailable: updated.availableQuantity - alloc.quantity,
                        newAvailable: updated.availableQuantity,
                        referenceType: 'Order',
                        referenceId: orderId,
                        reason,
                        performedBy: actorId ? new mongoose_1.Types.ObjectId(actorId) : undefined,
                    },
                ], { session });
                await syncInventoryTotals(item.productId, item.variantId, alloc.warehouseId, session);
            }
        }
    },
    async listStockMovements(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.productId === 'string' && query.productId)
            filter.productId = query.productId;
        if (typeof query.warehouseId === 'string' && query.warehouseId)
            filter.warehouseId = query.warehouseId;
        if (typeof query.batchId === 'string' && query.batchId)
            filter.batchId = query.batchId;
        if (typeof query.type === 'string' && query.type)
            filter.type = query.type;
        const [items, total] = await Promise.all([
            models_1.StockMovementModel.find(filter)
                .populate('productId', 'name sku')
                .populate('warehouseId', 'name code')
                .populate('performedBy', 'fullName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.StockMovementModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async transferStock(input, actor) {
        if (input.fromWarehouseId === input.toWarehouseId) {
            throw AppError_1.AppError.badRequest('Source and destination warehouses must be different', 'INVALID_TRANSFER');
        }
        const transfer = await (0, database_1.runInTransaction)(async (session) => {
            const transferNumber = `TRF-${Date.now().toString(36).toUpperCase()}-${crypto_1.default.randomBytes(2).toString('hex').toUpperCase()}`;
            const transferItems = [];
            for (const reqItem of input.items) {
                const srcBatch = await models_1.BatchModel.findOneAndUpdate({
                    _id: reqItem.sourceBatchId,
                    warehouseId: input.fromWarehouseId,
                    status: models_1.BatchStatus.ACTIVE,
                    availableQuantity: { $gte: reqItem.quantity },
                }, { $inc: { availableQuantity: -reqItem.quantity } }, { new: true, session });
                if (!srcBatch) {
                    throw AppError_1.AppError.conflict('Insufficient available stock in source batch for transfer', 'INSUFFICIENT_TRANSFER_STOCK');
                }
                // Upsert corresponding batch in destination warehouse
                const destBatch = await models_1.BatchModel.findOneAndUpdate({
                    productId: srcBatch.productId,
                    variantId: srcBatch.variantId ?? null,
                    warehouseId: input.toWarehouseId,
                    batchNumber: srcBatch.batchNumber,
                }, {
                    $inc: { quantityReceived: reqItem.quantity, availableQuantity: reqItem.quantity },
                    $setOnInsert: {
                        manufacturingDate: srcBatch.manufacturingDate,
                        expiryDate: srcBatch.expiryDate,
                        purchasePrice: srcBatch.purchasePrice,
                        mrp: srcBatch.mrp,
                        supplierId: srcBatch.supplierId,
                        status: models_1.BatchStatus.ACTIVE,
                    },
                }, { upsert: true, new: true, session });
                await models_1.StockMovementModel.create([
                    {
                        productId: srcBatch.productId,
                        variantId: srcBatch.variantId,
                        warehouseId: srcBatch.warehouseId,
                        batchId: srcBatch._id,
                        type: models_1.StockMovementType.TRANSFER_OUT,
                        quantityDelta: -reqItem.quantity,
                        previousAvailable: srcBatch.availableQuantity + reqItem.quantity,
                        newAvailable: srcBatch.availableQuantity,
                        reason: `Stock transfer ${transferNumber}`,
                        performedBy: actor.id,
                    },
                    {
                        productId: destBatch.productId,
                        variantId: destBatch.variantId,
                        warehouseId: destBatch.warehouseId,
                        batchId: destBatch._id,
                        type: models_1.StockMovementType.TRANSFER_IN,
                        quantityDelta: reqItem.quantity,
                        previousAvailable: destBatch.availableQuantity - reqItem.quantity,
                        newAvailable: destBatch.availableQuantity,
                        reason: `Stock transfer ${transferNumber}`,
                        performedBy: actor.id,
                    },
                ], { session });
                await syncInventoryTotals(srcBatch.productId, srcBatch.variantId, srcBatch.warehouseId, session);
                await syncInventoryTotals(destBatch.productId, destBatch.variantId, destBatch.warehouseId, session);
                transferItems.push({
                    productId: srcBatch.productId,
                    variantId: srcBatch.variantId,
                    sourceBatchId: srcBatch._id,
                    batchNumber: srcBatch.batchNumber,
                    quantity: reqItem.quantity,
                });
            }
            const [created] = await models_1.StockTransferModel.create([
                {
                    transferNumber,
                    fromWarehouseId: new mongoose_1.default.Types.ObjectId(input.fromWarehouseId),
                    toWarehouseId: new mongoose_1.default.Types.ObjectId(input.toWarehouseId),
                    items: transferItems,
                    status: models_1.StockTransferStatus.COMPLETED,
                    notes: input.notes,
                    initiatedBy: actor.id,
                    completedBy: actor.id,
                    completedAt: new Date(),
                },
            ], { session });
            return created;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'STOCK_TRANSFERRED',
            resource: 'stockTransfers',
            resourceId: transfer._id.toString(),
            after: { transferNumber: transfer.transferNumber, itemCount: transfer.items.length },
        });
        return transfer;
    },
    async listStockTransfers(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [items, total] = await Promise.all([
            models_1.StockTransferModel.find()
                .populate('fromWarehouseId', 'name code')
                .populate('toWarehouseId', 'name code')
                .populate('initiatedBy', 'fullName email')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.StockTransferModel.countDocuments(),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
};
