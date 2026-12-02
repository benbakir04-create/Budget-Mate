import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Money from '../common/Money';
import Icon from '../common/Icon';
import { budgetStatus } from '../../utils/money';
import { loadFinancialPlan } from '../../utils/financialPlan';

const WEEKDAYS = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
const MONTH_YEAR = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { month: 'long', year: 'numeric' });

const isoDay = (year, month, day) => {
  const pad = n => String(n).padStart(2, '0');
  return `${year}-${pad(month + 1)}-${pad(day)}`;
};

// Right/Left Desktop Utility Rail inspired by Academy & Holistic SaaS dashboards:
// 1) Interactive Monthly Spending Calendar (dots mark spending days, click filters day)
// 2) Pending Shopping Orders with instant Approve (✓) / Reject (✕) actions
// 3) Top 2 Budgets progress rings
const CalendarRail = ({
  transactions = [],
  orders = [],
  budgets = [],
  currency,
  isOwner,
  selectedDay,
  onSelectDay,
  onApproveOrder,
  onRejectOrder,
}) => {
  const today = new Date();
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [busyId, setBusyId] = useState(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const todayIso = isoDay(today.getFullYear(), today.getMonth(), today.getDate());

  const spendByDay = useMemo(() => {
    const map = new Map();
    transactions.forEach(tx => {
      if (tx.type !== 'expense' || !tx.date) return;
      const key = String(tx.date).slice(0, 10);
      map.set(key, (map.get(key) || 0) + Number(tx.amount || 0));
    });
    return map;
  }, [transactions]);

  const maxSpend = useMemo(() => Math.max(...spendByDay.values(), 1), [spendByDay]);

  const cells = useMemo(() => {
    const firstDow = (new Date(year, month, 1).getDay() + 1) % 7; // Saturday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDow; i += 1) list.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = isoDay(year, month, day);
      list.push({ day, key, spent: spendByDay.get(key) || 0 });
    }
    return list;
  }, [year, month, spendByDay]);

  const pendingOrders = orders.filter(o => o.status === 'pending_approval').slice(0, 2);
  const { alertThreshold } = loadFinancialPlan();
  const topBudgets = [...budgets]
    .map(b => ({ ...b, status: budgetStatus(b, alertThreshold) }))
    .sort((a, b) => b.status.pct - a.status.pct)
    .slice(0, 2);

  const shiftMonth = delta => setCursor(new Date(year, month + delta, 1));

  const runAction = async (id, fn) => {
    if (!fn) return;
    setBusyId(id);
    try {
      await fn(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <aside className="space-y-4">
      {/* 1. Interactive Spending Calendar */}
      <section className="premium-card p-4" aria-label="رزنامة الصرف الشهرية">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-ink dark:text-white">
            {MONTH_YEAR.format(cursor)}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="الشهر السابق"
              className="h-7 w-7 rounded-lg bg-canvas dark:bg-white/5 hover:bg-brand-50 dark:hover:bg-brand-400/15 grid place-items-center text-stone-500 dark:text-stone-300 text-xs"
            >
              →
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="الشهر القادم"
              className="h-7 w-7 rounded-lg bg-canvas dark:bg-white/5 hover:bg-brand-50 dark:hover:bg-brand-400/15 grid place-items-center text-stone-500 dark:text-stone-300 text-xs"
            >
              ←
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-stone-400 mb-1.5">
          {WEEKDAYS.map(w => (
            <span key={w}>{w}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {cells.map((cell, idx) => {
            if (!cell) return <span key={`e-${idx}`} className="h-8" />;
            const isToday = cell.key === todayIso;
            const isSelected = cell.key === selectedDay;
            const ratio = cell.spent / maxSpend;
            const dotTone =
              cell.spent <= 0
                ? null
                : ratio > 0.7
                  ? 'bg-alert-500'
                  : ratio > 0.35
                    ? 'bg-sun-500'
                    : 'bg-brand-500';
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => onSelectDay?.(isSelected ? null : cell.key)}
                title={cell.spent > 0 ? `صرف ${cell.spent}` : undefined}
                className={`relative h-8 rounded-xl text-[11px] font-medium grid place-items-center transition-colors ${
                  isSelected
                    ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night font-bold shadow-sm'
                    : isToday
                      ? 'bg-ink text-white dark:bg-white/15 dark:text-brand-300 font-bold'
                      : 'text-ink dark:text-stone-300 hover:bg-soft dark:hover:bg-white/5'
                }`}
              >
                <span className="num leading-none">{cell.day}</span>
                {dotTone && !isSelected && (
                  <span className={`absolute bottom-1 h-1 w-1 rounded-full ${dotTone}`} />
                )}
              </button>
            );
          })}
        </div>

        {selectedDay && (
          <div className="mt-2.5 pt-2.5 border-t border-stone-100 dark:border-night-line flex items-center justify-between text-[11px]">
            <span className="text-stone-500 dark:text-stone-400">
              صرف <span className="num font-semibold">{selectedDay}</span>:{' '}
              <Money
                amount={spendByDay.get(selectedDay) || 0}
                currency={currency}
                className="font-bold text-ink dark:text-white"
              />
            </span>
            <button
              type="button"
              onClick={() => onSelectDay?.(null)}
              className="text-brand-600 dark:text-brand-400 font-semibold"
            >
              الكل
            </button>
          </div>
        )}
      </section>

      {/* 2. Pending Orders with Instant ✓ / ✕ (Holistic Style) */}
      {pendingOrders.length > 0 && (
        <section className="premium-card p-4 space-y-2.5" aria-label="طلبيات بانتظار الاعتماد">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-ink dark:text-white">طلبيات تنتظر موافقتك</h3>
            <Link
              to="/funds?tab=orders"
              className="text-[10.5px] font-semibold text-brand-600 dark:text-brand-400"
            >
              الكل ←
            </Link>
          </div>
          {pendingOrders.map(order => (
            <div
              key={order.id}
              className="rounded-2xl bg-brand-50/70 dark:bg-brand-400/10 border border-brand-500/20 p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink dark:text-white truncate">{order.title}</p>
                <Money
                  amount={order.estAmount}
                  currency={currency}
                  className="text-[11px] font-semibold text-brand-700 dark:text-brand-300"
                />
              </div>
              {isOwner && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => runAction(order.id, onApproveOrder)}
                    aria-label="اعتماد الطلبية"
                    className="h-8 w-8 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night grid place-items-center transition disabled:opacity-40"
                  >
                    <Icon name="check" className="h-4 w-4" strokeWidth={2.6} />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === order.id}
                    onClick={() => runAction(order.id, onRejectOrder)}
                    aria-label="رفض الطلبية"
                    className="h-8 w-8 rounded-xl bg-white dark:bg-night-card border border-stone-200 dark:border-night-line text-alert-500 hover:bg-alert-50 dark:hover:bg-alert-500/15 grid place-items-center transition disabled:opacity-40"
                  >
                    <Icon name="close" className="h-3.5 w-3.5" strokeWidth={2.5} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

      {/* 3. Top Budgets Progress (Academy Style) */}
      {topBudgets.length > 0 && (
        <section className="premium-card p-4 space-y-2.5" aria-label="تقدّم الميزانيات">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-ink dark:text-white">أقرب الميزانيات للسقف</h3>
            <Link
              to="/budget"
              className="text-[10.5px] font-semibold text-brand-600 dark:text-brand-400"
            >
              الكل ←
            </Link>
          </div>
          {topBudgets.map(b => {
            const pct = Math.min(100, b.status.pct);
            const ringColor =
              b.status.state === 'over'
                ? '#F43F5E'
                : b.status.state === 'near'
                  ? '#F59E0B'
                  : '#14B8A6';
            return (
              <Link
                key={b.id}
                to="/budget"
                className="flex items-center gap-3 rounded-2xl bg-canvas dark:bg-white/[0.04] hover:bg-brand-50/60 dark:hover:bg-brand-400/10 px-3 py-2.5 transition"
              >
                <div className="relative h-10 w-10 shrink-0 grid place-items-center">
                  <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke="currentColor"
                      className="text-stone-200 dark:text-night-line"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="18"
                      cy="18"
                      r="14"
                      fill="none"
                      stroke={ringColor}
                      strokeWidth="3.5"
                      strokeDasharray={`${pct} 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="num absolute text-[9.5px] font-bold text-ink dark:text-white">
                    {b.status.pct}%
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-ink dark:text-white truncate">
                    {b.category?.nameAr || b.category?.name}
                  </p>
                  <p className="text-[10.5px] text-stone-500 dark:text-stone-400">
                    بقي <Money amount={Math.max(0, b.status.left)} currency={currency} />
                  </p>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </aside>
  );
};

export default CalendarRail;
