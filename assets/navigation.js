/* Glory Era Church — always reset mobile navigation after browser history restoration. */
(() => {
  const closeMenus = () => {
    document.querySelectorAll('details.site-menu, details.menu-group').forEach((menu) => {
      menu.open = false;
      menu.removeAttribute('open');
    });
  };

  // Close immediately on browser back/forward restoration, including BFCache restores.
  window.addEventListener('pageshow', closeMenus, true);
  window.addEventListener('popstate', closeMenus, true);
  window.addEventListener('hashchange', closeMenus, true);
  window.addEventListener('pagehide', closeMenus, true);

  // Also close when a visitor follows any navigation link.
  document.addEventListener('click', (event) => {
    if (event.target.closest('.site-menu a')) closeMenus();
  }, true);
})();