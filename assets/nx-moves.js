/* NEXERA moves: five small interactions. Each has a name, so you can ask for it by name (skill: nexera-moves).
   magnetic button · card light · card tilt      mouse only, they do nothing on phones
   turn the dial                                 drag or swipe the big product picture to turn to the next product
   back to top                                   long pages only
   Nothing runs with reduced motion except back to top (it jumps) and turn the dial (no glide). */
(() => {
  'use strict';
  const start = () => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const go = y => window.nxLenis && !calm ? window.nxLenis.scrollTo(y, { duration: 1.1 }) : scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' });

    if (mouse && !calm) {
      /* magnetic button: the one main button of a scene leans up to 8 px towards the mouse */
      document.querySelectorAll('.cin .btn, [data-magnetic]').forEach(b => {
        b.classList.add('nxv-mag');
        b.addEventListener('pointermove', e => {
          const r = b.getBoundingClientRect(), f = v => Math.max(-8, Math.min(8, v));
          b.style.translate = `${f((e.clientX - r.left - r.width / 2) * .22)}px ${f((e.clientY - r.top - r.height / 2) * .3)}px`;
        });
        b.addEventListener('pointerleave', () => { b.style.translate = ''; });
      });
      /* card light + card tilt: one listener for every product card, also cards that are added later */
      let card = null;
      const leave = () => { if (card) { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); card = null; } };
      document.addEventListener('pointermove', e => {
        const c = e.target.closest ? e.target.closest('.nx-card') : null;
        if (c !== card) leave();
        if (!c) return;
        card = c;
        const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%');
        c.style.setProperty('--ry', ((x - .5) * 7).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((.5 - y) * 5).toFixed(2) + 'deg');
      }, { passive: true });
      document.documentElement.addEventListener('pointerleave', leave);
      document.documentElement.classList.add('nxv-mouse');
    }

    /* turn the dial: a sideways drag on a product chapter moves to the next or previous product.
       It only scrolls the page to that product, so the scroll film stays in charge. */
    document.querySelectorAll('[data-chapter]').forEach(sec => {
      const stage = sec.querySelector('[data-stage]'); if (!stage) return;
      let x0 = null, y0 = 0;
      stage.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) { x0 = e.clientX; y0 = e.clientY; stage.setPointerCapture(e.pointerId); } });
      stage.addEventListener('pointercancel', () => { x0 = null; });
      stage.addEventListener('pointerup', e => {
        if (x0 === null) return;
        const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
        if (Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        const n = stage.querySelectorAll('.shot').length, at = [...stage.querySelectorAll('.shot')].findIndex(i => i.classList.contains('is-on'));
        const to = at + (dx < 0 ? 1 : -1); if (n < 2 || at < 0 || to < 0 || to >= n) return;
        const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0;
        const span = sec.offsetHeight - (innerHeight - nav); if (span < 40) return;
        go(sec.getBoundingClientRect().top + scrollY - nav + span * (to + .5) / n);
      });
      stage.addEventListener('dragstart', e => e.preventDefault());
      stage.classList.add('nxv-turn');
    });

    /* back to top */
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'nxv-top'; b.setAttribute('aria-label', 'Back to top'); b.inert = true;
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
    document.body.append(b);
    let on = false, last = scrollY;
    addEventListener('scroll', () => {                         /* shows only when you scroll up, so it never sits on the text you are reading */
      const up = scrollY < last - 2, down = scrollY > last + 2; last = scrollY;
      const want = scrollY > innerHeight * 2.5 && (up || (on && !down));
      if (want !== on) { on = want; b.classList.toggle('is-on', on); b.inert = !on; }
    }, { passive: true });
    b.addEventListener('click', () => { go(0); document.querySelector('.brand, a, button')?.focus({ preventScroll: true }); });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
