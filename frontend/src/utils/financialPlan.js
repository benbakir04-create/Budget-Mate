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
