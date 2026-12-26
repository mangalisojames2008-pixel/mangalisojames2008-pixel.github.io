/* NEXERA reviews. Customers write a review here and it appears on the site straight away. Nothing goes to WhatsApp or email.
   Reviews are stored in Supabase (address and public key: config.js, reviews). Setup: supabase-setup.sql.
   Product page: reviews for that product. Home page: all of them. */
(() => {
  'use strict';
  const start = async () => {
    const Shop = window.Shop, boxes = [...document.querySelectorAll('[data-reviews]')];
    if (!Shop || !boxes.length) return;
    const { S, esc, load } = Shop;
    const DB = S.reviews || {}, ready = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(DB.url || '') && !!DB.key;
    const call = async (fn, body) => {
      const r = await fetch(`${DB.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: DB.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'HTTP ' + r.status);
      return r.status === 204 ? null : r.json().catch(() => null);
    };
    let d, all;
    const getAll = async () => (await call('get_reviews')).map(r => ({ ...r, text: r.body })).filter(r => d.bySlug[r.product]);
    try {
      d = await load();
      all = ready ? await getAll() : [];
    } catch (e) { console.warn('Reviews not loaded:', e.message); return; }
    const query = new URLSearchParams(location.search), slug = document.body.dataset.page === 'product' ? query.get('p') || query.get('id') : '';   /* ?id= links come from the film */
    if (document.body.dataset.page === 'product' && !d.bySlug[slug]) return;

    const PATH = 'M12 2.600l2.900 5.900 6.500.950-4.700 4.600 1.100 6.450L12 17.450 6.200 20.500l1.100-6.450-4.700-4.600 6.500-.950z';
    const row = c => `<svg class="${c}" viewBox="0 0 120 24" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<path d="${PATH}" transform="translate(${i * 24})"/>`).join('')}</svg>`;
    const stars = n => `<span class="nxr-stars" role="img" aria-label="${n} out of 5 stars">${row('off')}<span style="width:${n * 20}%">${row('on')}</span></span>`;
    const day = s => { const t = new Date(s + 'T12:00:00'); return isNaN(t) ? '' : t.toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', year: 'numeric' }); };
    const plural = n => `${n} ${n === 1 ? 'review' : 'reviews'}`;

    const paint = (el, k, sent) => {
      const mine = all.filter(r => !slug || r.product === slug), n = mine.length;
      const avg = n ? Math.round(mine.reduce((s, r) => s + r.rating, 0) / n * 10) / 10 : 0;
      let only = 0, sort = 'new', shown = 6;
      const opts = d.products.filter(p => !slug || p.slug === slug);
      el.innerHTML = `<div class="nxr">
        <div class="nxr__head"><div><h2 id="${el.getAttribute('aria-labelledby')}">Customer reviews</h2>
          ${n ? `<p class="nxr__avg"><b>${avg.toFixed(1)}</b>${stars(avg)}<span>${plural(n)}</span></p>` : '<p class="nxr__none">No reviews yet. Bought from us? Yours can be the first.</p>'}</div>
          ${ready ? `<button class="btn btn--ghost" type="button" data-w aria-expanded="false" aria-controls="nxrForm${k}">Write a review</button>` : ''}</div>
        <p class="nxr__sent" role="status" tabindex="-1"${sent ? '' : ' hidden'}>${sent ? 'Thank you! Your review is on the website.' : ''}</p>
        <form class="nxr__form" id="nxrForm${k}" hidden>
          <fieldset class="nxr__pick"><legend>Your rating</legend><span>${[5, 4, 3, 2, 1].map(v => `<input type="radio" name="r" id="nxr${k}-${v}" value="${v}" required><label for="nxr${k}-${v}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${PATH}"/></svg><i class="sr-only">${v} ${v === 1 ? 'star' : 'stars'}</i></label>`).join('')}</span></fieldset>
          ${slug ? '' : `<label>Product<select name="p" required><option value="">Choose a product</option>${opts.map(p => `<option value="${esc(p.slug)}">${esc(p.name)}</option>`).join('')}</select></label>`}
          <label>Your review<textarea name="t" rows="4" minlength="10" maxlength="900" required placeholder="What was good, and what was not?"></textarea></label>
          <div class="nxr__two"><label>First name<input name="n" minlength="2" maxlength="40" required autocomplete="given-name"></label>
          <label>Town (optional)<input name="w" maxlength="40" autocomplete="address-level2"></label></div>
          <label>Order number (optional)<input name="o" maxlength="20" placeholder="#1001" autocomplete="off"></label>
          <label class="nxr__hp" aria-hidden="true">Leave this empty<input name="site" tabindex="-1" autocomplete="off"></label>
          <p class="nxr__note">Your name, town, stars and review will be public. Your order number stays private. We only use it to add "Verified purchase".</p>
          <p class="nxr__err" role="alert" hidden></p>
          <button class="btn" type="submit">Post review</button></form>
        ${n ? `<div class="nxr__bars">${[5, 4, 3, 2, 1].map(v => { const c = mine.filter(r => r.rating === v).length; return `<button type="button" data-v="${v}" aria-pressed="false" aria-label="${v} ${v === 1 ? 'star' : 'stars'}: ${plural(c)}"${c ? '' : ' disabled'}><span>${v} ★</span><i><b style="width:${c / n * 100}%"></b></i><span>${c}</span></button>`; }).join('')}</div>
        <div class="nxr__tools"><p aria-live="polite"></p><label><span class="sr-only">Sort reviews</span><select data-s><option value="new">Newest first</option><option value="high">Highest rating</option><option value="low">Lowest rating</option></select></label></div>
        <ul class="nxr__list"></ul><button class="btn btn--ghost nxr__more" type="button">Show more reviews</button>` : ''}</div>`;
      const q = s => el.querySelector(s), form = q('form'), w = q('[data-w]');
      el.hidden = false;
      if (ready) w.addEventListener('click', () => { form.hidden = !form.hidden; w.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) form.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const f = new FormData(form), go = form.querySelector('[type=submit]'), err = q('.nxr__err'), t = x => String(f.get(x) || '').trim();
        const stop = m => { err.textContent = m; err.hidden = false; go.disabled = false; go.textContent = 'Post review'; };
        err.hidden = true;
        if (t('site')) return;                                          /* filled in by a robot */
        if (t('t').length < 10 || t('n').length < 2) return stop('Please write a little more, and fill in your first name.');
        go.disabled = true; go.textContent = 'Posting…';
        try { await call('add_review', { p_product: slug || f.get('p'), p_rating: +f.get('r'), p_body: t('t'), p_name: t('n'), p_town: t('w'), p_order: t('o') }); }
        catch (x) {
          return stop(/LINKS/.test(x.message) ? 'Please remove the link and try again.' : /TOO_MANY/.test(x.message) ? 'Too many reviews were posted just now. Please try again in an hour.'
            : /DUPLICATE/.test(x.message) ? 'This review is already on the website.' : 'Your review was not posted. Check your connection and try again.');
        }
        try { all = await getAll(); } catch (x) { console.warn('Reviews not reloaded:', x.message); }
        paintAll(el);
      });
      if (!n) return;
      const draw = () => {
        const v = mine.filter(r => !only || r.rating === only).sort((a, b) => (sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : 0) || b.id - a.id);
        q('.nxr__tools p').textContent = only ? `${plural(v.length)} with ${only} ${only === 1 ? 'star' : 'stars'}` : 'All reviews';
        q('.nxr__list').innerHTML = v.slice(0, shown).map(r => `<li>${stars(r.rating)}<p>${esc(r.text)}</p>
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
      document.querySelector('.nxr-jump')?.remove();
      const price = document.querySelector('[data-pdp-price]');
      if (slug && price) price.insertAdjacentHTML('afterend', `<a class="nxr-jump" href="#${el.id}">${stars(avg)} ${avg.toFixed(1)} (${plural(n)})</a>`);
    };
    const paintAll = done => boxes.forEach((el, k) => { paint(el, k, el === done); if (el === done) el.querySelector('.nxr__sent').focus(); });
    paintAll();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
