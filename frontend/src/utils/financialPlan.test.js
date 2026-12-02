import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FINANCIAL_PLAN,
  DEFAULT_SECTIONS,
  totalPct,
  isPlanValid,
  sectionAllocation,
  categoryAllocation,
} from './financialPlan.js';

test('default 6 sections add up to exactly 100%', () => {
  assert.equal(totalPct(DEFAULT_SECTIONS), 100);
  assert.equal(isPlanValid(DEFAULT_SECTIONS), true);
});

test('sectionAllocation calculates exact DZD share from monthly income', () => {
  assert.equal(sectionAllocation(50000, 50), 25000);
  assert.equal(sectionAllocation(50000, 15), 7500);
  assert.equal(sectionAllocation(50000, 5), 2500);
});

test('isPlanValid rejects totals above or below 100%', () => {
  assert.equal(
    isPlanValid([
      { id: 'a', pct: 60 },
      { id: 'b', pct: 35 },
    ]),
    false
  );
  assert.equal(
    isPlanValid([
      { id: 'a', pct: 60 },
      { id: 'b', pct: 45 },
    ]),
    false
  );
  assert.equal(
    isPlanValid([
      { id: 'a', pct: 70 },
      { id: 'b', pct: 30 },
    ]),
    true
  );
});

test('categoryAllocation computes field share inside its assigned section', () => {
  const plan = {
    ...DEFAULT_FINANCIAL_PLAN,
    monthlyIncome: 50000,
    categoryLinks: { 'cat-food': { sectionId: 'needs', sharePct: 40 } },
  };
  const res = categoryAllocation(plan, 'cat-food');
  assert.equal(res.section.id, 'needs');
  assert.equal(res.amount, 10000); // 40% of 25,000 DZD
});
