import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
root.classList.add('js'); if (reduced) root.classList.add('calm');

// ---- smooth scroll, in step with the 3D canvas
let lenis; if (!reduced) { lenis = new Lenis({ lerp: 0.105, wheelMultiplier: 1, anchors: true }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }

// ---- header: colours follow the section underneath it
const head = document.querySelector('.head'), themed = [...document.querySelectorAll('[data-head]')];
let ly = scrollY; const onScroll = () => { let t = 'light', over = null; const y = 40; for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { t = s.dataset.head; over = s; } } head.dataset.on = t; if (over?.matches('.foot')) head.style.setProperty('--headbg', '#0a6433'); else head.style.removeProperty('--headbg'); const now = scrollY; head.classList.toggle('is-away', now > ly + 2 && now > 260 && !root.classList.contains('menu-open')); if (now < ly - 2) head.classList.remove('is-away'); head.classList.toggle('is-stuck', now > 30); ly = now; };
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const burger = document.querySelector('.burger'), menu = document.querySelector('.menu');
const setMenu = (o) => { root.classList.toggle('menu-open', o); burger.setAttribute('aria-expanded', o); menu.inert = !o; if (o) { lenis?.stop(); menu.querySelector('a')?.focus(); } else lenis?.start(); };
burger?.addEventListener('click', () => setMenu(!root.classList.contains('menu-open'))); addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('menu-open')) { setMenu(false); burger.focus(); } });

// ---- type under pressure: display lines narrow as they rise, the way depth squeezes
if (!reduced) {
  document.querySelectorAll('[data-press]').forEach((el) => { gsap.fromTo(el, { '--w': innerWidth <= 760 ? 112 : 150 }, { '--w': +(el.dataset.press || 82), ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 38%', scrub: 0.6 } }); });
  document.querySelectorAll('[data-rise]').forEach((el) => { const kids = el.dataset.rise === 'kids' ? [...el.children] : [el]; gsap.from(kids, { y: 34, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, clearProps: 'all', scrollTrigger: { trigger: el, start: 'top 86%', once: true } }); });
  document.querySelectorAll('[data-drift]').forEach((el) => { gsap.fromTo(el, { yPercent: -(+el.dataset.drift) }, { yPercent: +el.dataset.drift, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }); });
}

// ---- phone: each shrimp step holds still under the shrimp, then clears away before it would touch it
const steps = [...document.querySelectorAll('.step > *')];
if (steps.length) { const phone = matchMedia('(max-width: 760px)'); const f = () => { for (const el of steps) { let k = 1; if (phone.matches) { const rest = parseFloat(getComputedStyle(el).top) || 0, top = el.getBoundingClientRect().top; k = Math.min(1, Math.max(0, 1 - (rest - 4 - top) / (innerHeight * 0.07))); } if (k === el._k) continue; el._k = k; el.style.opacity = k < 1 ? k : ''; el.style.visibility = k ? '' : 'hidden'; } }; addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); f(); }

// ---- sideways range rail
const rail = document.querySelector('[data-rail]');
if (rail) { const track = rail.querySelector('[data-track]'), mm = gsap.matchMedia(); mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
  const dist = () => track.scrollWidth - innerWidth; const size = () => { rail.style.height = `${dist() + innerHeight}px`; }; size(); root.classList.add('rail-on'); ScrollTrigger.addEventListener('refreshInit', size);
  const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: rail, start: 'top top', end: () => `+=${dist()}`, scrub: 0.5, invalidateOnRefresh: true } });
  const packs = [...track.querySelectorAll('.stand img')]; const set = packs.map((p) => gsap.quickTo(p, 'rotationY', { duration: 0.7, ease: 'power3' })); const st = ScrollTrigger.create({ trigger: rail, start: 'top bottom', end: 'bottom top', onUpdate: (s) => { const v = gsap.utils.clamp(-34, 34, s.getVelocity() / -70); set.forEach((f) => f(v)); } }); const stop = () => set.forEach((f) => f(0)); ScrollTrigger.addEventListener('scrollEnd', stop);
  // keyboard users: bring a focused pack into view
  const foc = (e) => { const p = e.target.closest('.stand,.bay'); if (!p || !e.target.matches(':focus-visible')) return; const x = p.getBoundingClientRect().left - track.getBoundingClientRect().left - innerWidth * 0.3; const y = rail.getBoundingClientRect().top + scrollY + gsap.utils.clamp(0, dist(), x); lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y); }; track.addEventListener('focusin', foc);
  return () => { rail.style.height = ''; root.classList.remove('rail-on'); tw.kill(); st.kill(); track.removeEventListener('focusin', foc); ScrollTrigger.removeEventListener('refreshInit', size); ScrollTrigger.removeEventListener('scrollEnd', stop); gsap.set(track, { clearProps: 'all' }); };
}); }

