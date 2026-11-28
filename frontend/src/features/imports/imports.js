import { api } from '../../core/api.js';
import { setLoading } from '../../components/ui.js';

export function createImportFeature({ onDataChanged }) {
  function initialize() {
    document.querySelector('#csv-form').addEventListener('submit', async (event) => {
      event.preventDefault(); const stopLoading = setLoading(event.submitter, 'Importing...');
      try {
        const result = await api('/imports/csv', { method: 'POST', body: new FormData(event.currentTarget) });
        document.querySelector('#csv-result').textContent = `Imported ${result.inserted} transactions.`;
        await onDataChanged({ page: 1 });
      } catch (error) { document.querySelector('#csv-result').textContent = error.message; } finally { stopLoading(); }
    });
    document.querySelector('#export-btn').addEventListener('click', async () => {
      const button = document.querySelector('#export-btn'); const stopLoading = setLoading(button, 'Exporting...');
      try {
        const response = await fetch('/api/reports/transactions.csv', { credentials: 'include' });
        if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || 'Export failed');
        const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a');
        link.href = url; link.download = 'penny-transactions.csv'; link.click(); URL.revokeObjectURL(url);
      } catch (error) { document.querySelector('#transaction-status').textContent = error.message; } finally { stopLoading(); }
    });
  }

  return { initialize };
}
