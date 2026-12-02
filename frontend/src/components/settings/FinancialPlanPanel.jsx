import { useState } from 'react';
import Icon from '../common/Icon';
import Money from '../common/Money';
import CategoryIcon from '../common/CategoryIcon';
import {
  loadFinancialPlan,
  saveFinancialPlan,
  resetFinancialPlan,
  totalPct,
  isPlanValid,
  sectionAllocation,
  categoryAllocation,
} from '../../utils/financialPlan';
import { categoryName } from '../../utils/categories';

const SECTION_COLORS = [
  '#14B8A6',
  '#10B981',
  '#F59E0B',
  '#38BDF8',
  '#8B5CF6',
  '#FB7185',
  '#64748B',
];

// Flexible Financial Plan & 100% Allocation Engine (Settings):
// - General settings: monthly income, alert threshold %, opening balance, cycle start day
// - Editable main sections (add, rename, delete, adjust %) with live 100% validation & DZD share
// - Flexible field-to-section mapping + optional field % share
const FinancialPlanPanel = ({ categories = [], currency, isOwner, onNotify }) => {
  const [plan, setPlan] = useState(() => loadFinancialPlan());
  const [showMapping, setShowMapping] = useState(false);

  const sum = totalPct(plan.sections);
  const valid = isPlanValid(plan.sections);
  const diff = Math.round((100 - sum) * 100) / 100;
  const expenseCategories = categories.filter(c => c.type === 'expense');

  const updateField = (key, value) => setPlan(prev => ({ ...prev, [key]: value }));

  const updateSection = (id, patch) =>
    setPlan(prev => ({
      ...prev,
      sections: prev.sections.map(s => (s.id === id ? { ...s, ...patch } : s)),
    }));

  const addSection = () => {
    const id = `sec-${Date.now()}`;
    const color = SECTION_COLORS[plan.sections.length % SECTION_COLORS.length];
    setPlan(prev => ({
      ...prev,
      sections: [
        ...prev.sections,
        { id, name: 'قسم جديد', pct: Math.max(0, diff), color, note: '' },
      ],
    }));
  };

  const removeSection = id => {
    if (plan.sections.length <= 1) return;
    setPlan(prev => {
      const nextLinks = { ...prev.categoryLinks };
      Object.keys(nextLinks).forEach(catId => {
        if (nextLinks[catId]?.sectionId === id) delete nextLinks[catId];
      });
      return {
        ...prev,
        sections: prev.sections.filter(s => s.id !== id),
        categoryLinks: nextLinks,
      };
    });
  };

  const updateCategoryLink = (categoryId, patch) => {
    setPlan(prev => {
      const curr = prev.categoryLinks[categoryId] || { sectionId: '', sharePct: 0 };
      const next = { ...curr, ...patch };
      const nextLinks = { ...prev.categoryLinks };
      if (!next.sectionId) delete nextLinks[categoryId];
      else nextLinks[categoryId] = next;
      return { ...prev, categoryLinks: nextLinks };
    });
  };

  const handleSave = () => {
    if (!valid) {
      onNotify?.({
        tone: 'error',
        text: `مجموع النسب يجب أن يساوي 100% (المجموع الحالي ${sum}%).`,
      });
      return;
    }
    saveFinancialPlan(plan);
    onNotify?.({ tone: 'success', text: 'تم حفظ خطة التوزيع المالي والإعدادات العامة ✓' });
  };

  const handleReset = () => {
    const fresh = resetFinancialPlan();
    setPlan(fresh);
    onNotify?.({ tone: 'success', text: 'أُعيدت الخطة إلى النسب المرجعية (50/20/15/5/5/5).' });
  };

  return (
    <section className="mb-7 space-y-4" aria-labelledby="h-plan">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
        <div>
          <h2 id="h-plan" className="text-base font-bold text-ink dark:text-white">
            الإعدادات المالية ونظام النسب (100%)
          </h2>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            عدّل الدخل الشهري، نسبة الإنذار، والأقسام الرئيسية ونسبها بمرونة كاملة.
          </p>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-semibold text-stone-500 hover:text-brand-600 dark:text-stone-400 dark:hover:text-brand-400 transition"
          >
            إعادة للقيم المرجعية
          </button>
        )}
      </div>

      {/* 1. General Financial Parameters */}
      <div className="premium-card p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
        <label className="block">
          <span className="block text-[11.5px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
            الدخل الشهري المعتمد
          </span>
          <input
            type="number"
            min="0"
            step="500"
            disabled={!isOwner}
            value={plan.monthlyIncome}
            onChange={e => updateField('monthlyIncome', Number(e.target.value) || 0)}
            className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-ink dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
        <label className="block">
          <span className="block text-[11.5px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
            نسبة الإنذار (%)
          </span>
          <input
            type="number"
            min="50"
            max="99"
            disabled={!isOwner}
            value={plan.alertThreshold}
            onChange={e => updateField('alertThreshold', Number(e.target.value) || 90)}
            className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-ink dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
        <label className="block">
          <span className="block text-[11.5px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
            الرصيد الافتتاحي
          </span>
          <input
            type="number"
            step="500"
            disabled={!isOwner}
            value={plan.openingBalance}
            onChange={e => updateField('openingBalance', Number(e.target.value) || 0)}
            className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-ink dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
        <label className="block">
          <span className="block text-[11.5px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
            يوم بداية الشهر المالي
          </span>
          <input
            type="number"
            min="1"
            max="28"
            disabled={!isOwner}
            value={plan.cycleStartDay}
            onChange={e =>
              updateField('cycleStartDay', Math.min(28, Math.max(1, Number(e.target.value) || 1)))
            }
            className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-ink dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </label>
      </div>

      {/* 2. Editable Main Sections & Live 100% Validator */}
      <div className="premium-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-night-line">
          <span className="text-sm font-bold text-ink dark:text-white">
            الأقسام الرئيسية وحصة كل قسم
          </span>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${
              valid
                ? 'bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                : 'bg-alert-50 text-alert-600 dark:bg-alert-500/15 dark:text-alert-400'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${valid ? 'bg-brand-500' : 'bg-alert-500'}`} />
            {valid
              ? 'مجموع النسب: 100% · سليم ✓'
              : `المجموع: ${sum}% (${diff > 0 ? `ينقص ${diff}%` : `زائد ${Math.abs(diff)}%`})`}
          </span>
        </div>

        <div className="space-y-2">
          {plan.sections.map(sec => {
            const share = sectionAllocation(plan.monthlyIncome, sec.pct);
            return (
              <div
                key={sec.id}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2.5 rounded-2xl bg-canvas dark:bg-white/[0.03] border border-stone-200/60 dark:border-night-line"
              >
                <span
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: sec.color || '#14B8A6' }}
                />
                <input
                  type="text"
                  disabled={!isOwner}
                  value={sec.name}
                  onChange={e => updateSection(sec.id, { name: e.target.value })}
                  aria-label="اسم القسم الرئيسي"
                  className="flex-1 min-w-[140px] bg-transparent text-xs sm:text-sm font-bold text-ink dark:text-white focus:outline-none focus:underline"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1 bg-white dark:bg-night-card border border-stone-200 dark:border-night-line rounded-xl px-2 py-1">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      disabled={!isOwner}
                      value={sec.pct}
                      onChange={e => updateSection(sec.id, { pct: Number(e.target.value) || 0 })}
                      aria-label={`نسبة ${sec.name}`}
                      className="num w-12 bg-transparent text-center text-xs font-bold text-ink dark:text-white focus:outline-none"
                    />
                    <span className="text-[11px] font-semibold text-stone-400">%</span>
                  </div>
                  <Money
                    amount={share}
                    currency={currency}
                    className="w-24 text-left text-xs font-bold text-brand-700 dark:text-brand-300"
                  />
                  {isOwner && plan.sections.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSection(sec.id)}
                      aria-label={`حذف ${sec.name}`}
                      className="h-7 w-7 rounded-lg text-stone-400 hover:text-alert-500 hover:bg-alert-50 dark:hover:bg-alert-500/15 grid place-items-center transition"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={addSection}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-dashed border-brand-500/50 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-400/10 text-xs font-semibold transition"
            >
              <Icon name="plus" className="h-3.5 w-3.5" strokeWidth={2.5} />
              إضافة قسم رئيسي
            </button>
            <button
              type="button"
              disabled={!valid}
              onClick={handleSave}
              className="px-5 min-h-[40px] rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night font-bold text-xs shadow-sm disabled:opacity-40 transition"
            >
              حفظ خطة النسب
            </button>
          </div>
        )}
      </div>

      {/* 3. Expandable Field-to-Section Mapping & Sub-Percentages */}
      {expenseCategories.length > 0 && (
        <div className="premium-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowMapping(v => !v)}
            className="w-full flex items-center justify-between px-4 py-3.5 text-right hover:bg-soft/60 dark:hover:bg-white/[0.03] transition"
          >
            <div>
              <p className="text-sm font-bold text-ink dark:text-white">
                ربط المجالات بالأقسام الرئيسية ونسبة كل مجال
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                اختر القسم الرئيسي لكل مجال، ويمكنك تحديد نسبته من حصة قسمه لحساب سقفه تلقائياً.
              </p>
            </div>
            <Icon
              name="chevronDown"
              className={`h-4 w-4 text-stone-400 shrink-0 transition-transform ${showMapping ? 'rotate-180' : ''}`}
            />
          </button>

          {showMapping && (
            <div className="px-4 pb-4 space-y-2 border-t border-stone-100 dark:border-night-line pt-3">
              {expenseCategories.map(cat => {
                const link = plan.categoryLinks[cat.id] || { sectionId: '', sharePct: 0 };
                const alloc = categoryAllocation(plan, cat.id);
                return (
                  <div
                    key={cat.id}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 p-2 rounded-2xl bg-canvas dark:bg-white/[0.03]"
                  >
                    <CategoryIcon category={cat} className="h-8 w-8 text-base" />
                    <span className="flex-1 min-w-[110px] text-xs font-semibold text-ink dark:text-white truncate">
                      {categoryName(cat)}
                    </span>
                    <select
                      disabled={!isOwner}
                      value={link.sectionId}
                      onChange={e => updateCategoryLink(cat.id, { sectionId: e.target.value })}
                      aria-label={`القسم الرئيسي لـ ${categoryName(cat)}`}
                      className="min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-night-card border border-stone-200 dark:border-night-line text-xs text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      <option value="">— غير مرتبط —</option>
                      {plan.sections.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.pct}%)
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1 bg-white dark:bg-night-card border border-stone-200 dark:border-night-line rounded-xl px-2 py-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        disabled={!isOwner || !link.sectionId}
                        value={link.sharePct || ''}
                        placeholder="0"
                        onChange={e =>
                          updateCategoryLink(cat.id, { sharePct: Number(e.target.value) || 0 })
                        }
                        aria-label={`نسبة مجال ${categoryName(cat)}`}
                        className="num w-10 bg-transparent text-center text-xs font-bold text-ink dark:text-white focus:outline-none disabled:opacity-40"
                      />
                      <span className="text-[10px] text-stone-400">%</span>
                    </div>
                    <Money
                      amount={alloc.amount}
                      currency={currency}
                      className="w-20 text-left text-[11px] font-bold text-stone-600 dark:text-stone-300"
                    />
                  </div>
                );
              })}
              {isOwner && (
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={!valid}
                    onClick={handleSave}
                    className="px-4 py-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night text-xs font-bold disabled:opacity-40 transition"
                  >
                    حفظ ربط المجالات ✓
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default FinancialPlanPanel;
