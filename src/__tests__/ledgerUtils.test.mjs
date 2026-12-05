import assert from 'node:assert/strict';
import test from 'node:test';
import { formatINR } from '../theme/theme.ts';
import { escapeHtml } from '../utils/htmlEscape.ts';
import {
  buildLocalForecast,
  computeFinancialInsights,
  generateUUIDv4,
  mlAutoTag,
} from '../utils/ledgerAnalytics.ts';
import { parseIndianBankSms } from '../utils/smsParser.ts';
import { parseUpiQrPayload } from '../utils/upiParser.ts';

test('parseUpiQrPayload extracts merchant and amount from valid UPI QR', () => {
  const parsed = parseUpiQrPayload(
    'upi://pay?pa=metrowholesale@okaxis&pn=Metro%20Wholesale&am=1850&tn=Restock'
  );
  assert.ok(parsed);
  assert.equal(parsed.merchant, 'Metro Wholesale');
  assert.equal(parsed.amount, 1850);
  assert.equal(parsed.upiId, 'metrowholesale@okaxis');
  assert.equal(parsed.note, 'Restock');
});

test('parseUpiQrPayload returns null for non-UPI QR strings', () => {
  assert.equal(parseUpiQrPayload('https://example.com'), null);
});

test('parseIndianBankSms parses debit UPI SMS accurately', () => {
  const parsed = parseIndianBankSms(
    'Rs.640.00 debited from A/c XX1234 to Swiggy Instamart via UPI'
  );
  assert.ok(parsed);
  assert.equal(parsed.amount, 640);
  assert.equal(parsed.type, 'expense');
  assert.equal(parsed.merchant, 'Swiggy Instamart');
  assert.equal(parsed.paymentMethod, 'UPI');
});

test('parseIndianBankSms parses credit SMS accurately', () => {
  const parsed = parseIndianBankSms(
    'INR 4,200.00 credited to A/c XX5678 from Walkin Customer via UPI'
  );
  assert.ok(parsed);
  assert.equal(parsed.amount, 4200);
  assert.equal(parsed.type, 'income');
  assert.equal(parsed.merchant, 'Walkin Customer');
});

test('formatINR formats Indian Rupee numbers with optional signs', () => {
  assert.equal(formatINR(35000), '₹35,000');
  assert.equal(formatINR(1250, true), '+₹1,250');
  assert.equal(formatINR(-640, true), '-₹640');
});

test('parseUpiQrPayload handles UPI QR without amount and parseIndianBankSms handles empty text', () => {
  const noAmt = parseUpiQrPayload('upi://pay?pa=shop@upi&pn=Kirana%20Mart');
  assert.ok(noAmt);
  assert.equal(noAmt.merchant, 'Kirana Mart');
  assert.equal(noAmt.amount, undefined);
  assert.equal(parseIndianBankSms(''), null);
});

test('generateUUIDv4 produces valid UUIDv4 format', () => {
  const id = generateUUIDv4();
  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
  );
});

test('mlAutoTag classifies personal and msme merchants accurately', () => {
  assert.equal(mlAutoTag('Swiggy groceries', 'personal').category, 'Groceries & Dining');
  assert.equal(mlAutoTag('Wholesale rice restock', 'msme').category, 'Stock Restock');
  assert.equal(mlAutoTag('Daily shop sale', 'msme').category, 'Counter Revenue');
});

