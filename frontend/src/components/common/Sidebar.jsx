import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useQuickAdd } from '../../contexts/QuickAddContext';
import { jointFundService } from '../../services/jointFundService';
import BrandMark from './BrandMark';
import BottomNav from './BottomNav';
import Money from './Money';
import Icon from './Icon';
import { APP_NAME } from '../../brand';
import { saveTheme, watchTheme } from '../../utils/theme';

const LINKS = [
  { to: '/dashboard', icon: 'home', label: 'الرئيسية' },
  { to: '/transactions', icon: 'list', label: 'العمليات' },
  { to: '/budget', icon: 'target', label: 'المجالات والميزانيات' },
  { to: '/funds', icon: 'wallet', label: 'الصناديق والطلبيات' },
];

const rowClass = active =>
  `flex items-center gap-3 px-3.5 min-h-[44px] rounded-2xl text-sm font-medium transition-colors ${
    active
      ? 'bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300 font-semibold'
      : 'text-stone-500 dark:text-stone-400 hover:bg-soft dark:hover:bg-white/5 hover:text-ink dark:hover:text-white'
  }`;

// On a wide screen: a fixed navigation sidebar with quick-add and active custodies.
// On the phone: a luxury slide-over custody drawer triggered on demand from the top bar menu.
const Sidebar = ({ funds: passedFunds, selectedFundId, onSelectFund } = {}) => {
  const { user, logout, isDemoMode } = useAuth();
  const { openQuickAdd, savedCount } = useQuickAdd();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [loadedFunds, setLoadedFunds] = useState([]);
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => watchTheme(({ dark }) => setDarkMode(dark)), []);

  useEffect(() => {
    if (Array.isArray(passedFunds)) return undefined;
    let active = true;
    jointFundService
      .getJointFunds()
      .then(list => {
        if (active) setLoadedFunds(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [passedFunds, savedCount]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const funds = Array.isArray(passedFunds) ? passedFunds : loadedFunds;
  const activeFunds = funds.filter(f => !f.archivedAt);
  const totalLiquidity = activeFunds.reduce((sum, f) => sum + Number(f.balance || 0), 0);
  const currentFund =
    selectedFundId && selectedFundId !== 'all'
      ? activeFunds.find(f => f.id === selectedFundId)
      : null;
  const activeFundLabel =
    selectedFundId === 'all'
      ? 'الميزانية العامة'
      : currentFund?.name || activeFunds[0]?.name || APP_NAME;

  const initial = user?.name?.trim().charAt(0) || '؟';
  const currency = user?.currency;
  const close = () => setOpen(false);

  const handleSelectFund = id => {
    if (onSelectFund) {
      onSelectFund(id);
    } else {
      navigate('/funds');
    }
    close();
  };

  return (
    <>
      {/* Phone top trigger: refined bar menu button + active custody switcher pill */}
      <div className="md:hidden absolute top-4 right-4 left-4 z-30 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="القائمة الجانبية والعهد"
            aria-expanded={open}
            className="h-11 w-11 rounded-2xl grid place-items-center bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line text-ink dark:text-white shadow-[0_4px_14px_rgba(15,23,42,0.06)] active:scale-95 transition"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
          {onSelectFund && activeFunds.length > 0 && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="h-11 px-3.5 rounded-2xl inline-flex items-center gap-2 bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line text-ink dark:text-white shadow-[0_4px_14px_rgba(15,23,42,0.06)] active:scale-95 transition"
            >
              <span className="h-2 w-2 rounded-full bg-brand-500" />
              <span className="text-xs font-bold max-w-[140px] truncate">{activeFundLabel}</span>
              <Icon name="chevronDown" className="h-3.5 w-3.5 text-stone-400" />
            </button>
          )}
        </div>
      </div>

      {/* Luxury Slide-Over Drawer (Phone) / Fixed Sidebar (Desktop) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-[308px] md:w-64 md:p-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-x-0 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        aria-label="القائمة والعهد"
      >
        <div className="flex flex-col h-full bg-white dark:bg-night-card md:rounded-[28px] border-l md:border border-stone-200/80 dark:border-night-line shadow-2xl md:shadow-[0_8px_30px_rgba(15,23,42,0.06)] overflow-hidden">
          {/* Desktop Brand Row */}
          <div className="hidden md:flex items-center justify-between px-5 pt-5 pb-3">
            <Link
              to="/dashboard"
              onClick={close}
              className="flex items-center gap-2.5 text-xl font-bold text-ink dark:text-white"
            >
              <BrandMark className="h-7 w-7" />
              {APP_NAME}
            </Link>
          </div>

          {/* Luxury Navy Profile & Total Liquidity Header */}
          <div className="luxury-gradient mx-3 mt-3 md:mt-1 rounded-[22px] p-4 text-white shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="h-10 w-10 shrink-0 rounded-2xl bg-white/15 border border-white/20 grid place-items-center font-bold text-base">
                  {initial}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">{user?.name}</p>
                  <span className="inline-block text-[10.5px] px-2 py-0.5 mt-0.5 rounded-full bg-brand-400/20 text-brand-300 font-medium">
                    {user?.role === 'partner' ? 'شريك' : 'المالك الرئيسي'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="إغلاق القائمة"
                className="md:hidden h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 grid place-items-center text-white/90"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
            {activeFunds.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-baseline justify-between gap-2">
                <span className="text-[11px] text-white/70">إجمالي العهد النشطة</span>
                <Money
                  amount={totalLiquidity}
                  currency={currency}
                  className="text-sm font-bold text-white"
                  currencyClassName="text-[11px] text-white/75"
                />
              </div>
            )}
          </div>

          {/* Desktop Quick-Add CTA */}
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="hidden md:flex mx-3 mt-3 min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night font-semibold text-sm shadow-md shadow-brand-500/20 transition"
          >
            <Icon name="plus" className="h-4 w-4" strokeWidth={2.5} />
            مصروف جديد
          </button>

          {/* Scrollable Middle Area (Active Custodies on Mobile + Nav Links on Desktop) */}
          <div className="flex-1 overflow-y-auto no-scrollbar px-3 py-3 space-y-4">
            {/* Desktop Main Navigation */}
            <nav className="hidden md:block space-y-1">
              {LINKS.map(link => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => rowClass(isActive)}
                >
                  {({ isActive }) => (
                    <>
                      <Icon name={link.icon} className="h-5 w-5" filled={isActive} />
                      {link.label}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Active Custodies / Funds Section */}
            <div>
              <div className="flex items-center justify-between px-1.5 mb-2">
                <span className="text-[11px] font-bold text-stone-400 dark:text-stone-500">
                  العهد النشطة حالياً
                </span>
                <span className="num text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand-50 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300">
                  {activeFunds.length}
                </span>
              </div>

              <div className="space-y-1.5">
                {activeFunds.map(f => {
                  const isSelected = selectedFundId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => handleSelectFund(f.id)}
                      className={`w-full text-right flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition-all ${
                        isSelected
                          ? 'bg-brand-50/90 dark:bg-brand-400/15 border-brand-500/50 text-ink dark:text-white shadow-sm'
                          : 'bg-canvas dark:bg-white/[0.03] border-transparent hover:border-stone-200 dark:hover:border-night-line text-ink dark:text-stone-200'
                      }`}
                    >
                      <span
                        className={`h-8 w-8 rounded-xl grid place-items-center shrink-0 ${
                          isSelected
                            ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night'
                            : 'bg-white dark:bg-white/10 text-stone-500 dark:text-stone-300'
                        }`}
                      >
                        <Icon name="wallet" className="h-4 w-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-xs font-bold truncate">{f.name}</span>
                        <Money
                          amount={f.balance}
                          currency={currency}
                          className={`block text-[11px] font-semibold mt-0.5 ${
                            isSelected
                              ? 'text-brand-700 dark:text-brand-300'
                              : 'text-stone-500 dark:text-stone-400'
                          }`}
                          currencyClassName="text-[10px] opacity-75"
                        />
                      </span>
                      {isSelected && (
                        <span className="h-2 w-2 rounded-full bg-brand-500 shrink-0" />
                      )}
                    </button>
                  );
                })}

                {onSelectFund && activeFunds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectFund('all')}
                    className={`w-full text-right flex items-center gap-2.5 px-3 py-2 rounded-2xl border text-xs font-semibold transition-all ${
                      selectedFundId === 'all'
                        ? 'bg-brand-50/90 dark:bg-brand-400/15 border-brand-500/50 text-brand-700 dark:text-brand-300'
                        : 'border-transparent text-stone-500 dark:text-stone-400 hover:bg-soft dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon name="target" className="h-4 w-4 shrink-0" />
                    الميزانية العامة للشهر
                  </button>
                )}

                {user?.role !== 'partner' && (
                  <Link
                    to="/funds?do=new"
                    onClick={close}
                    className="mt-1 w-full flex items-center justify-center gap-1.5 py-2.5 rounded-2xl border border-dashed border-brand-500/45 text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-400/10 text-xs font-semibold transition-colors"
                  >
                    <Icon name="plus" className="h-3.5 w-3.5" strokeWidth={2.5} />
                    إضافة عهدة / رحلة جديدة
                  </Link>
                )}
              </div>

              {/* Clean link to Archived Custodies & Reports */}
              <Link
                to="/funds"
                onClick={close}
                className="mt-2.5 flex items-center justify-between px-3 py-2 rounded-xl text-[11.5px] font-medium text-stone-500 dark:text-stone-400 hover:bg-soft dark:hover:bg-white/5 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Icon name="archive" className="h-4 w-4" />
                  إدارة الصناديق والأرشيف
                </span>
                <span aria-hidden="true">←</span>
              </Link>
            </div>
          </div>

          {/* Sticky Footer: Segmented Theme Toggle + Settings + Logout */}
          <div className="shrink-0 p-3 space-y-2 border-t border-stone-100 dark:border-night-line bg-canvas/60 dark:bg-night/40">
            {/* Segmented Day/Night Switcher */}
            <div
              role="group"
              aria-label="المظهر"
              className="grid grid-cols-2 bg-soft dark:bg-night p-1 rounded-xl gap-1"
            >
              <button
                type="button"
                aria-pressed={!darkMode}
                onClick={() => saveTheme('light')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  !darkMode ? 'bg-white text-ink shadow-sm' : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Icon name="sun" className="h-3.5 w-3.5" />
                نهاري
              </button>
              <button
                type="button"
                aria-pressed={darkMode}
                onClick={() => saveTheme('dark')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  darkMode
                    ? 'bg-night-card text-brand-400 shadow-sm border border-night-line'
                    : 'text-stone-500 hover:text-ink'
                }`}
              >
                <Icon name="moon" className="h-3.5 w-3.5" />
                ليلي
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {isDemoMode ? (
                <Link
                  to="/register"
                  onClick={close}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line text-xs font-semibold text-ink dark:text-white"
                >
                  <Icon name="user" className="h-4 w-4" />
                  أنشئ حسابك
                </Link>
              ) : (
                <NavLink
                  to="/settings"
                  onClick={close}
                  className={({ isActive }) =>
                    `flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-semibold transition ${
                      isActive
                        ? 'bg-brand-50 border-brand-500/40 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                        : 'bg-white dark:bg-night-card border-stone-200/80 dark:border-night-line text-ink dark:text-white'
                    }`
                  }
                >
                  <Icon name="gear" className="h-4 w-4" />
                  الإعدادات
                </NavLink>
              )}
              <button
                type="button"
                onClick={() => {
                  close();
                  logout();
                }}
                aria-label="تسجيل الخروج"
                className="px-3.5 py-2 rounded-xl bg-alert-50 dark:bg-alert-500/15 text-alert-500 hover:bg-alert-100 dark:hover:bg-alert-500/25 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Icon name="logout" className="h-4 w-4" />
                خروج
              </button>
            </div>
          </div>
        </div>
      </aside>

      {open && (
        <button
          type="button"
          aria-label="إغلاق القائمة"
          onClick={close}
          className="md:hidden fixed inset-0 z-[45] bg-slate-950/55 backdrop-blur-[2px] cursor-default"
        />
      )}

      <BottomNav />
    </>
  );
};

export default Sidebar;
