export function createThemeController() {
  const themeToggle = document.querySelector('.theme-toggle');

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('penny_theme', theme);
    if (themeToggle) themeToggle.textContent = theme === 'dark' ? 'Light' : 'Dark';
    const themePreference = document.querySelector('[name="themePreference"]');
    if (themePreference) themePreference.value = theme;
  }

  function initialize() {
    setTheme(localStorage.getItem('penny_theme') || 'light');
    themeToggle?.addEventListener('click', () => {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
  }

  return { initialize, setTheme };
}
