"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.supplierService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = require("mongoose");
const models_1 = require("../../models");
const database_1 = require("../../config/database");
const AppError_1 = require("../../utils/AppError");
const calculations_1 = require("../../utils/calculations");
const pagination_1 = require("../../utils/pagination");
const inventory_service_1 = require("../inventory/inventory.service");
const audit_service_1 = require("../../services/audit.service");
exports.supplierService = {
    async listSuppliers(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = { isArchived: false };
        if (query.isActive === 'true')
            filter.isActive = true;
        const [items, total] = await Promise.all([
            models_1.SupplierModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            models_1.SupplierModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    async createSupplier(input) {
        return models_1.SupplierModel.create({ ...input, code: String(input.code).toUpperCase() });
    },
    async getSupplierById(id) {
        const supplier = await models_1.SupplierModel.findById(id).lean();
        if (!supplier)
            throw AppError_1.AppError.notFound('Supplier not found');
        const purchaseOrders = await models_1.PurchaseOrderModel.find({ supplierId: id })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean();
        return { supplier, purchaseOrders };
    },
    async updateSupplier(id, input) {
        const supplier = await models_1.SupplierModel.findByIdAndUpdate(id, { $set: input }, { new: true });
        if (!supplier)
            throw AppError_1.AppError.notFound('Supplier not found');
        return supplier;
    },
    async archiveSupplier(id) {
        const supplier = await models_1.SupplierModel.findByIdAndUpdate(id, { $set: { isArchived: true, isActive: false } }, { new: true });
        if (!supplier)
            throw AppError_1.AppError.notFound('Supplier not found');
        return supplier;
    },
    async recordSupplierPayment(id, input) {
        const supplier = await models_1.SupplierModel.findByIdAndUpdate(id, { $push: { paymentHistory: { ...input, paidAt: new Date() } } }, { new: true });
        if (!supplier)
            throw AppError_1.AppError.notFound('Supplier not found');
        return supplier;
    },
    /**
     * Creating a Purchase Order NEVER increases stock.
     */
    async createPurchaseOrder(input, actor) {
        const supplier = await models_1.SupplierModel.findOne({ _id: input.supplierId, isArchived: false }).lean();
        if (!supplier)
            throw AppError_1.AppError.notFound('Supplier not found');
        const poItems = [];
        let subtotal = 0;
        let taxTotal = 0;
        for (const item of input.items) {
            const product = await models_1.ProductModel.findById(item.productId).lean();
            if (!product)
                throw AppError_1.AppError.notFound(`Product ${item.productId} not found`);
            const lineSub = (0, calculations_1.roundCurrency)(item.unitCost * item.orderedQuantity);
            const lineTax = (0, calculations_1.roundCurrency)((lineSub * item.taxRatePercent) / 100);
            const lineTotal = (0, calculations_1.roundCurrency)(lineSub + lineTax);
            subtotal = (0, calculations_1.roundCurrency)(subtotal + lineSub);
            taxTotal = (0, calculations_1.roundCurrency)(taxTotal + lineTax);
            poItems.push({
                productId: product._id,
                variantId: item.variantId ? new mongoose_1.Types.ObjectId(item.variantId) : undefined,
                sku: product.sku,
                productName: product.name,
                orderedQuantity: item.orderedQuantity,
                receivedQuantity: 0,
                unitCost: item.unitCost,
                taxRatePercent: item.taxRatePercent,
                lineTotal,
            });
        }
        const poNumber = `PO-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
        return models_1.PurchaseOrderModel.create({
            poNumber,
            supplierId: input.supplierId,
            warehouseId: input.warehouseId,
            items: poItems,
            subtotal,
            taxTotal,
            grandTotal: (0, calculations_1.roundCurrency)(subtotal + taxTotal),
            status: input.submitForApproval ? models_1.PurchaseOrderStatus.PENDING_APPROVAL : models_1.PurchaseOrderStatus.DRAFT,
            expectedDeliveryDate: input.expectedDeliveryDate ? new Date(input.expectedDeliveryDate) : undefined,
            notes: input.notes,
            createdBy: actor.id,
        });
    },
    async listPurchaseOrders(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const filter = {};
        if (typeof query.status === 'string' && query.status)
            filter.status = query.status;
        if (typeof query.supplierId === 'string' && query.supplierId)
            filter.supplierId = query.supplierId;
        const [items, total] = await Promise.all([
            models_1.PurchaseOrderModel.find(filter)
                .populate('supplierId', 'name code')
                .populate('warehouseId', 'name code')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.PurchaseOrderModel.countDocuments(filter),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
    /**
     * Approving a Purchase Order NEVER increases stock — only a validated Goods Receipt does.
     */
    async approvePurchaseOrder(poId, actor) {
        const po = await models_1.PurchaseOrderModel.findById(poId);
        if (!po)
            throw AppError_1.AppError.notFound('Purchase order not found');
        if (![models_1.PurchaseOrderStatus.DRAFT, models_1.PurchaseOrderStatus.PENDING_APPROVAL].includes(po.status)) {
            throw AppError_1.AppError.badRequest(`Cannot approve purchase order in status ${po.status}`, 'INVALID_PO_TRANSITION');
        }
        po.status = models_1.PurchaseOrderStatus.APPROVED;
        po.approvedBy = actor.id;
        po.approvedAt = new Date();
        await po.save();
        return po;
    },
    async rejectPurchaseOrder(poId, reason, actor) {
        const po = await models_1.PurchaseOrderModel.findById(poId);
        if (!po)
            throw AppError_1.AppError.notFound('Purchase order not found');
        if (![models_1.PurchaseOrderStatus.DRAFT, models_1.PurchaseOrderStatus.PENDING_APPROVAL].includes(po.status)) {
            throw AppError_1.AppError.badRequest(`Cannot reject purchase order in status ${po.status}`, 'INVALID_PO_TRANSITION');
        }
        po.status = models_1.PurchaseOrderStatus.REJECTED;
        po.rejectionReason = reason;
        po.rejectedBy = actor.id;
        po.rejectedAt = new Date();
        await po.save();
        return po;
    },
    /**
     * Transactional Goods Receipt: prevents duplicate receipts via idempotencyKey,
     * validates quantities against PO remaining balance, creates batches, increases inventory, logs stock movements.
     */
    async receiveGoodsReceipt(poId, input, actor) {
        // Idempotency check
        const existingGrn = await models_1.GoodsReceiptModel.findOne({ idempotencyKey: input.idempotencyKey }).lean();
        if (existingGrn) {
            return existingGrn;
        }
        const grn = await (0, database_1.runInTransaction)(async (session) => {
            const po = await models_1.PurchaseOrderModel.findById(poId).session(session);
            if (!po)
                throw AppError_1.AppError.notFound('Purchase order not found');
            if (![models_1.PurchaseOrderStatus.APPROVED, models_1.PurchaseOrderStatus.PARTIALLY_RECEIVED].includes(po.status)) {
                throw AppError_1.AppError.badRequest(`Goods can only be received for APPROVED or PARTIALLY_RECEIVED purchase orders (current: ${po.status})`, 'INVALID_PO_STATUS');
            }
            const grnNumber = `GRN-${new Date().getFullYear()}-${crypto_1.default.randomBytes(3).toString('hex').toUpperCase()}`;
            const grnItems = [];
            for (const item of input.items) {
                const mfg = new Date(item.manufacturingDate);
                const exp = new Date(item.expiryDate);
                if (exp.getTime() <= Date.now() || exp.getTime() <= mfg.getTime()) {
                    throw AppError_1.AppError.badRequest(`Invalid or expired batch dates for batch ${item.batchNumber}`, 'INVALID_BATCH_DATES');
                }
                const poLine = po.items.find((l) => l.productId.toString() === item.productId &&
                    String(l.variantId ?? '') === String(item.variantId ?? ''));
                if (!poLine) {
                    throw AppError_1.AppError.badRequest(`Product ${item.productId} is not part of purchase order ${po.poNumber}`);
                }
                const remainingAllowed = poLine.orderedQuantity - poLine.receivedQuantity;
                if (item.receivedQuantity > remainingAllowed) {
                    throw AppError_1.AppError.badRequest(`Received quantity (${item.receivedQuantity}) exceeds remaining ordered quantity (${remainingAllowed}) for ${poLine.productName}`, 'EXCEEDS_ORDERED_QUANTITY');
                }
                poLine.receivedQuantity += item.receivedQuantity;
                const batch = await models_1.BatchModel.findOneAndUpdate({
                    productId: item.productId,
                    variantId: item.variantId ?? null,
                    warehouseId: po.warehouseId,
                    batchNumber: item.batchNumber.toUpperCase(),
                }, {
                    $inc: { quantityReceived: item.receivedQuantity, availableQuantity: item.receivedQuantity },
                    $setOnInsert: {
                        manufacturingDate: mfg,
                        expiryDate: exp,
                        purchasePrice: item.unitCost,
                        supplierId: po.supplierId,
                        status: models_1.BatchStatus.ACTIVE,
                    },
                }, { upsert: true, new: true, session });
                await models_1.StockMovementModel.create([
                    {
                        productId: batch.productId,
                        variantId: batch.variantId,
                        warehouseId: batch.warehouseId,
                        batchId: batch._id,
                        type: models_1.StockMovementType.GOODS_RECEIPT,
                        quantityDelta: item.receivedQuantity,
                        previousAvailable: batch.availableQuantity - item.receivedQuantity,
                        newAvailable: batch.availableQuantity,
                        referenceType: 'PurchaseOrder',
                        referenceId: po._id,
                        reason: `Goods receipt ${grnNumber} (Invoice: ${input.supplierInvoiceNumber})`,
                        performedBy: actor.id,
                    },
                ], { session });
                await inventory_service_1.inventoryService.syncInventoryTotals(batch.productId, batch.variantId, batch.warehouseId, session);
                await models_1.InventoryModel.updateOne({ productId: batch.productId, variantId: batch.variantId ?? null, warehouseId: batch.warehouseId }, { $set: { lastRestockedAt: new Date() } }, { session });
                grnItems.push({
                    productId: new mongoose_1.Types.ObjectId(item.productId),
                    variantId: item.variantId ? new mongoose_1.Types.ObjectId(item.variantId) : undefined,
                    batchNumber: item.batchNumber.toUpperCase(),
                    receivedQuantity: item.receivedQuantity,
                    rejectedQuantity: item.rejectedQuantity,
                    manufacturingDate: mfg,
                    expiryDate: exp,
                    unitCost: item.unitCost,
                    batchId: batch._id,
                });
            }
            const allFullyReceived = po.items.every((l) => l.receivedQuantity >= l.orderedQuantity);
            po.status = allFullyReceived ? models_1.PurchaseOrderStatus.RECEIVED : models_1.PurchaseOrderStatus.PARTIALLY_RECEIVED;
            await po.save({ session });
            const [createdGrn] = await models_1.GoodsReceiptModel.create([
                {
                    grnNumber,
                    idempotencyKey: input.idempotencyKey,
                    purchaseOrderId: po._id,
                    supplierId: po.supplierId,
                    warehouseId: po.warehouseId,
                    supplierInvoiceNumber: input.supplierInvoiceNumber,
                    items: grnItems,
                    receivedBy: new mongoose_1.Types.ObjectId(actor.id),
                    notes: input.notes,
                },
            ], { session });
            return createdGrn;
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'GOODS_RECEIVED',
            resource: 'goodsReceipts',
            resourceId: grn._id.toString(),
            after: { grnNumber: grn.grnNumber, poId },
        });
        return grn;
    },
    async listGoodsReceipts(query) {
        const { page, limit, skip } = (0, pagination_1.parsePagination)(query);
        const [items, total] = await Promise.all([
            models_1.GoodsReceiptModel.find()
                .populate('purchaseOrderId', 'poNumber status')
                .populate('supplierId', 'name code')
                .populate('warehouseId', 'name code')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.GoodsReceiptModel.countDocuments(),
        ]);
        return { items, meta: (0, pagination_1.buildPaginationMeta)(total, page, limit) };
    },
};
