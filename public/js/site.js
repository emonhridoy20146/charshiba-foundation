(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const lang = root.lang || 'en';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lenis = null;

  /* ---- header: solid after the first scroll, tucks away while reading down ---- */
  const head = $('[data-head]');
  let lastY = 0;
  const onScroll = () => {
    const y = scrollY;
    head.classList.toggle('is-solid', y > 30);
    head.classList.toggle('is-hidden', y > lastY && y > 500 && !root.classList.contains('menu-open'));
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = $('[data-burger]');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    if (lenis) open ? lenis.stop() : lenis.start();
  };
  matchMedia('(min-width: 68.01rem)').addEventListener('change', () => setMenu(false));
  burger?.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

  /* ---- small interactions ---- */
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); const was = b.textContent; b.textContent = b.dataset.done; setTimeout(() => (b.textContent = was), 1600); } catch {}
  }));

  const filters = $('[data-filters]');
  filters?.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', filters).forEach(x => x.classList.toggle('is-on', x === b));
    $$('.gphoto[data-p]').forEach(g => (g.hidden = b.dataset.f !== 'all' && g.dataset.p !== b.dataset.f));
    window.ScrollTrigger?.refresh();
  });

  const box = $('[data-lightbox]');
  if (box) {
    $$('[data-zoom]').forEach(f => f.addEventListener('click', () => {
      const im = $('img', f); if (!im) return;
      $('img', box).src = im.dataset.full || im.src; $('img', box).alt = im.alt; $('p', box).textContent = im.alt;
      box.showModal();
    }));
    box.addEventListener('click', e => (e.target === box || e.target.closest('[data-close]')) && box.close());
  }

  /* Donate form: one tap fills in a common taka amount */
  const chips = $('[data-amounts]');
  if (chips) {
    const { amount, currency } = chips.closest('form').elements;
    const mark = () => $$('button', chips).forEach(b => b.setAttribute('aria-pressed', currency.value === 'BDT' && amount.value === b.dataset.v));
    chips.hidden = false;
    chips.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; amount.value = b.dataset.v; currency.value = 'BDT'; mark(); });
    amount.addEventListener('input', mark); currency.addEventListener('change', mark); mark();
  }

  /* Phone: the donate bar shows between the first screen and the closing appeal, which has its own button */
  const dock = $('[data-dock]');
  if (dock) {
    const covered = new Set();
    const io = new IntersectionObserver(es => {
      es.forEach(e => (e.isIntersecting ? covered.add(e.target) : covered.delete(e.target)));
      dock.classList.toggle('is-on', !covered.size);
    });
    $$('[data-hero], .phead, .cta, .foot').forEach(el => io.observe(el));
  }

  /* ---- motion ---- */
  if (reduce || !window.gsap) { root.classList.remove('js'); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.11, anchors: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const fmt = new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-US', { maximumFractionDigits: 0 });

  const start = () => {
    /* Hero: the landscape assembles from its layers while the headline rises line by line */
    const hero = $('[data-hero]');
    $$('[data-split]').forEach(el => {
      const split = new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      gsap.set(el, { opacity: 1 });
      gsap.from(split.lines, { yPercent: 115, duration: 1.25, ease: 'expo.out', stagger: 0.09, delay: hero ? 0.25 : 0.1 });
    });
    if (hero) {
      const layers = $$('.scene__layer', hero);
      layers.forEach((layer, i) => {
        const d = parseFloat(layer.dataset.depth);
        gsap.from(layer.firstElementChild, { y: 60 + i * 46, duration: 2 + i * 0.12, ease: 'expo.out' });
        gsap.to(layer, { y: () => innerHeight * d, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
      });
      gsap.to('[data-hero-fade]', { opacity: 1, duration: 1.1, ease: 'power2.out', stagger: 0.12, delay: 0.95 });
      gsap.to('[data-hero-copy]', { y: () => innerHeight * 0.22, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '75% top', scrub: true } });
      gsap.to('.scene__boat', { x: '-=150', duration: 46, ease: 'sine.inOut', repeat: -1, yoyo: true });
      gsap.to('.scene__bob', { y: 2.5, rotation: 0.8, duration: 2.6, ease: 'sine.inOut', repeat: -1, yoyo: true, transformOrigin: '50% 100%' });
      gsap.to('.scene__birds', { x: 90, y: -24, duration: 30, ease: 'none', repeat: -1, yoyo: true });
    }

    /* Statement: words darken as you read down */
    $$('[data-words]').forEach(el => {
      const split = new SplitText(el, { type: 'words' });
      gsap.fromTo(split.words, { opacity: 0.16 }, { opacity: 1, ease: 'none', stagger: 0.06, scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 55%', scrub: true } });
    });

    /* Numbers count up once */
    $$('[data-count]').forEach(el => {
      const end = parseFloat(el.dataset.count), o = { v: 0 };
      el.textContent = fmt.format(0);
      gsap.to(o, { v: end, duration: 2, ease: 'power3.out', onUpdate: () => (el.textContent = fmt.format(o.v)), scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });

    /* Photographs drift inside their frames, and open like a shutter the first time */
    $$('[data-parallax]').forEach(el => {
      gsap.fromTo(el.firstElementChild, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('[data-reveal]').forEach(el => {
      gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } });
      gsap.fromTo(el.firstElementChild, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 86%', once: true } });
    });
    $$('[data-split-scroll]').forEach(el => {
      const split = new SplitText(el, { type: 'lines', mask: 'lines', linesClass: 'ln' });
      gsap.from(split.lines, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: el, start: 'top 80%', once: true } });
    });

    /* Ledger: the sheet slides up, then each line is ruled across */
    $$('[data-reveal-up]').forEach(el => gsap.from(el, { y: 70, rotation: 1.2, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));
    $$('.khata').forEach(k => gsap.from($$('[data-bar]', k), { scaleX: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: k, start: 'top 75%', once: true } }));

    /* Place names step in, one inside the other */
    $$('[data-ladder]').forEach(l => gsap.from(l.children, { x: -50, opacity: 0, duration: 0.9, ease: 'expo.out', stagger: 0.11, scrollTrigger: { trigger: l, start: 'top 78%', once: true } }));

    ScrollTrigger.refresh();
  };

  // Split text only once the real fonts are in, otherwise line breaks shift afterwards.
  (document.fonts?.ready || Promise.resolve()).then(start);
})();
