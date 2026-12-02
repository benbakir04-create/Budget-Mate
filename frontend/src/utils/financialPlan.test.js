import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FINANCIAL_PLAN,
  DEFAULT_SECTIONS,
  totalPct,
  isPlanValid,
  sectionAllocation,
  categoryAllocation,
  exportPlanToCsv,
  parsePlanCsv,
  diffImportedPlan,
} from './financialPlan.js';

test('default 6 sections add up to exactly 100%', () => {
  assert.equal(DEFAULT_SECTIONS.length, 6);
  assert.equal(totalPct(DEFAULT_SECTIONS), 100);
  assert.equal(isPlanValid(DEFAULT_SECTIONS), true);
});

test('sectionAllocation calculates exact DZD share from monthly income', () => {
  assert.equal(sectionAllocation(50000, 50), 25000);
  assert.equal(sectionAllocation(50000, 20), 10000);
  assert.equal(sectionAllocation(50000, 15), 7500);
  assert.equal(sectionAllocation(50000, 5), 2500);
});

test('isPlanValid rejects totals above or below 100%', () => {
  assert.equal(isPlanValid([{ pct: 60 }, { pct: 30 }]), false);
  assert.equal(isPlanValid([{ pct: 60 }, { pct: 50 }]), false);
  assert.equal(isPlanValid([{ pct: 50 }, { pct: 50 }]), true);
});

test('categoryAllocation computes field share inside its assigned section', () => {
  const plan = {
    ...DEFAULT_FINANCIAL_PLAN,
    monthlyIncome: 50000,
    categoryLinks: {
      'cat-groceries': { sectionId: 'needs', sharePct: 40 },
    },
  };
  const res = categoryAllocation(plan, 'cat-groceries');
  assert.equal(res.section.id, 'needs');
  assert.equal(res.amount, 10000); // 40% of 25,000
});

test('exportPlanToCsv and parsePlanCsv round-trip Arabic sections and fields cleanly', () => {
  const cats = [
    { id: 'c1', name: 'Groceries', nameAr: 'بقالة ومقاضي', type: 'expense' },
    { id: 'c2', name: 'Bills', nameAr: 'فواتير ومرافق', type: 'expense' },
  ];
  const plan = {
    ...DEFAULT_FINANCIAL_PLAN,
    categoryLinks: {
      c1: { sectionId: 'needs', sharePct: 40 },
      c2: { sectionId: 'needs', sharePct: 20 },
    },
    archivedCategoryIds: ['c2'],
  };
  const csv = exportPlanToCsv(plan, cats);
  assert.ok(csv.startsWith('\uFEFF'), 'starts with UTF-8 BOM for Excel');
  const parsed = parsePlanCsv(csv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.sections.length, 6);
  assert.equal(parsed.fields.length, 2);
  assert.equal(parsed.fields[0].name, 'بقالة ومقاضي');
  assert.equal(parsed.fields[0].archived, false);
  assert.equal(parsed.fields[1].archived, true);
});

test('diffImportedPlan refuses hard delete of linked fields and allows removing unused ones', () => {
  const existing = [
    { id: 'c-used', name: 'Groceries', nameAr: 'بقالة', type: 'expense' },
    { id: 'c-unused', name: 'OldCat', nameAr: 'قديم غير مستعمل', type: 'expense' },
    { id: 'c-kept', name: 'Bills', nameAr: 'فواتير', type: 'expense' },
  ];
  const parsed = {
    sections: [{ name: 'الاحتياجات الأساسية', pct: 100 }],
    fields: [
      { name: 'فواتير', sectionName: 'الاحتياجات الأساسية', sharePct: 30, archived: false },
      { name: 'تعليم الأطفال', sectionName: 'الاحتياجات الأساسية', sharePct: 20, archived: false },
    ],
    errors: [],
  };
  const diff = diffImportedPlan(parsed, existing, new Set(['c-used']));
  assert.equal(diff.fieldsToCreate.length, 1);
  assert.equal(diff.fieldsToCreate[0].name, 'تعليم الأطفال');
  assert.equal(diff.fieldsToUpdate.length, 1);
  assert.equal(diff.protectedRemovals.length, 1);
  assert.equal(diff.protectedRemovals[0].id, 'c-used');
  assert.equal(diff.safeRemovals.length, 1);
  assert.equal(diff.safeRemovals[0].id, 'c-unused');
});
