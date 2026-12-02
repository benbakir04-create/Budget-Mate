import api from './api';
import { DEMO_CATEGORIES, DEMO_TRANSACTIONS } from './demoData';
import { USE_SUPABASE } from '../lib/supabase';
import { sbCategories } from './supabase/api';
import { isDemoMode, pickService } from '../utils/demoMode';

const legacyCategoryService = {
  async getCategories() {
    if (isDemoMode()) {
      const stored = localStorage.getItem('demo_categories');
      if (!stored) {
        localStorage.setItem('demo_categories', JSON.stringify(DEMO_CATEGORIES));
        return DEMO_CATEGORIES;
      }
      return JSON.parse(stored);
    }
    const response = await api.get('/categories');
    return response.data.data.categories;
  },

  async createCategory(data) {
    if (isDemoMode()) {
      const categories = await this.getCategories();
      const newCat = {
        id: 'cat-' + Date.now(),
        isPrivate: false,
        icon: 'folder',
        color: '#10B981',
        subcategories: [],
        ...data,
      };
      categories.push(newCat);
      localStorage.setItem('demo_categories', JSON.stringify(categories));
      return newCat;
    }
    const response = await api.post('/categories', data);
    return response.data.data.category;
  },

  async updateCategory(id, data) {
    if (isDemoMode()) {
      const categories = await this.getCategories();
      const index = categories.findIndex(c => c.id === id);
      if (index !== -1) {
        categories[index] = { ...categories[index], ...data };
        localStorage.setItem('demo_categories', JSON.stringify(categories));
        return categories[index];
      }
      return null;
    }
    const response = await api.put(`/categories/${id}`, data);
    return response.data.data.category;
  },

  async deleteCategory(id) {
    if (isDemoMode()) {
      // Same refusal as the server: a category with transactions stays.
      const used = DEMO_TRANSACTIONS.filter(t => t.categoryId === id).length;
      if (used > 0) {
        const error = new Error('Category has transactions');
        error.response = {
          data: { error: { code: 'CATEGORY_IN_USE', details: { transactions: used } } },
        };
        throw error;
      }
      const categories = await this.getCategories();
      const filtered = categories.filter(c => c.id !== id);
      localStorage.setItem('demo_categories', JSON.stringify(filtered));
      return;
    }
    await api.delete(`/categories/${id}`);
  },
};

// Supabase when configured (ROADMAP phase 4), the old Express server otherwise.
export const categoryService = pickService(USE_SUPABASE, sbCategories, legacyCategoryService);
