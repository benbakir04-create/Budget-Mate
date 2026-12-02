import api from './api';
import { DEMO_TRANSACTIONS } from './demoData';
import { summarizeTotals } from '../utils/money';
import { USE_SUPABASE } from '../lib/supabase';
import { sbTransactions } from './supabase/api';
import { isDemoMode, pickService } from '../utils/demoMode';

const legacyTransactionService = {
  async getTransactions(params = {}) {
    if (isDemoMode()) {
      let data = [...DEMO_TRANSACTIONS];
      if (params.type) data = data.filter(t => t.type === params.type);
      if (params.categoryId) data = data.filter(t => t.categoryId === params.categoryId);
      const limit = params.limit ? parseInt(params.limit) : data.length;
      const page = params.page ? parseInt(params.page) : 1;
      const paginated = data.slice((page - 1) * limit, page * limit);
      return {
        transactions: paginated,
        pagination: { page, limit, total: data.length, pages: Math.ceil(data.length / limit) },
      };
    }

    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value);
      }
    });

    const response = await api.get(`/transactions?${queryParams}`);
    return response.data.data;
  },

  // Income and expense totals over every matching transaction, computed by the server.
  // Fund deposits (transfers) are excluded.
  async getSummary(params = {}) {
    if (isDemoMode()) {
      let data = [...DEMO_TRANSACTIONS];
      if (params.categoryId) data = data.filter(t => t.categoryId === params.categoryId);
      if (params.fundId) data = data.filter(t => (t.fundId ?? t.fund?.id) === params.fundId);
      if (params.startDate) data = data.filter(t => new Date(t.date) >= new Date(params.startDate));
      if (params.endDate) data = data.filter(t => new Date(t.date) <= new Date(params.endDate));
      return summarizeTotals(data);
    }

    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        queryParams.append(key, value);
      }
    });

    const response = await api.get(`/transactions/summary?${queryParams}`);
    return response.data.data.summary;
  },

  async getTransaction(id) {
    if (isDemoMode()) {
      const tx = DEMO_TRANSACTIONS.find(t => t.id === id);
      return tx || null;
    }
    const response = await api.get(`/transactions/${id}`);
    return response.data.data.transaction;
  },

  async createTransaction(transactionData) {
    if (isDemoMode()) {
      // في Demo mode نحاكي الإنشاء فقط
      return { id: 'demo-new-' + Date.now(), ...transactionData };
    }
    const response = await api.post('/transactions', transactionData);
    return response.data.data.transaction;
  },

  async updateTransaction(id, transactionData) {
    if (isDemoMode()) {
      return { id, ...transactionData };
    }
    const response = await api.put(`/transactions/${id}`, transactionData);
    return response.data.data.transaction;
  },

  async deleteTransaction(id) {
    if (isDemoMode()) return;
    await api.delete(`/transactions/${id}`);
  },
};

// Supabase when configured (ROADMAP phase 4), the old Express server otherwise.
export const transactionService = pickService(
  USE_SUPABASE,
  sbTransactions,
  legacyTransactionService
);
