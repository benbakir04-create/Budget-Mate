import { useState, useRef } from 'react';
import Icon from '../common/Icon';
import Money from '../common/Money';
import {
  saveFinancialPlan,
  resetFinancialPlan,
  totalPct,
  isPlanValid,
  sectionAllocation,
  exportPlanToCsv,
  parsePlanCsv,
  diffImportedPlan,
} from '../../utils/financialPlan';
import { categoryService } from '../../services/categoryService';
import { transactionService } from '../../services/transactionService';
import { budgetService } from '../../services/budgetService';
import { CATEGORY_COLORS, CATEGORY_EMOJIS } from '../../utils/categories';

const SECTION_COLORS = [
  '#14B8A6',
  '#10B981',
  '#F59E0B',
  '#38BDF8',
  '#8B5CF6',
  '#FB7185',
  '#64748B',
];

const normalizeName = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

// Tab 1 inside Settings: 12-col Bento Financial Plan (General Params + Excel Round-Trip + 100% Sections)
const FinancialPlanPanel = ({
  plan,
  setPlan,
  categories = [],
  currency,
  isOwner,
  onNotify,
  onCategoriesChanged,
}) => {
  const fileInputRef = useRef(null);
  const [importPreview, setImportPreview] = useState(null);
  const [archiveProtected, setArchiveProtected] = useState(true);
  const [applyingImport, setApplyingImport] = useState(false);

  const sum = totalPct(plan.sections);
  const valid = isPlanValid(plan.sections);
  const diff = Math.round((100 - sum) * 100) / 100;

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

  // --- Excel Round-Trip: Export UTF-8 BOM CSV ---
  const handleExportExcel = () => {
    const csv = exportPlanToCsv(plan, categories);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wazen-plan-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify?.({
      tone: 'success',
      text: 'تم تصدير النموذج لـ Excel — عدّل الأقسام والمجالات ثم أعد استيراده.',
    });
  };

  // --- Excel Round-Trip: Parse & Referential Integrity Check ---
  const handleFileChosen = async e => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parsePlanCsv(text);
      if (parsed.errors.length > 0) {
        onNotify?.({ tone: 'error', text: parsed.errors[0] });
        return;
      }
      // Build set of category IDs referenced by any transaction or budget (referential integrity guard).
      const [txRes, budgetsRes] = await Promise.all([
        transactionService.getTransactions({ limit: 500 }).catch(() => ({ transactions: [] })),
        budgetService.getBudgets().catch(() => []),
      ]);
      const txs = Array.isArray(txRes) ? txRes : txRes?.transactions || [];
      const usedIds = new Set();
      txs.forEach(t => {
        if (t.categoryId) usedIds.add(t.categoryId);
        if (t.category?.id) usedIds.add(t.category.id);
      });
      (Array.isArray(budgetsRes) ? budgetsRes : []).forEach(b => {
        if (b.categoryId) usedIds.add(b.categoryId);
      });

      const preview = diffImportedPlan(parsed, categories, usedIds);
      setArchiveProtected(true);
      setImportPreview(preview);
    } catch {
      onNotify?.({ tone: 'error', text: 'تعذّر قراءة الملف. تأكد أنه بصيغة CSV (UTF-8).' });
    }
  };

  // --- Apply Verified Import ---
  const handleApplyImport = async () => {
    if (!importPreview || applyingImport) return;
    setApplyingImport(true);
    try {
      // 1. Rebuild main sections preserving existing IDs/colors when names match
      const existingSecByName = new Map(plan.sections.map(s => [normalizeName(s.name), s]));
      const nextSections = importPreview.sections.map((s, idx) => {
        const match = existingSecByName.get(normalizeName(s.name));
        return {
          id: match?.id || `sec-${Date.now()}-${idx}`,
          name: s.name,
          pct: s.pct,
          color: match?.color || SECTION_COLORS[idx % SECTION_COLORS.length],
          note: match?.note || '',
        };
      });
      const secIdByName = new Map(nextSections.map(s => [normalizeName(s.name), s.id]));

      // 2. Create newly added fields in DB/demo store
      const createdMap = new Map();
      for (let i = 0; i < importPreview.fieldsToCreate.length; i += 1) {
        const row = importPreview.fieldsToCreate[i];
        const created = await categoryService.createCategory({
          name: row.name,
          nameAr: row.name,
          icon: CATEGORY_EMOJIS[i % CATEGORY_EMOJIS.length],
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
          type: 'expense',
          isPrivate: false,
        });
        if (created?.id) createdMap.set(normalizeName(row.name), created.id);
      }

      // 3. Delete only unused fields if safe
      for (const cat of importPreview.safeRemovals) {
        try {
          await categoryService.deleteCategory(cat.id);
        } catch {
          // If backend refuses for any reason, keep intact
        }
      }

      // 4. Build updated links & soft-archive list (protecting linked fields!)
      const nextLinks = {};
      const nextArchived = new Set(plan.archivedCategoryIds || []);

      importPreview.fieldsToUpdate.forEach(row => {
        const secId = secIdByName.get(normalizeName(row.sectionName));
        if (secId) nextLinks[row.category.id] = { sectionId: secId, sharePct: row.sharePct };
        if (row.archived) nextArchived.add(row.category.id);
        else nextArchived.delete(row.category.id);
      });

      importPreview.fieldsToCreate.forEach(row => {
        const newId = createdMap.get(normalizeName(row.name));
        const secId = secIdByName.get(normalizeName(row.sectionName));
        if (newId && secId) nextLinks[newId] = { sectionId: secId, sharePct: row.sharePct };
        if (newId && row.archived) nextArchived.add(newId);
      });

      if (archiveProtected) {
        importPreview.protectedRemovals.forEach(cat => nextArchived.add(cat.id));
      }

      const nextPlan = {
        ...plan,
        sections: nextSections,
        categoryLinks: nextLinks,
        archivedCategoryIds: [...nextArchived],
      };
      saveFinancialPlan(nextPlan);
      setPlan(nextPlan);
      setImportPreview(null);
      await onCategoriesChanged?.();

      const protectedMsg =
        importPreview.protectedRemovals.length > 0
          ? ` · حُفظت ${importPreview.protectedRemovals.length} مجالات مرتبطة ببيانات ${archiveProtected ? 'وأُرشفت بأمان' : 'دون حذف'}`
          : '';
      onNotify?.({
        tone: 'success',
        text: `تم استيراد الخطة بنجاح (+${importPreview.fieldsToCreate.length} مجالات جديدة)${protectedMsg}`,
      });
    } catch {
      onNotify?.({ tone: 'error', text: 'حدث خطأ أثناء تطبيق الاستيراد.' });
    } finally {
      setApplyingImport(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Import Diff & Data Integrity Protection Modal/Card */}
      {importPreview && (
        <section className="rounded-[24px] border-2 border-brand-500/40 bg-white dark:bg-night-card p-5 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-ink dark:text-white">
                معاينة الاستيراد وحماية البيانات
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                راجع التغييرات قبل تطبيقها على خطتك المالية.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setImportPreview(null)}
              className="h-8 w-8 rounded-xl bg-soft dark:bg-white/5 grid place-items-center text-stone-500"
            >
              <Icon name="close" className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div className="rounded-2xl bg-brand-50 dark:bg-brand-400/10 p-3">
              <p className="num text-lg font-bold text-brand-700 dark:text-brand-300">
                {importPreview.sections.length}
              </p>
              <p className="text-[11px] font-medium text-stone-500">أقسام (100%)</p>
            </div>
            <div className="rounded-2xl bg-mint-100/70 dark:bg-mint-500/15 p-3">
              <p className="num text-lg font-bold text-mint-700 dark:text-mint-300">
                +{importPreview.fieldsToCreate.length}
              </p>
              <p className="text-[11px] font-medium text-stone-500">مجالات جديدة</p>
            </div>
            <div className="rounded-2xl bg-canvas dark:bg-white/5 p-3">
              <p className="num text-lg font-bold text-ink dark:text-white">
                {importPreview.fieldsToUpdate.length}
              </p>
              <p className="text-[11px] font-medium text-stone-500">مجالات محدّثة</p>
            </div>
            <div className="rounded-2xl bg-sun-100/70 dark:bg-sun-500/15 p-3">
              <p className="num text-lg font-bold text-sun-700 dark:text-sun-300">
                {importPreview.protectedRemovals.length}
              </p>
              <p className="text-[11px] font-medium text-stone-500">محمية من الحذف</p>
            </div>
          </div>

          {importPreview.protectedRemovals.length > 0 && (
            <div className="rounded-2xl bg-sun-50 dark:bg-sun-500/10 border border-sun-400/40 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <span className="text-base leading-none mt-0.5">🛡️</span>
                <div className="text-xs">
                  <p className="font-bold text-sun-900 dark:text-sun-200">
                    تم رفض حذف {importPreview.protectedRemovals.length} مجالات لارتباطها بعمليات أو
                    ميزانيات سابقة:
                  </p>
                  <p className="text-sun-800/80 dark:text-sun-300/80 mt-1">
                    {importPreview.protectedRemovals.map(c => c.nameAr || c.name).join('، ')}
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-xs font-semibold text-ink dark:text-white cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={archiveProtected}
                  onChange={e => setArchiveProtected(e.target.checked)}
                  className="h-4 w-4 accent-brand-500 rounded"
                />
                إخفاء هذه المجالات ونقلها للأرشيف (تبقى تقاريرها السابقة سليمة ويمكن استعادتها
                لاحقاً)
              </label>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setImportPreview(null)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-500 hover:bg-soft dark:hover:bg-white/5"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={applyingImport}
              onClick={handleApplyImport}
              className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night text-xs font-bold shadow-sm disabled:opacity-50"
            >
              {applyingImport ? 'جارٍ التطبيق...' : 'تأكيد وتطبيق الخطة ✓'}
            </button>
          </div>
        </section>
      )}

      {/* Main 12-Col Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Right Column (5 cols): General Params + Excel Round-Trip */}
        <div className="lg:col-span-5 space-y-5">
          {/* General Financial Parameters */}
          <section className="premium-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink dark:text-white">
                المعطيات المالية العامة
              </h2>
              {isOwner && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-[11px] font-semibold text-stone-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
                >
                  استعادة الافتراضي
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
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
                <span className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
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
                <span className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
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
                <span className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400 mb-1.5">
                  بداية الشهر المالي (يوم)
                </span>
                <input
                  type="number"
                  min="1"
                  max="28"
                  disabled={!isOwner}
                  value={plan.cycleStartDay}
                  onChange={e =>
                    updateField(
                      'cycleStartDay',
                      Math.min(28, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-ink dark:text-white text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </label>
            </div>
          </section>

          {/* Excel Bulk Export / Import Card */}
          <section className="premium-card p-5 space-y-3.5">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 shrink-0 rounded-2xl bg-brand-50 dark:bg-brand-400/15 text-brand-600 dark:text-brand-400 grid place-items-center text-lg">
                📊
              </span>
              <div>
                <h2 className="text-sm font-bold text-ink dark:text-white">
                  إدارة سريعة عبر Excel
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed mt-0.5">
                  صدّر جدول الأقسام والمجالات، عدّله أو أضف مجالاتك في Excel ثم أعد استيراده مع
                  حماية كاملة للبيانات المرتبطة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleExportExcel}
                className="min-h-[42px] px-3.5 rounded-xl bg-canvas dark:bg-white/5 border border-stone-200 dark:border-night-line hover:border-brand-500 text-ink dark:text-white text-xs font-bold flex items-center justify-center gap-2 transition"
              >
                <Icon name="download" className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                تصدير النموذج (Excel)
              </button>

              {isOwner && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileChosen}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[42px] px-3.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition"
                  >
                    <Icon name="plus" className="h-4 w-4" strokeWidth={2.5} />
                    استيراد ملف معدّل
                  </button>
                </>
              )}
            </div>
          </section>
        </div>

        {/* Left Column (7 cols): Editable 100% Main Sections */}
        <section className="lg:col-span-7 premium-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-ink dark:text-white">
                الأقسام الرئيسية ونسب التوزيع
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                تُحسب حصة كل قسم تلقائياً من الدخل الشهري المعتمد.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${
                valid
                  ? 'bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                  : 'bg-alert-50 text-alert-600 dark:bg-alert-500/15 dark:text-alert-400'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${valid ? 'bg-brand-500' : 'bg-alert-500'}`} />
              {valid
                ? '100% · سليم ✓'
                : `${sum}% (${diff > 0 ? `ينقص ${diff}%` : `زائد ${Math.abs(diff)}%`})`}
            </span>
          </div>

          {/* Visual Stacked Allocation Bar */}
          <div className="h-2.5 w-full rounded-full bg-soft dark:bg-white/5 overflow-hidden flex gap-0.5">
            {plan.sections.map(sec => (
              <div
                key={sec.id}
                style={{
                  width: `${Math.max(0, Math.min(100, Number(sec.pct) || 0))}%`,
                  backgroundColor: sec.color || '#14B8A6',
                }}
                title={`${sec.name}: ${sec.pct}%`}
                className="h-full transition-all duration-300"
              />
            ))}
          </div>

          <div className="space-y-2">
            {plan.sections.map(sec => {
              const share = sectionAllocation(plan.monthlyIncome, sec.pct);
              return (
                <div
                  key={sec.id}
                  className="grid grid-cols-[12px_1fr_auto_auto_auto] items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-canvas dark:bg-white/[0.03] border border-stone-200/60 dark:border-night-line"
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: sec.color || '#14B8A6' }}
                  />
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={sec.name}
                    onChange={e => updateSection(sec.id, { name: e.target.value })}
                    aria-label="اسم القسم الرئيسي"
                    className="min-w-0 bg-transparent text-xs sm:text-sm font-bold text-ink dark:text-white focus:outline-none focus:underline"
                  />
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
                      className="num w-11 bg-transparent text-center text-xs font-bold text-ink dark:text-white focus:outline-none"
                    />
                    <span className="text-[11px] font-semibold text-stone-400">%</span>
                  </div>
                  <Money
                    amount={share}
                    currency={currency}
                    className="w-24 text-left text-xs font-bold text-brand-700 dark:text-brand-300"
                  />
                  {isOwner && plan.sections.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeSection(sec.id)}
                      aria-label={`حذف ${sec.name}`}
                      className="h-7 w-7 rounded-lg text-stone-400 hover:text-alert-500 hover:bg-alert-50 dark:hover:bg-alert-500/15 grid place-items-center transition"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <span className="w-7" />
                  )}
                </div>
              );
            })}
          </div>

          {isOwner && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100 dark:border-night-line">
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
                حفظ الخطة والنسب ✓
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default FinancialPlanPanel;
