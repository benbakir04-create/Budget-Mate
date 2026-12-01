import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useQuickAdd } from '../contexts/QuickAddContext';
import Sidebar from '../components/common/Sidebar';
import Money from '../components/common/Money';
import Icon from '../components/common/Icon';
import CategoryIcon, { categoryTint } from '../components/common/CategoryIcon';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { jointFundService } from '../services/jointFundService';
import { categoryService } from '../services/categoryService';
import { amountSign, budgetStatus, fundOutlook } from '../utils/money';
import { smartInsight } from '../utils/insight';
import useCountUp from '../hooks/useCountUp';
import BalanceGauge from '../components/home/BalanceGauge';
import { formatDate, formatDay } from '../utils/dates';

const MONTH = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { month: 'long' });

const greeting = () => (new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير');

const firstOfMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
};

const outlookText = outlook => {
  if (outlook.remainingPct === 0) return 'الصندوق فارغ. موّله لتكمل الشهر.';
  if (outlook.coversMonth) return 'بهذا المعدّل يكفي حتى آخر الشهر';
  return `بهذا المعدّل يكفي حتى ${formatDate(outlook.runsOutOn)}`;
};

// The badge on a category card: its share of the budget when it has one.
const budgetBadge = budget => {
  if (!budget || !(Number(budget.amount) > 0)) return null;
  const { pct, state } = budgetStatus(budget);
  if (state === 'over') return { text: 'تجاوز', className: 'bg-alert-500 text-white' };
  if (state === 'near') return { text: `${pct}%`, className: 'bg-sun-400 text-ink' };
  return { text: `${pct}%`, className: 'bg-white/80 dark:bg-white/10 text-ink dark:text-white' };
};

const amountTone = type => {
  if (type === 'income') return 'text-mint-600 dark:text-mint-400';
  if (type === 'transfer') return 'text-brand-600 dark:text-brand-300';
  return 'text-ink dark:text-white';
};

const QuickAction = ({ icon, label, className, to, onClick }) => {
  const inner = (
    <>
      <span className={`h-14 w-14 rounded-[20px] grid place-items-center ${className}`}>
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <span className="text-xs font-medium text-ink dark:text-stone-200">{label}</span>
    </>
  );
  const cls =
    'flex flex-col items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded-2xl';
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
};

const INSIGHT_TONE = {
  alert: 'bg-alert-50 text-alert-700 dark:bg-alert-500/15 dark:text-alert-300',
  warn: 'bg-sun-100 text-sun-900 dark:bg-sun-500/15 dark:text-sun-200',
  info: 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200',
};
const INSIGHT_DOT = { alert: 'bg-alert-500', warn: 'bg-sun-400', info: 'bg-brand-500' };

