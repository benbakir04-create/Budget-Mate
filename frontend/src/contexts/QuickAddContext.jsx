import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import QuickAdd from '../components/QuickAdd';

// One quick-add sheet for the whole app: the «+» in the bottom bar and the buttons on the
// home screen open it. savedCount goes up after each save so open pages can refresh.
const QuickAddContext = createContext({ openQuickAdd: () => {}, savedCount: 0 });

export const QuickAddProvider = ({ children }) => {
  const { user } = useAuth();
  // null when closed, otherwise { kind, categoryId?, amount?, note? }.
  const [config, setConfig] = useState(null);
  const [savedCount, setSavedCount] = useState(0);

  const openQuickAdd = useCallback(arg => {
    if (arg && typeof arg === 'object' && !('nativeEvent' in arg)) {
      setConfig({
        kind: arg.kind === 'income' ? 'income' : 'expense',
        categoryId: arg.categoryId || '',
        amount: arg.amount ? String(arg.amount) : '',
        note: arg.note || '',
      });
    } else {
      setConfig({
        kind: arg === 'income' ? 'income' : 'expense',
        categoryId: '',
        amount: '',
        note: '',
      });
    }
  }, []);
  const close = useCallback(() => setConfig(null), []);
  const onSaved = useCallback(() => setSavedCount(n => n + 1), []);
  const value = useMemo(() => ({ openQuickAdd, savedCount }), [openQuickAdd, savedCount]);

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <QuickAdd
        open={!!config && !!user}
        initialKind={config?.kind || 'expense'}
        initialCategoryId={config?.categoryId || ''}
        initialAmount={config?.amount || ''}
        initialNote={config?.note || ''}
        onClose={close}
        onSaved={onSaved}
        user={user}
      />
    </QuickAddContext.Provider>
  );
};

export const useQuickAdd = () => useContext(QuickAddContext);
