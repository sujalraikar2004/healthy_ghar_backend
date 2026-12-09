"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateOrderTotals = exports.roundCurrency = void 0;
const roundCurrency = (amount) => {
    return Math.round((amount + Number.EPSILON) * 100) / 100;
};
exports.roundCurrency = roundCurrency;
const calculateOrderTotals = (items, orderLevelDiscount, deliveryFee) => {
    const rawSubtotal = (0, exports.roundCurrency)(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0));
    const clampedOrderDiscount = Math.min(Math.max(0, (0, exports.roundCurrency)(orderLevelDiscount)), rawSubtotal);
    let remainingOrderDiscount = clampedOrderDiscount;
    let totalDiscount = 0;
    let totalTax = 0;
    const itemBreakdowns = items.map((item, idx) => {
        const lineSubtotal = (0, exports.roundCurrency)(item.unitPrice * item.quantity);
        let proportionalOrderDiscount = 0;
        if (rawSubtotal > 0 && clampedOrderDiscount > 0) {
            if (idx === items.length - 1) {
                proportionalOrderDiscount = (0, exports.roundCurrency)(remainingOrderDiscount);
            }
            else {
                proportionalOrderDiscount = (0, exports.roundCurrency)((lineSubtotal / rawSubtotal) * clampedOrderDiscount);
                remainingOrderDiscount = (0, exports.roundCurrency)(remainingOrderDiscount - proportionalOrderDiscount);
            }
        }
        const lineDiscount = Math.min(lineSubtotal, (0, exports.roundCurrency)((item.lineDiscount ?? 0) + proportionalOrderDiscount));
        const taxableAmount = (0, exports.roundCurrency)(Math.max(0, lineSubtotal - lineDiscount));
        const lineTax = (0, exports.roundCurrency)((taxableAmount * Math.max(0, item.taxRatePercent)) / 100);
        const lineTotal = (0, exports.roundCurrency)(taxableAmount + lineTax);
        totalDiscount = (0, exports.roundCurrency)(totalDiscount + lineDiscount);
        totalTax = (0, exports.roundCurrency)(totalTax + lineTax);
        return {
            lineSubtotal,
            lineDiscount,
            taxableAmount,
            lineTax,
            lineTotal,
        };
    });
    const normalizedDeliveryFee = Math.max(0, (0, exports.roundCurrency)(deliveryFee));
    const grandTotal = (0, exports.roundCurrency)(Math.max(0, rawSubtotal - totalDiscount + totalTax + normalizedDeliveryFee));
    return {
        subtotal: rawSubtotal,
        discountTotal: totalDiscount,
        taxTotal: totalTax,
        deliveryFee: normalizedDeliveryFee,
        grandTotal,
        itemBreakdowns,
    };
};
exports.calculateOrderTotals = calculateOrderTotals;
