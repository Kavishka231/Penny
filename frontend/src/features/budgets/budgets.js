import { budgetPayload } from '../../../api-contract.js';
import { escapeHtml } from '../../../safe-html.js';
import { api } from '../../core/api.js';
import { setLoading, validatePositiveAmount } from '../../components/ui.js';

export function createBudgetFeature({ state, getMoney, onDataChanged }) {
  async function load() {
    const rows = await api(`/budgets?month=${document.querySelector('[name="month"]').value}`);
    const money = getMoney();
    document.querySelector('#budget-list').innerHTML = rows.map((row) => {
      const spent = Number(row.spent);
      const limit = Number(row.limit_amount);
      const percent = limit ? Math.min((spent / limit) * 100, 100) : 0;
      return `<article class="budget-item ${spent > limit ? 'over' : percent >= 80 ? 'warning' : ''}">
        <strong>${escapeHtml(row.category_name)}</strong>
        <p>${escapeHtml(money.format(spent))} spent of ${escapeHtml(money.format(limit))}${spent > limit ? ' - over budget' : percent >= 80 ? ' - near monthly limit' : ''}</p>
        <div class="budget-line"><span style="width:${percent}%"></span></div></article>`;
    }).join('');
  }

  function initialize() {
    document.querySelector('#budget-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const stopLoading = setLoading(event.submitter, 'Saving...');
      if (!validatePositiveAmount(form.elements.limitAmount)) { stopLoading(); return; }
      try {
        await api('/budgets', { method: 'POST', body: JSON.stringify(budgetPayload(new FormData(form))) });
        await onDataChanged();
      } catch (error) { alert(error.message); } finally { stopLoading(); }
    });
  }

  return { initialize, load };
}
