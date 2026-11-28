export function createRouter() {
  function setView(view) {
    document.querySelectorAll('.view').forEach((node) => {
      node.classList.toggle('active', node.id === view);
    });
    document.querySelectorAll('.nav-link').forEach((node) => {
      node.classList.toggle('active', node.dataset.view === view);
    });
    document.querySelector('#view-title').textContent = view[0].toUpperCase() + view.slice(1);
  }

  function initialize() {
    document.querySelectorAll('.nav-link').forEach((button) => {
      button.addEventListener('click', () => setView(button.dataset.view));
    });
  }

  return { initialize, setView };
}
