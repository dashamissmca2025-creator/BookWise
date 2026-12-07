// Deterministic decimal-safe (integer paise) GST & Order Financial Engine.
// Mirrors database `_compute_checkout_summary` arithmetic without floating-point drift.

export const ALLOWED_GST_RATES = [0, 5, 12, 18, 28];

export function toPaise(rupees) {
  const n = Number(rupees ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

export function fromPaise(paise) {
  return Number((Number(paise || 0) / 100).toFixed(2));
}

export function allocateProportionalDiscountPaise(lineSubtotalsPaise, totalDiscountPaise) {
  const totalSub = lineSubtotalsPaise.reduce((sum, p) => sum + Math.max(0, Math.round(p)), 0);
  const targetDisc = Math.max(0, Math.min(totalSub, Math.round(totalDiscountPaise || 0)));

  if (totalSub <= 0 || targetDisc <= 0 || lineSubtotalsPaise.length === 0) {
    return lineSubtotalsPaise.map(() => 0);
  }

  let allocated = 0;
  return lineSubtotalsPaise.map((sub, idx) => {
    const cleanSub = Math.max(0, Math.round(sub));
    if (idx === lineSubtotalsPaise.length - 1) {
      return Math.max(0, Math.min(cleanSub, targetDisc - allocated));
    }
    const share = Math.min(cleanSub, Math.round((cleanSub / totalSub) * targetDisc));
    allocated += share;
    return share;
  });
}

export function computeLineGstPaise({
  lineNetPaise,
  isGstRegistered = false,
  isIntraState = false,
  taxTreatment = 'taxable',
  pricingTaxMode = 'inclusive',
  cgstRate = 0,
  sgstRate = 0,
  igstRate = 0,
}) {
  const net = Math.max(0, Math.round(lineNetPaise || 0));

  if (!isGstRegistered || taxTreatment !== 'taxable') {
    return {
      taxablePaise: net,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      taxTotalPaise: 0,
      lineTotalPaise: net,
      effectiveRate: 0,
    };
  }

  if (isIntraState) {
    const cRate = Number(cgstRate || 0);
    const sRate = Number(sgstRate || 0);
    const effRate = cRate + sRate;
    if (effRate <= 0) {
      return {
        taxablePaise: net,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        taxTotalPaise: 0,
        lineTotalPaise: net,
        effectiveRate: 0,
      };
    }

    if (pricingTaxMode === 'inclusive') {
      const taxablePaise = Math.round((net * 10000) / (10000 + effRate * 100));
      const totalTax = net - taxablePaise;
      const cgstPaise = Math.floor(totalTax / 2);
      const sgstPaise = totalTax - cgstPaise;
      return {
        taxablePaise,
        cgstPaise,
        sgstPaise,
        igstPaise: 0,
        taxTotalPaise: totalTax,
        lineTotalPaise: net,
        effectiveRate: effRate,
      };
    }

    const cgstPaise = Math.round((net * cRate) / 100);
    const sgstPaise = Math.round((net * sRate) / 100);
    const taxTotal = cgstPaise + sgstPaise;
    return {
      taxablePaise: net,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      taxTotalPaise: taxTotal,
      lineTotalPaise: net + taxTotal,
      effectiveRate: effRate,
    };
  }

  const iRate = Number(igstRate || 0);
  if (iRate <= 0) {
    return {
      taxablePaise: net,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      taxTotalPaise: 0,
      lineTotalPaise: net,
      effectiveRate: 0,
    };
  }

  if (pricingTaxMode === 'inclusive') {
    const taxablePaise = Math.round((net * 10000) / (10000 + iRate * 100));
    const igstPaise = net - taxablePaise;
    return {
      taxablePaise,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise,
      taxTotalPaise: igstPaise,
      lineTotalPaise: net,
      effectiveRate: iRate,
    };
  }

  const igstPaise = Math.round((net * iRate) / 100);
  return {
    taxablePaise: net,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise,
    taxTotalPaise: igstPaise,
    lineTotalPaise: net + igstPaise,
    effectiveRate: iRate,
  };
}

export function computeShippingGstPaise({
  shippingChargePaise = 0,
  isGstRegistered = false,
  isIntraState = false,
  shippingTaxTreatment = 'exempt',
  shippingGstRate = 0,
  pricingTaxMode = 'inclusive',
}) {
  const ship = Math.max(0, Math.round(shippingChargePaise || 0));
  const rate = Number(shippingGstRate || 0);
  if (!isGstRegistered || shippingTaxTreatment !== 'taxable' || rate <= 0 || ship <= 0) {
    return {
      shippingTaxablePaise: ship,
      shippingCgstPaise: 0,
      shippingSgstPaise: 0,
      shippingIgstPaise: 0,
      shippingTaxTotalPaise: 0,
      shippingGrossPaise: ship,
    };
  }

  let taxTotal = 0;
  let taxable = ship;
  if (pricingTaxMode === 'inclusive') {
    taxable = Math.round((ship * 10000) / (10000 + rate * 100));
    taxTotal = ship - taxable;
  } else {
    taxTotal = Math.round((ship * rate) / 100);
  }

  const cgst = isIntraState ? Math.floor(taxTotal / 2) : 0;
  const sgst = isIntraState ? taxTotal - cgst : 0;
  const igst = isIntraState ? 0 : taxTotal;

  return {
    shippingTaxablePaise: taxable,
    shippingCgstPaise: cgst,
    shippingSgstPaise: sgst,
    shippingIgstPaise: igst,
    shippingTaxTotalPaise: taxTotal,
    shippingGrossPaise: pricingTaxMode === 'inclusive' ? ship : ship + taxTotal,
  };
}

export function computeOrderFinancials({
  items = [],
  discountTotalRupees = 0,
  shippingChargeRupees = 0,
  isGstRegistered = false,
  isIntraState = false,
  globalPricingTaxMode = 'inclusive',
  shippingTaxTreatment = 'exempt',
  shippingGstRate = 0,
}) {
  const subtotalsPaise = items.map((item) => toPaise(item.unitSellingPrice) * Number(item.quantity || 1));
  const subtotalPaise = subtotalsPaise.reduce((s, p) => s + p, 0);
  const discountSplitsPaise = allocateProportionalDiscountPaise(subtotalsPaise, toPaise(discountTotalRupees));
  const totalDiscountPaise = discountSplitsPaise.reduce((s, p) => s + p, 0);

  let taxableItemsPaise = 0;
  let cgstItemsPaise = 0;
  let sgstItemsPaise = 0;
  let igstItemsPaise = 0;
  let itemsGrossPaise = 0;

  const computedItems = items.map((item, idx) => {
    const lineSubPaise = subtotalsPaise[idx];
    const lineDiscPaise = discountSplitsPaise[idx];
    const lineNetPaise = Math.max(0, lineSubPaise - lineDiscPaise);
    const gst = computeLineGstPaise({
      lineNetPaise,
      isGstRegistered,
      isIntraState,
      taxTreatment: item.taxTreatment || 'taxable',
      pricingTaxMode: item.pricingTaxMode || globalPricingTaxMode,
      cgstRate: item.cgstRate,
      sgstRate: item.sgstRate,
      igstRate: item.igstRate,
    });

    taxableItemsPaise += gst.taxablePaise;
    cgstItemsPaise += gst.cgstPaise;
    sgstItemsPaise += gst.sgstPaise;
    igstItemsPaise += gst.igstPaise;
    itemsGrossPaise += gst.lineTotalPaise;

    return {
      ...item,
      lineSubtotal: fromPaise(lineSubPaise),
      lineDiscount: fromPaise(lineDiscPaise),
      taxableValue: fromPaise(gst.taxablePaise),
      cgstAmount: fromPaise(gst.cgstPaise),
      sgstAmount: fromPaise(gst.sgstPaise),
      igstAmount: fromPaise(gst.igstPaise),
      lineTotal: fromPaise(gst.lineTotalPaise),
      effectiveRate: gst.effectiveRate,
    };
  });

  const shippingChargePaise = toPaise(shippingChargeRupees);
  const shipGst = computeShippingGstPaise({
    shippingChargePaise,
    isGstRegistered,
    isIntraState,
    shippingTaxTreatment,
    shippingGstRate,
    pricingTaxMode: globalPricingTaxMode,
  });

  const cgstTotalPaise = cgstItemsPaise + shipGst.shippingCgstPaise;
  const sgstTotalPaise = sgstItemsPaise + shipGst.shippingSgstPaise;
  const igstTotalPaise = igstItemsPaise + shipGst.shippingIgstPaise;
  const taxTotalPaise = cgstTotalPaise + sgstTotalPaise + igstTotalPaise;
  const grandTotalPaise = itemsGrossPaise + shipGst.shippingGrossPaise;

  return {
    items: computedItems,
    subtotal: fromPaise(subtotalPaise),
    discountTotal: fromPaise(totalDiscountPaise),
    taxableItemsTotal: fromPaise(taxableItemsPaise),
    shippingCharge: fromPaise(shippingChargePaise),
    shippingTaxTotal: fromPaise(shipGst.shippingTaxTotalPaise),
    cgstTotal: fromPaise(cgstTotalPaise),
    sgstTotal: fromPaise(sgstTotalPaise),
    igstTotal: fromPaise(igstTotalPaise),
    taxTotal: fromPaise(taxTotalPaise),
    grandTotal: fromPaise(grandTotalPaise),
    grandTotalPaise,
  };
}

export function computePartialRefundGstSplit({ invoice, refundAmountRupees }) {
  const grandTotalPaise = toPaise(invoice?.grand_total || 0);
  const refundPaise = Math.min(grandTotalPaise, Math.max(0, toPaise(refundAmountRupees)));
  if (grandTotalPaise <= 0 || refundPaise <= 0) {
    return { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
  }
  const ratio = refundPaise / grandTotalPaise;
  return {
    taxable: fromPaise(Math.round(toPaise(invoice.taxable_total) * ratio)),
    cgst: fromPaise(Math.round(toPaise(invoice.cgst_total) * ratio)),
    sgst: fromPaise(Math.round(toPaise(invoice.sgst_total) * ratio)),
    igst: fromPaise(Math.round(toPaise(invoice.igst_total) * ratio)),
    total: fromPaise(refundPaise),
  };
}
