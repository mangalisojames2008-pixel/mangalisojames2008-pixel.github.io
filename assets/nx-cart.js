/* NEXERA cart button + slide-in cart. Needs assets/app.js (window.Shop) loaded first.
   The button sits next to the three-line menu on every page. Adding a product opens the cart.
   Payment still starts on cart.html, so the Shopify checkout code stays in one place (assets/pages.js). */
(() => {
  'use strict';
  const start = () => {
    const Shop = window.Shop, burger = document.querySelector('.nx-burger');
    if (!Shop || !burger || document.querySelector('.nx-cartbtn')) return;
    const { esc, fmt, load, cart, url } = Shop;
    const root = document.documentElement, onCartPage = document.body.dataset.page === 'cart';
    const TROLLEY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h2.2a1 1 0 0 1 1 .8L7.6 14a1.6 1.6 0 0 0 1.6 1.3h7.9a1.6 1.6 0 0 0 1.6-1.2L20.4 7.500H6.300"/><circle cx="9.700" cy="19.300" r="1.300"/><circle cx="16.700" cy="19.300" r="1.300"/></svg>';

    const btn = document.createElement(onCartPage ? 'a' : 'button');
    btn.className = 'nx-cartbtn';
    if (onCartPage) { btn.href = '#main'; btn.setAttribute('aria-current', 'page'); }
    else { btn.type = 'button'; btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false'); }
    btn.innerHTML = TROLLEY + '<b class="nx-cartbtn__n" hidden></b>';
    burger.before(btn);
    root.classList.add('nx-has-cart');          /* the count moves from the menu button to the cart button */

    const num = btn.querySelector('.nx-cartbtn__n');
    let last = cart.count();
    const count = () => {
      const n = cart.count();
      num.textContent = n > 99 ? '99+' : n; num.hidden = !n;
      btn.setAttribute('aria-label', `Shopping cart, ${n} ${n === 1 ? 'item' : 'items'}`);
      if (n > last) { btn.classList.remove('is-bump'); void btn.offsetWidth; btn.classList.add('is-bump'); }
      last = n;
    };
    count();
    if (onCartPage) { addEventListener('cart:change', count); addEventListener('storage', count); return; }

    /* ---------- the slide-in cart ---------- */
    const shade = document.createElement('div'); shade.className = 'nxc-shade';
    const box = document.createElement('aside');
    box.className = 'nxc'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'nxcTitle');
    box.setAttribute('data-lenis-prevent', '');
    box.inert = true;
    box.innerHTML = `
      <div class="nxc__top"><h2 id="nxcTitle" tabindex="-1">Your cart</h2><button type="button" class="nxc__x" aria-label="Close cart">${Shop.icons.close}</button></div>
      <div class="nxc__free" data-free-delivery></div>
      <ul class="nxc__list"></ul>
      <div class="nxc__empty" hidden>${TROLLEY}<p>Your cart is empty.</p><a class="btn" href="shop.html">See the shop</a></div>
      <div class="nxc__foot"><p class="nxc__sum"><span>Subtotal</span><b></b></p><p class="nxc__small"></p>
        <a class="btn btn--block" href="cart.html">Go to checkout</a><button type="button" class="nxc__more">Keep shopping</button></div>`;
    document.body.append(shade, box);
    const q = s => box.querySelector(s), list = q('.nxc__list');
    let data = null, open = false;
    const lines = () => cart.items().filter(i => data.bySlug[i.slug]);

    const draw = () => {
      if (!data) return;
      const items = lines(), sub = items.reduce((s, i) => s + data.bySlug[i.slug].price * i.qty, 0);
      list.hidden = !items.length; q('.nxc__empty').hidden = !!items.length; q('.nxc__foot').hidden = !items.length;
      list.innerHTML = items.map((i, n) => {
        const p = data.bySlug[i.slug], pic = ((p.colours || []).find(c => (i.opt || '').startsWith(c.name)) || p).image;
        const opt = /^\d+$/.test(i.opt || '') && p.options ? `${p.options.label} ${i.opt}` : i.opt;
        return `<li class="nxc__line"><a class="nxc__pic" href="${url(p)}" tabindex="-1" aria-hidden="true"><img src="${esc(pic)}" alt="" width="76" height="76" decoding="async"></a>
          <div class="nxc__info"><a href="${url(p)}">${esc(p.name)}</a>${opt ? `<span>${esc(opt.replace(/^./, c => c.toUpperCase()))}</span>` : ''}
            <div class="nxc__ctl"><span class="nxc__qty" role="group" aria-label="Quantity of ${esc(p.name)}"><button type="button" data-n="${n}" data-d="-1" aria-label="One less">−</button><output>${i.qty}</output><button type="button" data-n="${n}" data-d="1" aria-label="One more"${i.qty >= 20 ? ' disabled' : ''}>+</button></span>
            <button type="button" class="nxc__rm" data-n="${n}" data-d="all" aria-label="Remove ${esc(p.name)}">Remove</button></div></div>
          <b class="nxc__price">${fmt(p.price * i.qty)}</b></li>`;
      }).join('');
      q('.nxc__sum b').textContent = fmt(sub); q('.nxc__small').textContent = Shop.shipText(sub);
      if (window.NXFree) window.NXFree.render(sub);
    };
    list.addEventListener('click', e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      const items = lines(), it = items[+b.dataset.n]; if (!it) return;
      it.qty = b.dataset.d === 'all' ? 0 : Math.max(0, Math.min(20, it.qty + +b.dataset.d));
      const key = `[data-n="${b.dataset.n}"][data-d="${b.dataset.d}"]`;
      cart.set(items.filter(x => x.qty > 0));
      (list.querySelector(key + ':not([disabled])') || q('#nxcTitle')).focus({ preventScroll: true });   /* keep keyboard users in place */
    });

    const set = on => {
      if (on === open) return;
      open = on; box.inert = !on;
      box.classList.toggle('is-open', on); shade.classList.toggle('is-open', on);
      root.classList.toggle('nx-lock', on); root.classList.toggle('nxc-on', on);
      btn.setAttribute('aria-expanded', String(on));
      if (window.nxLenis) on ? window.nxLenis.stop() : window.nxLenis.start();
      if (on) q('#nxcTitle').focus({ preventScroll: true }); else btn.focus({ preventScroll: true });
    };
    const show = () => load().then(d => { data = d; draw(); set(true); }).catch(() => { location.href = 'cart.html'; });
    btn.addEventListener('click', show);
    shade.addEventListener('click', () => set(false));
    q('.nxc__x').addEventListener('click', () => set(false));
    q('.nxc__more').addEventListener('click', () => set(false));
    addEventListener('keydown', e => {
      if (!open) return;
      if (e.key === 'Escape') { set(false); return; }
      if (e.key !== 'Tab') return;
      const f = [...box.querySelectorAll('a[href]:not([tabindex="-1"]),button:not([disabled])')].filter(x => x.offsetParent);
      const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a.id === 'nxcTitle')) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
    addEventListener('pageshow', e => { if (e.persisted) { set(false); count(); } });

    /* any "Add to cart" on the site (cards, product page, bundle) opens the cart */
    const add = cart.add;
    cart.add = (...a) => { add(...a); show(); };
    const changed = () => { count(); draw(); };
    addEventListener('cart:change', changed); addEventListener('storage', changed);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
