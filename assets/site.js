(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  document.documentElement.classList.add('js');
  $('#yr').textContent = new Date().getFullYear();

  // Header state + mobile menu
  const header = $('header'), burger = $('#burger'), icon = $('#bi');
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 12);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  const setMenu = open => {
    header.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    icon.setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16');
  };
  burger.addEventListener('click', () => setMenu(!header.classList.contains('open')));
  $$('.links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('open')) { setMenu(false); burger.focus(); } });
  addEventListener('resize', () => { if (innerWidth > 900) setMenu(false); });

  // Scroll reveal (falls back to visible if IntersectionObserver is unavailable)
  const rv = $$('.rv:not(.hero .rv)');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add('in'));

  // Active nav link
  const links = $$('.links a[href^="#"]:not(.btn)');
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(s => so.observe(s));
  }

  // Project filters
  const chips = $$('.fchip'), cards = $$('.pcard'), count = $('#fcount');
  const applyFilter = f => {
    let shown = 0;
    cards.forEach(c => { const on = f === 'all' || c.dataset.cat === f; c.hidden = !on; if (on) shown++; });
    chips.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
    count.textContent = shown + (shown === 1 ? ' project' : ' projects');
  };
  chips.forEach(b => b.addEventListener('click', () => applyFilter(b.dataset.f)));
  applyFilter('all');
})();
