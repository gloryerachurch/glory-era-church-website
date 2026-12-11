/* Glory Era Church — close the mobile navigation after navigation and browser history changes. */
(() => {
  const closeMenus = () => {
    document.querySelectorAll('.site-menu[open]').forEach((menu) => {
      menu.removeAttribute('open');
      menu.querySelectorAll('.menu-group[open]').forEach((group) => group.removeAttribute('open'));
    });
  };
  document.addEventListener('click', (event) => {
    if (event.target.closest('.site-menu .menu-panel a')) closeMenus();
  });
  window.addEventListener('pageshow', closeMenus);
  window.addEventListener('popstate', closeMenus);
  window.addEventListener('hashchange', closeMenus);
})();
