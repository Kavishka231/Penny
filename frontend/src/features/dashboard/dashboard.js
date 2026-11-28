import { escapeHtml } from '../../../safe-html.js';

export function createDashboardLoader({ api, state, getMoney }) {
  function drawChart(id, type, data) {
    state.charts[id]?.destroy();
    state.charts[id] = new Chart(document.querySelector(`#${id}`), {
      type,
      data,
      options: { responsive: true, maintainAspectRatio: false }
    });
  }

  return async function loadDashboard() {
    const [summary, categorySpend, trends, alerts, budgets, merchants] = await Promise.all([
      api('/analytics/summary'),
      api('/analytics/category-spend'),
      api('/analytics/trends'),
      api('/alerts'),
      api('/analytics/budget-progress'),
      api('/analytics/top-merchants')
    ]);

    const money = getMoney();
    document.querySelector('#metric-income').textContent = money.format(summary.income);
    document.querySelector('#metric-expenses').textContent = money.format(summary.expenses);
    document.querySelector('#metric-cash-flow').textContent = money.format(summary.cash_flow);
    document.querySelector('#alert-list').innerHTML = alerts.map((alert) => `
      <article class="alert-item ${alert.status === 'warning' ? 'warning' : ''}">${escapeHtml(alert.message)}</article>
    `).join('');

    drawChart('trend-chart', 'bar', {
      labels: trends.map((row) => row.month),
      datasets: [
        { label: 'Income', data: trends.map((row) => row.income), backgroundColor: '#059669' },
        { label: 'Expenses', data: trends.map((row) => row.expenses), backgroundColor: '#dc2626' }
      ]
    });
    drawChart('category-chart', 'doughnut', {
      labels: categorySpend.map((row) => row.category),
      datasets: [{ data: categorySpend.map((row) => row.total), backgroundColor: categorySpend.map((row) => row.color) }]
    });
    drawChart('budget-chart', 'bar', {
      labels: budgets.map((row) => row.category),
      datasets: [
        { label: 'Spent', data: budgets.map((row) => row.spent), backgroundColor: '#f97316' },
        { label: 'Limit', data: budgets.map((row) => row.limit_amount), backgroundColor: '#94a3b8' }
      ]
    });
    drawChart('merchant-chart', 'bar', {
      labels: merchants.map((row) => row.merchant),
      datasets: [{ label: 'Top merchants', data: merchants.map((row) => row.total), backgroundColor: '#0f9f9a' }]
    });
  };
}
