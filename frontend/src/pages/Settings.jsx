import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from '../components/common/Sidebar';
import Icon from '../components/common/Icon';
import Money from '../components/common/Money';
import CategoryIcon, { categoryEmoji } from '../components/common/CategoryIcon';
import Sheet, { TextField, SubmitButton } from '../components/common/Sheet';
import { categoryService } from '../services/categoryService';
import { CURRENCIES, DEFAULT_CURRENCY } from '../utils/currency';
import {
  CATEGORY_COLORS,
  CATEGORY_EMOJIS,
  categoryErrorMessage,
  categoryName,
  manageableCategories,
} from '../utils/categories';
import { readTheme, saveTheme, watchTheme } from '../utils/theme';
import {
  loadFinancialPlan,
  saveFinancialPlan,
  categoryAllocation,
  isCategoryArchived,
} from '../utils/financialPlan';
import FinancialPlanPanel from '../components/settings/FinancialPlanPanel';

const SETTINGS_TABS = [
  { id: 'plan', label: 'الخطة والنسب (100%)', icon: 'target' },
  { id: 'fields', label: 'المجالات والأرشيف', icon: 'list' },
  { id: 'general', label: 'الحساب والمظهر والعملة', icon: 'gear' },
];

const THEME_OPTIONS = [
  { value: 'light', label: 'فاتح', icon: 'sun' },
  { value: 'dark', label: 'ليلي', icon: 'moon' },
  { value: 'system', label: 'حسب الهاتف', icon: 'phone' },
];

const TYPES = [
  ['expense', 'المصروف'],
  ['income', 'الدخل'],
];

