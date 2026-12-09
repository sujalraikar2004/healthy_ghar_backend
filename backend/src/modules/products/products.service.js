"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productService = void 0;
const models_1 = require("../../models");
const AppError_1 = require("../../utils/AppError");
const pagination_1 = require("../../utils/pagination");
const sanitize_1 = require("../../utils/sanitize");
const audit_service_1 = require("../../services/audit.service");
const getSaleableStockMap = async (productIds) => {
    const now = new Date();
    const stockAgg = await models_1.BatchModel.aggregate([
        {
            $match: {
                productId: { $in: productIds },
                status: models_1.BatchStatus.ACTIVE,
                availableQuantity: { $gt: 0 },
                expiryDate: { $gt: now },
            },
        },
        {
            $group: {
                _id: '$productId',
                availableQuantity: { $sum: '$availableQuantity' },
            },
        },
    ]);
    return new Map(stockAgg.map((row) => [String(row._id), row.availableQuantity]));
};
const getVariantStockMap = async (variantIds) => {
    if (!variantIds.length)
        return new Map();
    const now = new Date();
    const stockAgg = await models_1.BatchModel.aggregate([
        { $match: { variantId: { $in: variantIds }, status: models_1.BatchStatus.ACTIVE, availableQuantity: { $gt: 0 }, expiryDate: { $gt: now } } },
        { $group: { _id: '$variantId', availableQuantity: { $sum: '$availableQuantity' } } },
    ]);
    return new Map(stockAgg.map((row) => [String(row._id), row.availableQuantity]));
};
const parseList = (value) => typeof value === 'string' ? value.split(',').map((item) => item.trim()).filter(Boolean) : [];
const parseAttributeFilters = (value) => parseList(value).map((item) => {
    const separator = item.indexOf(':');
    return separator > 0 ? { name: item.slice(0, separator).trim(), value: item.slice(separator + 1).trim() } : null;
}).filter(Boolean);
const incrementFacet = (map, key, label) => {
    if (!label)
        return;
    const bucket = map.get(key) || { value: key, label, count: 0 };
    bucket.count += 1;
    map.set(key, bucket);
};
exports.productService = {
    /**
     * Public catalogue search/filter/sort/pagination.
     * Only exposes published, active, non-archived products and NEVER exposes costPrice.
     */
    async listPublicProducts(query) {
        const { page, limit, skip, sortBy, sortOrder } = (0, pagination_1.parsePagination)(query, {
            allowedSortFields: ['createdAt', 'sellingPrice', 'name', 'averageRating', 'totalSold'],
            defaultSortBy: 'createdAt',
        });
        const filter = {
            isPublished: true,
            isActive: true,
            isArchived: false,
        };
        if (typeof query.category === 'string' && query.category) {
            const cat = await models_1.CategoryModel.findOne({
                $or: [{ slug: query.category }, ...(query.category.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: query.category }] : [])],
            }).lean();
            if (!cat) {
                return { items: [], meta: (0, pagination_1.buildPaginationMeta)(0, page, limit) };
            }
            filter.categoryId = cat._id;
        }
        if (typeof query.brand === 'string' && query.brand) {
            const brand = await models_1.BrandModel.findOne({
                $or: [{ slug: query.brand }, ...(query.brand.match(/^[0-9a-fA-F]{24}$/) ? [{ _id: query.brand }] : [])],
            }).lean();
            if (!brand) {
                return { items: [], meta: (0, pagination_1.buildPaginationMeta)(0, page, limit) };
            }
            filter.brandId = brand._id;
        }
        if (typeof query.productType === 'string' && query.productType) {
            filter.productType = query.productType;
        }
        if (typeof query.dosageForm === 'string' && query.dosageForm) {
            filter.dosageForm = { $in: parseList(query.dosageForm) };
        }
        if (typeof query.manufacturer === 'string' && query.manufacturer) {
            filter.manufacturer = { $in: parseList(query.manufacturer).map((value) => new RegExp((0, sanitize_1.escapeRegex)(value), 'i')) };
        }
        if (typeof query.scheduleClass === 'string' && query.scheduleClass) {
            filter.scheduleClass = { $in: parseList(query.scheduleClass) };
        }
        if (query.requiresPrescription === 'true')
            filter.requiresPrescription = true;
        if (query.requiresPrescription === 'false')
            filter.requiresPrescription = false;
        const minPrice = Number(query.minPrice);
        const maxPrice = Number(query.maxPrice);
        if (!Number.isNaN(minPrice) || !Number.isNaN(maxPrice)) {
            const priceFilter = {};
            if (!Number.isNaN(minPrice))
                priceFilter.$gte = minPrice;
            if (!Number.isNaN(maxPrice))
                priceFilter.$lte = maxPrice;
            filter.sellingPrice = priceFilter;
        }
        if (typeof query.search === 'string' && query.search.trim()) {
            const rx = new RegExp((0, sanitize_1.escapeRegex)(query.search.trim()), 'i');
            const matchingVariants = await models_1.ProductVariantModel.find({ $or: [{ sku: rx }, { label: rx }, { packSize: rx }, { strength: rx }, { 'details.name': rx }, { 'details.composition': rx }, { 'details.tags': rx }] }).select('productId').lean();
            filter.$or = [{ name: rx }, { composition: rx }, { shortDescription: rx }, { tags: rx }, { _id: { $in: matchingVariants.map((variant) => variant.productId) } }];
        }
        const attributeFilters = parseAttributeFilters(query.attributes);
        if (attributeFilters.length) {
            const matchingVariants = await models_1.ProductVariantModel.find({
                isActive: true,
                variantGroups: { $all: attributeFilters.map((attribute) => ({ $elemMatch: { name: attribute.name, value: attribute.value } })) },
            }).select('productId').lean();
            filter.$and = [{ _id: { $in: matchingVariants.map((variant) => variant.productId) } }];
        }
        const [products, total] = await Promise.all([
            models_1.ProductModel.find(filter)
                .select('-costPrice')
                .populate('categoryId', 'name slug')
                .populate('brandId', 'name slug logoUrl')
                .sort({ [sortBy]: sortOrder })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.ProductModel.countDocuments(filter),
        ]);
        const stockMap = await getSaleableStockMap(products.map((p) => p._id));
        const publicVariants = await models_1.ProductVariantModel.find({ productId: { $in: products.map((p) => p._id) }, isActive: true }).select('-costPrice').populate('details.categoryId', 'name slug').populate('details.brandId', 'name slug logoUrl').lean();
        const publicVariantsByProduct = new Map();
        for (const variant of publicVariants) {
            const key = String(variant.productId);
            if (!publicVariantsByProduct.has(key))
                publicVariantsByProduct.set(key, []);
            publicVariantsByProduct.get(key).push({ ...variant, productDetails: variant.details || {}, images: variant.images?.length ? variant.images : (variant.imageUrl ? [{ url: variant.imageUrl, isPrimary: true, sortOrder: 0 }] : []) });
        }
        const items = products.map((p) => ({
            ...p,
            variants: publicVariantsByProduct.get(p._id.toString()) || [],
            inStock: (stockMap.get(p._id.toString()) ?? 0) > 0,
            availableQuantity: stockMap.get(p._id.toString()) ?? 0,
        }));
        const facetProducts = await models_1.ProductModel.find(filter).select('brandId categoryId dosageForm manufacturer scheduleClass requiresPrescription').populate('brandId', 'name slug').populate('categoryId', 'name slug').lean();
        const facetMaps = { brands: new Map(), categories: new Map(), dosageForms: new Map(), manufacturers: new Map(), schedules: new Map(), prescription: new Map() };
        for (const product of facetProducts) {
            incrementFacet(facetMaps.brands, String(product.brandId?._id || product.brandId || ''), product.brandId?.name || String(product.brandId || ''));
            incrementFacet(facetMaps.categories, String(product.categoryId?._id || product.categoryId || ''), product.categoryId?.name || String(product.categoryId || ''));
            incrementFacet(facetMaps.dosageForms, product.dosageForm, product.dosageForm);
            incrementFacet(facetMaps.manufacturers, product.manufacturer, product.manufacturer);
            incrementFacet(facetMaps.schedules, product.scheduleClass, product.scheduleClass);
            incrementFacet(facetMaps.prescription, product.requiresPrescription ? 'rx' : 'otc', product.requiresPrescription ? 'Prescription Required' : 'Over The Counter');
        }
        const facetVariants = await models_1.ProductVariantModel.find({ productId: { $in: facetProducts.map((product) => product._id) }, isActive: true }).select('variantGroups').lean();
        const attributes = new Map();
        for (const variant of facetVariants) {
            for (const group of variant.variantGroups || []) {
                const groupMap = attributes.get(group.name) || new Map();
                incrementFacet(groupMap, group.value, group.value);
                attributes.set(group.name, groupMap);
            }
        }
        return {
            items,
            meta: (0, pagination_1.buildPaginationMeta)(total, page, limit),
            facets: {
                brands: [...facetMaps.brands.values()].sort((a, b) => b.count - a.count),
                categories: [...facetMaps.categories.values()].sort((a, b) => b.count - a.count),
                dosageForms: [...facetMaps.dosageForms.values()].sort((a, b) => b.count - a.count),
                manufacturers: [...facetMaps.manufacturers.values()].sort((a, b) => b.count - a.count),
                schedules: [...facetMaps.schedules.values()].sort((a, b) => b.count - a.count),
                prescription: [...facetMaps.prescription.values()].sort((a, b) => b.count - a.count),
                attributes: Object.fromEntries([...attributes.entries()].map(([name, values]) => [name, [...values.values()].sort((a, b) => b.count - a.count)])),
            },
        };
    },
    async getPublicProductBySlug(slug) {
        const product = await models_1.ProductModel.findOne({
            slug: slug.toLowerCase(),
            isPublished: true,
            isActive: true,
            isArchived: false,
        })
            .select('-costPrice')
            .populate('categoryId', 'name slug isReturnable returnWindowDays')
            .populate('brandId', 'name slug logoUrl manufacturerName')
            .lean();
        if (!product) {
            throw AppError_1.AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
        }
        const [variants, stockMap] = await Promise.all([
            models_1.ProductVariantModel.find({ productId: product._id, isActive: true }).select('-costPrice').populate('details.categoryId', 'name slug').populate('details.brandId', 'name slug logoUrl').lean(),
            getSaleableStockMap([product._id]),
        ]);
        const variantStockMap = await getVariantStockMap(variants.map((variant) => variant._id));
        const availableQuantity = stockMap.get(product._id.toString()) ?? 0;
        return {
            ...product,
            variants: variants.map((variant) => ({
                ...variant,
                productDetails: variant.details || {},
                images: variant.images?.length ? variant.images : (variant.imageUrl ? [{ url: variant.imageUrl, isPrimary: true, sortOrder: 0 }] : []),
                inStock: (variantStockMap.get(String(variant._id)) ?? 0) > 0,
                availableQuantity: variantStockMap.get(String(variant._id)) ?? 0,
            })),
            inStock: availableQuantity > 0,
            availableQuantity,
        };
    },
    async adminListProducts(query) {
        const { page, limit, skip, sortBy, sortOrder } = (0, pagination_1.parsePagination)(query, {
            allowedSortFields: ['createdAt', 'updatedAt', 'name', 'sellingPrice', 'mrp', 'sku'],
        });
        const filter = {};
        if (query.isArchived !== 'true')
            filter.isArchived = false;
        if (query.isPublished === 'true')
            filter.isPublished = true;
        if (query.isPublished === 'false')
            filter.isPublished = false;
        if (typeof query.categoryId === 'string' && query.categoryId)
            filter.categoryId = query.categoryId;
        if (typeof query.brandId === 'string' && query.brandId)
            filter.brandId = query.brandId;
        if (typeof query.search === 'string' && query.search.trim()) {
            const rx = new RegExp((0, sanitize_1.escapeRegex)(query.search.trim()), 'i');
            const matchingVariants = await models_1.ProductVariantModel.find({ $or: [{ sku: rx }, { label: rx }, { packSize: rx }, { strength: rx }, { 'details.name': rx }, { 'details.composition': rx }, { 'details.tags': rx }] }).select('productId').lean();
            filter.$or = [{ name: rx }, { sku: rx }, { composition: rx }, { _id: { $in: matchingVariants.map((variant) => variant.productId) } }];
        }
        const [items, total] = await Promise.all([
            models_1.ProductModel.find(filter)
                .select('+costPrice')
                .populate('categoryId', 'name slug')
                .populate('brandId', 'name slug')
                .sort({ [sortBy]: sortOrder })
                .skip(skip)
                .limit(limit)
                .lean(),
            models_1.ProductModel.countDocuments(filter),
        ]);
        const stockMap = await getSaleableStockMap(items.map((p) => p._id));
        const variants = await models_1.ProductVariantModel.find({ productId: { $in: items.map((p) => p._id) }, isActive: true }).select('-costPrice').populate('details.categoryId', 'name slug').populate('details.brandId', 'name slug logoUrl').lean();
        const variantsByProduct = new Map();
        for (const variant of variants) {
            const key = String(variant.productId);
            if (!variantsByProduct.has(key))
                variantsByProduct.set(key, []);
            variantsByProduct.get(key).push({ ...variant, productDetails: variant.details || {}, images: variant.images?.length ? variant.images : (variant.imageUrl ? [{ url: variant.imageUrl, isPrimary: true, sortOrder: 0 }] : []) });
        }
        return {
            items: items.map((p) => ({ ...p, variants: variantsByProduct.get(p._id.toString()) || [], availableQuantity: stockMap.get(p._id.toString()) ?? 0 })),
            meta: (0, pagination_1.buildPaginationMeta)(total, page, limit),
        };
    },
    async createProduct(input, actor) {
        if (Number(input.sellingPrice) > Number(input.mrp)) {
            throw AppError_1.AppError.badRequest('Selling price cannot exceed MRP', 'INVALID_PRICING');
        }
        const slug = input.slug ? (0, sanitize_1.slugify)(String(input.slug)) : (0, sanitize_1.slugify)(`${input.name}-${input.sku}`);
        const product = await models_1.ProductModel.create({
            ...input,
            slug,
            sku: String(input.sku).toUpperCase(),
        });
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PRODUCT_CREATED',
            resource: 'products',
            resourceId: product._id.toString(),
            after: { name: product.name, sku: product.sku, sellingPrice: product.sellingPrice },
        });
        return product;
    },
    async updateProduct(id, input, actor) {
        const product = await models_1.ProductModel.findById(id).select('+costPrice');
        if (!product)
            throw AppError_1.AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
        const newMrp = input.mrp !== undefined ? Number(input.mrp) : product.mrp;
        const newSelling = input.sellingPrice !== undefined ? Number(input.sellingPrice) : product.sellingPrice;
        if (newSelling > newMrp) {
            throw AppError_1.AppError.badRequest('Selling price cannot exceed MRP', 'INVALID_PRICING');
        }
        const before = {
            name: product.name,
            sellingPrice: product.sellingPrice,
            isPublished: product.isPublished,
            isActive: product.isActive,
        };
        if (input.slug)
            input.slug = (0, sanitize_1.slugify)(String(input.slug));
        if (input.sku)
            input.sku = String(input.sku).toUpperCase();
        Object.assign(product, input);
        await product.save();
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PRODUCT_UPDATED',
            resource: 'products',
            resourceId: product._id.toString(),
            before,
            after: {
                name: product.name,
                sellingPrice: product.sellingPrice,
                isPublished: product.isPublished,
                isActive: product.isActive,
            },
        });
        return product;
    },
    async archiveProduct(id, actor) {
        const product = await models_1.ProductModel.findByIdAndUpdate(id, { $set: { isArchived: true, isPublished: false, isActive: false } }, { new: true });
        if (!product)
            throw AppError_1.AppError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
        await audit_service_1.auditService.record({
            actorId: actor.id,
            actorEmail: actor.email,
            actorRole: actor.roles.join(','),
            action: 'PRODUCT_ARCHIVED',
            resource: 'products',
            resourceId: id,
        });
        return product;
    },
    async createVariant(productId, input) {
        const product = await models_1.ProductModel.findById(productId).lean();
        if (!product)
            throw AppError_1.AppError.notFound('Product not found');
        if (input.parentVariantId) {
            const parent = await models_1.ProductVariantModel.findOne({ _id: input.parentVariantId, productId, isActive: true }).lean();
            if (!parent)
                throw AppError_1.AppError.badRequest('Parent variant does not belong to this product or is inactive', 'INVALID_PARENT_VARIANT');
        }
        if (Number(input.sellingPrice) > Number(input.mrp)) {
            throw AppError_1.AppError.badRequest('Variant selling price cannot exceed MRP');
        }
        if (input.costPrice !== undefined && Number(input.costPrice) > Number(input.sellingPrice)) {
            throw AppError_1.AppError.badRequest('Variant cost price cannot exceed selling price');
        }
        const duplicate = await models_1.ProductVariantModel.findOne({ productId, sku: String(input.sku).toUpperCase() }).lean();
        if (duplicate)
            throw AppError_1.AppError.conflict('Variant SKU already exists for this product', 'VARIANT_SKU_EXISTS');
        const images = input.images?.length ? input.images : (input.imageUrl ? [{ url: input.imageUrl, isPrimary: true, sortOrder: 0 }] : []);
        return models_1.ProductVariantModel.create({
            ...input,
            productId,
            sku: String(input.sku).toUpperCase(),
            images,
        });
    },
    async updateVariant(productId, variantId, input) {
        const variant = await models_1.ProductVariantModel.findOne({ _id: variantId, productId });
        if (!variant)
            throw AppError_1.AppError.notFound('Product variant not found', 'VARIANT_NOT_FOUND');
        if (input.parentVariantId) {
            if (String(input.parentVariantId) === String(variantId))
                throw AppError_1.AppError.badRequest('A variant cannot be its own parent', 'INVALID_PARENT_VARIANT');
            const parent = await models_1.ProductVariantModel.findOne({ _id: input.parentVariantId, productId, isActive: true }).lean();
            if (!parent)
                throw AppError_1.AppError.badRequest('Parent variant does not belong to this product or is inactive', 'INVALID_PARENT_VARIANT');
        }
        if (input.sellingPrice !== undefined || input.mrp !== undefined) {
            const mrp = input.mrp !== undefined ? Number(input.mrp) : variant.mrp;
            const sellingPrice = input.sellingPrice !== undefined ? Number(input.sellingPrice) : variant.sellingPrice;
            if (sellingPrice > mrp)
                throw AppError_1.AppError.badRequest('Variant selling price cannot exceed MRP', 'INVALID_PRICING');
        }
        if (input.costPrice !== undefined && Number(input.costPrice) > Number(input.sellingPrice ?? variant.sellingPrice))
            throw AppError_1.AppError.badRequest('Variant cost price cannot exceed selling price', 'INVALID_PRICING');
        if (input.sku)
            input.sku = String(input.sku).toUpperCase();
        if (input.images && !input.images.length && input.imageUrl)
            input.images = [{ url: input.imageUrl, isPrimary: true, sortOrder: 0 }];
        Object.assign(variant, input);
        await variant.save();
        return variant;
    },
    async archiveVariant(productId, variantId) {
        const variant = await models_1.ProductVariantModel.findOneAndUpdate({ _id: variantId, productId }, { $set: { isActive: false } }, { new: true });
        if (!variant)
            throw AppError_1.AppError.notFound('Product variant not found', 'VARIANT_NOT_FOUND');
        return variant;
    },
    async bulkImport(products, actor) {
        const results = { created: 0, skipped: 0, errors: [] };
        for (const item of products) {
            try {
                await this.createProduct(item, actor);
                results.created += 1;
            }
            catch (err) {
                results.skipped += 1;
                results.errors.push({
                    sku: String(item.sku ?? 'UNKNOWN'),
                    message: err instanceof Error ? err.message : 'Failed to import product',
                });
            }
        }
        return results;
    },
    async bulkExport() {
        return models_1.ProductModel.find({ isArchived: false })
            .select('+costPrice')
            .populate('categoryId', 'name slug')
            .populate('brandId', 'name slug')
            .lean();
    },
};
