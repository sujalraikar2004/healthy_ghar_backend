"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.apiRouter = void 0;
const express_1 = require("express");
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("../config/env");
const database_1 = require("../config/database");
const swagger_1 = require("../config/swagger");
const response_1 = require("../utils/response");
const requireDatabase_1 = require("../middleware/requireDatabase");
// Module routers
const auth_routes_1 = require("../modules/auth/auth.routes");
const rbac_routes_1 = require("../modules/rbac/rbac.routes");
const staff_routes_1 = require("../modules/staff/staff.routes");
const audit_routes_1 = require("../modules/audit/audit.routes");
const customers_routes_1 = require("../modules/customers/customers.routes");
const categories_routes_1 = require("../modules/categories/categories.routes");
const brands_routes_1 = require("../modules/brands/brands.routes");
const diseases_routes_1 = require("../modules/diseases/diseases.routes");
const products_routes_1 = require("../modules/products/products.routes");
const inventory_routes_1 = require("../modules/inventory/inventory.routes");
const suppliers_routes_1 = require("../modules/suppliers/suppliers.routes");
const cart_routes_1 = require("../modules/cart/cart.routes");
const orders_routes_1 = require("../modules/orders/orders.routes");
const prescriptions_routes_1 = require("../modules/prescriptions/prescriptions.routes");
const payments_routes_1 = require("../modules/payments/payments.routes");
const refunds_routes_1 = require("../modules/refunds/refunds.routes");
const shipments_routes_1 = require("../modules/shipments/shipments.routes");
const doctors_routes_1 = require("../modules/doctors/doctors.routes");
const marketing_routes_1 = require("../modules/marketing/marketing.routes");
const reviews_routes_1 = require("../modules/reviews/reviews.routes");
const support_routes_1 = require("../modules/support/support.routes");
const notifications_routes_1 = require("../modules/notifications/notifications.routes");
const analytics_routes_1 = require("../modules/analytics/analytics.routes");
const settings_routes_1 = require("../modules/settings/settings.routes");
exports.apiRouter = (0, express_1.Router)();
// Health & diagnostics (always available even before MONGODB_URI is set)
exports.apiRouter.get('/health', (_req, res) => {
    const dbConnected = (0, database_1.isDatabaseConnected)();
    (0, response_1.sendSuccess)(res, {
        service: 'MediCare Backend API',
        version: '1.0.0',
        status: 'UP',
        timestamp: new Date().toISOString(),
        environment: env_1.env.NODE_ENV,
        database: {
            engine: 'MongoDB (Mongoose)',
            connected: dbConnected,
            readyState: mongoose_1.default.connection.readyState,
            dbName: dbConnected ? mongoose_1.default.connection.name : 'medicare (pending MONGODB_URI)',
        },
        integrations: {
            smtp: env_1.env.HAS_SMTP ? 'CONFIGURED' : 'DEV_ADAPTER',
            whatsappOtp: env_1.env.HAS_FAST2SMS ? 'CONFIGURED' : 'DEV_ADAPTER',
            cloudinary: env_1.env.HAS_CLOUDINARY ? 'CONFIGURED' : 'NOT_CONFIGURED',
            razorpay: env_1.env.HAS_RAZORPAY ? 'CONFIGURED' : 'DEV_SIMULATION_ADAPTER',
            redisBullMq: env_1.env.HAS_REDIS ? 'CONFIGURED' : 'INLINE_FALLBACK',
            privateStorage: env_1.env.HAS_S3 ? 'S3_COMPATIBLE' : 'LOCAL_PRIVATE_CONFINED',
            shipping: env_1.env.SHIPPING_API_KEY ? env_1.env.SHIPPING_PROVIDER : 'DEV_SIMULATION_ADAPTER',
        },
        collectionsRegistered: Object.keys(mongoose_1.default.models).length,
        docsUrl: `${env_1.env.API_PREFIX}/docs`,
    }, 'MediCare backend is operational');
});
// Swagger OpenAPI docs
exports.apiRouter.get('/docs.json', (_req, res) => {
    res.json(swagger_1.openApiSpec);
});
exports.apiRouter.use('/docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swagger_1.openApiSpec, { customSiteTitle: 'MediCare API Docs' }));
// Public & Customer routes (each requires active MongoDB connection)
exports.apiRouter.use('/auth', requireDatabase_1.requireDatabase, auth_routes_1.authRoutes);
exports.apiRouter.use('/customers', requireDatabase_1.requireDatabase, customers_routes_1.customerSelfRoutes);
exports.apiRouter.use('/products', requireDatabase_1.requireDatabase, products_routes_1.publicProductRoutes);
exports.apiRouter.use('/categories', requireDatabase_1.requireDatabase, categories_routes_1.publicCategoryRoutes);
exports.apiRouter.use('/brands', requireDatabase_1.requireDatabase, brands_routes_1.publicBrandRoutes);
exports.apiRouter.use('/cart', requireDatabase_1.requireDatabase, cart_routes_1.cartRoutes);
exports.apiRouter.use('/wishlist', requireDatabase_1.requireDatabase, cart_routes_1.wishlistRoutes);
exports.apiRouter.use('/orders', requireDatabase_1.requireDatabase, orders_routes_1.customerOrderRoutes);
exports.apiRouter.use('/prescriptions', requireDatabase_1.requireDatabase, prescriptions_routes_1.customerPrescriptionRoutes);
exports.apiRouter.use('/payments', requireDatabase_1.requireDatabase, payments_routes_1.paymentRoutes);
exports.apiRouter.use('/returns', requireDatabase_1.requireDatabase, refunds_routes_1.customerReturnRefundRoutes);
exports.apiRouter.use('/shipments', requireDatabase_1.requireDatabase, shipments_routes_1.publicShipmentRoutes);
exports.apiRouter.use('/doctors', requireDatabase_1.requireDatabase, doctors_routes_1.publicDoctorRoutes);
exports.apiRouter.use('/consultations', requireDatabase_1.requireDatabase, doctors_routes_1.consultationRoutes);
exports.apiRouter.use('/marketing', requireDatabase_1.requireDatabase, marketing_routes_1.publicMarketingRoutes);
exports.apiRouter.use('/reviews', requireDatabase_1.requireDatabase, reviews_routes_1.reviewRoutes);
exports.apiRouter.use('/support', requireDatabase_1.requireDatabase, support_routes_1.customerSupportRoutes);
exports.apiRouter.use('/notifications', requireDatabase_1.requireDatabase, notifications_routes_1.notificationRoutes);
exports.apiRouter.use('/settings', requireDatabase_1.requireDatabase, settings_routes_1.publicSettingsRoutes);
// Admin routes (all enforce MongoDB + authenticate + fine-grained RBAC requirePermission)
exports.apiRouter.use('/admin/rbac', requireDatabase_1.requireDatabase, rbac_routes_1.rbacRoutes);
exports.apiRouter.use('/admin/staff', requireDatabase_1.requireDatabase, staff_routes_1.staffRoutes);
exports.apiRouter.use('/admin/audit-logs', requireDatabase_1.requireDatabase, audit_routes_1.auditRoutes);
exports.apiRouter.use('/admin/customers', requireDatabase_1.requireDatabase, customers_routes_1.adminCustomerRoutes);
exports.apiRouter.use('/admin/categories', requireDatabase_1.requireDatabase, categories_routes_1.adminCategoryRoutes);
exports.apiRouter.use('/admin/brands', requireDatabase_1.requireDatabase, brands_routes_1.adminBrandRoutes);
exports.apiRouter.use('/admin/diseases', requireDatabase_1.requireDatabase, diseases_routes_1.adminDiseaseRoutes);
exports.apiRouter.use('/admin/products', requireDatabase_1.requireDatabase, products_routes_1.adminProductRoutes);
exports.apiRouter.use('/admin/inventory', requireDatabase_1.requireDatabase, inventory_routes_1.adminInventoryRoutes);
exports.apiRouter.use('/admin/suppliers', requireDatabase_1.requireDatabase, suppliers_routes_1.adminSupplierRoutes);
exports.apiRouter.use('/admin/orders', requireDatabase_1.requireDatabase, orders_routes_1.adminOrderRoutes);
exports.apiRouter.use('/admin/prescriptions', requireDatabase_1.requireDatabase, prescriptions_routes_1.adminPrescriptionRoutes);
exports.apiRouter.use('/admin/payments', requireDatabase_1.requireDatabase, payments_routes_1.adminPaymentRoutes);
exports.apiRouter.use('/admin/finance', requireDatabase_1.requireDatabase, refunds_routes_1.adminRefundReturnRoutes);
exports.apiRouter.use('/admin/shipments', requireDatabase_1.requireDatabase, shipments_routes_1.adminShipmentRoutes);
exports.apiRouter.use('/admin/doctors', requireDatabase_1.requireDatabase, doctors_routes_1.adminDoctorRoutes);
exports.apiRouter.use('/admin/marketing', requireDatabase_1.requireDatabase, marketing_routes_1.adminMarketingRoutes);
exports.apiRouter.use('/admin/reviews', requireDatabase_1.requireDatabase, reviews_routes_1.adminReviewRoutes);
exports.apiRouter.use('/admin/support', requireDatabase_1.requireDatabase, support_routes_1.adminSupportRoutes);
exports.apiRouter.use('/admin/notifications', requireDatabase_1.requireDatabase, notifications_routes_1.adminNotificationTemplateRoutes);
exports.apiRouter.use('/admin/dashboard', requireDatabase_1.requireDatabase, analytics_routes_1.adminDashboardRoutes);
exports.apiRouter.use('/admin/settings', requireDatabase_1.requireDatabase, settings_routes_1.adminSettingsRoutes);
