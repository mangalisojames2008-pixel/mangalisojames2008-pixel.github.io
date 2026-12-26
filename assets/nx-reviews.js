/* NEXERA reviews. Reads reviews.json and fills every <section data-reviews>.
   Product page: reviews for that product. Home page: all of them.
   "Write a review" opens WhatsApp (or email) with the review written out; the owner checks the order and adds it to reviews.json. */
(() => {
  'use strict';
  const start = async () => {
    const Shop = window.Shop, boxes = [...document.querySelectorAll('[data-reviews]')];
    if (!Shop || !boxes.length) return;
    const { S, esc, load, waLink, waReady } = Shop;
    let d, all;
    try {
      d = await load();
      all = (await fetch('reviews.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('reviews.json ' + r.status); return r.json(); })).reviews
        .filter(r => d.bySlug[r.product] && Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5 && r.text);
    } catch (e) { console.warn('Reviews not loaded:', e.message); return; }
    const query = new URLSearchParams(location.search), slug = document.body.dataset.page === 'product' ? query.get('p') || query.get('id') : '';   /* ?id= links come from the film */
    if (document.body.dataset.page === 'product' && !d.bySlug[slug]) return;

    const PATH = 'M12 2.600l2.900 5.900 6.500.950-4.700 4.600 1.100 6.450L12 17.450 6.200 20.500l1.100-6.450-4.700-4.600 6.500-.950z';
    const row = c => `<svg class="${c}" viewBox="0 0 120 24" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<path d="${PATH}" transform="translate(${i * 24})"/>`).join('')}</svg>`;
    const stars = n => `<span class="nxr-stars" role="img" aria-label="${n} out of 5 stars">${row('off')}<span style="width:${n * 20}%">${row('on')}</span></span>`;
    const day = s => { const t = new Date(s + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const plural = n => `${n} ${n === 1 ? 'review' : 'reviews'}`;

    boxes.forEach((el, k) => {
      const mine = all.filter(r => !slug || r.product === slug), n = mine.length;
      const avg = n ? Math.round(mine.reduce((s, r) => s + r.rating, 0) / n * 10) / 10 : 0;
      let only = 0, sort = 'new', shown = 6;
      const opts = d.products.filter(p => !slug || p.slug === slug);
      el.innerHTML = `<div class="nxr">
        <div class="nxr__head"><div><h2 id="${el.getAttribute('aria-labelledby')}">Customer reviews</h2>
          ${n ? `<p class="nxr__avg"><b>${avg.toFixed(1)}</b>${stars(avg)}<span>${plural(n)}</span></p>` : '<p class="nxr__none">No reviews yet. Bought from us? Yours can be the first.</p>'}</div>
          <button class="btn btn--ghost" type="button" data-w aria-expanded="false" aria-controls="nxrForm${k}">Write a review</button></div>
        <form class="nxr__form" id="nxrForm${k}" hidden>
          <fieldset class="nxr__pick"><legend>Your rating</legend><span>${[5, 4, 3, 2, 1].map(v => `<input type="radio" name="r" id="nxr${k}-${v}" value="${v}" required><label for="nxr${k}-${v}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH}"/></svg><i class="sr-only">${v} ${v === 1 ? 'star' : 'stars'}</i></label>`).join('')}</span></fieldset>
          ${slug ? '' : `<label>Product<select name="p" required><option value="">Choose a product</option>${opts.map(p => `<option value="${esc(p.slug)}">${esc(p.name)}</option>`).join('')}</select></label>`}
          <label>Your review<textarea name="t" rows="4" minlength="10" maxlength="900" required placeholder="What was good, and what was not?"></textarea></label>
          <div class="nxr__two"><label>First name and town<input name="n" maxlength="60" required autocomplete="given-name" placeholder="Thabo M, Durban"></label>
          <label>Order number<input name="o" maxlength="20" required placeholder="#1001"></label></div>
          <p class="nxr__note">We use the order number to check that you bought it, and never show it. We publish good and bad reviews.</p>
          <button class="btn" type="submit">${waReady() ? 'Send on WhatsApp' : 'Send by email'}</button></form>
        ${n ? `<div class="nxr__bars">${[5, 4, 3, 2, 1].map(v => { const c = mine.filter(r => r.rating === v).length; return `<button type="button" data-v="${v}" aria-pressed="false" aria-label="${v} ${v === 1 ? 'star' : 'stars'}: ${plural(c)}"${c ? '' : ' disabled'}><span>${v} ★</span><i><b style="width:${c / n * 100}%"></b></i><span>${c}</span></button>`; }).join('')}</div>
        <div class="nxr__tools"><p aria-live="polite"></p><label><span class="sr-only">Sort reviews</span><select data-s><option value="new">Newest first</option><option value="high">Highest rating</option><option value="low">Lowest rating</option></select></label></div>
        <ul class="nxr__list"></ul><button class="btn btn--ghost nxr__more" type="button">Show more reviews</button>` : ''}</div>`;
      const q = s => el.querySelector(s), form = q('form'), w = q('[data-w]');
      el.hidden = false;
      w.addEventListener('click', () => { form.hidden = !form.hidden; w.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) form.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
      form.addEventListener('submit', e => {
        e.preventDefault();
        const f = new FormData(form), p = d.bySlug[slug || f.get('p')];
        const msg = [`Review for ${p.name}`, `Rating: ${f.get('r')} out of 5`, `Review: ${f.get('t').trim()}`, `Name: ${f.get('n').trim()}`, `Order: ${f.get('o').trim()}`, 'You may publish this review on the website.'].join('\n');
        if (waReady()) window.open(waLink(msg), '_blank', 'noopener');
        else location.href = `mailto:${S.email}?subject=${encodeURIComponent('Review: ' + p.name)}&body=${encodeURIComponent(msg)}`;
      });
      if (!n) return;
      const draw = () => {
        const v = mine.filter(r => !only || r.rating === only).sort((a, b) => (sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : 0) || String(b.date).localeCompare(String(a.date)));
        q('.nxr__tools p').textContent = only ? `${plural(v.length)} with ${only} ${only === 1 ? 'star' : 'stars'}` : 'All reviews';
        q('.nxr__list').innerHTML = v.slice(0, shown).map(r => `<li>${stars(r.rating)}${r.title ? `<h3>${esc(r.title)}</h3>` : ''}<p>${esc(r.text)}</p>
          <p class="nxr__by"><b>${esc(r.name || 'Customer')}</b>${r.town ? `, ${esc(r.town)}` : ''}${day(r.date) ? ` · ${day(r.date)}` : ''}${r.verified === true ? '<span>Verified purchase</span>' : ''}</p>
          ${slug ? '' : `<a class="link" href="product.html?p=${encodeURIComponent(r.product)}">${esc(d.bySlug[r.product].name)}</a>`}
          ${r.reply ? `<p class="nxr__reply"><b>${esc(S.name)} replied</b>${esc(r.reply)}</p>` : ''}</li>`).join('');
        q('.nxr__more').hidden = v.length <= shown;
        el.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === only)));
      };
      q('.nxr__bars').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) { only = only === +b.dataset.v ? 0 : +b.dataset.v; shown = 6; draw(); } });
      q('[data-s]').addEventListener('change', e => { sort = e.target.value; draw(); });
      q('.nxr__more').addEventListener('click', () => { shown += 6; draw(); });
      draw();
      const price = document.querySelector('[data-pdp-price]');
      if (slug && price) price.insertAdjacentHTML('afterend', `<a class="nxr-jump" href="#${el.id}">${stars(avg)} ${avg.toFixed(1)} (${plural(n)})</a>`);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
