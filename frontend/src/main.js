import { api } from './core/api.js';
import { state } from './core/state.js';
import { budgetMonthValue } from '../../date-preferences.js';
import { createRouter } from './core/router.js';
import { createThemeController } from './core/theme.js';
import { createDashboardLoader } from './features/dashboard/dashboard.js';
import { createAuthentication } from './features/authentication/authentication.js';
import { createCategoryFeature } from './features/categories/categories.js';
import { createTransactionFeature } from './features/transactions/transactions.js';
import { createBudgetFeature } from './features/budgets/budgets.js';
import { createRecurringFeature } from './features/recurring/recurring.js';
import { createImportFeature } from './features/imports/imports.js';
import { createProfileFeature } from './features/profile/profile.js';

export function initializeApplication() {
  const theme = createThemeController();
  const router = createRouter();
  let money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const dashboard = createDashboardLoader({ api, state, getMoney: () => money });
  const categoryFeature = createCategoryFeature({
    state,
    onChanged: async () => {
      await categoryFeature.load();
      await refreshData();
    }
  });
  const transactionFeature = createTransactionFeature({ state, getMoney: () => money, getToday: () => profileFeature.getToday(), onDataChanged: refreshData });
  const budgetFeature = createBudgetFeature({ state, getMoney: () => money, onDataChanged: refreshData });
  const recurringFeature = createRecurringFeature({ state, getMoney: () => money, getToday: () => profileFeature.getToday(), categoryOptions: categoryFeature.options, setView: router.setView });
  const importFeature = createImportFeature({ onDataChanged: refreshData });
  const profileFeature = createProfileFeature({ state, setTheme: theme.setTheme, onDataChanged: refreshData });
  const authentication = createAuthentication({
    state,
    onSession(payload) {
      state.authenticated = true; state.user = payload.user; state.csrfToken = payload.csrfToken;
      authentication.renderShell(); void loadAll();
    },
    onLogout() {
      state.authenticated = false; state.user = null; state.csrfToken = null; authentication.renderShell();
    }
  });

  async function refreshData({ page = state.transactionPagination.page } = {}) {
    await Promise.all([dashboard(), transactionFeature.load(page), recurringFeature.load(), budgetFeature.load()]);
  }

  async function loadAll() {
    if (!state.authenticated) return;
    await categoryFeature.load(); await profileFeature.load();
    await refreshData();
  }

  function initializeDefaults() {
    document.querySelector('[name="transactionDate"]').value = profileFeature.getToday();
    document.querySelector('[name="month"]').value = budgetMonthValue(profileFeature.getToday(), state.budgetResetDay);
    document.querySelector('[name="startDate"]').value = profileFeature.getToday();
  }

  theme.initialize(); router.initialize(); authentication.initialize();
  transactionFeature.initialize(); budgetFeature.initialize(); recurringFeature.initialize({ refresh: refreshData });
  categoryFeature.initialize(); importFeature.initialize(); profileFeature.initialize(); initializeDefaults();
  void authentication.restoreSession();
}
