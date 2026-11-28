import { transactionPayload } from '../../../api-contract.js';
import { formatDate } from '../../../date-preferences.js';
import { escapeHtml } from '../../../safe-html.js';
import { api } from '../../core/api.js';
import { setLoading, setStatus, validatePositiveAmount, validateRequired } from '../../components/ui.js';

export function createTransactionFeature({ state, getMoney, getToday, onDataChanged }) {
  let requestController;
  let filterTimer;

  function categoryOptions() {
    return state.categories.map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join('');
  }

  function query(page = state.transactionPagination.page) {
    const params = new URLSearchParams();
    const values = {
      page,
      limit: state.transactionPagination.limit,
      search: document.querySelector('#search')?.value,
      type: document.querySelector('#filter-type')?.value,
      categoryId: document.querySelector('#filter-category')?.value,
      from: document.querySelector('#filter-from')?.value,
      to: document.querySelector('#filter-to')?.value,
      minAmount: document.querySelector('#filter-min')?.value,
      maxAmount: document.querySelector('#filter-max')?.value
    };
    Object.entries(values).forEach(([key, value]) => { if (value) params.set(key, value); });
    const serialized = params.toString();
    return serialized ? `?${serialized}` : '';
  }

  function renderPagination(loading = false) {
    const pagination = state.transactionPagination;
    document.querySelector('#transaction-page-summary').textContent = pagination.totalPages
      ? `Page ${pagination.page} of ${pagination.totalPages}` : 'Page 0 of 0';
    document.querySelector('#transaction-total').textContent = `${pagination.total} transaction${pagination.total === 1 ? '' : 's'}`;
    document.querySelector('#transaction-previous').disabled = loading || !pagination.hasPrevious;
    document.querySelector('#transaction-next').disabled = loading || !pagination.hasNext;
  }

  function render(rows) {
    const money = getMoney();
    document.querySelector('#transaction-table').innerHTML = rows.length ? rows.map((row) => `
      <tr><td>${escapeHtml(formatDate(row.transaction_date, state.dateFormat))}</td>
      <td>${escapeHtml(row.merchant)}</td><td>${escapeHtml(row.category_name || 'Uncategorized')}</td>
      <td>${escapeHtml(row.type)}</td><td class="amount-${escapeHtml(row.type)}">${row.type === 'expense' ? '-' : '+'}${escapeHtml(money.format(row.amount))}</td>
      <td><button class="ghost" data-edit="${escapeHtml(row.id)}">Edit</button>
      <button class="ghost" data-delete="${escapeHtml(row.id)}">Delete</button></td></tr>
    `).join('') : '<tr><td colspan="6" class="empty-state">No transactions match these filters.</td></tr>';
  }

  async function load(page = state.transactionPagination.page) {
    requestController?.abort();
    const controller = new AbortController();
    requestController = controller;
    setStatus('#transaction-status', 'Loading transactions...');
    renderPagination(true);
    try {
      const payload = await api(`/transactions${query(page)}`, { signal: controller.signal });
      if (requestController !== controller) return;
      if (payload.pagination.totalPages > 0 && page > payload.pagination.totalPages) return load(payload.pagination.totalPages);
      state.transactions = payload.transactions;
      state.transactionPagination = payload.pagination;
      render(payload.transactions);
      renderPagination();
      const first = payload.transactions.length ? ((payload.pagination.page - 1) * payload.pagination.limit) + 1 : 0;
      const last = payload.transactions.length ? first + payload.transactions.length - 1 : 0;
      setStatus('#transaction-status', payload.transactions.length
        ? `Showing ${first}-${last} of ${payload.pagination.total} transactions.` : 'No transactions found.');
    } catch (error) {
      if (error.name === 'AbortError' || requestController !== controller) return;
      state.transactions = [];
      render([]);
      setStatus('#transaction-status', error.message, true);
      renderPagination();
    } finally {
      if (requestController === controller) requestController = null;
    }
  }

  function resetForm() {
    const form = document.querySelector('#transaction-form');
    form.reset();
    form.elements.id.value = '';
    form.elements.transactionDate.value = getToday();
    form.querySelector('button[type="submit"]').textContent = 'Add transaction';
    document.querySelector('#cancel-edit-btn').classList.add('hidden');
  }

  function edit(id) {
    const row = state.transactions.find((item) => String(item.id) === id);
    if (!row) return;
    const form = document.querySelector('#transaction-form');
    form.elements.id.value = row.id;
    form.elements.type.value = row.type;
    form.elements.merchant.value = row.merchant;
    form.elements.amount.value = row.amount;
    form.elements.transactionDate.value = row.transaction_date.slice(0, 10);
    form.elements.categoryId.value = row.category_id || '';
    form.elements.notes.value = row.notes || '';
    form.querySelector('button[type="submit"]').textContent = 'Update transaction';
    document.querySelector('#cancel-edit-btn').classList.remove('hidden');
    document.querySelector('#transactions').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function initialize() {
    document.querySelector('#transaction-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const editing = Boolean(form.elements.id.value);
      const stopLoading = setLoading(event.submitter, editing ? 'Updating...' : 'Saving...');
      if (!validateRequired(form, ['merchant', 'transactionDate']) || !validatePositiveAmount(form.elements.amount)) {
        stopLoading(); return;
      }
      try {
        await api(editing ? `/transactions/${form.elements.id.value}` : '/transactions', {
          method: editing ? 'PUT' : 'POST', body: JSON.stringify(transactionPayload(new FormData(form)))
        });
        resetForm();
        await onDataChanged({ page: editing ? state.transactionPagination.page : 1 });
      } catch (error) { alert(error.message); } finally { stopLoading(); }
    });
    document.querySelector('#cancel-edit-btn').addEventListener('click', resetForm);
    document.querySelector('#transaction-table').addEventListener('click', async (event) => {
      const editButton = event.target.closest('[data-edit]');
      if (editButton) { edit(editButton.dataset.edit); return; }
      const deleteId = event.target.dataset.delete;
      if (!deleteId) return;
      try {
        await api(`/transactions/${deleteId}`, { method: 'DELETE' });
        await onDataChanged({ page: state.transactionPagination.page });
      } catch (error) { setStatus('#transaction-status', error.message, true); }
    });
    document.querySelector('#search').addEventListener('input', () => {
      clearTimeout(filterTimer);
      filterTimer = setTimeout(() => load(1), 250);
    });
    ['#filter-type', '#filter-category', '#filter-from', '#filter-to', '#filter-min', '#filter-max'].forEach((selector) => {
      document.querySelector(selector).addEventListener('change', () => load(1));
    });
    document.querySelector('#clear-filters-btn').addEventListener('click', () => {
      clearTimeout(filterTimer);
      ['#search', '#filter-type', '#filter-category', '#filter-from', '#filter-to', '#filter-min', '#filter-max']
        .forEach((selector) => { document.querySelector(selector).value = ''; });
      load(1);
    });
    document.querySelector('#transaction-previous').addEventListener('click', () => {
      if (state.transactionPagination.hasPrevious) load(state.transactionPagination.page - 1);
    });
    document.querySelector('#transaction-next').addEventListener('click', () => {
      if (state.transactionPagination.hasNext) load(state.transactionPagination.page + 1);
    });
  }

  return { initialize, load, resetForm };
}
