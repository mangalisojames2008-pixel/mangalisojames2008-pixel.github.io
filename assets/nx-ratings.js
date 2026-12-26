/* NEXERA marketplace ratings. Reads ratings.json and shows real star ratings from other shops,
   always with the source, on every product card and product page. A product without a full entry shows nothing.
   Separate from our own customer reviews (Supabase): the two are never added together. */
(() => {
  'use strict';
  const start = async () => {
    let all;
    try { const r = await fetch('ratings.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); all = (await r.json()).ratings || {}; }
    catch (e) { console.warn('Ratings not loaded:', e.message); return; }
    const PATH = 'M12 2.600l2.900 5.900 6.500.950-4.700 4.600 1.100 6.450L12 17.450 6.200 20.500l1.100-6.450-4.700-4.600 6.500-.950z';
    const row = c => `<svg class="${c}" viewBox="0 0 120 24" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<path d="${PATH}" transform="translate(${i * 24})"/>`).join('')}</svg>`;
    const valid = r => r && r.rating >= 1 && r.rating <= 5 && Number.isInteger(r.count) && r.count > 0 && String(r.source || '').trim() && /^\d{4}-\d\d-\d\d$/.test(r.checked) && !isNaN(new Date(r.checked));
    const make = (r, big) => {
      const el = document.createElement(big ? 'div' : 'p'), n = r.count.toLocaleString('en-ZA'), src = String(r.source).trim(), v = r.rating.toFixed(1);
      el.className = big ? 'nxm nxm--big' : 'nxm';
      el.innerHTML = `<span class="nxm__stars" role="img" aria-label="${v} out of 5 stars">${row('off')}<span style="width:${r.rating * 20}%">${row('on')}</span></span><b>${v}</b><span class="nxm__src"></span>${big ? '<small></small>' : ''}`;
      el.querySelector('.nxm__src').textContent = `${n} ${r.count === 1 ? 'rating' : 'ratings'} on ${src}`;
      if (big) el.querySelector('small').textContent = `This product's rating on ${src}, checked ${new Date(r.checked + 'T12:00:00').toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' })}. Reviews from NEXERA customers are further down.`;
      return el;
    };
    const cards = () => document.querySelectorAll('.card').forEach(card => {
      const name = card.querySelector('.card__name'), slug = new URLSearchParams((card.querySelector('.card__name a')?.getAttribute('href') || '').split('?')[1]).get('p');
      if (name && valid(all[slug]) && !card.querySelector('.nxm')) name.after(make(all[slug]));
    });
    cards();
    /* the shop redraws its cards on filter and sort, and "Goes well with" is drawn late: add the stars again */
    const again = new MutationObserver(cards);
    document.querySelectorAll('[data-grid], [data-row], [data-related]').forEach(g => again.observe(g, { childList: true }));
    const price = document.querySelector('[data-pdp-price]'), q = new URLSearchParams(location.search), slug = q.get('p') || q.get('id');
    if (price && valid(all[slug]) && !document.querySelector('.nxm--big')) price.after(make(all[slug], true));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
