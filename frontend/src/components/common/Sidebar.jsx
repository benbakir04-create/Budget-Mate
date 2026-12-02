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

const COLLAPSE_KEY = 'wazen:sidebar:collapsed';

const LINKS = [
  { to: '/dashboard', icon: 'home', label: 'الرئيسية' },
  { to: '/transactions', icon: 'list', label: 'العمليات' },
  { to: '/budget', icon: 'target', label: 'المجالات والميزانيات' },
  { to: '/funds', icon: 'wallet', label: 'الصناديق والطلبيات' },
];

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
};

// On a wide screen: a collapsible luxury rail (full 256px ↔ mini-rail 88px with spring motion & tooltips).
// On the phone: a luxury slide-over custody drawer triggered on demand from the top bar menu.
const Sidebar = ({ funds: passedFunds, selectedFundId, onSelectFund } = {}) => {
  const { user, logout, isDemoMode } = useAuth();
  const { openQuickAdd, savedCount } = useQuickAdd();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [loadedFunds, setLoadedFunds] = useState([]);
  const [darkMode, setDarkMode] = useState(() =>
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => watchTheme(({ dark }) => setDarkMode(dark)), []);

  // Sync collapsed state with <html data-sidebar> so every <main> smoothly adapts its margin.
  useEffect(() => {
    document.documentElement.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [collapsed]);

  // Keyboard shortcut: Ctrl+B / Cmd+B toggles partial collapse on desktop.
  useEffect(() => {
    const onShortcut = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed(v => !v);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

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

      {/* Luxury Slide-Over Drawer (Phone) / Collapsible Mini-Rail Sidebar (Desktop) */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-[308px] md:p-3 transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] md:translate-x-0 ${
          collapsed ? 'md:w-[88px]' : 'md:w-64'
        } ${open ? 'translate-x-0' : 'translate-x-full'}`}
        aria-label="القائمة والعهد"
      >
        <div className="relative flex flex-col h-full bg-white dark:bg-night-card md:rounded-[28px] border-l md:border border-stone-200/80 dark:border-night-line shadow-2xl md:shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
          {/* Desktop Edge Collapse / Expand Handle (Ctrl+B) */}
          <button
            type="button"
            onClick={() => setCollapsed(v => !v)}
            title={collapsed ? 'توسيع القائمة (Ctrl+B)' : 'طيّ جزئي للقائمة (Ctrl+B)'}
            aria-label={collapsed ? 'توسيع القائمة الجانبية' : 'طيّ جزئي للقائمة الجانبية'}
            className="hidden md:grid place-items-center absolute top-6 -left-3.5 z-20 h-7 w-7 rounded-full bg-white dark:bg-night-card border border-stone-200 dark:border-night-line text-stone-500 hover:text-brand-600 dark:text-stone-300 dark:hover:text-brand-400 shadow-md hover:scale-110 active:scale-95 transition-all"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`h-3.5 w-3.5 transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>

          {/* Desktop Brand Row */}
          <div
            className={`hidden md:flex items-center pt-4 pb-2 transition-all ${
              collapsed ? 'justify-center px-2' : 'justify-between px-4'
            }`}
          >
            <Link
              to="/dashboard"
              onClick={close}
              title={APP_NAME}
              className="flex items-center gap-2 text-lg font-bold text-ink dark:text-white"
            >
              <BrandMark className="h-7 w-7 shrink-0 transition-transform hover:scale-105" />
              {!collapsed && <span className="truncate">{APP_NAME}</span>}
            </Link>
          </div>

          {/* Luxury Navy Profile & Total Liquidity Header */}
          {collapsed ? (
            <div className="hidden md:flex justify-center px-2 mt-1 shrink-0">
              <span
                title={`${user?.name || ''} · إجمالي العهد النشطة`}
                className="luxury-gradient h-11 w-11 rounded-2xl grid place-items-center font-bold text-sm text-white shadow-sm"
              >
                {initial}
              </span>
            </div>
          ) : (
            <div className="luxury-gradient mx-3 mt-3 md:mt-0.5 rounded-[20px] p-3.5 text-white shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 shrink-0 rounded-xl bg-white/15 border border-white/20 grid place-items-center font-bold text-sm">
                    {initial}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{user?.name}</p>
                    <span className="inline-block text-[10px] px-2 py-0.5 mt-0.5 rounded-full bg-brand-400/20 text-brand-300 font-medium">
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
                <div className="mt-2.5 pt-2 border-t border-white/10 flex items-baseline justify-between gap-2">
                  <span className="text-[10.5px] text-white/70">إجمالي العهد النشطة</span>
                  <Money
                    amount={totalLiquidity}
                    currency={currency}
                    className="text-xs font-bold text-white"
                    currencyClassName="text-[10px] text-white/75"
                  />
                </div>
              )}
            </div>
          )}

          {/* Mobile profile card always full when drawer is open */}
          {collapsed && (
            <div className="md:hidden luxury-gradient mx-3 mt-3 rounded-[20px] p-3.5 text-white shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-9 w-9 shrink-0 rounded-xl bg-white/15 border border-white/20 grid place-items-center font-bold text-sm">
                    {initial}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{user?.name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="إغلاق القائمة"
                  className="h-8 w-8 rounded-xl bg-white/10 grid place-items-center text-white"
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Desktop Quick-Add CTA */}
          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            title="مصروف جديد"
            className={`hidden md:flex mt-2.5 min-h-[42px] items-center justify-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white dark:bg-brand-400 dark:text-night font-semibold text-xs shadow-md shadow-brand-500/20 active:scale-95 transition-all ${
              collapsed ? 'mx-2.5 w-11 h-11 self-center rounded-2xl' : 'mx-3'
            }`}
          >
            <Icon name="plus" className="h-4 w-4 shrink-0" strokeWidth={2.6} />
            {!collapsed && <span>مصروف جديد</span>}
          </button>

          {/* Scrollable Middle Area */}
          <div className="flex-1 overflow-y-auto no-scrollbar px-2.5 py-3 space-y-4">
            {/* Desktop Main Navigation with Active RTL Indicator Pill & Mini-Rail Tooltips */}
            <nav className="hidden md:block space-y-1">
              {LINKS.map(link => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  title={collapsed ? link.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex items-center rounded-xl text-sm font-medium transition-all duration-200 ${
                      collapsed ? 'justify-center h-11 w-11 mx-auto' : 'gap-3 px-3 min-h-[42px]'
                    } ${
                      isActive
                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300 font-semibold'
                        : 'text-stone-500 dark:text-stone-400 hover:bg-soft dark:hover:bg-white/5 hover:text-ink dark:hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute right-0 top-2 bottom-2 w-1 rounded-l-full bg-brand-500 dark:bg-brand-400"
                        />
                      )}
                      <Icon
                        name={link.icon}
                        className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110"
                        filled={isActive}
                      />
                      {!collapsed && <span className="truncate">{link.label}</span>}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Active Custodies / Funds Section */}
            {!collapsed ? (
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
            ) : (
              /* Compact Mini-Rail Active Custody Pills */
              <div className="hidden md:flex flex-col items-center gap-2 pt-2 border-t border-stone-100 dark:border-night-line">
                {activeFunds.slice(0, 3).map(f => {
                  const isSelected = selectedFundId === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      title={`${f.name} · ${f.balance}`}
                      onClick={() => handleSelectFund(f.id)}
                      className={`h-10 w-10 rounded-xl grid place-items-center transition-all hover:scale-105 ${
                        isSelected
                          ? 'bg-brand-500 text-white dark:bg-brand-400 dark:text-night shadow-sm'
                          : 'bg-canvas dark:bg-white/[0.05] text-stone-500 dark:text-stone-300'
                      }`}
                    >
                      <Icon name="wallet" className="h-4 w-4" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sticky Footer: Theme Toggle + Settings + Logout */}
          <div className="shrink-0 p-2.5 space-y-2 border-t border-stone-100 dark:border-night-line bg-canvas/60 dark:bg-night/40 rounded-b-[28px]">
            {collapsed ? (
              <div className="hidden md:flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  title={darkMode ? 'تبديل للوضع النهاري' : 'تبديل للوضع الليلي'}
                  onClick={() => saveTheme(darkMode ? 'light' : 'dark')}
                  className="h-10 w-10 rounded-xl bg-white dark:bg-night-card border border-stone-200/80 dark:border-night-line grid place-items-center text-ink dark:text-brand-400 hover:scale-105 transition"
                >
                  <Icon name={darkMode ? 'sun' : 'moon'} className="h-4 w-4" />
                </button>
                <NavLink
                  to="/settings"
                  title="الإعدادات"
                  className={({ isActive }) =>
                    `h-10 w-10 rounded-xl border grid place-items-center transition hover:scale-105 ${
                      isActive
                        ? 'bg-brand-50 border-brand-500/40 text-brand-700 dark:bg-brand-400/15 dark:text-brand-300'
                        : 'bg-white dark:bg-night-card border-stone-200/80 dark:border-night-line text-ink dark:text-white'
                    }`
                  }
                >
                  <Icon name="gear" className="h-4 w-4" />
                </NavLink>
                <button
                  type="button"
                  title="تسجيل الخروج"
                  onClick={() => {
                    close();
                    logout();
                  }}
                  className="h-10 w-10 rounded-xl bg-alert-50 dark:bg-alert-500/15 text-alert-500 grid place-items-center hover:scale-105 transition"
                >
                  <Icon name="logout" className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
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
                      !darkMode
                        ? 'bg-white text-ink shadow-sm'
                        : 'text-stone-400 hover:text-stone-200'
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
                {isDemoMode && (
                  <Link
                    to="/register"
                    onClick={close}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl bg-brand-50 dark:bg-brand-400/15 text-brand-700 dark:text-brand-300 text-[11px] font-semibold transition"
                  >
                    <Icon name="user" className="h-3.5 w-3.5" />
                    أنشئ حسابك لحفظ بياناتك سحابياً
                  </Link>
                )}
              </>
            )}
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
