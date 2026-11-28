export const state = {
  authenticated: false,
  user: null,
  csrfToken: null,
  categories: [],
  transactions: [],
  transactionPagination: {
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrevious: false
  },
  timeZone: null,
  dateFormat: 'YYYY-MM-DD',
  budgetResetDay: 1,
  recurringTransactions: [],
  charts: {}
};
