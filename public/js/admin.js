document.querySelectorAll('form[data-confirm]').forEach(f => f.addEventListener('submit', e => { if (!confirm(f.dataset.confirm)) e.preventDefault(); }));
// Phone: the menu folds away under the top bar
const menuBtn = document.querySelector('[data-menu]');
menuBtn?.addEventListener('click', () => menuBtn.setAttribute('aria-expanded', menuBtn.closest('.side').classList.toggle('is-open')));
document.querySelector('[data-print]')?.addEventListener('click', () => print());
// Donations: a taka gift is worth its own amount, so fill the taka value in as the amount is typed.
const amt = document.getElementById('f_amount'), cur = document.getElementById('f_currency'), bdt = document.getElementById('f_amount_bdt');
if (amt && cur && bdt) {
  const sync = () => { const same = cur.value === 'BDT'; bdt.readOnly = same; if (same) bdt.value = amt.value; };
  amt.addEventListener('input', sync); cur.addEventListener('change', sync); sync();
}
