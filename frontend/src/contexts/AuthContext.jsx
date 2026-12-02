import React, { createContext, useState, useEffect, useContext } from 'react';
import { authService } from '../services/authService';
import { isDemoMode, setGuestMode } from '../utils/demoMode';

const AuthContext = createContext(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

const DEMO_USER = {
  id: 'demo-user',
  name: 'ضيف وازن',
  email: 'guest@wazen.local',
  role: 'owner',
  currency: 'DZD',
  language: 'ar',
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [demoActive, setDemoActive] = useState(() => isDemoMode());

  useEffect(() => {
    const initAuth = async () => {
      if (isDemoMode()) {
        setDemoActive(true);
        setUser(DEMO_USER);
        setIsAuthenticated(true);
        setIsLoading(false);
        return;
      }

      try {
        const currentUser = await authService.restoreSession();
        setUser(currentUser);
        setIsAuthenticated(true);
      } catch {
        // لا توجد جلسة صالحة: يبقى المستخدم غير مسجّل
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  const enterGuestMode = () => {
    setGuestMode(true);
    setDemoActive(true);
    setUser(DEMO_USER);
    setIsAuthenticated(true);
  };

  const login = async (email, password) => {
    setGuestMode(false);
    setDemoActive(false);
    const { user: loggedInUser } = await authService.login(email, password);
    setUser(loggedInUser);
    setIsAuthenticated(true);
    return loggedInUser;
  };

  const register = async (name, email, password) => {
    setGuestMode(false);
    setDemoActive(false);
    const { user: newUser } = await authService.register(name, email, password);
    setUser(newUser);
    setIsAuthenticated(true);
    return newUser;
  };

  // Saves preferences on the server and keeps the in-memory user in step.
  const updateUser = async changes => {
    if (isDemoMode()) {
      setUser(current => ({ ...current, ...changes }));
      return;
    }
    const updated = await authService.updateMe(changes);
    setUser(current => ({ ...current, ...updated }));
  };

  const logout = () => {
    if (isDemoMode()) {
      setGuestMode(false);
      setDemoActive(false);
      setUser(null);
      setIsAuthenticated(false);
    } else {
      authService.logout();
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  const value = {
    user,
    isAuthenticated,
    isLoading,
    isDemoMode: demoActive,
    enterGuestMode,
    login,
    register,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