// ---- depth gauge (home)
const gauge = document.querySelector('[data-gauge]');
if (gauge) { const pond = document.querySelector('[data-pond]'), line = document.querySelector('[data-waterline]'), floor = document.querySelector('[data-floor]'), out = gauge.querySelector('output'), disc = gauge.querySelector('.disc');
  const f = () => { const a = line.getBoundingClientRect().top, b = floor.getBoundingClientRect().top, m = innerHeight * 0.62, p = Math.min(1, Math.max(0, (m - a) / (b - a))), end = pond.getBoundingClientRect().bottom; out.textContent = `${(p * 1.5).toFixed(1)} m`; gauge.style.setProperty('--p', p); disc.style.rotate = `${p * 260}deg`; gauge.classList.toggle('is-on', a < innerHeight * 0.5 && end > innerHeight * 0.9); }; addEventListener('scroll', f, { passive: true }); f(); }

// ---- problem finder
document.querySelectorAll('[data-finder]').forEach((box) => { const tabs = [...box.querySelectorAll('[role=tab]')], pan = [...box.querySelectorAll('[role=tabpanel]')];
  const pick = (i, focus) => { tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; }); pan.forEach((p, k) => { p.hidden = k !== i; }); if (focus) tabs[i].focus(); if (!reduced) gsap.fromTo(pan[i].querySelectorAll('img'), { y: 40, rotationY: -50, autoAlpha: 0 }, { y: 0, rotationY: 0, autoAlpha: 1, duration: 0.7, ease: 'power3.out', stagger: 0.06, overwrite: true }); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => { pick(i); if (innerWidth <= 900) { const el = pan[i].parentElement; lenis ? lenis.scrollTo(el, { offset: -90 }) : el.scrollIntoView(); } }); t.addEventListener('keydown', (e) => { const n = tabs.length, k = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key]; if (k === undefined) return; e.preventDefault(); pick((k + n) % n, true); }); }); });

// ---- catalogue filter
const grid = document.querySelector('[data-grid]');
if (grid) { const cards = [...grid.querySelectorAll('[data-cat]')], chips = [...document.querySelectorAll('[data-filter]')], q = document.querySelector('[data-search]'), count = document.querySelector('[data-count]'), none = document.querySelector('[data-none]'); let cat = new URLSearchParams(location.search).get('range') || 'all'; if (!chips.some((c) => c.dataset.filter === cat)) cat = 'all';
  const run = () => { const s = q.value.trim().toLowerCase(); let n = 0; cards.forEach((c) => { const ok = (cat === 'all' || c.dataset.cat === cat) && (!s || c.dataset.text.includes(s)); c.hidden = !ok; if (ok) n++; }); chips.forEach((c) => c.setAttribute('aria-pressed', c.dataset.filter === cat)); count.textContent = `${n} ${n === 1 ? 'product' : 'products'}`; none.hidden = n > 0; ScrollTrigger.refresh(); };
  chips.forEach((c) => c.addEventListener('click', () => { cat = c.dataset.filter; run(); })); q.addEventListener('input', run); run(); }

// ---- enquiry form: writes an email, nothing is sent to a server
const form = document.querySelector('[data-enquiry]');
if (form) { const pre = new URLSearchParams(location.search).get('product'); if (pre && [...form.product.options].some((o) => o.value === pre)) form.product.value = pre; const note = form.querySelector('[data-note]');
  const text = () => { const d = new FormData(form); return [`Name: ${d.get('name')}`, `Phone: ${d.get('phone')}`, `Place: ${d.get('place') || '-'}`, `I am: ${d.get('role')}`, `Product: ${d.get('product') || '-'}`, '', d.get('message') || ''].join('\n'); };
  form.addEventListener('submit', (e) => { e.preventDefault(); let bad = null; form.querySelectorAll('[required]').forEach((f) => { const er = form.querySelector(`#${f.id}-e`), miss = !f.checkValidity(); f.setAttribute('aria-invalid', miss); er.hidden = !miss; if (miss && !bad) bad = f; }); if (bad) { bad.focus(); return; }
    location.href = `mailto:${form.dataset.to}?subject=${encodeURIComponent('Enquiry from the website')}&body=${encodeURIComponent(text())}`; note.hidden = false; });
  form.querySelector('[data-copy]').addEventListener('click', async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text()); b.textContent = 'Copied'; } catch { b.textContent = 'Copying is blocked in this browser'; } setTimeout(() => { b.textContent = 'Copy the message'; }, 2200); }); }

// ---- 3D, loaded after the page is readable
const canvas = document.querySelector('#stage');
if (canvas) { const go = async () => { try { const probe = document.createElement('canvas'); if (!probe.getContext('webgl2')) throw new Error('no webgl2'); if (canvas.dataset.kind === 'home') { const { startHome } = await import('./gl/home.js'); startHome(canvas, { reduced }); } else { const { Stage } = await import('./gl/stage.js'); const s = new Stage(canvas, { reduced }); s.scan(); s.start(); window.__stage = s; } } catch (err) { root.classList.add('no-gl'); console.info('3D is off, showing photos instead:', err.message); } }; 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 500 }) : setTimeout(go, 60); }
addEventListener('load', () => ScrollTrigger.refresh()); document.fonts?.ready.then(() => ScrollTrigger.refresh());
