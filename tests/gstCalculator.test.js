import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateProportionalDiscountPaise,
  computeLineGstPaise,
  computeOrderFinancials,
  computePartialRefundGstSplit,
  computeShippingGstPaise,
  fromPaise,
  toPaise,
} from '../src/lib/gstCalculator.js';

test('1. GST-inclusive intra-state calculation preserves exact line total without double taxation', () => {
  const res = computeLineGstPaise({
    lineNetPaise: toPaise(1050),
    isGstRegistered: true,
    isIntraState: true,
    taxTreatment: 'taxable',
    pricingTaxMode: 'inclusive',
    cgstRate: 2.5,
    sgstRate: 2.5,
    igstRate: 5,
  });

  assert.equal(res.taxablePaise, 100000);
  assert.equal(res.cgstPaise, 2500);
  assert.equal(res.sgstPaise, 2500);
  assert.equal(res.igstPaise, 0);
  assert.equal(res.lineTotalPaise, 105000);
  assert.equal(res.taxablePaise + res.cgstPaise + res.sgstPaise, res.lineTotalPaise);
});

test('2. GST-exclusive intra-state calculation adds CGST + SGST accurately', () => {
  const res = computeLineGstPaise({
    lineNetPaise: toPaise(1000),
    isGstRegistered: true,
    isIntraState: true,
    taxTreatment: 'taxable',
    pricingTaxMode: 'exclusive',
    cgstRate: 6,
    sgstRate: 6,
    igstRate: 12,
  });

  assert.equal(res.taxablePaise, 100000);
  assert.equal(res.cgstPaise, 6000);
  assert.equal(res.sgstPaise, 6000);
  assert.equal(res.igstPaise, 0);
  assert.equal(res.lineTotalPaise, 112000);
});

test('3 & 4. Intra-state uses CGST+SGST while Inter-state uses IGST cleanly', () => {
  const inter = computeLineGstPaise({
    lineNetPaise: toPaise(1180),
    isGstRegistered: true,
    isIntraState: false,
    taxTreatment: 'taxable',
    pricingTaxMode: 'inclusive',
    cgstRate: 9,
    sgstRate: 9,
    igstRate: 18,
  });

  assert.equal(inter.cgstPaise, 0);
  assert.equal(inter.sgstPaise, 0);
  assert.equal(inter.taxablePaise, 100000);
  assert.equal(inter.igstPaise, 18000);
  assert.equal(inter.lineTotalPaise, 118000);
});

test('5, 6 & 7. Multiple items with different rates + proportional coupon discount allocation', () => {
  const splits = allocateProportionalDiscountPaise([toPaise(300), toPaise(700)], toPaise(100));
  assert.deepEqual(splits, [3000, 7000]);

  const order = computeOrderFinancials({
    items: [
      {
        title: 'Printed Novel',
        quantity: 1,
        unitSellingPrice: 400,
        taxTreatment: 'exempt',
        cgstRate: 0,
        sgstRate: 0,
        igstRate: 0,
      },
      {
        title: 'Premium Stationery / Kit',
        quantity: 2,
        unitSellingPrice: 300,
        taxTreatment: 'taxable',
        cgstRate: 9,
        sgstRate: 9,
        igstRate: 18,
      },
    ],
    discountTotalRupees: 100,
    shippingChargeRupees: 50,
    isGstRegistered: true,
    isIntraState: true,
    globalPricingTaxMode: 'exclusive',
    shippingTaxTreatment: 'exempt',
    shippingGstRate: 0,
  });

  assert.equal(order.subtotal, 1000);
  assert.equal(order.discountTotal, 100);
  // Item 1 (exempt, net 360) => 0 tax; Item 2 (18%, net 540) => 48.60 CGST + 48.60 SGST = 97.20
  assert.equal(order.items[0].cgstAmount, 0);
  assert.equal(order.items[1].cgstAmount, 48.6);
  assert.equal(order.items[1].sgstAmount, 48.6);
  assert.equal(order.taxTotal, 97.2);
  assert.equal(order.grandTotal, 1047.2);
});

test('8. Shipping charge with taxable 18% GST in exclusive and inclusive modes', () => {
  const excl = computeShippingGstPaise({
    shippingChargePaise: toPaise(100),
    isGstRegistered: true,
    isIntraState: false,
    shippingTaxTreatment: 'taxable',
    shippingGstRate: 18,
    pricingTaxMode: 'exclusive',
  });
  assert.equal(excl.shippingIgstPaise, 1800);
  assert.equal(excl.shippingGrossPaise, 11800);

  const incl = computeShippingGstPaise({
    shippingChargePaise: toPaise(118),
    isGstRegistered: true,
    isIntraState: true,
    shippingTaxTreatment: 'taxable',
    shippingGstRate: 18,
    pricingTaxMode: 'inclusive',
  });
  assert.equal(incl.shippingTaxablePaise, 10000);
  assert.equal(incl.shippingCgstPaise, 900);
  assert.equal(incl.shippingSgstPaise, 900);
  assert.equal(incl.shippingGrossPaise, 11800);
});

test('9. Partial refund preserves proportional GST split for credit notes', () => {
  const split = computePartialRefundGstSplit({
    invoice: {
      grand_total: 1180,
      taxable_total: 1000,
      cgst_total: 90,
      sgst_total: 90,
      igst_total: 0,
    },
    refundAmountRupees: 590,
  });

  assert.deepEqual(split, {
    taxable: 500,
    cgst: 45,
    sgst: 45,
    igst: 0,
    total: 590,
  });
});

test('10. Odd-paisa inclusive CGST + SGST rounding keeps exact sum == line net', () => {
  const res = computeLineGstPaise({
    lineNetPaise: toPaise(99.99),
    isGstRegistered: true,
    isIntraState: true,
    taxTreatment: 'taxable',
    pricingTaxMode: 'inclusive',
    cgstRate: 2.5,
    sgstRate: 2.5,
    igstRate: 5,
  });

  assert.equal(res.taxablePaise + res.cgstPaise + res.sgstPaise, 9999);
  assert.equal(fromPaise(res.lineTotalPaise), 99.99);
});

test('11. Exempt, nil_rated, zero_rated, and unregistered sellers produce zero tax', () => {
  for (const treatment of ['exempt', 'nil_rated', 'zero_rated', 'non_gst']) {
    const res = computeLineGstPaise({
      lineNetPaise: toPaise(500),
      isGstRegistered: true,
      isIntraState: true,
      taxTreatment: treatment,
      pricingTaxMode: 'exclusive',
      cgstRate: 9,
      sgstRate: 9,
      igstRate: 18,
    });
    assert.equal(res.taxTotalPaise, 0);
    assert.equal(res.lineTotalPaise, 50000);
  }

  const unreg = computeLineGstPaise({
    lineNetPaise: toPaise(500),
    isGstRegistered: false,
    isIntraState: true,
    taxTreatment: 'taxable',
    pricingTaxMode: 'exclusive',
    cgstRate: 9,
    sgstRate: 9,
    igstRate: 18,
  });
  assert.equal(unreg.taxTotalPaise, 0);
});
