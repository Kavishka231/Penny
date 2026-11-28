import { authPayload, resetPasswordPayload } from '../../../api-contract.js';
import { api } from '../../core/api.js';
import { setLoading, setStatus, validateRequired } from '../../components/ui.js';

export function createAuthentication({ state, onSession, onLogout }) {
  function renderShell() {
    document.querySelector('#auth-panel').classList.toggle('hidden', state.authenticated);
    document.querySelector('#app-content').classList.toggle('hidden', !state.authenticated);
    document.querySelector('#app-nav').classList.toggle('hidden', !state.authenticated);
    document.querySelector('#logout-btn').classList.toggle('hidden', !state.authenticated);
    document.querySelector('#user-label').textContent = state.user ? state.user.name : '';
    document.querySelector('#view-title').textContent = state.authenticated ? 'Dashboard' : 'Login / Sign up';
  }

  function applyResetTokenFromUrl() {
    const url = new URL(window.location.href);
    const resetToken = url.searchParams.get('resetToken');
    if (!resetToken) return;
    document.querySelector('#reset-token').value = resetToken;
    document.querySelector('#auth-panel details').open = true;
    setStatus('#reset-result', 'Reset link verified. Enter a new password to continue.');
    url.searchParams.delete('resetToken');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  function initialize() {
    applyResetTokenFromUrl();
    document.querySelector('#auth-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const mode = event.submitter.dataset.mode;
      const stopLoading = setLoading(event.submitter, mode === 'login' ? 'Logging in...' : 'Creating...');
      document.querySelector('#auth-error').textContent = '';
      if (!validateRequired(form, ['email', 'password'])) {
        stopLoading();
        return;
      }
      try {
        const payload = await api(`/auth/${mode}`, {
          method: 'POST',
          body: JSON.stringify(authPayload(new FormData(form), mode))
        });
        onSession(payload);
      } catch (error) {
        document.querySelector('#auth-error').textContent = error.message;
      } finally {
        stopLoading();
      }
    });

    document.querySelector('#prepare-reset-btn').addEventListener('click', async (event) => {
      const stopLoading = setLoading(event.currentTarget, 'Preparing...');
      setStatus('#reset-result', '');
      try {
        const email = document.querySelector('#reset-email').value;
        const result = await api('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email })
        });
        if (result.resetToken) document.querySelector('#reset-token').value = result.resetToken;
        setStatus('#reset-result', result.resetToken ? `${result.message} Token filled for local testing.` : result.message);
      } catch (error) {
        setStatus('#reset-result', error.message, true);
      } finally {
        stopLoading();
      }
    });

    document.querySelector('#reset-password-btn').addEventListener('click', async (event) => {
      const stopLoading = setLoading(event.currentTarget, 'Resetting...');
      setStatus('#reset-result', '');
      try {
        await api('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify(resetPasswordPayload(
            document.querySelector('#reset-token').value,
            document.querySelector('#reset-new-password').value
          ))
        });
        ['#reset-email', '#reset-token', '#reset-new-password'].forEach((selector) => {
          document.querySelector(selector).value = '';
        });
        setStatus('#reset-result', 'Password reset successfully. You can log in now.');
      } catch (error) {
        setStatus('#reset-result', error.message, true);
      } finally {
        stopLoading();
      }
    });

    document.querySelector('#logout-btn').addEventListener('click', async () => {
      try {
        await api('/auth/logout', { method: 'POST' });
      } finally {
        onLogout();
      }
    });
  }

  async function restoreSession() {
    renderShell();
    try {
      onSession(await api('/auth/me'));
    } catch {
      onLogout();
    }
  }

  return { initialize, renderShell, restoreSession };
}
