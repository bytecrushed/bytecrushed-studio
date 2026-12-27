document.addEventListener('click', (e) => {
  const dismiss = e.target.closest('[data-bc-dismiss]');
  if (dismiss) {
    const announcement = dismiss.closest('[data-bc-announcement]');
    if (announcement) {
      announcement.hidden = true;
      try { localStorage.setItem('bc-announcement-dismissed', announcement.dataset.bcAnnouncement || '1'); } catch (err) {}
    }
  }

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

document.addEventListener('submit', (e) => {
  const form = e.target.closest('[data-bc-newsletter]');
  if (!form) return;
  const action = (form.getAttribute('action') || '').trim();
  if (action && action !== '#') return;
  e.preventDefault();
  const note = form.querySelector('[data-bc-newsletter-note]');
  const input = form.querySelector('input[type="email"]');
  if (input && !input.value) { input.focus(); return; }
  if (note) {
    note.textContent = form.dataset.bcNewsletterSuccess || 'Thanks — you are on the list.';
    note.hidden = false;
  }
  if (input) input.value = '';
});

document.addEventListener('DOMContentLoaded', () => {
  let dismissed = '';
  try { dismissed = localStorage.getItem('bc-announcement-dismissed') || ''; } catch (err) {}
  if (!dismissed) return;
  document.querySelectorAll('[data-bc-announcement]').forEach((el) => {
    if ((el.dataset.bcAnnouncement || '') === dismissed) el.hidden = true;
  });
});
