# Graph Report - healthy_ghar_backend  (2026-11-30)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 699 nodes · 1069 edges · 97 communities (35 shown, 62 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 67
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 75
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- Community 84
- Community 85
- Community 86
- Community 87
- Community 88
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 94
- Community 96

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 12 edges
2. `scripts` - 9 edges
3. `getOrCreateCart()` - 9 edges
4. `hydrateCart()` - 9 edges
5. `AppError` - 9 edges
6. `syncInventoryTotals()` - 7 edges
7. `getCart()` - 4 edges
8. `mergeGuestCartIntoUser()` - 4 edges
9. `getSaleableStockMap()` - 4 edges
10. `resolveAndGuardRolesAndPermissions()` - 4 edges

## Surprising Connections (you probably didn't know these)
- None detected - all connections are within the same source files.

## Import Cycles
- None detected.

## Communities (97 total, 62 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.14
Nodes (13): author, zod@^4.6.7, description, @types/express@^4.17.23, engines, node, license, main (+5 more)

### Community 1 - "Community 1"
Cohesion: 0.13
Nodes (14): compilerOptions, esModuleInterop, forceConsistentCasingInFileNames, module, moduleResolution, outDir, resolveJsonModule, rootDir (+6 more)

### Community 2 - "Community 2"
Cohesion: 0.22
Nodes (9): scripts, build, create-super-admin, dev, dev:backend, seed, start, test (+1 more)

### Community 3 - "Community 3"
Cohesion: 0.10
Nodes (21): dependencies, bcryptjs@^3.0.2, bullmq@^5.58.5, cookie-parser@^1.4.7, dotenv@^16.6.1, helmet@^8.1.0, ioredis@^5.7.0, jsonwebtoken@^9.0.2 (+13 more)

### Community 4 - "Community 4"
Cohesion: 0.09
Nodes (23): devDependencies, nodemon@3.1.11, tsx@^4.20.5, @types/cookie-parser@^1.4.9, @types/cors@^2.8.19, @types/jsonwebtoken@^9.0.10, @types/multer@^2.0.0, @types/node@^22.18.6 (+15 more)

### Community 5 - "Community 5"
Cohesion: 0.05
Nodes (12): crypto_1, formatSafeUser(), login(), refreshSession(), crypto_1, issueOtp(), issuePhoneOtp(), verifyOtp() (+4 more)

### Community 7 - "Community 7"
Cohesion: 0.06
Nodes (13): path_1, ALLOWED_EXTENSIONS, multer_1, path_1, crypto_1, crypto_1, deletePrivateObject(), path_1 (+5 more)

### Community 10 - "Community 10"
Cohesion: 0.07
Nodes (10): adminGetCustomerById(), adminUpdateCustomer(), createStaff(), crypto_1, ensureNotRemovingLastSuperAdmin(), inviteStaff(), resolveAndGuardRolesAndPermissions(), updateStaff() (+2 more)

### Community 11 - "Community 11"
Cohesion: 0.07
Nodes (4): dotenv_1, dotenv_1, mongoose_1, zod_1

### Community 13 - "Community 13"
Cohesion: 0.16
Nodes (9): adjustBatchStock(), commitReservedAllocations(), createBatch(), crypto_1, mongoose_1, reserveFefoStock(), restoreAllocations(), syncInventoryTotals() (+1 more)

### Community 15 - "Community 15"
Cohesion: 0.28
Nodes (13): addItem(), addToWishlist(), applyCoupon(), clearCart(), getCart(), getOrCreateCart(), getWishlist(), hydrateCart() (+5 more)

### Community 18 - "Community 18"
Cohesion: 0.17
Nodes (8): express_1, express_1, router, express_1, express_1, express_1, mongoose_1, swagger_ui_express_1

### Community 20 - "Community 20"
Cohesion: 0.17
Nodes (4): adminTransitionOrderStatus(), cancelOrder(), crypto_1, mongoose_1

