document.addEventListener('click', (e) => {
  const toggle = e.target.closest('[data-bc-nav-toggle]');
  if (toggle) {
    const nav = document.querySelector('[data-bc-mobile-nav]');
    if (nav) nav.classList.toggle('open');
  }
});
