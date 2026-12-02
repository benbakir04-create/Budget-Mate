import api from './api';
import { DEMO_BUDGETS } from './demoData';
import { USE_SUPABASE } from '../lib/supabase';
import { sbBudgets } from './supabase/api';
import { isDemoMode, pickService } from '../utils/demoMode';

const legacyBudgetService = {
  async getBudgets() {
    if (isDemoMode()) return DEMO_BUDGETS;
    const response = await api.get('/budgets');
    return response.data.data.budgets;
  },

  async getBudget(id) {
    if (isDemoMode()) return DEMO_BUDGETS.find(b => b.id === id) || null;
    const response = await api.get(`/budgets/${id}`);
    return response.data.data.budget;
  },

  async createBudget(budgetData) {
    if (isDemoMode()) return { id: 'demo-bud-' + Date.now(), ...budgetData };
    const response = await api.post('/budgets', budgetData);
    return response.data.data.budget;
  },

  async updateBudget(id, budgetData) {
    if (isDemoMode()) return { id, ...budgetData };
    const response = await api.put(`/budgets/${id}`, budgetData);
    return response.data.data.budget;
  },

  async deleteBudget(id) {
    if (isDemoMode()) return;
    await api.delete(`/budgets/${id}`);
  },
};

// Supabase when configured (ROADMAP phase 4), the old Express server otherwise.
export const budgetService = pickService(USE_SUPABASE, sbBudgets, legacyBudgetService);