### Community 21 - "Community 21"
Cohesion: 0.17
Nodes (9): crypto_1, dotenv_1, envSchema, ephemeralAccessSecret, ephemeralRefreshSecret, ephemeralSignedUrlSecret, parsed, zod_1 (+1 more)

### Community 22 - "Community 22"
Cohesion: 0.17
Nodes (3): zod_1, zod_1, bcryptjs_1

### Community 23 - "Community 23"
Cohesion: 0.18
Nodes (6): zod_1, express_1, zod_1, express_1, zod_1, zod_1

### Community 25 - "Community 25"
Cohesion: 0.18
Nodes (4): express_1, router, express_1, zod_1

### Community 27 - "Community 27"
Cohesion: 0.25
Nodes (5): handleRazorpayWebhook(), markPaymentCapturedTx(), markPaymentFailedTx(), reportPaymentFailure(), verifyClientPayment()

### Community 28 - "Community 28"
Cohesion: 0.25
Nodes (6): adminListProducts(), bulkImport(), createProduct(), getPublicProductBySlug(), getSaleableStockMap(), listPublicProducts()

### Community 29 - "Community 29"
Cohesion: 0.20
Nodes (5): cookie_parser_1, cors_1, express_1, helmet_1, express_rate_limit_1

### Community 31 - "Community 31"
Cohesion: 0.24
Nodes (7): authenticate(), extractAccessToken(), optionalAuthenticate(), express_1, zod_1, express_1, router

### Community 32 - "Community 32"
Cohesion: 0.20
Nodes (5): express_1, zod_1, crypto_1, express_1, zod_1

### Community 33 - "Community 33"
Cohesion: 0.22
Nodes (5): zod_1, categoryBodySchema, express_1, zod_1, express_1

### Community 34 - "Community 34"
Cohesion: 0.22
Nodes (4): express_1, zod_1, express_1, zod_1

### Community 37 - "Community 37"
Cohesion: 0.29
Nodes (3): crypto_1, CSRF_EXEMPT_PATH_PREFIXES, SAFE_METHODS

### Community 38 - "Community 38"
Cohesion: 0.33
Nodes (4): mongoose_1, orderSchema, mongoose_1, orderStatusHistorySchema

### Community 39 - "Community 39"
Cohesion: 0.33
Nodes (4): mongoose_1, prescriptionSchema, mongoose_1, prescriptionReviewSchema

### Community 40 - "Community 40"
Cohesion: 0.33
Nodes (5): bannerSchema, campaignSchema, couponSchema, express_1, zod_1

### Community 41 - "Community 41"
Cohesion: 0.33
Nodes (5): createRoleSchema, express_1, router, updateRoleSchema, zod_1

### Community 43 - "Community 43"
Cohesion: 0.40
Nodes (3): mongoose_1, multer_1, zod_1

### Community 45 - "Community 45"
Cohesion: 0.50
Nodes (3): brandBodySchema, express_1, zod_1

### Community 47 - "Community 47"
Cohesion: 0.50
Nodes (3): crypto_1, express_1, zod_1

### Community 49 - "Community 49"
Cohesion: 0.50
Nodes (3): checkoutSchema, express_1, zod_1

### Community 50 - "Community 50"
Cohesion: 0.50
Nodes (3): express_1, rxUpload, zod_1

### Community 51 - "Community 51"
Cohesion: 0.67
Nodes (3): record(), redactObject(), SENSITIVE_KEYS

## Knowledge Gaps
- **62 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Community 3` to `Community 0`, `Community 96`, `Community 6`, `Community 8`, `Community 9`, `Community 12`, `Community 14`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `Community 2` to `Community 0`?**
  _High betweenness centrality (0.003) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._
- **Should `Community 4` be split into smaller, more focused modules?**
  _Cohesion score 0.08695652173913043 - nodes in this community are weakly interconnected._
- **Should `Community 5` be split into smaller, more focused modules?**
  _Cohesion score 0.0507399577167019 - nodes in this community are weakly interconnected._