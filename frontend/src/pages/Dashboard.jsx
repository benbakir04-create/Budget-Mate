import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useQuickAdd } from '../contexts/QuickAddContext';
import Sidebar from '../components/common/Sidebar';
import Money from '../components/common/Money';
import Icon from '../components/common/Icon';
import CategoryIcon from '../components/common/CategoryIcon';
import { transactionService } from '../services/transactionService';
import { budgetService } from '../services/budgetService';
import { jointFundService } from '../services/jointFundService';
import { categoryService } from '../services/categoryService';
import { shoppingOrderService } from '../services/shoppingOrderService';
import { amountSign, fundOutlook } from '../utils/money';
import { smartInsight } from '../utils/insight';
import useCountUp from '../hooks/useCountUp';
import { formatDate, formatDay } from '../utils/dates';
import CalendarRail from '../components/home/CalendarRail';

const MONTH = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { month: 'long' });

const greeting = () => (new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير');

const firstOfMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
};

const outlookText = outlook => {
  if (outlook.remainingPct === 0) return 'الصندوق فارغ — موّله لتكمل الشهر';
  if (outlook.coversMonth) return 'في المسار الآمن حتى آخر الشهر ✓';
  return `يكفي حتى ${formatDate(outlook.runsOutOn)}`;
};

const amountTone = type => {
  if (type === 'income') return 'text-mint-600 dark:text-mint-400';
  if (type === 'transfer') return 'text-brand-600 dark:text-brand-300';
  return 'text-ink dark:text-white';
};

const INSIGHT_TONE = {
  alert:
    'bg-alert-50 text-alert-700 dark:bg-alert-500/15 dark:text-alert-300 border-alert-200/70 dark:border-alert-500/25',
  warn: 'bg-sun-50 text-sun-800 dark:bg-sun-500/15 dark:text-sun-300 border-sun-200/70 dark:border-sun-500/25',
  info: 'bg-brand-50 text-brand-800 dark:bg-brand-400/15 dark:text-brand-300 border-brand-200/70 dark:border-brand-400/25',
};
const INSIGHT_DOT = { alert: 'bg-alert-500', warn: 'bg-sun-500', info: 'bg-brand-500' };