// The smart sentence under the balance: one reading of this month's numbers.
const InsightCard = ({ insight }) => (
  <p
    role="status"
    className={`flex items-start gap-3 rounded-[22px] px-4 py-3.5 text-sm leading-relaxed font-medium ${INSIGHT_TONE[insight.tone]}`}
  >
    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${INSIGHT_DOT[insight.tone]}`} />
    {insight.text}
  </p>
);

const HIDE_BALANCE_KEY = 'wazen:hideBalance';

const Dashboard = () => {
  const { user } = useAuth();
  const { openQuickAdd, savedCount } = useQuickAdd();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [selectedFundId, setSelectedFundId] = useState(null);
  const [hideBalance, setHideBalance] = useState(() => {
    try {
      return localStorage.getItem(HIDE_BALANCE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleHideBalance = () => {
    setHideBalance(prev => {
      const next = !prev;
      try {
        localStorage.setItem(HIDE_BALANCE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const load = useCallback(async () => {
    try {
      const since = firstOfMonth();
      const [recent, month, budgets, funds, categories] = await Promise.all([
        transactionService.getTransactions({ limit: 25 }),
        transactionService.getSummary({ startDate: since }),
        budgetService.getBudgets(),
        jointFundService.getJointFunds(),
        categoryService.getCategories(),
      ]);
      const fundSummaries = await Promise.all(
        funds.map(f =>
          transactionService
            .getSummary({ fundId: f.id, startDate: since })
            .then(s => [f.id, s?.expense || 0])
            .catch(() => [f.id, 0])
        )
      );
      const fundSpentById = Object.fromEntries(fundSummaries);
      const fund = funds[0] || null;
      setSelectedFundId(curr => {
        if (curr === 'all') return 'all';
        if (curr && funds.some(f => f.id === curr)) return curr;
        return fund ? fund.id : 'all';
      });
      setData({
        recent: (recent.transactions || []).slice(0, 5),
        allRecent: recent.transactions || [],
        month,
        budgets,
        funds,
        fund,
        fundSpent: fund ? fundSpentById[fund.id] || 0 : 0,
        fundSpentById,
        categories,
      });
      setError(false);
    } catch (err) {
      console.error('Failed to load the home screen', err);
      setError(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, savedCount]);

  const isPartner = user?.role === 'partner';
  const currency = user?.currency;
  const activeFund = data
    ? selectedFundId === 'all'
      ? null
      : data.funds.find(f => f.id === selectedFundId) || data.fund
    : null;
  // The big number counts up to the active fund's balance, or the month's when viewing overall.
  const shownBalance = useCountUp(
    data ? (activeFund ? activeFund.balance : data.month.balance) : 0
  );

  if (!data) {
    return (
      <div className="min-h-screen flex">
        <Sidebar />
        <main className="flex-1 md:mr-64 p-4 md:p-8 pt-20 md:pt-8 max-w-6xl">
          {error ? (
            <div className="premium-card p-6 text-center">
              <p className="text-ink dark:text-white font-medium mb-3">تعذّر تحميل الرئيسية.</p>
              <button
                type="button"
                onClick={load}
                className="px-5 min-h-[44px] rounded-2xl bg-brand-500 text-white font-medium"
              >
                حاول مرة أخرى
              </button>
            </div>
          ) : (
            <div className="space-y-4 animate-pulse" aria-label="جارٍ التحميل">
              <div className="h-12 w-48 rounded-2xl bg-soft dark:bg-white/5" />
              <div className="h-48 rounded-[30px] bg-soft dark:bg-white/5" />
              <div className="h-20 rounded-[24px] bg-soft dark:bg-white/5" />
            </div>
          )}
        </main>
      </div>
    );
  }

  const { recent, allRecent, month, budgets, funds, fundSpentById, categories } = data;
  const fund = activeFund;
  const fundSpent = fund ? fundSpentById?.[fund.id] || 0 : 0;
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const budgetByCategory = new Map(budgets.map(b => [b.categoryId, b]));
  const topCategories = (month.expenseByCategory || []).slice(0, 4);
  const quickExpenseCategories = categories.filter(c => c.type === 'expense').slice(0, 6);
  const outlook = fund ? fundOutlook({ balance: fund.balance, spent: fundSpent }) : null;

  // Option B Visual Pulse #1: Top 3 categories for the compact SVG Donut card
  const donutTotal = (month.expenseByCategory || []).reduce(
    (sum, x) => sum + Number(x.total || 0),
    0
  );
  const DONUT_COLORS = ['#14B8A6', '#F59E0B', '#FB7185'];
  const donutSlices = (month.expenseByCategory || []).slice(0, 3).map((item, idx) => {
    const pct = donutTotal > 0 ? Math.round((Number(item.total || 0) / donutTotal) * 100) : 0;
    const cat = categoryById.get(item.categoryId);
    return {
      id: item.categoryId,
      name: cat?.nameAr || cat?.name || 'أخرى',
      pct,
      color: DONUT_COLORS[idx % DONUT_COLORS.length],
    };
  });

  // Option B Visual Pulse #2: Last 5 days spending bars
  const last5Days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (4 - i));
    const key = d.toISOString().slice(0, 10);
    const total = (allRecent || [])
      .filter(tx => tx.type === 'expense' && String(tx.date || '').slice(0, 10) === key)
      .reduce((s, tx) => s + Number(tx.amount || 0), 0);
    return { key, total };
  });
  const maxDaySpend = Math.max(...last5Days.map(d => d.total), 1);

  const firstName = user?.name?.trim().split(/\s+/)[0] || '';
  const insight = smartInsight({
    budgets,
    expenseByCategory: month.expenseByCategory,
    expense: month.expense,
    categories,
    outlook,
    currency,
  });

  return (
    <div className="min-h-screen flex">
      <Sidebar funds={funds} selectedFundId={selectedFundId} onSelectFund={setSelectedFundId} />
      <main className="flex-1 md:mr-64 p-4 md:p-8 pt-20 md:pt-8 w-full max-w-6xl">
        <header className="hidden md:flex items-center gap-3 mb-5">
          <span className="grid h-11 w-11 rounded-full place-items-center bg-sun-300 text-sun-900 font-semibold text-lg">
            {user?.name?.trim().charAt(0) || '؟'}
          </span>
          <div>
            <p className="text-sm text-stone-500 dark:text-stone-400">{greeting()}</p>
            <h1 className="text-xl font-semibold text-ink dark:text-white">{firstName}</h1>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] items-start">
          <div className="space-y-5">
            {/* Balance hero */}
            <section className="luxury-gradient rounded-[30px] p-5 md:p-6 text-white shadow-[0_18px_34px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_36px_rgba(0,0,0,0.55)]">
              {fund ? (
                <>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="text-[13px] bg-white/20 rounded-full px-3 py-1">
                      {fund.name} · {MONTH.format(new Date())}
                    </span>
                    <div className="flex items-center gap-2">
                      {funds.length > 1 && (
                        <Link
                          to="/funds"
                          className="text-[13px] text-white/90 underline-offset-4 hover:underline"
                        >
                          كل الصناديق
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={toggleHideBalance}
                        aria-label={hideBalance ? 'إظهار الرصيد' : 'إخفاء الرصيد'}
                        aria-pressed={hideBalance}
                        className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 grid place-items-center transition-colors"
                      >
                        <Icon name={hideBalance ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <BalanceGauge
                    pct={outlook.remainingPct}
                    label={`بقي ${outlook.remainingPct}% من مال الصندوق هذا الشهر`}
                  />
                  <div className="text-center -mt-1">
                    <p className="text-sm text-white/85">متاح الآن</p>
                    {hideBalance ? (
                      <span
                        className="block text-[40px] leading-tight font-bold tracking-widest select-none"
                        aria-label="الرصيد مخفي"
                      >
                        ••••••
                      </span>
                    ) : (
                      <Money
                        amount={shownBalance}
                        currency={currency}
                        className="block text-[40px] leading-tight font-bold tracking-tight"
                        currencyClassName="text-white/85"
                      />
                    )}
                    <p className="mt-1 text-xs text-white/85">
                      بقي <span className="num">{outlook.remainingPct}%</span> من{' '}
                      {hideBalance ? (
                        <span>••••</span>
                      ) : (
                        <Money amount={outlook.total} currency={currency} />
                      )}{' '}
                      هذا الشهر
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs">
                      <Icon name="clock" className="h-3.5 w-3.5" />
                      {outlookText(outlook)}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] bg-white/20 rounded-full px-3 py-1">
                      {MONTH.format(new Date())}
                    </span>
                    <button
                      type="button"
                      onClick={toggleHideBalance}
                      aria-label={hideBalance ? 'إظهار الرصيد' : 'إخفاء الرصيد'}
                      aria-pressed={hideBalance}
                      className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 grid place-items-center transition-colors"
                    >
                      <Icon name={hideBalance ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-sm text-white/85 mt-4">الباقي هذا الشهر</p>
                  {hideBalance ? (
                    <span
                      className="block text-[42px] leading-tight font-bold tracking-widest select-none"
                      aria-label="الرصيد مخفي"
                    >
                      ••••••
                    </span>
                  ) : (
                    <Money
                      amount={Math.abs(shownBalance)}
                      currency={currency}
                      sign={month.balance < 0 ? '-' : ''}
                      className="block text-[42px] leading-tight font-bold tracking-tight"
                      currencyClassName="text-white/85"
                    />
                  )}
                  <p className="mt-3 text-xs text-white/90">
                    دخل {hideBalance ? '••••' : <Money amount={month.income} currency={currency} />}{' '}
                    · صُرف{' '}
                    {hideBalance ? '••••' : <Money amount={month.expense} currency={currency} />}
                  </p>
                </>
              )}
            </section>

            {/* 3-stat monthly summary strip */}
            <section aria-label="ملخص الشهر" className="grid grid-cols-3 gap-2.5">
              <div className="premium-card px-3 py-3 text-center">
                <p className="text-[11.5px] text-stone-500 dark:text-stone-400">الدخل</p>
                {hideBalance ? (
                  <p className="mt-0.5 text-sm font-bold text-mint-600 dark:text-mint-400">••••</p>
                ) : (
                  <Money
                    amount={month.income}
                    currency={currency}
                    className="block mt-0.5 text-sm font-bold text-mint-600 dark:text-mint-400"
                    currencyClassName="text-[11px] font-medium opacity-75"
                  />
                )}
              </div>
              <div className="premium-card px-3 py-3 text-center">
                <p className="text-[11.5px] text-stone-500 dark:text-stone-400">المصروف</p>
                {hideBalance ? (
                  <p className="mt-0.5 text-sm font-bold text-alert-500">••••</p>
                ) : (
                  <Money
                    amount={month.expense}
                    currency={currency}
                    className="block mt-0.5 text-sm font-bold text-alert-500"
                    currencyClassName="text-[11px] font-medium opacity-75"
                  />
                )}
              </div>
              <div className="premium-card px-3 py-3 text-center">
                <p className="text-[11.5px] text-stone-500 dark:text-stone-400">الصافي</p>
                {hideBalance ? (
                  <p className="mt-0.5 text-sm font-bold text-ink dark:text-white">••••</p>
                ) : (
                  <Money
                    amount={Math.abs(month.balance)}
                    currency={currency}
                    sign={month.balance < 0 ? '-' : ''}
                    className="block mt-0.5 text-sm font-bold text-ink dark:text-white"
                    currencyClassName="text-[11px] font-medium opacity-75"
                  />
                )}
              </div>
            </section>

            {/* Option B Visual Pulse Row: Live Spending Donut + Last 5 Days Bars */}
            <section aria-label="لمحة الصرف" className="grid grid-cols-2 gap-3">
              <Link
                to="/budget"
                className="premium-card p-3.5 border-sun-200/80 dark:border-sun-500/25 hover:border-brand-400 transition-colors"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-ink dark:text-white">توزيع الصرف</span>
                  <span className="text-[10.5px] text-stone-400">المجالات</span>
                </div>
                {donutSlices.length > 0 ? (
                  <div className="flex items-center gap-2.5">
                    <svg
                      viewBox="0 0 36 36"
                      className="h-12 w-12 shrink-0 -rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke="currentColor"
                        className="text-soft dark:text-night-line"
                        strokeWidth="4"
                      />
                      {
                        donutSlices.reduce(
                          (acc, s) => {
                            const offset = acc.used;
                            acc.used += s.pct;
                            acc.els.push(
                              <circle
                                key={s.id}
                                cx="18"
                                cy="18"
                                r="14"
                                fill="none"
                                stroke={s.color}
                                strokeWidth="4"
                                strokeDasharray={`${Math.max(s.pct - 2, 2)} 100`}
                                strokeDashoffset={-offset}
                                strokeLinecap="round"
                              />
                            );
                            return acc;
                          },
                          { used: 0, els: [] }
                        ).els
                      }
                    </svg>
                    <div className="min-w-0 space-y-1 text-[10.5px] text-stone-600 dark:text-stone-300">
                      {donutSlices.map(s => (
                        <p key={s.id} className="flex items-center gap-1.5 truncate">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate">{s.name}</span>
                          <span className="num font-semibold text-ink dark:text-white">
                            {s.pct}%
                          </span>
                        </p>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-stone-400 py-3">لا مصاريف موزّعة بعد.</p>
                )}
              </Link>

              <Link
                to="/transactions"
                className="premium-card p-3.5 border-alert-200/80 dark:border-alert-500/25 hover:border-brand-400 transition-colors flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink dark:text-white">صرف 5 أيام</span>
                  <span className="text-[10.5px] text-brand-600 dark:text-brand-400 font-medium">
                    التفاصيل
                  </span>
                </div>
                <div
                  className="h-12 flex items-end justify-between gap-1.5 pt-2"
                  aria-hidden="true"
                >
                  {last5Days.map((d, i) => {
                    const h =
                      d.total > 0 ? Math.max(18, Math.round((d.total / maxDaySpend) * 100)) : 12;
                    const tone =
                      d.total === 0
                        ? 'bg-soft dark:bg-white/10'
                        : i === last5Days.length - 1
                          ? 'bg-brand-500'
                          : h > 75
                            ? 'bg-alert-400'
                            : h > 45
                              ? 'bg-sun-500'
                              : 'bg-brand-500/55';
                    return (
                      <div
                        key={d.key}
                        className={`flex-1 rounded-t-md transition-all ${tone}`}
                        style={{ height: `${h}%` }}
                      />
                    );
                  })}
                </div>
              </Link>
            </section>

            {insight && <InsightCard insight={insight} />}

            {/* Quick actions */}
            <nav aria-label="إجراءات سريعة" className="grid grid-cols-4 gap-2">
              {/* The «+» in the bottom bar records an expense, so this one records income. */}
              <QuickAction
                icon="down"
                label="دخل"
                onClick={() => openQuickAdd('income')}
                className="bg-mint-100 text-mint-700 dark:bg-mint-500/15 dark:text-mint-300"
              />
              {isPartner ? (
                <QuickAction
                  icon="list"
                  label="العمليات"
                  to="/transactions"
                  className="bg-sun-100 text-sun-700 dark:bg-sun-500/15 dark:text-sun-300"
                />
              ) : (
                <QuickAction
                  icon="down"
                  label="تمويل"
                  to="/funds?do=deposit"
                  className="bg-sun-100 text-sun-700 dark:bg-sun-500/15 dark:text-sun-300"
                />
              )}
              <QuickAction
                icon="bag"
                label="طلبية"
                to="/funds?tab=orders&do=order"
                className="bg-pink-100 text-pink-700 dark:bg-pink-500/15 dark:text-pink-300"
              />
              <QuickAction
                icon="target"
                label="ميزانية"
                to="/budget"
                className="bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300"
              />
            </nav>

            {/* Categories this month */}
            <section aria-labelledby="h-cats">
              <div className="flex items-baseline justify-between mb-3">
                <h2 id="h-cats" className="text-base font-semibold text-ink dark:text-white">
                  أين ذهب المال هذا الشهر؟
                </h2>
                <Link
                  to="/budget"
                  className="text-sm text-brand-600 dark:text-brand-300 font-medium"
                >
                  الميزانيات
                </Link>
              </div>
              {topCategories.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {topCategories.map(({ categoryId, total }) => {
                    const category = categoryById.get(categoryId);
                    const badge = budgetBadge(budgetByCategory.get(categoryId));
                    return (
                      <Link
                        key={categoryId}
                        to="/transactions"
                        className="rounded-[24px] p-4 bg-soft dark:bg-white/5 flex flex-col gap-3 transition-transform hover:-translate-y-0.5"
                        style={{ backgroundColor: categoryTint(category?.color, '2E') }}
                      >
                        <div className="flex items-center justify-between">
                          <CategoryIcon
                            category={category}
                            tinted={false}
                            className="h-10 w-10 text-lg !bg-white/80 dark:!bg-white/10"
                          />
                          {badge && (
                            <span
                              className={`text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full ${badge.className}`}
                            >
                              {badge.text}
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-ink dark:text-white truncate">
                            {category?.nameAr || category?.name || 'بلا قسم'}
                          </p>
                          <Money
                            amount={total}
                            currency={currency}
                            className="text-lg font-bold text-ink dark:text-white"
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="premium-card p-5 text-center">
                  <p className="text-stone-500 dark:text-stone-400 mb-3">
                    لا مصاريف هذا الشهر بعد.
                  </p>
                  <button
                    type="button"
                    onClick={openQuickAdd}
                    className="px-5 min-h-[44px] rounded-2xl bg-brand-500 text-white font-medium"
                  >
                    سجّل أول مصروف
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Desktop quick-entry grid + Recent transactions */}
          <div className="space-y-6">
            {quickExpenseCategories.length > 0 && (
              <section
                aria-labelledby="h-desktop-quick"
                className="hidden lg:block premium-card p-5"
              >
                <div className="flex items-baseline justify-between mb-3">
                  <div>
                    <h2
                      id="h-desktop-quick"
                      className="text-base font-semibold text-ink dark:text-white"
                    >
                      إدخال سريع حسب القسم
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      اضغط على أي قسم لتسجيل مصروفه مباشرة
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {quickExpenseCategories.map(category => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => openQuickAdd({ kind: 'expense', categoryId: category.id })}
                      className="relative group flex flex-col items-center gap-1.5 rounded-2xl p-3 bg-canvas dark:bg-white/5 hover:bg-brand-50 dark:hover:bg-brand-500/15 border border-transparent hover:border-brand-300 dark:hover:border-brand-500/40 transition-all"
                    >
                      {category.isPrivate && (
                        <span
                          title="قسم خاص بالمالك"
                          className="absolute top-2 left-2 text-stone-400"
                        >
                          <Icon name="lock" className="h-3 w-3" strokeWidth={2.4} />
                        </span>
                      )}
                      <CategoryIcon category={category} className="h-10 w-10 text-lg" />
                      <span className="text-xs font-medium text-ink dark:text-white truncate max-w-full">
                        {category.nameAr || category.name}
                      </span>
                      <span className="h-6 w-6 rounded-full bg-brand-500 text-white grid place-items-center group-hover:scale-110 transition-transform">
                        <Icon name="plus" className="h-3.5 w-3.5" strokeWidth={2.6} />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section aria-labelledby="h-recent" className="lg:pt-0">
              <div className="flex items-baseline justify-between mb-3">
                <h2 id="h-recent" className="text-base font-semibold text-ink dark:text-white">
                  آخر العمليات
                </h2>
                <Link
                  to="/transactions"
                  className="text-sm text-brand-600 dark:text-brand-300 font-medium"
                >
                  عرض الكل
                </Link>
              </div>
              <div className="premium-card divide-y divide-stone-100 dark:divide-white/5">
                {recent.length > 0 ? (
                  recent.map(tx => (
                    <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
                      <CategoryIcon category={tx.category} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-ink dark:text-white truncate">
                          {tx.description || tx.category?.nameAr || tx.category?.name}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {[
                            tx.user?.name?.trim().split(/\s+/)[0],
                            formatDay(tx.date),
                            tx.fund?.name,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <Money
                        amount={tx.amount}
                        currency={tx.currency || currency}
                        sign={amountSign(tx.type)}
                        className={`text-[15px] font-semibold ${amountTone(tx.type)}`}
                        currencyClassName="text-stone-400"
                      />
                    </div>
                  ))
                ) : (
                  <p className="p-6 text-center text-stone-500 dark:text-stone-400">
                    لا عمليات بعد.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
