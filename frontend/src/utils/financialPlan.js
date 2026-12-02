const STORAGE_KEY = 'wazen:financialPlan:v1';

export const DEFAULT_SECTIONS = [
  {
    id: 'needs',
    name: 'الاحتياجات الأساسية',
    pct: 50,
    color: '#14B8A6',
    note: 'السكن، الفواتير، الطعام والشراب، النقل، العلاج، التعليم',
  },
  {
    id: 'savings',
    name: 'الادخار والاستثمار',
    pct: 20,
    color: '#10B981',
    note: 'ادخار الطوارئ، التقاعد، الاستثمار، التأمينات، التطوير المهني',
  },
  {
    id: 'debts',
    name: 'سداد الديون',
    pct: 15,
    color: '#F59E0B',
    note: 'القروض القصيرة والطويلة الأجل',
  },
  {
    id: 'wants',
    name: 'الكماليات والترفيه',
    pct: 5,
    color: '#38BDF8',
    note: 'السفر والتنزه، الاشتراكات، الهدايا، أجهزة كمالية',
  },
  {
    id: 'charity',
    name: 'الأعمال الخيرية',
    pct: 5,
    color: '#8B5CF6',
    note: 'التبرعات، الصدقات، المشروعات الإنسانية',
  },
  {
    id: 'emergency',
    name: 'المصاريف الطارئة',
    pct: 5,
    color: '#FB7185',
    note: 'الإصلاحات والمصاريف المفاجئة خلال الشهر',
  },
];

export const DEFAULT_FINANCIAL_PLAN = {
  monthlyIncome: 50000,
  alertThreshold: 90,
  openingBalance: 0,
  cycleStartDay: 1,
  sections: DEFAULT_SECTIONS,
  // Maps categoryId -> { sectionId, sharePct } for flexible field-level allocation.
  categoryLinks: {},
  // Soft-archived category IDs: hidden from daily QuickAdd while preserving historical ledger data.
  archivedCategoryIds: [],
};

export const totalPct = sections =>
  Math.round(
    (Array.isArray(sections) ? sections : []).reduce((sum, s) => sum + (Number(s.pct) || 0), 0) *
      100
  ) / 100;

export const isPlanValid = sections => Math.abs(totalPct(sections) - 100) < 0.01;

export const sectionAllocation = (monthlyIncome, pct) =>
  Math.round(
    ((Math.max(Number(monthlyIncome) || 0, 0) * Math.max(Number(pct) || 0, 0)) / 100) * 100
  ) / 100;

export const categoryAllocation = (plan, categoryId) => {
  const link = plan?.categoryLinks?.[categoryId];
  if (!link?.sectionId) return { section: null, sharePct: 0, amount: 0 };
  const section = (plan.sections || []).find(s => s.id === link.sectionId) || null;
  if (!section) return { section: null, sharePct: 0, amount: 0 };
  const sectionAmount = sectionAllocation(plan.monthlyIncome, section.pct);
  const sharePct = Math.max(Number(link.sharePct) || 0, 0);
  const amount = Math.round(((sectionAmount * sharePct) / 100) * 100) / 100;
  return { section, sharePct, amount };
};

export const isCategoryArchived = (plan, categoryId) =>
  Array.isArray(plan?.archivedCategoryIds) && plan.archivedCategoryIds.includes(categoryId);

export const loadFinancialPlan = (
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) => {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_FINANCIAL_PLAN);
    const parsed = JSON.parse(raw);
    return {
      monthlyIncome: Number(parsed.monthlyIncome) >= 0 ? Number(parsed.monthlyIncome) : 50000,
      alertThreshold:
        Number(parsed.alertThreshold) >= 50 && Number(parsed.alertThreshold) <= 99
          ? Number(parsed.alertThreshold)
          : 90,
      openingBalance: Number(parsed.openingBalance) || 0,
      cycleStartDay:
        Number(parsed.cycleStartDay) >= 1 && Number(parsed.cycleStartDay) <= 28
          ? Number(parsed.cycleStartDay)
          : 1,
      sections:
        Array.isArray(parsed.sections) && parsed.sections.length > 0
          ? parsed.sections
          : structuredClone(DEFAULT_SECTIONS),
      categoryLinks:
        parsed.categoryLinks && typeof parsed.categoryLinks === 'object'
          ? parsed.categoryLinks
          : {},
      archivedCategoryIds: Array.isArray(parsed.archivedCategoryIds)
        ? parsed.archivedCategoryIds
        : [],
    };
  } catch {
    return structuredClone(DEFAULT_FINANCIAL_PLAN);
  }
};

export const saveFinancialPlan = (
  plan,
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) => {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(plan));
  } catch {
    // ignore storage errors
  }
};

export const resetFinancialPlan = (
  storage = typeof localStorage !== 'undefined' ? localStorage : null
) => {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  return structuredClone(DEFAULT_FINANCIAL_PLAN);
};

// --- Excel-compatible UTF-8 BOM CSV Round-Trip Engine ---
const CSV_HEADERS = ['القسم الرئيسي', 'نسبة القسم %', 'المجال الفرعي', 'نسبة المجال %', 'الحالة'];

const csvEscape = value => {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const parseCsvLine = line => {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === ';') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
};

const normalizeName = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

