import { profilePayload } from '../../../api-contract.js';
import { budgetMonthValue, dateInputValue } from '../../../date-preferences.js';
import { api } from '../../core/api.js';
import { setLoading } from '../../components/ui.js';

export function createProfileFeature({ state, setTheme, onDataChanged }) {
  let today = dateInputValue();
  let thisMonth = budgetMonthValue(today, state.budgetResetDay);

  function initials(name = 'Penny User') {
    return name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'PU';
  }

  function applyDatePreferences(profile) {
    state.timeZone = profile.timezone || 'UTC'; state.dateFormat = profile.date_format || 'YYYY-MM-DD';
    state.budgetResetDay = Number(profile.budget_reset_day) || 1;
    today = dateInputValue(new Date(), state.timeZone); thisMonth = budgetMonthValue(today, state.budgetResetDay);
    document.querySelector('[name="transactionDate"]').value = today;
    document.querySelector('[name="startDate"]').value = today;
    document.querySelector('[name="month"]').value = thisMonth;
  }

  async function load() {
    const profile = await api('/profile'); const form = document.querySelector('#profile-form');
    form.elements.name.value = profile.name; form.elements.email.value = profile.email; form.elements.phone.value = profile.phone || '';
    form.elements.address.value = profile.address || ''; form.elements.timezone.value = profile.timezone || 'UTC';
    form.elements.preferredCurrency.value = profile.preferred_currency || 'USD';
    form.elements.themePreference.value = localStorage.getItem('penny_theme') || profile.theme_preference || 'light';
    form.elements.budgetResetDay.value = profile.budget_reset_day || 1; form.elements.dateFormat.value = profile.date_format || 'YYYY-MM-DD';
    applyDatePreferences(profile); document.querySelector('#profile-initials').textContent = initials(profile.name);
    return profile;
  }

  function initialize() {
    document.querySelector('#profile-form').addEventListener('submit', async (event) => {
      event.preventDefault(); const form = event.currentTarget; const stopLoading = setLoading(event.submitter, 'Saving...');
      const result = document.querySelector('#profile-result'); result.classList.remove('error'); result.textContent = '';
      try {
        const profile = await api('/profile', { method: 'PUT', body: JSON.stringify(profilePayload(new FormData(form))) });
        state.user = { ...state.user, name: profile.name, email: profile.email };
        document.querySelector('#user-label').textContent = profile.name; setTheme(profile.theme_preference);
        applyDatePreferences(profile); document.querySelector('#profile-initials').textContent = initials(profile.name);
        await onDataChanged(); result.textContent = 'Profile saved successfully.';
      } catch (error) { result.classList.add('error'); result.textContent = error.message; } finally { stopLoading(); }
    });
  }

  return { initialize, load, getToday: () => today };
}
