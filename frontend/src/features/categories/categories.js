import { escapeHtml } from '../../../safe-html.js';
import { api } from '../../core/api.js';
import { setLoading, setStatus, validateRequired } from '../../components/ui.js';

export function createCategoryFeature({ state, onChanged }) {
  function options(type = null) {
    return state.categories.filter((category) => !type || category.type === type)
      .map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`).join('');
  }

  async function load() {
    state.categories = await api('/categories');
    document.querySelector('#transaction-category').innerHTML = '<option value="">Uncategorized</option>' + options();
    document.querySelector('#budget-category').innerHTML = options('expense');
    document.querySelector('#filter-category').innerHTML = '<option value="">All categories</option>' + options();
    document.querySelector('#category-list').innerHTML = state.categories.map((category) => `
      <article class="category-item"><div class="category-details"><span><span class="swatch" style="background:${escapeHtml(category.color)}"></span>${escapeHtml(category.name)}</span><strong>${escapeHtml(category.type)}</strong></div>
      <div class="category-actions"><button class="ghost" type="button" data-category-edit="${escapeHtml(category.id)}">Edit</button><button class="ghost" type="button" data-category-delete="${escapeHtml(category.id)}">Delete</button></div></article>`).join('');
  }

  function resetForm() {
    const form = document.querySelector('#category-form'); form.reset(); form.elements.id.value = ''; form.elements.type.disabled = false;
    form.elements.color.value = '#2563eb'; form.querySelector('button[type="submit"]').textContent = 'Add category';
    document.querySelector('#cancel-category-edit-btn').classList.add('hidden');
  }

  function initialize() {
    document.querySelector('#category-form').addEventListener('submit', async (event) => {
      event.preventDefault(); const form = event.currentTarget; const editing = Boolean(form.elements.id.value);
      const stopLoading = setLoading(event.submitter, 'Saving...'); const result = document.querySelector('#category-result');
      result.classList.remove('error'); result.textContent = '';
      if (!validateRequired(form, ['name'])) { stopLoading(); return; }
      const body = editing ? { name: form.elements.name.value, color: form.elements.color.value } : {
        name: form.elements.name.value, type: form.elements.type.value, color: form.elements.color.value
      };
      try {
        await api(editing ? `/categories/${form.elements.id.value}` : '/categories', { method: editing ? 'PATCH' : 'POST', body: JSON.stringify(body) });
        resetForm(); result.textContent = editing ? 'Category updated successfully.' : 'Category added successfully.';
        await onChanged();
      } catch (error) { result.classList.add('error'); result.textContent = error.message; } finally { stopLoading(); }
    });
    document.querySelector('#cancel-category-edit-btn').addEventListener('click', () => { resetForm(); setStatus('#category-result', ''); });
    document.querySelector('#category-list').addEventListener('click', async (event) => {
      const editButton = event.target.closest('[data-category-edit]'); const deleteButton = event.target.closest('[data-category-delete]');
      const id = editButton?.dataset.categoryEdit || deleteButton?.dataset.categoryDelete; if (!id) return;
      const category = state.categories.find((item) => String(item.id) === id); if (!category) return;
      if (editButton) {
        const form = document.querySelector('#category-form'); form.elements.id.value = category.id; form.elements.name.value = category.name;
        form.elements.type.value = category.type; form.elements.type.disabled = true; form.elements.color.value = category.color;
        form.querySelector('button[type="submit"]').textContent = 'Update category'; document.querySelector('#cancel-category-edit-btn').classList.remove('hidden');
        form.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
      }
      if (!window.confirm(`Delete the category "${category.name}"?`)) return;
      const stopLoading = setLoading(deleteButton, 'Deleting...');
      try { await api(`/categories/${category.id}`, { method: 'DELETE' }); setStatus('#category-result', 'Category deleted successfully.'); await onChanged(); }
      catch (error) { setStatus('#category-result', error.message, true); } finally { stopLoading(); }
    });
  }

  return { initialize, load, options, resetForm };
}
