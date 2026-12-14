document.addEventListener('click', (e) => {
  const nav = document.querySelector('[data-bc-mobile-nav]');
  if (!nav) return;
  if (e.target.closest('[data-bc-nav-toggle]')) {
    nav.classList.toggle('open');
    return;
  }
  if (e.target.closest('[data-bc-mobile-nav] a')) {
    nav.classList.remove('open');
  }
});
