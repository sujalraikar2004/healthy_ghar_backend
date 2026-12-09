"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cartService = exports.getShippingPolicy = exports.evaluateCouponServerSide = void 0;
const models_1 = require("../../models");
const AppError_1 = require("../../utils/AppError");
const calculations_1 = require("../../utils/calculations");
const evaluateCouponServerSide = async (params) => {
    const normalizedCode = params.code.trim().toUpperCase();
    const coupon = await models_1.CouponModel.findOne({
        code: normalizedCode,
        isActive: true,
        isArchived: false,
    }).lean();
    if (!coupon) {
        throw AppError_1.AppError.badRequest('Coupon code is invalid or inactive', 'COUPON_INVALID');
    }
    const now = Date.now();
    if (now < new Date(coupon.startDate).getTime() || now > new Date(coupon.expiryDate).getTime()) {
        throw AppError_1.AppError.badRequest('Coupon is not valid at this time', 'COUPON_EXPIRED');
    }
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
        throw AppError_1.AppError.badRequest('Coupon usage limit has been reached', 'COUPON_LIMIT_REACHED');
    }
    if (params.customerId) {
        const userUsageCount = await models_1.CouponUsageModel.countDocuments({
            couponId: coupon._id,
            customerId: params.customerId,
        });
        if (userUsageCount >= coupon.perCustomerLimit) {
            throw AppError_1.AppError.badRequest('You have already reached the usage limit for this coupon', 'COUPON_USER_LIMIT');
        }
    }
    // Filter eligible items if product or category restrictions exist
    const allowedProducts = new Set(coupon.applicableProductIds.map((id) => id.toString()));
    const allowedCategories = new Set(coupon.applicableCategoryIds.map((id) => id.toString()));
    let eligibleSubtotal = params.subtotal;
    if (allowedProducts.size > 0 || allowedCategories.size > 0) {
        eligibleSubtotal = (0, calculations_1.roundCurrency)(params.items
            .filter((item) => (allowedProducts.size > 0 && allowedProducts.has(item.productId)) ||
            (allowedCategories.size > 0 && allowedCategories.has(item.categoryId)))
            .reduce((sum, i) => sum + i.lineSubtotal, 0));
        if (eligibleSubtotal <= 0) {
            throw AppError_1.AppError.badRequest('Coupon does not apply to any items in your cart', 'COUPON_NOT_APPLICABLE');
        }
    }
    if (eligibleSubtotal < coupon.minOrderAmount) {
        throw AppError_1.AppError.badRequest(`Minimum eligible order amount of INR ${coupon.minOrderAmount} is required for this coupon`, 'COUPON_MIN_AMOUNT');
    }
    let discountAmount = coupon.discountType === models_1.DiscountType.PERCENTAGE
        ? (0, calculations_1.roundCurrency)((eligibleSubtotal * coupon.discountValue) / 100)
        : (0, calculations_1.roundCurrency)(coupon.discountValue);
    if (coupon.maxDiscountAmount !== undefined && coupon.maxDiscountAmount !== null) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
    }
    discountAmount = Math.min(discountAmount, eligibleSubtotal);
    return {
        couponId: coupon._id.toString(),
        code: coupon.code,
        discountAmount,
    };
};
exports.evaluateCouponServerSide = evaluateCouponServerSide;
const getShippingPolicy = async () => {
    const settings = await models_1.SystemSettingModel.find({
        key: { $in: ['shipping.baseFee', 'shipping.freeDeliveryThreshold'] },
    }).lean();
    const map = new Map(settings.map((s) => [s.key, Number(s.value)]));
    return {
        baseFee: Number.isFinite(map.get('shipping.baseFee')) ? map.get('shipping.baseFee') : 49,
        freeDeliveryThreshold: Number.isFinite(map.get('shipping.freeDeliveryThreshold'))
            ? map.get('shipping.freeDeliveryThreshold')
            : 499,
    };
};
exports.getShippingPolicy = getShippingPolicy;
const getOrCreateCart = async (identity) => {
    if (identity.userId) {
        let cart = await models_1.CartModel.findOne({ userId: identity.userId });
        if (!cart) {
            cart = await models_1.CartModel.create({ userId: identity.userId, items: [] });
        }
        return cart;
    }
    if (identity.guestToken) {
        let cart = await models_1.CartModel.findOne({ guestToken: identity.guestToken });
        if (!cart) {
            cart = await models_1.CartModel.create({
                guestToken: identity.guestToken,
                items: [],
                expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            });
        }
        return cart;
    }
    throw AppError_1.AppError.unauthorized('Authentication or guest cart token required');
};
exports.cartService = {
    async hydrateCart(cart, customerId) {
        const hydratedItems = [];
        let requiresPrescription = false;
        let migratedLegacyVariant = false;
        for (const item of cart.items) {
            const product = await models_1.ProductModel.findOne({
                _id: item.productId,
                isPublished: true,
                isActive: true,
                isArchived: false,
            })
                .select('-costPrice')
                .lean();
            if (!product)
                continue;
            let unitPrice = product.sellingPrice;
            let unitMrp = product.mrp;
            let sku = product.sku;
            let variantLabel;
            let variantImageUrl = product.images?.find((image) => image.isPrimary)?.url || product.images?.[0]?.url;
            // Older frontend versions used the product ID as the fallback
            // variant ID. A base product pack has no ProductVariant record.
            const isLegacyBaseVariant = item.variantId && item.variantId.toString() === product._id.toString();
            const effectiveVariantId = isLegacyBaseVariant ? null : item.variantId;
            if (isLegacyBaseVariant) {
                item.variantId = undefined;
                migratedLegacyVariant = true;
            }
            if (effectiveVariantId) {
                const variant = await models_1.ProductVariantModel.findOne({
                    _id: effectiveVariantId,
                    productId: product._id,
                    isActive: true,
                })
                    .select('-costPrice')
                    .lean();
                if (!variant) {
                    // Remove stale/deleted variant references and continue as
                    // the product's base pack so the customer can recover.
                    item.variantId = undefined;
                    migratedLegacyVariant = true;
                }
                else {
                    unitPrice = variant.sellingPrice;
                    unitMrp = variant.mrp;
                    sku = variant.sku;
                    variantLabel = variant.label;
                    variantImageUrl = variant.images?.find((image) => image.isPrimary)?.url || variant.images?.[0]?.url || variant.imageUrl || variantImageUrl;
                }
            }
            const minExpiry = new Date(Date.now() + (product.minSaleableDaysBeforeExpiry ?? 0) * 24 * 60 * 60 * 1000);
            const stockAgg = await models_1.BatchModel.aggregate([
                {
                    $match: {
                        productId: product._id,
                        variantId: effectiveVariantId ?? null,
                        status: models_1.BatchStatus.ACTIVE,
                        availableQuantity: { $gt: 0 },
                        expiryDate: { $gt: minExpiry },
                    },
                },
                { $group: { _id: null, available: { $sum: '$availableQuantity' } } },
            ]);
            const availableQuantity = stockAgg[0]?.available ?? 0;
            if (product.requiresPrescription)
                requiresPrescription = true;
            hydratedItems.push({
                itemId: item._id.toString(),
                productId: product._id.toString(),
                variantId: effectiveVariantId?.toString() ?? null,
                categoryId: product.categoryId.toString(),
                name: product.name,
                slug: product.slug,
                sku,
                variantLabel,
                imageUrl: variantImageUrl,
                requiresPrescription: product.requiresPrescription,
                unitMrp,
                unitPrice,
                taxRatePercent: product.taxRatePercent,
                quantity: item.quantity,
                availableQuantity,
                inStock: availableQuantity >= item.quantity,
                lineSubtotal: (0, calculations_1.roundCurrency)(unitPrice * item.quantity),
            });
        }
        if (migratedLegacyVariant)
            await cart.save();
        const rawSubtotal = (0, calculations_1.roundCurrency)(hydratedItems.reduce((s, i) => s + i.lineSubtotal, 0));
        let couponDiscount = 0;
        let appliedCoupon = null;
        let couponError = null;
        if (cart.couponCode && hydratedItems.length > 0) {
            try {
                appliedCoupon = await (0, exports.evaluateCouponServerSide)({
                    code: cart.couponCode,
                    customerId,
                    items: hydratedItems.map((i) => ({
                        productId: i.productId,
                        categoryId: i.categoryId,
                        lineSubtotal: i.lineSubtotal,
                    })),
                    subtotal: rawSubtotal,
                });
                couponDiscount = appliedCoupon.discountAmount;
            }
            catch (err) {
                couponError = err instanceof Error ? err.message : 'Coupon no longer valid';
            }
        }
        const shippingPolicy = await (0, exports.getShippingPolicy)();
        const deliveryFee = hydratedItems.length === 0
            ? 0
            : rawSubtotal - couponDiscount >= shippingPolicy.freeDeliveryThreshold
                ? 0
                : shippingPolicy.baseFee;
        const totals = (0, calculations_1.calculateOrderTotals)(hydratedItems.map((i) => ({
            unitPrice: i.unitPrice,
            quantity: i.quantity,
            taxRatePercent: i.taxRatePercent,
        })), couponDiscount, deliveryFee);
        return {
            cartId: cart._id.toString(),
            items: hydratedItems,
            requiresPrescription,
            appliedCoupon,
            couponError,
            summary: {
                itemCount: hydratedItems.reduce((s, i) => s + i.quantity, 0),
                subtotal: totals.subtotal,
                discountTotal: totals.discountTotal,
                taxTotal: totals.taxTotal,
                deliveryFee: totals.deliveryFee,
                grandTotal: totals.grandTotal,
                currency: 'INR',
            },
        };
    },
    async getCart(identity) {
        const cart = await getOrCreateCart(identity);
        return this.hydrateCart(cart, identity.userId);
    },
    async addItem(identity, input) {
        const product = await models_1.ProductModel.findOne({
            _id: input.productId,
            isPublished: true,
            isActive: true,
            isArchived: false,
        }).lean();
        if (!product)
            throw AppError_1.AppError.notFound('Product not available', 'PRODUCT_NOT_FOUND');
        if (input.variantId) {
            const variant = await models_1.ProductVariantModel.findOne({ _id: input.variantId, productId: product._id, isActive: true }).lean();
            if (!variant)
                throw AppError_1.AppError.badRequest('Selected product variant is unavailable', 'VARIANT_UNAVAILABLE');
        }
        const cart = await getOrCreateCart(identity);
        const existing = cart.items.find((i) => i.productId.toString() === input.productId &&
            String(i.variantId ?? '') === String(input.variantId ?? ''));
        if (existing) {
            existing.quantity = Math.min(100, existing.quantity + input.quantity);
        }
        else {
            cart.items.push({
                productId: product._id,
                variantId: (input.variantId ?? undefined),
                quantity: input.quantity,
                addedAt: new Date(),
            });
        }
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async updateItemQuantity(identity, itemId, quantity) {
        const cart = await getOrCreateCart(identity);
        const idx = cart.items.findIndex((i) => i._id.toString() === itemId);
        if (idx === -1)
            throw AppError_1.AppError.notFound('Cart item not found', 'CART_ITEM_NOT_FOUND');
        if (quantity <= 0) {
            cart.items.splice(idx, 1);
        }
        else {
            cart.items[idx].quantity = Math.min(100, quantity);
        }
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async removeItem(identity, itemId) {
        const cart = await getOrCreateCart(identity);
        cart.items = cart.items.filter((i) => i._id.toString() !== itemId);
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async clearCart(identity) {
        const cart = await getOrCreateCart(identity);
        cart.items = [];
        cart.couponCode = undefined;
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async applyCoupon(identity, code) {
        const cart = await getOrCreateCart(identity);
        const hydratedBefore = await this.hydrateCart(cart, identity.userId);
        if (hydratedBefore.items.length === 0) {
            throw AppError_1.AppError.badRequest('Cannot apply coupon to an empty cart');
        }
        await (0, exports.evaluateCouponServerSide)({
            code,
            customerId: identity.userId,
            items: hydratedBefore.items.map((i) => ({
                productId: i.productId,
                categoryId: i.categoryId,
                lineSubtotal: i.lineSubtotal,
            })),
            subtotal: hydratedBefore.summary.subtotal,
        });
        cart.couponCode = code.trim().toUpperCase();
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async removeCoupon(identity) {
        const cart = await getOrCreateCart(identity);
        cart.couponCode = undefined;
        await cart.save();
        return this.hydrateCart(cart, identity.userId);
    },
    async mergeGuestCartIntoUser(userId, guestToken) {
        const guestCart = await models_1.CartModel.findOne({ guestToken });
        if (!guestCart || guestCart.items.length === 0) {
            return this.getCart({ userId });
        }
        const userCart = await getOrCreateCart({ userId });
        for (const gItem of guestCart.items) {
            const existing = userCart.items.find((uItem) => uItem.productId.toString() === gItem.productId.toString() &&
                String(uItem.variantId ?? '') === String(gItem.variantId ?? ''));
            if (existing) {
                existing.quantity = Math.min(100, existing.quantity + gItem.quantity);
            }
            else {
                userCart.items.push(gItem);
            }
        }
        if (!userCart.couponCode && guestCart.couponCode) {
            userCart.couponCode = guestCart.couponCode;
        }
        await userCart.save();
        await models_1.CartModel.deleteOne({ _id: guestCart._id });
        return this.hydrateCart(userCart, userId);
    },
    // Wishlist
    async getWishlist(userId) {
        const wishlist = await models_1.WishlistModel.findOne({ userId })
            .populate({
            path: 'productIds',
            match: { isPublished: true, isActive: true, isArchived: false },
            select: '-costPrice',
        })
            .lean();
        return wishlist?.productIds ?? [];
    },
    async addToWishlist(userId, productId) {
        const product = await models_1.ProductModel.findOne({ _id: productId, isPublished: true, isActive: true }).lean();
        if (!product)
            throw AppError_1.AppError.notFound('Product not found');
        await models_1.WishlistModel.findOneAndUpdate({ userId }, { $addToSet: { productIds: product._id } }, { upsert: true });
        return this.getWishlist(userId);
    },
    async removeFromWishlist(userId, productId) {
        await models_1.WishlistModel.findOneAndUpdate({ userId }, { $pull: { productIds: productId } });
        return this.getWishlist(userId);
    },
};
