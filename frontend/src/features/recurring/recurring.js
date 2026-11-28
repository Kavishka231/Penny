import { recurringPayload } from '../../../api-contract.js';
import { formatDate } from '../../../date-preferences.js';
import { escapeHtml } from '../../../safe-html.js';
import { api } from '../../core/api.js';
import { setLoading, setStatus, validatePositiveAmount, validateRequired } from '../../components/ui.js';

export function createRecurringFeature({ state, getMoney, getToday, categoryOptions, setView }) {
  function refreshCategoryOptions() {
    const type = document.querySelector('#recurring-form [name="type"]')?.value || null;
    document.querySelector('#recurring-category').innerHTML = '<option value="">Uncategorized</option>' + categoryOptions(type);
  }

  function resetForm() {
    const form = document.querySelector('#recurring-form');
    form.reset(); form.elements.id.value = ''; form.elements.startDate.value = getToday();
    form.elements.frequency.value = 'monthly'; refreshCategoryOptions();
    document.querySelector('#cancel-recurring-edit-btn').classList.add('hidden');
    form.querySelector('button[type="submit"]').textContent = 'Add recurring';
  }

  async function load() {
    const rows = await api('/recurring');
    state.recurringTransactions = rows;
    const money = getMoney();
    document.querySelector('#recurring-table').innerHTML = rows.length ? rows.map((row) => `
      <tr class="${row.is_active ? '' : 'paused'}"><td>${escapeHtml(row.description)}</td>
      <td>${escapeHtml(row.category_name || 'Uncategorized')}</td><td>${escapeHtml(row.frequency)}</td>
      <td class="amount-${escapeHtml(row.type)}">${row.type === 'expense' ? '-' : '+'}${escapeHtml(money.format(row.amount))}</td>
      <td>${escapeHtml(formatDate(row.next_run_date, state.dateFormat))}</td><td>${row.is_active ? 'Active' : 'Paused'}</td>
      <td class="table-actions"><button class="ghost" data-recurring-edit="${escapeHtml(row.id)}">Edit</button>
      <button class="ghost" data-recurring-toggle="${escapeHtml(row.id)}">${row.is_active ? 'Pause' : 'Resume'}</button>
      <button class="ghost" data-recurring-delete="${escapeHtml(row.id)}">Delete</button></td></tr>`).join('')
      : '<tr><td colspan="7" class="empty-state">No recurring transactions yet.</td></tr>';
  }

  function edit(id) {
    const row = state.recurringTransactions.find((item) => String(item.id) === id);
    if (!row) return;
    const form = document.querySelector('#recurring-form');
    form.elements.id.value = row.id; form.elements.description.value = row.description; form.elements.amount.value = row.amount;
    form.elements.type.value = row.type; refreshCategoryOptions(); form.elements.categoryId.value = row.category_id || '';
    form.elements.frequency.value = row.frequency; form.elements.startDate.value = row.start_date.slice(0, 10);
    form.elements.endDate.value = row.end_date ? row.end_date.slice(0, 10) : '';
    form.querySelector('button[type="submit"]').textContent = 'Update recurring';
    document.querySelector('#cancel-recurring-edit-btn').classList.remove('hidden');
    setView('recurring'); form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function initialize({ refresh }) {
    document.querySelector('#recurring-form [name="type"]').addEventListener('change', refreshCategoryOptions);
    document.querySelector('#recurring-form').addEventListener('submit', async (event) => {
      event.preventDefault(); const form = event.currentTarget; const editing = Boolean(form.elements.id.value);
      const stopLoading = setLoading(event.submitter, 'Saving...'); const result = document.querySelector('#recurring-result');
      result.classList.remove('error'); result.textContent = '';
      if (!validateRequired(form, ['description', 'startDate']) || !validatePositiveAmount(form.elements.amount)) { stopLoading(); return; }
      try {
        await api(editing ? `/recurring/${form.elements.id.value}` : '/recurring', {
          method: editing ? 'PUT' : 'POST', body: JSON.stringify(recurringPayload(new FormData(form)))
        });
        resetForm(); result.textContent = editing ? 'Recurring transaction updated successfully.' : 'Recurring transaction added successfully.';
        await load();
      } catch (error) { result.classList.add('error'); result.textContent = error.message; } finally { stopLoading(); }
    });
    document.querySelector('#cancel-recurring-edit-btn').addEventListener('click', () => { resetForm(); setStatus('#recurring-result', ''); });
    document.querySelector('#recurring-table').addEventListener('click', async (event) => {
      const editButton = event.target.closest('[data-recurring-edit]');
      const toggleButton = event.target.closest('[data-recurring-toggle]');
      const deleteButton = event.target.closest('[data-recurring-delete]');
      if (editButton) { edit(editButton.dataset.recurringEdit); return; }
      try {
        if (toggleButton) {
          const row = state.recurringTransactions.find((item) => String(item.id) === toggleButton.dataset.recurringToggle);
          if (row) await api(`/recurring/${row.id}`, { method: 'PUT', body: JSON.stringify({ is_active: !row.is_active }) });
        } else if (deleteButton) {
          await api(`/recurring/${deleteButton.dataset.recurringDelete}`, { method: 'DELETE' });
        } else return;
        await load();
      } catch (error) { setStatus('#recurring-result', error.message, true); }
    });
    refreshCategoryOptions();
  }

  return { initialize, load, resetForm };
}