const Settings = () => {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('plan');
  const [theme, setTheme] = useState(() => readTheme(localStorage));
  useEffect(() => watchTheme(({ theme: current }) => setTheme(current)), []);
  const isOwner = user?.role !== 'partner';
  const [categories, setCategories] = useState([]);
  const [plan, setPlan] = useState(() => loadFinancialPlan());
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState('expense');
  const [showArchived, setShowArchived] = useState(false);
  const [notice, setNotice] = useState(null);
  const [savingCurrency, setSavingCurrency] = useState(null);
  const [editing, setEditing] = useState(null);

  const loadCategories = useCallback(async () => {
    try {
      setCategories(await categoryService.getCategories());
    } catch {
      setNotice({ tone: 'error', text: 'تعذّر تحميل المجالات، حاول مرة أخرى.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const currency = user?.currency || DEFAULT_CURRENCY;

  const chooseCurrency = async code => {
    if (code === currency || savingCurrency) return;
    setSavingCurrency(code);
    try {
      await updateUser({ currency: code });
      const chosen = CURRENCIES.find(c => c.code === code);
      setNotice({ tone: 'success', text: `صارت المبالغ تُعرض بـ${chosen?.name || code}.` });
    } catch {
      setNotice({ tone: 'error', text: 'تعذّر حفظ العملة، حاول مرة أخرى.' });
    } finally {
      setSavingCurrency(null);
    }
  };

  const persistPlan = nextPlan => {
    setPlan(nextPlan);
    saveFinancialPlan(nextPlan);
  };

  const updateCategoryLink = (categoryId, patch) => {
    const curr = plan.categoryLinks[categoryId] || { sectionId: '', sharePct: 0 };
    const next = { ...curr, ...patch };
    const nextLinks = { ...plan.categoryLinks };
    if (!next.sectionId) delete nextLinks[categoryId];
    else nextLinks[categoryId] = next;
    persistPlan({ ...plan, categoryLinks: nextLinks });
  };

  const toggleArchiveCategory = cat => {
    const archived = isCategoryArchived(plan, cat.id);
    const nextIds = archived
      ? (plan.archivedCategoryIds || []).filter(id => id !== cat.id)
      : [...(plan.archivedCategoryIds || []), cat.id];
    persistPlan({ ...plan, archivedCategoryIds: nextIds });
    setNotice({
      tone: 'success',
      text: archived
        ? `استُعيد مجال «${categoryName(cat)}» إلى القوائم النشطة.`
        : `أُخفي مجال «${categoryName(cat)}» في الأرشيف مع حفظ سجلاته السابقة.`,
    });
  };

  const allOfType = manageableCategories(categories, type);
  const archivedCount = allOfType.filter(c => isCategoryArchived(plan, c.id)).length;
  const shown = allOfType.filter(c =>
    showArchived ? isCategoryArchived(plan, c.id) : !isCategoryArchived(plan, c.id)
  );
  const initial = user?.name?.trim().charAt(0) || '؟';

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      <main className="flex-1 md:mr-64 p-4 md:p-6 pt-20 md:pt-6 w-full max-w-6xl mx-auto">
        {/* Clean Header + Segmented Tabs */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h1 className="text-2xl font-bold text-ink dark:text-white">الإعدادات</h1>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              اضبط خطتك المالية، المجالات والأرشيف، وتفضيلات الحساب.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="أقسام الإعدادات"
            className="inline-flex bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line rounded-2xl p-1 gap-1 shadow-sm overflow-x-auto no-scrollbar"
          >
            {SETTINGS_TABS.map(tab => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night shadow-sm'
                      : 'text-stone-500 dark:text-stone-400 hover:text-ink dark:hover:text-white'
                  }`}
                >
                  <Icon name={tab.icon} className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </header>

        {notice && (
          <p
            role="status"
            className={`mb-4 rounded-2xl px-4 py-3 text-sm font-medium ${
              notice.tone === 'success'
                ? 'bg-mint-100 text-mint-700 dark:bg-mint-500/15 dark:text-mint-300'
                : 'bg-alert-50 text-alert-600 dark:bg-alert-500/15 dark:text-alert-400'
            }`}
          >
            {notice.text}
          </p>
        )}

        {/* TAB 1: Financial Plan + 100% Allocation + Excel Import/Export */}
        {activeTab === 'plan' && (
          <FinancialPlanPanel
            plan={plan}
            setPlan={setPlan}
            categories={categories}
            currency={currency}
            isOwner={isOwner}
            onNotify={setNotice}
            onCategoriesChanged={loadCategories}
          />
        )}

        {/* TAB 2: Fields Manager (Add + Link to Section + Soft-Archive) */}
        {activeTab === 'fields' && (
          <section className="space-y-4">
            <div className="premium-card p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="نوع المجالات"
                  className="inline-flex bg-soft dark:bg-white/5 rounded-xl p-1"
                >
                  {TYPES.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={type === value}
                      onClick={() => {
                        setType(value);
                        setShowArchived(false);
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                        type === value
                          ? 'bg-white dark:bg-night-card text-ink dark:text-white shadow-sm'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setShowArchived(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    showArchived
                      ? 'bg-sun-50 dark:bg-sun-500/15 border-sun-400/50 text-sun-800 dark:text-sun-300'
                      : 'bg-canvas dark:bg-white/[0.03] border-stone-200 dark:border-night-line text-stone-500 dark:text-stone-400'
                  }`}
                >
                  <Icon name="archive" className="h-3.5 w-3.5" />
                  الأرشيف ({archivedCount})
                </button>
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => setEditing({})}
                  className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night text-xs font-bold shadow-sm transition"
                >
                  <Icon name="plus" className="h-4 w-4" strokeWidth={2.6} />
                  إضافة مجال جديد
                </button>
              )}
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" aria-busy="true">
                {[0, 1, 2, 3].map(i => (
                  <div
                    key={i}
                    className="h-20 rounded-2xl bg-white dark:bg-night-card animate-pulse"
                  />
                ))}
              </div>
            ) : shown.length === 0 ? (
              <div className="premium-card p-8 text-center text-sm text-stone-500 dark:text-stone-400">
                {showArchived
                  ? 'لا توجد مجالات مؤرشفة حالياً.'
                  : 'لا توجد مجالات نشطة هنا — اضغط «إضافة مجال جديد» أو استوردها من Excel.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {shown.map(cat => {
                  const link = plan.categoryLinks[cat.id] || { sectionId: '', sharePct: 0 };
                  const alloc = categoryAllocation(plan, cat.id);
                  const archived = isCategoryArchived(plan, cat.id);
                  return (
                    <div
                      key={cat.id}
                      className="premium-card p-3.5 flex flex-col gap-3 hover:border-brand-500/35 transition"
                    >
                      <div className="flex items-center gap-3">
                        <CategoryIcon category={cat} className="h-10 w-10 text-xl shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-ink dark:text-white truncate">
                              {categoryName(cat)}
                            </p>
                            {cat.isPrivate && (
                              <span className="text-[11px]" title="خاص: لا يراه الشركاء">
                                🔒
                              </span>
                            )}
                            {archived && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sun-100 text-sun-800 dark:bg-sun-500/15 dark:text-sun-300 font-semibold">
                                مؤرشف
                              </span>
                            )}
                          </div>
                          {type === 'expense' && alloc.amount > 0 && (
                            <p className="text-[11px] text-brand-700 dark:text-brand-300 font-semibold">
                              السقف المقترح: <Money amount={alloc.amount} currency={currency} />
                            </p>
                          )}
                        </div>

                        {isOwner && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => toggleArchiveCategory(cat)}
                              title={archived ? 'استعادة من الأرشيف' : 'إخفاء في الأرشيف'}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-canvas dark:bg-white/5 text-stone-500 hover:text-ink dark:hover:text-white transition"
                            >
                              {archived ? 'استعادة' : 'إخفاء'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(cat)}
                              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-brand-50 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 hover:bg-brand-100 transition"
                            >
                              تعديل
                            </button>
                          </div>
                        )}
                      </div>

                      {type === 'expense' && !archived && (
                        <div className="flex items-center gap-2 pt-2 border-t border-stone-100 dark:border-night-line">
                          <select
                            disabled={!isOwner}
                            value={link.sectionId}
                            onChange={e =>
                              updateCategoryLink(cat.id, { sectionId: e.target.value })
                            }
                            aria-label={`القسم الرئيسي لـ ${categoryName(cat)}`}
                            className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-canvas dark:bg-white/5 border border-stone-200/70 dark:border-night-line text-xs text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                          >
                            <option value="">— اختر القسم الرئيسي —</option>
                            {plan.sections.map(s => (
                              <option key={s.id} value={s.id}>
                                {s.name} ({s.pct}%)
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1 bg-canvas dark:bg-white/5 border border-stone-200/70 dark:border-night-line rounded-xl px-2 py-1 shrink-0">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              disabled={!isOwner || !link.sectionId}
                              value={link.sharePct || ''}
                              placeholder="0"
                              onChange={e =>
                                updateCategoryLink(cat.id, {
                                  sharePct: Number(e.target.value) || 0,
                                })
                              }
                              aria-label={`نسبة مجال ${categoryName(cat)}`}
                              className="num w-10 bg-transparent text-center text-xs font-bold text-ink dark:text-white focus:outline-none disabled:opacity-40"
                            />
                            <span className="text-[10px] text-stone-400">%</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Account, Theme & Currency (2-Col Desktop Bento) */}
        {activeTab === 'general' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-5">
              {/* Account */}
              <section className="premium-card p-5 flex items-center gap-4">
                <span className="h-14 w-14 shrink-0 rounded-2xl grid place-items-center bg-sun-300 text-sun-900 font-bold text-2xl">
                  {initial}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-base text-ink dark:text-white truncate">
                    {user?.name}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate" dir="ltr">
                    {user?.email}
                  </p>
                  <span
                    className={`inline-block mt-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      isOwner
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                        : 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                    }`}
                  >
                    {isOwner ? 'المالك الرئيسي' : 'شريك'}
                  </span>
                </div>
              </section>

              {/* Appearance */}
              <section className="premium-card p-5 space-y-3">
                <div>
                  <h2 className="text-sm font-bold text-ink dark:text-white">المظهر</h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    «حسب الهاتف» يتبع وضع جهازك تلقائياً.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="المظهر">
                  {THEME_OPTIONS.map(option => {
                    const selected = theme === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => saveTheme(option.value)}
                        className={`min-h-[64px] flex flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold transition-colors ${
                          selected
                            ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night shadow-md shadow-brand-500/20'
                            : 'bg-canvas dark:bg-white/5 text-stone-600 dark:text-stone-300 hover:bg-soft dark:hover:bg-white/10'
                        }`}
                      >
                        <Icon name={option.icon} className="h-5 w-5" />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Currency */}
            <section className="lg:col-span-7 premium-card p-5 space-y-3">
              <div>
                <h2 className="text-sm font-bold text-ink dark:text-white">العملة المعتمدة</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  كل المبالغ والتقارير في التطبيق تُعرض بها.
                </p>
              </div>
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                role="radiogroup"
                aria-label="العملة"
              >
                {CURRENCIES.map(c => {
                  const selected = c.code === currency;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={Boolean(savingCurrency)}
                      onClick={() => chooseCurrency(c.code)}
                      className={`w-full flex items-center gap-3 min-h-[54px] px-3 rounded-2xl text-start border transition-colors ${
                        selected
                          ? 'bg-brand-50 dark:bg-brand-400/10 border-brand-500/40'
                          : 'bg-canvas dark:bg-white/[0.03] border-transparent hover:border-stone-200 dark:hover:border-night-line'
                      }`}
                    >
                      <span
                        className={`h-10 w-10 shrink-0 grid place-items-center rounded-xl text-sm font-bold ${
                          selected
                            ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night'
                            : 'bg-white dark:bg-white/5 text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {c.symbol}
                      </span>
                      <span className="flex-1 text-xs font-bold text-ink dark:text-white">
                        {c.name}
                      </span>
                      {savingCurrency === c.code ? (
                        <span className="text-[11px] text-stone-500">...</span>
                      ) : (
                        selected && (
                          <span className="h-5 w-5 grid place-items-center rounded-full bg-brand-500 text-white">
                            <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                          </span>
                        )
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </main>

      <CategorySheet
        category={editing}
        type={type}
        sections={plan.sections}
        initialLink={editing?.id ? plan.categoryLinks[editing.id] : null}
        onClose={() => setEditing(null)}
        onArchive={cat => {
          toggleArchiveCategory(cat);
          setEditing(null);
        }}
        onDone={(text, savedId, linkPatch) => {
          if (savedId && linkPatch) {
            updateCategoryLink(savedId, linkPatch);
          }
          setEditing(null);
          setNotice({ tone: 'success', text });
          loadCategories();
        }}
      />
    </div>
  );
};

// Add or edit one field (category): name, emoji, color, main section link, privacy, and safe archive fallback on delete.
const CategorySheet = ({
  category,
  type,
  sections = [],
  initialLink,
  onClose,
  onArchive,
  onDone,
}) => {
  const open = category !== null;
  const isNew = open && !category.id;
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(CATEGORY_EMOJIS[0]);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [isPrivate, setIsPrivate] = useState(false);
  const [sectionId, setSectionId] = useState('');
  const [sharePct, setSharePct] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [inUseDeleteRefused, setInUseDeleteRefused] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(category.nameAr || category.name || '');
    setIcon(category.icon ? categoryEmoji(category.icon) : CATEGORY_EMOJIS[0]);
    setColor(category.color || CATEGORY_COLORS[0]);
    setIsPrivate(Boolean(category.isPrivate));
    setSectionId(initialLink?.sectionId || '');
    setSharePct(initialLink?.sharePct ? String(initialLink.sharePct) : '');
    setError(null);
    setInUseDeleteRefused(false);
  }, [open, category, initialLink]);

  const failed = err => {
    const data = err.response?.data?.error;
    if (data?.code === 'CATEGORY_IN_USE') {
      setInUseDeleteRefused(true);
    }
    setError(categoryErrorMessage(data?.code, data?.details));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setError(null);
    const linkPatch = type === 'expense' ? { sectionId, sharePct: Number(sharePct) || 0 } : null;
    try {
      if (isNew) {
        const created = await categoryService.createCategory({
          name: trimmed,
          nameAr: trimmed,
          icon,
          color,
          type,
          isPrivate,
        });
        onDone(`أُضيف مجال «${trimmed}».`, created?.id, linkPatch);
      } else {
        await categoryService.updateCategory(category.id, {
          nameAr: trimmed,
          icon,
          color,
          isPrivate,
        });
        onDone(`حُفظ مجال «${trimmed}».`, category.id, linkPatch);
      }
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`حذف مجال «${categoryName(category)}»؟`)) return;
    setBusy(true);
    setError(null);
    setInUseDeleteRefused(false);
    try {
      await categoryService.deleteCategory(category.id);
      onDone(`حُذف مجال «${categoryName(category)}».`);
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const preview = { icon, color };
  const own = category?.color;
  const palette =
    own && !CATEGORY_COLORS.includes(own)
      ? [own, ...CATEGORY_COLORS.slice(0, -1)]
      : CATEGORY_COLORS;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? (type === 'income' ? 'مجال دخل جديد' : 'مجال مصروف جديد') : 'تعديل المجال'}
      onSubmit={handleSubmit}
    >
      <div className="flex justify-center mb-4">
        <CategoryIcon category={preview} className="h-16 w-16 text-3xl rounded-[22px]" />
      </div>

      <TextField
        label="اسم المجال"
        value={name}
        onChange={e => setName(e.target.value)}
        placeholder="مثال: إيجار، دواء، مدرسة، بقالة"
        maxLength={40}
        required
        autoFocus={isNew}
      />

      {type === 'expense' && sections.length > 0 && (
        <div className="grid grid-cols-3 gap-2 mb-4">
          <label className="col-span-2 block">
            <span className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
              القسم الرئيسي
            </span>
            <select
              value={sectionId}
              onChange={e => setSectionId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-xs font-semibold text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
              <option value="">— غير مرتبط —</option>
              {sections.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.pct}%)
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs font-semibold text-stone-600 dark:text-stone-300 mb-1">
              نسبة المجال %
            </span>
            <input
              type="number"
              min="0"
              max="100"
              disabled={!sectionId}
              value={sharePct}
              onChange={e => setSharePct(e.target.value)}
              placeholder="0"
              className="num w-full min-h-[42px] px-3 rounded-xl bg-soft dark:bg-white/5 text-center text-xs font-bold text-ink dark:text-white focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-40"
            />
          </label>
        </div>
      )}

      <p className="text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">الأيقونة</p>
      <div
        className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 mb-4"
        role="radiogroup"
        aria-label="الأيقونة"
      >
        {CATEGORY_EMOJIS.map(emoji => (
          <button
            key={emoji}
            type="button"
            role="radio"
            aria-checked={icon === emoji}
            onClick={() => setIcon(emoji)}
            className={`h-10 rounded-xl text-lg grid place-items-center border-2 transition-colors ${
              icon === emoji
                ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                : 'border-transparent bg-soft dark:bg-white/5'
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>

      <p className="text-sm font-medium text-stone-600 dark:text-stone-300 mb-1.5">اللون</p>
      <div className="flex justify-between gap-1.5 mb-4" role="radiogroup" aria-label="اللون">
        {palette.map(value => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={color === value}
            aria-label={value}
            onClick={() => setColor(value)}
            className={`h-8 w-8 shrink-0 rounded-full grid place-items-center text-white ring-offset-2 ring-offset-white dark:ring-offset-night-card transition-transform ${
              color === value ? 'ring-2 ring-ink dark:ring-white scale-110' : ''
            }`}
            style={{ backgroundColor: value }}
          >
            {color === value && <Icon name="check" className="h-4 w-4" strokeWidth={3} />}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-3 rounded-2xl bg-soft dark:bg-white/5 px-4 min-h-[56px] mb-4 cursor-pointer">
        <span className="flex-1">
          <span className="block text-sm font-semibold text-ink dark:text-white">مجال خاص</span>
          <span className="block text-xs text-stone-500 dark:text-stone-400">
            لا يراه الشركاء ولا عملياته.
          </span>
        </span>
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={e => setIsPrivate(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className="relative h-7 w-12 shrink-0 rounded-full bg-stone-300 dark:bg-white/20 peer-checked:bg-brand-500 transition-colors after:absolute after:top-1 after:right-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:-translate-x-5"
        />
      </label>

      <SubmitButton disabled={!name.trim() || busy}>
        {busy ? 'جارٍ الحفظ...' : isNew ? 'إضافة المجال' : 'حفظ التغييرات'}
      </SubmitButton>

      {!isNew && open && (
        <button
          type="button"
          onClick={handleDelete}
          disabled={busy}
          className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center gap-2 rounded-2xl text-xs font-semibold text-alert-600 hover:bg-alert-50 dark:hover:bg-alert-500/10 disabled:opacity-40"
        >
          <Icon name="trash" className="h-4 w-4" />
          حذف المجال نهائياً
        </button>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-2xl bg-alert-50 dark:bg-alert-500/15 p-3 text-center space-y-2"
        >
          <p className="text-xs font-semibold text-alert-600 dark:text-alert-400">{error}</p>
          {inUseDeleteRefused && !isNew && (
            <button
              type="button"
              onClick={() => onArchive?.(category)}
              className="px-4 py-2 rounded-xl bg-sun-500 hover:bg-sun-600 text-white text-xs font-bold transition"
            >
              إخفاء وأرشفة المجال بدل الحذف 🛡️
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
};

export default Settings;