/**
 * Exports current sections + expense categories to an Excel-native UTF-8 BOM CSV.
 * Sections with no linked categories still get a template row so the user can fill fields in Excel.
 */
export const exportPlanToCsv = (plan, categories = []) => {
  const expenseCats = categories.filter(c => c.type === 'expense');
  const rows = [CSV_HEADERS.map(csvEscape).join(',')];

  const linkedBySection = new Map();
  const unlinked = [];
  expenseCats.forEach(cat => {
    const link = plan.categoryLinks?.[cat.id];
    const sec = link?.sectionId ? plan.sections.find(s => s.id === link.sectionId) : null;
    if (sec) {
      const list = linkedBySection.get(sec.id) || [];
      list.push({ cat, sharePct: Number(link.sharePct) || 0 });
      linkedBySection.set(sec.id, list);
    } else {
      unlinked.push(cat);
    }
  });

  plan.sections.forEach(sec => {
    const items = linkedBySection.get(sec.id) || [];
    if (items.length === 0) {
      rows.push([sec.name, sec.pct, '', 0, 'نشط'].map(csvEscape).join(','));
    } else {
      items.forEach(({ cat, sharePct }) => {
        const label = cat.nameAr || cat.name || '';
        const status = isCategoryArchived(plan, cat.id) ? 'مؤرشف' : 'نشط';
        rows.push([sec.name, sec.pct, label, sharePct, status].map(csvEscape).join(','));
      });
    }
  });

  unlinked.forEach(cat => {
    const label = cat.nameAr || cat.name || '';
    const status = isCategoryArchived(plan, cat.id) ? 'مؤرشف' : 'نشط';
    rows.push(['', 0, label, 0, status].map(csvEscape).join(','));
  });

  return `\uFEFF${rows.join('\r\n')}`;
};

/**
 * Parses an edited Excel CSV back into structured sections and field rows.
 */
export const parsePlanCsv = csvText => {
  const clean = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .trim();
  if (!clean) return { sections: [], fields: [], errors: ['الملف فارغ.'] };

  const lines = clean.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    return { sections: [], fields: [], errors: ['الملف لا يحتوي على صفوف بيانات بعد الترويسة.'] };
  }

  const sectionMap = new Map();
  const fields = [];
  const errors = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]);
    const sectionName = (cols[0] || '').trim();
    const sectionPct = Number(
      String(cols[1] || '0')
        .replace('%', '')
        .trim()
    );
    const fieldName = (cols[2] || '').trim();
    const fieldPct = Number(
      String(cols[3] || '0')
        .replace('%', '')
        .trim()
    );
    const statusRaw = (cols[4] || 'نشط').trim();
    const archived = statusRaw === 'مؤرشف' || statusRaw === 'مخفي' || statusRaw === 'archived';

    if (sectionName) {
      const key = normalizeName(sectionName);
      if (!sectionMap.has(key)) {
        sectionMap.set(key, {
          name: sectionName,
          pct: Number.isFinite(sectionPct) ? Math.max(0, sectionPct) : 0,
        });
      }
    }

    if (fieldName) {
      fields.push({
        name: fieldName,
        sectionName,
        sharePct: Number.isFinite(fieldPct) ? Math.max(0, Math.min(100, fieldPct)) : 0,
        archived,
      });
    }
  }

  const sections = [...sectionMap.values()];
  if (sections.length === 0) {
    errors.push('لم يُعثر على أي قسم رئيسي في العمود الأول.');
  } else if (!isPlanValid(sections)) {
    errors.push(`مجموع نسب الأقسام في الملف هو ${totalPct(sections)}% ويجب أن يساوي 100%.`);
  }

  return { sections, fields, errors };
};

/**
 * Computes a referential-integrity-safe diff between an imported Excel sheet and existing categories.
 * Any existing category omitted from the file that is referenced in `usedCategoryIds` (transactions/budgets)
 * is placed in `protectedRemovals` (hard delete refused; user can soft-archive instead).
 */
export const diffImportedPlan = (parsed, existingCategories = [], usedCategoryIds = new Set()) => {
  const expenseCats = existingCategories.filter(c => c.type === 'expense');
  const existingByName = new Map();
  expenseCats.forEach(c => {
    existingByName.set(normalizeName(c.nameAr || c.name), c);
    if (c.name) existingByName.set(normalizeName(c.name), c);
  });

  const seenExistingIds = new Set();
  const fieldsToCreate = [];
  const fieldsToUpdate = [];

  (parsed.fields || []).forEach(row => {
    const match = existingByName.get(normalizeName(row.name));
    if (match) {
      seenExistingIds.add(match.id);
      fieldsToUpdate.push({ category: match, ...row });
    } else {
      fieldsToCreate.push(row);
    }
  });

  const protectedRemovals = [];
  const safeRemovals = [];

  expenseCats.forEach(cat => {
    if (seenExistingIds.has(cat.id)) return;
    const isUsed =
      usedCategoryIds instanceof Set
        ? usedCategoryIds.has(cat.id)
        : Array.isArray(usedCategoryIds) && usedCategoryIds.includes(cat.id);
    if (isUsed) protectedRemovals.push(cat);
    else safeRemovals.push(cat);
  });

  return {
    sections: parsed.sections || [],
    fieldsToCreate,
    fieldsToUpdate,
    protectedRemovals,
    safeRemovals,
    errors: parsed.errors || [],
  };
};
