'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');

// Fixtures stay in memory; these tests do not load the store or data/db.json.
function mixedRateItems() {
  return [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 400, qty: 1 },
    { id: 2, sku: 'BEV-001', name: 'Tea', hsn: '0902', price: 200, qty: 1 }
  ];
}

test('order pricing applies HSN rates after proportional coupon discount', function () {
  const totals = pricing.computeTotals(mixedRateItems(), 'SAVE10');

  assert.deepEqual(totals, {
    subtotal: 600,
    discount: 60,
    taxable: 540,
    tax: 50.4,
    cgst: 25.2,
    sgst: 25.2,
    total: 590.4,
    lines: [
      {
        id: 1,
        name: 'Rice',
        hsn: '1006',
        gstPercent: 5,
        gross: 400,
        discount: 40,
        taxable: 360,
        tax: 18,
        net: 378
      },
      {
        id: 2,
        name: 'Tea',
        hsn: '0902',
        gstPercent: 18,
        gross: 200,
        discount: 20,
        taxable: 180,
        tax: 32.4,
        net: 212.4
      }
    ]
  });
});

test('invoice figures match the GST and total used to bill the order', function () {
  const items = mixedRateItems();
  const billed = pricing.computeTotals(items, 'SAVE10');
  const figures = invoice.computeInvoiceFigures({
    id: 1001,
    items: items,
    coupon: 'SAVE10',
    total: billed.total
  });

  assert.deepEqual(
    {
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total,
      gstPercent: figures.rows.map(function (row) { return row.gstPercent; }),
      lineTax: figures.rows.map(function (row) { return row.lineTax; })
    },
    {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      cgst: billed.cgst,
      sgst: billed.sgst,
      total: billed.total,
      gstPercent: billed.lines.map(function (line) { return line.gstPercent; }),
      lineTax: billed.lines.map(function (line) { return line.tax; })
    }
  );
});

test('invoice uses HSN GST and the post-discount taxable base used by order pricing', function () {
  const items = mixedRateItems();
  const figures = invoice.computeInvoiceFigures({
    id: 1001,
    items: items,
    coupon: 'SAVE10',
    total: 590.4
  });

  assert.deepEqual(figures, {
    subtotal: 600,
    discount: 60,
    tax: 50.4,
    cgst: 25.2,
    sgst: 25.2,
    total: 590.4,
    rows: [
      {
        name: 'Rice',
        sku: 'GRN-001',
        hsn: '1006',
        qty: 1,
        price: 400,
        gstPercent: 5,
        line: 400,
        lineTax: 18
      },
      {
        name: 'Tea',
        sku: 'BEV-001',
        hsn: '0902',
        qty: 1,
        price: 200,
        gstPercent: 18,
        line: 200,
        lineTax: 32.4
      }
    ]
  });
});

test('invoice coupon calculation honors SAVE10 maxDiscount like order pricing', function () {
  const items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 2000, qty: 1 }
  ];

  assert.equal(pricing.computeTotals(items, 'SAVE10').discount, 150);
  const figures = invoice.computeInvoiceFigures({
    id: 1002,
    items: items,
    coupon: 'SAVE10',
    total: 1942.5
  });

  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 92.5);
  assert.equal(figures.cgst, 46.25);
  assert.equal(figures.sgst, 46.25);
  assert.equal(figures.total, 1942.5);
});

test('rendered invoice shows billed CGST and SGST without a false mismatch warning', function () {
  const html = invoice.render({
    id: 1001,
    date: '02/12/2026',
    status: 'completed',
    customer: 'Walk-in',
    paymentMode: 'cash',
    items: mixedRateItems(),
    coupon: 'SAVE10',
    total: 590.4
  });

  assert.match(html, /<td>CGST<\/td><td class="r">₹25\.20<\/td>/);
  assert.match(html, /<td>SGST<\/td><td class="r">₹25\.20<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹590\.40<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('invoice handles an empty order without inventing tax or a discount', function () {
  assert.deepEqual(invoice.computeInvoiceFigures({ items: [], coupon: '' }), {
    subtotal: 0,
    discount: 0,
    tax: 0,
    cgst: 0,
    sgst: 0,
    total: 0,
    rows: []
  });
});

test('invoice uses the default GST slab and no discount for an unknown coupon', function () {
  const figures = invoice.computeInvoiceFigures({
    items: [{ id: 9, name: 'Unclassified item', price: 100, qty: 1 }],
    coupon: 'NOT-A-COUPON'
  });

  assert.equal(figures.subtotal, 100);
  assert.equal(figures.discount, 0);
  assert.equal(figures.tax, 18);
  assert.equal(figures.cgst, 9);
  assert.equal(figures.sgst, 9);
  assert.equal(figures.total, 118);
  assert.equal(figures.rows[0].gstPercent, 18);
  assert.equal(figures.rows[0].lineTax, 18);
});