const InsightCard = ({ insight }) => (
  <p
    role="status"
    className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed font-medium ${INSIGHT_TONE[insight.tone]}`}
  >
    <span className={`h-2 w-2 shrink-0 rounded-full ${INSIGHT_DOT[insight.tone]}`} />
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
  const [selectedDay, setSelectedDay] = useState(null);
  const [search, setSearch] = useState('');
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
      const [recent, month, budgets, funds, categories, orders] = await Promise.all([
        transactionService.getTransactions({ limit: 50 }),
        transactionService.getSummary({ startDate: since }),
        budgetService.getBudgets(),
        jointFundService.getJointFunds(),
        categoryService.getCategories(),
        shoppingOrderService.getShoppingOrders().catch(() => []),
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
        recent: (recent.transactions || []).slice(0, 4),
        allRecent: recent.transactions || [],
        month,
        budgets,
        funds,
        orders: Array.isArray(orders) ? orders : [],
        fund,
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
  const shownBalance = useCountUp(
    data ? (activeFund ? activeFund.balance : data.month.balance) : 0
  );

  if (!data) {
    return (
      <div className="min-h-screen flex">
        <Sidebar />
        <main className="flex-1 md:mr-64 p-4 md:p-6 pt-20 md:pt-6 w-full max-w-7xl mx-auto">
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
              <div className="h-10 w-48 rounded-2xl bg-soft dark:bg-white/5" />
              <div className="h-40 rounded-[26px] bg-soft dark:bg-white/5" />
              <div className="grid gap-4 md:grid-cols-3">
                <div className="h-52 rounded-[24px] bg-soft dark:bg-white/5" />
                <div className="h-52 rounded-[24px] bg-soft dark:bg-white/5" />
                <div className="h-52 rounded-[24px] bg-soft dark:bg-white/5" />
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  const { recent, allRecent, month, budgets, funds, orders, fundSpentById, categories } = data;
  const fund = activeFund;
  const fundSpent = fund ? fundSpentById?.[fund.id] || 0 : 0;
  const categoryById = new Map(categories.map(c => [c.id, c]));
  const quickExpenseCategories = categories.filter(c => c.type === 'expense').slice(0, 6);
  const outlook = fund ? fundOutlook({ balance: fund.balance, spent: fundSpent }) : null;

  const query = search.trim().toLowerCase();
  const visibleRecent = (selectedDay || query ? allRecent : recent)
    .filter(tx => {
      if (selectedDay && String(tx.date || '').slice(0, 10) !== selectedDay) return false;
      if (query) {
        const hay =
          `${tx.description || ''} ${tx.category?.nameAr || ''} ${tx.category?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .slice(0, 5);

  const handleApproveOrder = async id => {
    await shoppingOrderService.approveOrder(id);
    await load();
  };
  const handleRejectOrder = async id => {
    await shoppingOrderService.deleteOrder(id);
    await load();
  };

  // Compact SVG Donut data (top 3 expense categories)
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

  // Last 5 days spending bars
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

  const signalPill =
    outlook && outlook.remainingPct <= 15
      ? { text: 'رصيد منخفض', cls: 'bg-alert-500/20 text-alert-300', dot: 'bg-alert-400' }
      : outlook && outlook.remainingPct <= 35
        ? { text: 'اقترب من الحد', cls: 'bg-sun-500/20 text-sun-300', dot: 'bg-sun-400' }
        : { text: 'في المسار الآمن', cls: 'bg-brand-400/20 text-brand-300', dot: 'bg-brand-400' };

  return (
    <div className="min-h-screen flex">
      <Sidebar funds={funds} selectedFundId={selectedFundId} onSelectFund={setSelectedFundId} />
      <main className="flex-1 md:mr-64 p-4 md:p-6 pt-20 md:pt-5 w-full max-w-7xl mx-auto space-y-4">
        {/* Compact Desktop Top Bar with Quick Search (Academy & Holistic Style) */}
        <header className="hidden md:flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 rounded-2xl place-items-center bg-ink dark:bg-brand-400/15 text-white dark:text-brand-300 font-bold text-base">
              {user?.name?.trim().charAt(0) || '؟'}
            </span>
            <div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {greeting()} · {MONTH.format(new Date())}
              </p>
              <h1 className="text-lg font-bold text-ink dark:text-white">{firstName}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="ابحث في العمليات أو الأقسام..."
              aria-label="بحث سريع"
              className="w-60 lg:w-72 min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line text-xs text-ink dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            {!isPartner && (
              <Link
                to="/funds?do=deposit"
                className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line hover:border-brand-400 text-xs font-semibold text-ink dark:text-white transition"
              >
                <Icon name="down" className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                تمويل الصندوق
              </Link>
            )}
            <Link
              to="/funds?tab=orders&do=order"
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line hover:border-brand-400 text-xs font-semibold text-ink dark:text-white transition"
            >
              <Icon name="bag" className="h-4 w-4 text-sun-500" />
              رفع طلبية
            </Link>
          </div>
        </header>

        {/* Main Workspace + Left Calendar Utility Rail (xl:grid-cols-[1fr_290px]) */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_285px] items-start">
          <div className="space-y-4 min-w-0">
            {/* ROW 1: Compact Horizontal Hero + 3 KPI Strip & Insight */}
            <div className="grid gap-4 lg:grid-cols-12 items-stretch">
              {/* Compact Hero Card */}
              <section className="lg:col-span-7 luxury-gradient rounded-[26px] p-5 text-white shadow-[0_14px_30px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_32px_rgba(0,0,0,0.5)] flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs bg-white/15 rounded-full px-3 py-1 font-medium">
                      {fund ? fund.name : 'الميزانية العامة'} · {MONTH.format(new Date())}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full ${signalPill.cls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${signalPill.dot}`} />
                      {signalPill.text}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleHideBalance}
                    aria-label={hideBalance ? 'إظهار الرصيد' : 'إخفاء الرصيد'}
                    aria-pressed={hideBalance}
                    className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 grid place-items-center transition-colors shrink-0"
                  >
                    <Icon name={hideBalance ? 'eyeOff' : 'eye'} className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-white/75">
                      {fund ? 'الباقي المتاح الآن' : 'الباقي هذا الشهر'}
                    </p>
                    {hideBalance ? (
                      <span
                        className="block text-4xl font-bold tracking-widest select-none mt-0.5"
                        aria-label="الرصيد مخفي"
                      >
                        ••••••
                      </span>
                    ) : (
                      <Money
                        amount={Math.abs(shownBalance)}
                        currency={currency}
                        sign={!fund && month.balance < 0 ? '-' : ''}
                        className="block text-4xl leading-tight font-bold tracking-tight mt-0.5"
                        currencyClassName="text-white/80 text-lg"
                      />
                    )}
                  </div>
                  {fund && outlook && (
                    <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] text-white/90">
                      <Icon name="clock" className="h-3.5 w-3.5 text-brand-300" />
                      {outlookText(outlook)}
                    </p>
                  )}
                </div>

                {fund && outlook && (
                  <div className="mt-4">
                    <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-400 transition-all duration-500"
                        style={{ width: `${outlook.remainingPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/75 mt-1.5">
                      <span>
                        بقي{' '}
                        <span className="num font-semibold text-white">
                          {outlook.remainingPct}%
                        </span>
                      </span>
                      <span>
                        المصروف:{' '}
                        {hideBalance ? (
                          '••••'
                        ) : (
                          <Money
                            amount={fundSpent}
                            currency={currency}
                            className="font-semibold text-white"
                          />
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </section>

              {/* Right/Left Companion: 3-Stat Monthly KPIs + Insight */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-3">
                <section aria-label="ملخص الشهر" className="grid grid-cols-3 gap-2.5 flex-1">
                  <div className="premium-card p-3.5 flex flex-col justify-center text-center">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">الدخل</p>
                    {hideBalance ? (
                      <p className="mt-1 text-base font-bold text-mint-600 dark:text-mint-400">
                        ••••
                      </p>
                    ) : (
                      <Money
                        amount={month.income}
                        currency={currency}
                        className="block mt-1 text-base font-bold text-mint-600 dark:text-mint-400"
                        currencyClassName="text-[11px] font-medium opacity-75"
                      />
                    )}
                  </div>
                  <div className="premium-card p-3.5 flex flex-col justify-center text-center">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">المصروف</p>
                    {hideBalance ? (
                      <p className="mt-1 text-base font-bold text-alert-500">••••</p>
                    ) : (
                      <Money
                        amount={month.expense}
                        currency={currency}
                        className="block mt-1 text-base font-bold text-alert-500"
                        currencyClassName="text-[11px] font-medium opacity-75"
                      />
                    )}
                  </div>
                  <div className="premium-card p-3.5 flex flex-col justify-center text-center">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">الصافي</p>
                    {hideBalance ? (
                      <p className="mt-1 text-base font-bold text-ink dark:text-white">••••</p>
                    ) : (
                      <Money
                        amount={Math.abs(month.balance)}
                        currency={currency}
                        sign={month.balance < 0 ? '-' : ''}
                        className="block mt-1 text-base font-bold text-ink dark:text-white"
                        currencyClassName="text-[11px] font-medium opacity-75"
                      />
                    )}
                  </div>
                </section>

                {insight ? (
                  <InsightCard insight={insight} />
                ) : (
                  <div className="premium-card px-4 py-3 text-xs text-stone-500 dark:text-stone-400 flex items-center justify-between">
                    <span>كل ميزانياتك تحت السيطرة هذا الشهر</span>
                    <span className="h-2 w-2 rounded-full bg-brand-500" />
                  </div>
                )}
              </div>
            </div>

            {/* Mobile-Only Quick Action Row (No duplication with Desktop Sidebar!) */}
            <div className="md:hidden grid grid-cols-[1.45fr_1fr] gap-2.5">
              <button
                type="button"
                onClick={() => openQuickAdd('expense')}
                className="flex items-center justify-center gap-2 min-h-[48px] rounded-2xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night font-bold text-sm shadow-md shadow-brand-500/20 active:scale-[0.99] transition"
              >
                <Icon name="plus" className="h-4 w-4" strokeWidth={2.6} />
                تسجيل مصروف سريع
              </button>
              <Link
                to={isPartner ? '/funds?tab=orders&do=order' : '/funds?do=deposit'}
                className="flex items-center justify-center gap-2 min-h-[48px] rounded-2xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line text-ink dark:text-white font-semibold text-xs transition"
              >
                <Icon
                  name={isPartner ? 'bag' : 'down'}
                  className="h-4 w-4 text-brand-600 dark:text-brand-400"
                />
                {isPartner ? 'رفع طلبية' : 'تمويل الصندوق'}
              </Link>
            </div>

            {/* ROW 2: Balanced 3-Column Bento Grid (Analytics Pulse + Desktop Quick Entry + Recent Activity) */}
            <div className="grid gap-4 lg:grid-cols-12 items-stretch">
              {/* Col 1: Visual Pulse (Donut + 5-day Bars) */}
              <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
                <Link
                  to="/budget"
                  className="premium-card p-4 border-sun-200/80 dark:border-sun-500/25 hover:border-brand-400 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-ink dark:text-white">توزيع الصرف</span>
                    <span className="text-[10.5px] text-brand-600 dark:text-brand-400 font-medium">
                      المجالات ←
                    </span>
                  </div>
                  {donutSlices.length > 0 ? (
                    <div className="flex items-center gap-3">
                      <svg
                        viewBox="0 0 36 36"
                        className="h-14 w-14 shrink-0 -rotate-90"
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
                      <div className="min-w-0 space-y-1 text-[11px] text-stone-600 dark:text-stone-300">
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
                    <p className="text-xs text-stone-400 py-3">لا مصاريف موزّعة هذا الشهر بعد.</p>
                  )}
                </Link>

                <Link
                  to="/transactions"
                  className="premium-card p-4 border-alert-200/80 dark:border-alert-500/25 hover:border-brand-400 transition-colors flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-ink dark:text-white">
                      صرف آخر 5 أيام
                    </span>
                    <span className="text-[10.5px] text-brand-600 dark:text-brand-400 font-medium">
                      التفاصيل ←
                    </span>
                  </div>
                  <div
                    className="h-14 flex items-end justify-between gap-2 pt-3"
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
                          className={`flex-1 rounded-t-lg transition-all ${tone}`}
                          style={{ height: `${h}%` }}
                        />
                      );
                    })}
                  </div>
                </Link>
              </div>

              {/* Col 2: Desktop Quick-Entry Grid (Compact 3x2) */}
              {quickExpenseCategories.length > 0 && (
                <section
                  aria-labelledby="h-desktop-quick"
                  className="hidden lg:flex lg:col-span-4 premium-card p-4 flex-col justify-between"
                >
                  <div className="mb-3">
                    <h2 id="h-desktop-quick" className="text-sm font-bold text-ink dark:text-white">
                      إدخال سريع حسب القسم
                    </h2>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      نقرة واحدة لفتح الإدخال مباشرة على القسم
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 flex-1">
                    {quickExpenseCategories.map(category => (
                      <button
                        key={category.id}
                        type="button"
                        onClick={() => openQuickAdd({ kind: 'expense', categoryId: category.id })}
                        className="relative group flex flex-col items-center justify-center gap-1 rounded-2xl p-2.5 bg-canvas dark:bg-white/[0.04] hover:bg-brand-50 dark:hover:bg-brand-400/15 border border-transparent hover:border-brand-300 dark:hover:border-brand-400/40 transition-all"
                      >
                        {category.isPrivate && (
                          <span
                            title="قسم خاص بالمالك"
                            className="absolute top-1.5 left-1.5 text-stone-400"
                          >
                            <Icon name="lock" className="h-3 w-3" strokeWidth={2.4} />
                          </span>
                        )}
                        <CategoryIcon category={category} className="h-9 w-9 text-base" />
                        <span className="text-[11px] font-medium text-ink dark:text-white truncate max-w-full">
                          {category.nameAr || category.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Col 3: Recent Transactions (Top 4 clean rows) */}
              <section
                aria-labelledby="h-recent"
                className="lg:col-span-4 premium-card p-4 flex flex-col justify-between"
              >
                <div className="flex items-baseline justify-between mb-2">
                  <h2 id="h-recent" className="text-sm font-bold text-ink dark:text-white">
                    آخر العمليات
                  </h2>
                  <Link
                    to="/transactions"
                    className="text-xs text-brand-600 dark:text-brand-400 font-semibold"
                  >
                    عرض الكل ←
                  </Link>
                </div>
                <div className="divide-y divide-stone-100 dark:divide-night-line flex-1 flex flex-col justify-center">
                  {visibleRecent.length > 0 ? (
                    visibleRecent.map(tx => (
                      <div key={tx.id} className="flex items-center gap-2.5 py-2.5">
                        <CategoryIcon category={tx.category} className="h-9 w-9 text-base" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-ink dark:text-white truncate">
                            {tx.description || tx.category?.nameAr || tx.category?.name}
                          </p>
                          <p className="text-[10.5px] text-stone-500 dark:text-stone-400 truncate">
                            {[tx.user?.name?.trim().split(/\s+/)[0], formatDay(tx.date)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <Money
                          amount={tx.amount}
                          currency={tx.currency || currency}
                          sign={amountSign(tx.type)}
                          className={`text-xs font-bold shrink-0 ${amountTone(tx.type)}`}
                          currencyClassName="text-[10px] text-stone-400"
                        />
                      </div>
                    ))
                  ) : (
                    <p className="py-6 text-center text-xs text-stone-500 dark:text-stone-400">
                      {selectedDay || query ? 'لا عمليات مطابقة لهذا الفلتر.' : 'لا عمليات بعد.'}
                    </p>
                  )}
                </div>
              </section>
            </div>
          </div>

          {/* Left Desktop Utility Rail: Interactive Calendar + Instant Orders + Top Budgets */}
          <div className="hidden xl:block">
            <CalendarRail
              transactions={allRecent}
              orders={orders}
              budgets={budgets}
              currency={currency}
              isOwner={!isPartner}
              selectedDay={selectedDay}
              onSelectDay={setSelectedDay}
              onApproveOrder={handleApproveOrder}
              onRejectOrder={handleRejectOrder}
            />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
