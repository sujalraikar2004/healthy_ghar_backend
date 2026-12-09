"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.wishlistRoutes = exports.cartRoutes = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const authenticate_1 = require("../../middleware/authenticate");
const validate_1 = require("../../middleware/validate");
const asyncHandler_1 = require("../../utils/asyncHandler");
const response_1 = require("../../utils/response");
const cart_service_1 = require("./cart.service");
const getIdentity = (req) => ({
    userId: req.user?.id,
    guestToken: typeof req.headers['x-guest-token'] === 'string' ? req.headers['x-guest-token'] : req.cookies?.guestToken,
});
exports.cartRoutes = (0, express_1.Router)();
exports.cartRoutes.get('/', authenticate_1.optionalAuthenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.getCart(getIdentity(req));
    (0, response_1.sendSuccess)(res, cart, 'Cart fetched');
}));
exports.cartRoutes.post('/items', authenticate_1.optionalAuthenticate, (0, validate_1.validate)({
    body: zod_1.z.object({
        productId: zod_1.z.string().min(12),
        variantId: zod_1.z.string().nullable().optional(),
        quantity: zod_1.z.number().int().min(1).max(100).default(1),
    }),
}), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.addItem(getIdentity(req), req.body);
    (0, response_1.sendCreated)(res, cart, 'Item added to cart');
}));
exports.cartRoutes.patch('/items/:itemId', authenticate_1.optionalAuthenticate, (0, validate_1.validate)({ body: zod_1.z.object({ quantity: zod_1.z.number().int().min(0).max(100) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.updateItemQuantity(getIdentity(req), String(req.params.itemId), req.body.quantity);
    (0, response_1.sendSuccess)(res, cart, 'Cart item updated');
}));
exports.cartRoutes.delete('/items/:itemId', authenticate_1.optionalAuthenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.removeItem(getIdentity(req), String(req.params.itemId));
    (0, response_1.sendSuccess)(res, cart, 'Cart item removed');
}));
exports.cartRoutes.delete('/', authenticate_1.optionalAuthenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.clearCart(getIdentity(req));
    (0, response_1.sendSuccess)(res, cart, 'Cart cleared');
}));
exports.cartRoutes.post('/coupon', authenticate_1.optionalAuthenticate, (0, validate_1.validate)({ body: zod_1.z.object({ code: zod_1.z.string().trim().min(2).max(40) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.applyCoupon(getIdentity(req), req.body.code);
    (0, response_1.sendSuccess)(res, cart, 'Coupon applied');
}));
exports.cartRoutes.delete('/coupon', authenticate_1.optionalAuthenticate, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.removeCoupon(getIdentity(req));
    (0, response_1.sendSuccess)(res, cart, 'Coupon removed');
}));
exports.cartRoutes.post('/merge', authenticate_1.authenticate, (0, validate_1.validate)({ body: zod_1.z.object({ guestToken: zod_1.z.string().min(8) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const cart = await cart_service_1.cartService.mergeGuestCartIntoUser(req.user.id, req.body.guestToken);
    (0, response_1.sendSuccess)(res, cart, 'Guest cart merged successfully');
}));
exports.wishlistRoutes = (0, express_1.Router)();
exports.wishlistRoutes.use(authenticate_1.authenticate);
exports.wishlistRoutes.get('/', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const items = await cart_service_1.cartService.getWishlist(req.user.id);
    (0, response_1.sendSuccess)(res, items, 'Wishlist fetched');
}));
exports.wishlistRoutes.post('/', (0, validate_1.validate)({ body: zod_1.z.object({ productId: zod_1.z.string().min(12) }) }), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const items = await cart_service_1.cartService.addToWishlist(req.user.id, req.body.productId);
    (0, response_1.sendCreated)(res, items, 'Product added to wishlist');
}));
exports.wishlistRoutes.delete('/:productId', (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const items = await cart_service_1.cartService.removeFromWishlist(req.user.id, String(req.params.productId));
    (0, response_1.sendSuccess)(res, items, 'Product removed from wishlist');
}));
