/* =========================================================
   Shared code for every page: header, footer, cart, product data.
   Settings come from config.js (window.STORE). Products from products.json.
   ========================================================= */
(function () {
  'use strict';
  const S = window.STORE || { name: 'NEXERA', whatsapp: '', shopify: {} };
  const $ = (q, el = document) => el.querySelector(q);
  const $$ = (q, el = document) => [...el.querySelectorAll(q)];
  /* card markup and small helpers live in assets/card.js (shared with tools/build-cards.js) */
  const { esc, fmt, url, srcAttrs, card, fill } = window.ShopCard;

  /* ---------- product data ---------- */
  /* What is for sale, and at what price, comes live from Shopify, because Shopify is what the shopper pays.
     The owner switches products on and off and sets prices there (dashboard: see NOTES.md). A product Shopify
     does not list is off: it disappears from every page. Texts and photos stay in products.json, which also
     holds the last known price and "off", used only when Shopify can't be reached. */
  /* The owner's dashboard also saves two things in Shopify, read here in a second request (so a problem there can never
     touch the prices): "layout", which product shows in which place, and "site", per product: changed texts, or a whole
     product that was added from the dashboard and is not in products.json. See NOTES.md, "Dashboard". */
  const LIVE = 'nx-live2', DAY = 864e5;
  const remember = m => { try { localStorage.setItem(LIVE, JSON.stringify({ t: Date.now(), m })); } catch (e) { /* storage blocked */ } return m; };
  const known = maxAge => {
    try { const k = JSON.parse(localStorage.getItem(LIVE)); return k && k.m && Date.now() - k.t < maxAge ? k.m : null; } catch (e) { return null; }
  };
  async function ask(query) {
    const sh = S.shopify, ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
    try {
      const r = await fetch(`https://${sh.domain}/api/${sh.apiVersion || '2025-10'}/graphql.json`, {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': sh.storefrontToken },
        body: JSON.stringify({ query })
      });
      return (await r.json()).data;
    } finally { clearTimeout(t); }
  }
  const json = x => { try { const v = JSON.parse(x.value); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } };
  /* { shop: { handle: [price, can be bought] }, layout, site: { handle: {...} } } */
  async function askShopify() {
    const [a, b] = await Promise.all([
      ask('{products(first:250){nodes{handle availableForSale priceRange{maxVariantPrice{amount}}}}}'),
      ask('{shop{metafield(namespace:"nexera",key:"layout"){value}} products(first:250){nodes{handle metafield(namespace:"nexera",key:"site"){value}}}}')
        .catch(e => { console.warn('Layout not available, using the standard one:', e.message); return null; })
    ]);
    const list = a.products.nodes;
    if (!list.length) throw new Error('Shopify sent an empty list');
    const was = known(DAY), m = { shop: Object.fromEntries(list.map(x => [x.handle, [+x.priceRange.maxVariantPrice.amount, x.availableForSale]])) };
    m.layout = b && b.shop ? json(b.shop.metafield) : was && was.layout;
    m.site = b && b.products ? Object.fromEntries(b.products.nodes.map(x => [x.handle, json(x.metafield)]).filter(x => x[1])) : (was && was.site) || {};
    return remember(m);
  }
  /* Never holds a page up for long. Moving between our own pages uses the list from a moment ago and refreshes it
     behind the scenes. A new visit or a refresh waits for Shopify, at most 2.5 seconds, then uses the last known list. */
  function live() {
    if (!S.shopify || !S.shopify.domain || !S.shopify.storefrontToken) return Promise.resolve(null);
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    const inside = document.referrer.startsWith(location.origin + '/') && !(nav && nav.type === 'reload');
    const ask = askShopify().catch(e => { console.warn('Live prices not available, using the last known ones:', e.message); return known(DAY); });
    const recent = inside && known(6e5);
    return recent ? Promise.resolve(recent) : Promise.race([ask, new Promise(ok => setTimeout(() => ok(known(DAY)), 2500))]);
  }
  const own = u => typeof u === 'string' && (/^images\//.test(u) || /^https:\/\/cdn\.shopify\.com\//.test(u));   /* only our own pictures */
  function merge(text, live) {
    const d = JSON.parse(text), all = d.products, site = (live && live.site) || {};
    let m = live && live.shop;
    d.layout = (live && live.layout) || {};
    /* texts changed in the dashboard, then the products added there */
    for (const p of all) {
      const x = site[p.shopify && p.shopify.handle]; if (!x || x.added) continue;
      for (const k of ['name', 'description', 'features']) if (x[k] && x[k].length) p[k] = x[k];
      if (x.film) { p.film = { ...p.film, ...x.film }; p.edited = true; }
    }
    for (const h in site) {
      const x = site[h];
      if (!x.added || !m || !m[h] || !own(x.image) || !x.shopify || all.some(p => p.slug === h || (p.shopify && p.shopify.handle === h))) continue;
      if (!d.categories.some(c => c.id === x.category)) continue;
      all.push({ ...x, slug: h, cut: x.cut && own(x.cut.image) ? x.cut : null, colours: (x.colours || []).some(c => own(c.image)) ? x.colours.filter(c => own(c.image)) : undefined, inStock: true });
    }
    const state = p => {
      const h = p.shopify && p.shopify.handle;
      if (m && h) return m[h] || null;
      return p.off ? null : [p.price, true];
    };
    if (!all.some(state)) m = null;                    /* nothing matches: something is wrong at Shopify, so keep the shop open */
    const order = Array.isArray(d.layout.order) ? d.layout.order : [], at = p => { const i = order.indexOf(p.slug); return i < 0 ? 999 : i; };
    if (order.length) all.sort((a, b) => at(a) - at(b));      /* same place = same order as before (sort is stable) */
    d.off = {};
    d.products = all.filter(p => {
      const s = state(p); delete p.off;
      if (!s) { d.off[p.slug] = p.name; return false; }
      p.price = s[0]; p.inStock = p.inStock && s[1];
      return true;
    });
    d.bySlug = Object.fromEntries(d.products.map(p => [p.slug, p]));
    d.cat = Object.fromEntries(d.categories.map(c => [c.id, c]));
    return d;
  }
  let dataP = null, textP = null;
  function load() {
    if (!dataP) {
      textP = fetch('products.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('products.json ' + r.status); return r.text(); });
      dataP = Promise.all([textP, live()]).then(([t, m]) => merge(t, m));
    }
    return dataP;
  }
  /* ask Shopify again, just before checkout. If it does not answer in 4 seconds, the data we have stays. */
  const fresh = () => Promise.race([askShopify(), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))])
    .then(m => textP.then(t => { dataP = Promise.resolve(merge(t, m)); return dataP; })).catch(() => load());

  /* ---------- cart (kept on this device) ---------- */
  const KEY = 'cart', OLD = 'store-cart-v1';
  try {
    if (!localStorage.getItem(KEY) && localStorage.getItem(OLD)) localStorage.setItem(KEY, localStorage.getItem(OLD));
    localStorage.removeItem(OLD);
  } catch (e) { /* storage blocked */ }
  const cart = {
    get() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } },
    set(items) {
      try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* private mode: cart lives for this page only */ }
      memory = items; badge();
      window.dispatchEvent(new CustomEvent('cart:change'));   /* ui/nexera-ui.js updates the menu count on this */
    },
    items() { const i = cart.get(); return i.length || !memory ? i : memory; },
    add(slug, opt = '', qty = 1, bundle = '') {
      const items = cart.items();
      const hit = items.find(i => i.slug === slug && (i.opt || '') === opt && (i.bundle || '') === bundle);
      if (hit) hit.qty = Math.min(20, hit.qty + qty); else items.push({ slug, opt, qty, bundle });
      cart.set(items);
    },
    count() { return cart.items().reduce((n, i) => n + i.qty, 0); }
  };
  let memory = null;

  /* cart count on the three-line menu button */
  function badge() {
    const n = cart.count();
    $$('.nx-burger .nx-count').forEach(b => { b.textContent = n > 0 ? n : ''; });
  }

  /* ---------- WhatsApp ---------- */
  const waNumber = () => (S.whatsapp || '').replace(/\D/g, '');
  const waReady = () => /^\d{9,15}$/.test(waNumber()) && !/X/i.test(S.whatsapp || '');
  /* Until the real number is in config.js, links open WhatsApp's "choose a chat" screen */
  const waLink = text => (waReady() ? `https://wa.me/${waNumber()}` : 'https://wa.me/') + (text ? `?text=${encodeURIComponent(text)}` : '');

  /* ---------- small UI bits ---------- */
  const icons = {
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>'
  };

  /* the signature: a watch-bezel ring of 60 ticks, used only behind the home chapter stage photos */
  function bezel(hot = 0) {
    let t = '';
    for (let i = 0; i < 60; i++) {
      const long = i % 5 === 0, a = i * 6;
      t += `<line x1="100" y1="${long ? 6 : 9}" x2="100" y2="${long ? 16 : 14}" transform="rotate(${a} 100 100)"${i === hot ? ' class="hot" stroke="currentColor" stroke-width="2"' : ''}/>`;
    }
    return `<svg class="bezel" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><g stroke="currentColor" stroke-width="1" stroke-linecap="round">${t}</g><circle cx="100" cy="100" r="98" fill="none" stroke="currentColor" stroke-width=".6"/></svg>`;
  }

  /* a photo that has not been uploaded yet: hide the broken image, leave the empty plate */
  document.addEventListener('error', e => {
    const t = e.target;
    if (t && t.tagName === 'IMG' && t.classList.contains('shot')) t.hidden = true;
  }, true);

  let toastT;
  function toast(msg, linkText, href) {
    let el = $('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
    el.innerHTML = esc(msg) + (linkText ? ` <a href="${esc(href)}">${esc(linkText)}</a>` : '');
    el.classList.add('is-on'); clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('is-on'), 3200);
  }

  /* ---------- header and footer ---------- */
  /* header: the NEXERA logo, top left. Navigation is the three-line menu (ui/menu-snippet.html) in each page. */
  function header() {
    const el = $('#site-header'); if (!el) return;
    el.className = 'nx-head';
    el.innerHTML = `<a class="brand" href="index.html"><img src="assets/mark.svg" alt="" width="28" height="28" decoding="async"><span data-store>${esc(S.name)}</span></a>`;
    badge();
  }

  function footer() {
    const el = $('#site-footer'); if (!el) return;
    el.className = 'footer';
    el.innerHTML = `<div class="wrap">
      <p class="nx-wordmark" aria-hidden="true">${esc(S.name)}</p>
      <div class="footer__grid">
        <div class="footer__brand">
          <a class="brand" href="index.html"><img src="assets/mark.svg" alt="" width="28" height="28" decoding="async"><span data-store>${esc(S.name)}</span></a>
          <p>Fitness watches and bands, delivered in South Africa.</p>
        </div>
        <div><h2>Shop</h2><ul>
          <li><a href="shop.html?c=watches">Watches</a></li><li><a href="shop.html?c=rings">Smart rings</a></li>
          <li><a href="shop.html?c=cases">Watch cases</a></li><li><a href="index.html#bundle">Build a bundle</a></li></ul></div>
        <div><h2>Help</h2><ul>
          <li><a href="help/">Help centre</a></li><li><a href="help/#delivery">Delivery</a></li><li><a href="help/#returns">Returns and refunds</a></li>
          <li><a href="help/#warranty">Warranty</a></li><li data-product="colmi-r10 colmi-r12"><a href="help/#ring-size">Ring size</a></li><li><a href="help/#contact">Contact</a></li>
          <li><a href="help/#privacy">Privacy</a></li><li><a href="help/#terms">Terms and legal</a></li></ul></div>
        <div><h2>Talk to us</h2><ul>
          <li><a href="${waLink('Hi ' + S.name + ', I have a question.')}" target="_blank" rel="noopener">WhatsApp</a></li>
          ${S.email ? `<li><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></li>` : ''}</ul></div>
      </div>
      <div class="footer__fine">
        <p>Watches and bands sold here are for fitness and general wellness. They are not medical devices and do not diagnose or treat any condition.</p>
        <p>Product photos from Xiaomi, Haylou, Amazfit and our suppliers.</p>
        <p>Xiaomi, Redmi, Haylou and Amazfit are trademarks of their owners. <span data-store>${esc(S.name)}</span> is an independent shop and is not linked to these brands.</p>
        <p>Prices in rand, including VAT where it applies. Your cart stays on this device until you check out. Checkout and payment happen on Shopify.</p>
        <p>&copy; ${new Date().getFullYear()} <span data-store>${esc(S.name)}</span></p>
      </div>
    </div>`;
  }

  function names() {
    $$('[data-store]').forEach(e => { e.textContent = S.name; });
    /* settings text from config.js; [BRACKETED] values are owner placeholders and get a highlight */
    $$('[data-cfg]').forEach(e => {
      const v = S[e.dataset.cfg];
      if (v == null || v === '') return;
      e.textContent = v; e.classList.toggle('ph', /^\[.*\]$/.test(String(v)));
    });
    /* WhatsApp links: <a data-wa="message"> */
    $$('[data-wa]').forEach(a => {
      a.href = waLink(a.dataset.wa.replace(/^Hi,/, `Hi ${S.name},`));
      if (!a.querySelector('svg')) a.insertAdjacentHTML('afterbegin', icons.wa);
    });
    const t = document.body.dataset.title;
    document.title = t ? `${t} · ${S.name}` : `${S.name} · Fitness watches in South Africa`;
  }

  /* any "Add to cart" button with data-add="slug" */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    e.preventDefault();
    load().then(d => {
      const p = d.bySlug[b.dataset.add]; if (!p || !p.inStock) return;
      cart.add(p.slug, b.dataset.opt || '');
      toast(`${p.name} added`, 'View cart', 'cart.html');
    });
  });

  /* a cart that still holds a product we no longer sell: take it out and say so. Returns the names. */
  function prune(d, quiet) {
    const it = cart.get(), keep = it.filter(i => d.bySlug[i.slug]);
    if (keep.length === it.length) return [];
    const gone = [...new Set(it.map(i => d.off[i.slug]).filter(Boolean))];
    cart.set(keep);
    if (gone.length && !quiet) toast(`We no longer sell the ${gone.join(' or the ')}, so we took it out of your cart.`);
    return gone;
  }
  /* menus, links and texts follow what is for sale.
     data-product="slug slug" hides an element once none of those products is for sale */
  function follow(d) {
    const prices = c => d.products.filter(p => p.category === c && !p.addon).map(p => p.price);
    $$('[data-product]').forEach(el => { el.hidden = !el.dataset.product.trim().split(/\s+/).some(s => d.bySlug[s]); });
    $$('[data-from-label]').forEach(el => { const ps = prices(el.dataset.fromLabel); if (ps.length) el.textContent = `from ${fmt(Math.min(...ps))}`; });
    for (const c of Object.keys(d.cat)) {
      const none = !prices(c).length;
      $$(`a[href$="shop.html?c=${c}"], a[href="#${c}"], [data-filters] [data-c="${c}"]`).forEach(el => { el.hidden = none; });
    }
    const one = Object.keys(d.cat).filter(c => prices(c).length).length < 2;       /* only one kind of product: nothing to choose between */
    $$('.bento-wrap, [data-filters]').forEach(el => { el.hidden = one; });
    $$('a[href$="#bundle"], #bundle').forEach(el => { el.hidden = !(prices('watches').length && prices('cases').length); });
  }
  /* one delivery sentence for the product page, the cart and the slide-in cart (amounts: config.js and free-delivery.js) */
  const freeFrom = () => (window.NXFree ? window.NXFree.THRESHOLD : Infinity);
  const shipText = total => `Delivery takes ${S.deliveryTime}. ` + (total >= freeFrom() ? 'It is free on this order.'
    : `It costs ${S.feeLocker} to a locker or ${S.feeDoor} to your door, and is free on orders over ${fmt(freeFrom())}.`);

  function start() {
    try { header(); } catch (e) { console.error(e); }
    try { footer(); } catch (e) { console.error(e); }
    try { names(); } catch (e) { console.error(e); }
    load().then(d => { prune(d); follow(d); }).catch(() => {});
    document.documentElement.classList.add('ready');
  }
  window.addEventListener('storage', badge);

  window.Shop = { S, $, $$, esc, fmt, load, fresh, prune, freeFrom, shipText, cart, card, fill, bezel, url, srcAttrs, toast, icons, waLink, waReady, badge };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