test('buildLocalForecast and computeFinancialInsights compute live metrics', () => {
  const sampleTxs = [
    {
      id: '1',
      uuid: 'u1',
      tier: 'personal',
      type: 'income',
      merchant: 'Salary',
      category: 'Primary Income',
      mlConfidence: 99,
      amount: 20000,
      paymentMethod: 'UPI',
      timestamp: 'Today',
      status: 'synced',
    },
    {
      id: '2',
      uuid: 'u2',
      tier: 'personal',
      type: 'expense',
      merchant: 'Swiggy',
      category: 'Groceries & Dining',
      mlConfidence: 96,
      amount: 4000,
      paymentMethod: 'UPI',
      timestamp: 'Today',
      status: 'synced',
    },
  ];
  const forecast = buildLocalForecast(sampleTxs, 10000);
  assert.equal(forecast.length, 8);
  assert.equal(forecast[0].label, 'D1');

  const insights = computeFinancialInsights(
    sampleTxs,
    [{ id: 'b1', tier: 'personal', category: 'Groceries & Dining', monthlyLimit: 3000 }],
    [{ id: 'g1', title: 'Emergency', tier: 'personal', targetAmount: 10000, savedAmount: 5000 }]
  );
  assert.ok(insights.some((i) => i.title.includes('Net Savings Rate: 80%')));
  assert.ok(insights.some((i) => i.title.includes('Budget Exceeded')));
  assert.ok(insights.some((i) => i.title.includes('Savings Goals: 50% Funded')));
});

test('escapeHtml prevents XSS and mlAutoTag/insights handle edge cases', () => {
  assert.equal(
    escapeHtml('<script>alert("xss")</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
  );
  assert.equal(mlAutoTag('unknown shop', 'family').category, 'Family Shared');
  assert.equal(mlAutoTag('unknown vendor', 'msme').category, 'Shop Operations');
  assert.equal(mlAutoTag('unknown cafe', 'personal').category, 'General Spend');
  assert.equal(mlAutoTag('TNEB electricity bill', 'personal').category, 'Utilities & Bills');
  assert.equal(mlAutoTag('Uber Airport Ride', 'personal').category, 'Daily Commute');
  assert.equal(mlAutoTag('School Tuition Fee', 'family').category, 'Education & Supplies');
  assert.equal(mlAutoTag('Counter Walk-in Sale', 'msme').category, 'Counter Revenue');

  const emptyInsights = computeFinancialInsights([], [], []);
  assert.equal(emptyInsights[0].id, 'ins-empty');
});

test('buildLocalForecast and computeFinancialInsights cover AR/AP, low-savings warning, and on-track budgets', () => {
  const txs = [
    {
      id: '10',
      uuid: 'u10',
      tier: 'msme',
      type: 'income',
      merchant: 'Counter Sale',
      category: 'Counter Revenue',
      mlConfidence: 97,
      amount: 10000,
      paymentMethod: 'UPI',
      timestamp: 'Today',
      status: 'synced',
    },
    {
      id: '11',
      uuid: 'u11',
      tier: 'msme',
      type: 'expense',
      merchant: 'Wholesale Supplier',
      category: 'Stock Restock',
      mlConfidence: 94,
      amount: 9000,
      paymentMethod: 'Credit (AR/AP)',
      timestamp: 'Today',
      status: 'synced',
    },
  ];
  const forecast = buildLocalForecast(txs, 2000);
  assert.equal(forecast.length, 8);
  assert.ok(forecast[0].mitigatedBalance > forecast[0].balance);

  const insights = computeFinancialInsights(
    txs,
    [{ id: 'b2', tier: 'msme', category: 'Stock Restock', monthlyLimit: 15000 }],
    [{ id: 'g2', title: 'Store Upgrade', tier: 'msme', targetAmount: 10000, savedAmount: 1000 }]
  );
  assert.ok(insights.some((i) => i.id === 'ins-savings-rate' && i.tone === 'warning'));
  assert.ok(insights.some((i) => i.id === 'ins-top-cat' && i.tone === 'warning'));
  assert.ok(insights.some((i) => i.id === 'ins-budget-ok' && i.tone === 'positive'));
  assert.ok(insights.some((i) => i.id === 'ins-goals' && i.tone === 'info'));
});

test('generateUUIDv4 handles getRandomValues fallback and missing crypto fallback', () => {
  const originalCrypto = globalThis.crypto;
  try {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        getRandomValues: (arr) => {
          for (let i = 0; i < arr.length; i += 1) arr[i] = i + 1;
          return arr;
        },
      },
    });
    const uuidFallback = generateUUIDv4();
    assert.match(
      uuidFallback,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );

    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: undefined,
    });
    assert.equal(generateUUIDv4(), '00000000-0000-4000-8000-000000000000');
  } finally {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: originalCrypto,
    });
  }
});
