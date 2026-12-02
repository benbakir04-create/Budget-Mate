import { lazy, Suspense, useEffect, useState } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { QuickAddProvider } from './contexts/QuickAddContext';
import PrivateRoute from './components/common/PrivateRoute';

const OfflineBanner = () => {
  const [offline, setOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);
  if (!offline) return null;
  return (
    <div
      role="status"
      className="fixed top-0 inset-x-0 z-[70] bg-sun-500 text-ink text-xs font-semibold text-center py-1.5 px-4 shadow-sm"
    >
      لا يوجد اتصال بالإنترنت — تحقق من الشبكة قبل حفظ العمليات على السحابة
    </div>
  );
};

const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transactions = lazy(() => import('./pages/Transactions'));
const Budget = lazy(() => import('./pages/Budget'));
const Settings = lazy(() => import('./pages/Settings'));
const Funds = lazy(() => import('./pages/Funds'));
const NotFound = lazy(() => import('./pages/NotFound'));

const PageFallback = () => (
  <div
    className="min-h-screen grid place-items-center bg-canvas dark:bg-night"
    aria-label="جارٍ التحميل"
  >
    <div className="h-9 w-9 rounded-full border-2 border-brand-500 border-t-transparent animate-spin" />
  </div>
);

function App() {
  return (
    <AuthProvider>
      <QuickAddProvider>
        <OfflineBanner />
        <HashRouter>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/dashboard"
                element={
                  <PrivateRoute>
                    <Dashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/transactions"
                element={
                  <PrivateRoute>
                    <Transactions />
                  </PrivateRoute>
                }
              />
              <Route
                path="/budget"
                element={
                  <PrivateRoute>
                    <Budget />
                  </PrivateRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <PrivateRoute>
                    <Settings />
                  </PrivateRoute>
                }
              />
              <Route
                path="/funds"
                element={
                  <PrivateRoute>
                    <Funds />
                  </PrivateRoute>
                }
              />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/demo" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </HashRouter>
      </QuickAddProvider>
    </AuthProvider>
  );
}

export default App;
