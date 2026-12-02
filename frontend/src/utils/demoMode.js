const GUEST_KEY = 'wazen:guestMode';

export const isDemoMode = () => {
  if (import.meta.env.VITE_DEMO_MODE === 'true') return true;
  try {
    return sessionStorage.getItem(GUEST_KEY) === '1';
  } catch {
    return false;
  }
};

export const setGuestMode = enabled => {
  try {
    if (enabled) sessionStorage.setItem(GUEST_KEY, '1');
    else sessionStorage.removeItem(GUEST_KEY);
  } catch {
    // ignore storage errors
  }
};

// Routes dynamically to Supabase when configured and not in Guest/Demo mode,
// otherwise uses the local/demo service so Guest Mode works seamlessly at runtime.
export const pickService = (useSupabase, supabaseService, legacyService) =>
  new Proxy(
    {},
    {
      get:
        (_, prop) =>
        (...args) => {
          const target = useSupabase && !isDemoMode() ? supabaseService : legacyService;
          return target[prop](...args);
        },
    }
  );
