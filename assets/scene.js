// One cloud of glowing particles that starts as a brain. As the page scrolls
// the particles fly apart and settle into a new shape for each section and
// each project, while the shape sits beside the text it belongs to.
import * as THREE from './vendor/three-0.170.0.module.min.js';

const BG = 0x0d1117;
const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = v => { v = clamp01(v); return v * v * (3 - 2 * v); };

// Small repeatable random source, so a scene looks the same on every visit.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A soft round texture drawn on a canvas, used for dots, rings and glows.
function roundTexture(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (kind === 'ring') {
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
  } else if (kind === 'dot') {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  } else {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// build(ctx) sets the scene up and returns draw(t, dt), called once per frame.
// view.heroP goes 0 to 1 over the first screen of scrolling, view.docP over the whole page.
function run(build, { start = 3 } = {}) {
  const canvas = document.getElementById('scene');
  const toggle = document.getElementById('scene-toggle');
  if (!canvas || !toggle) return;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  } catch {
    return; // no WebGL: the page keeps its plain background
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  const view = { w: 1, h: 1, wide: true, heroP: 0, docP: 0, px: 0, py: 0 };
  const pointer = { x: 0, y: 0 };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.x = e.clientX / innerWidth - 0.5;
    pointer.y = e.clientY / innerHeight - 0.5;
  }, { passive: true });

  function measure() {
    view.w = canvas.clientWidth; view.h = canvas.clientHeight; view.wide = view.w > 900;
    renderer.setSize(view.w, view.h, false);
    camera.aspect = view.w / view.h;
  }
  measure();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const draw = build({ scene, camera, renderer, view, canvas, tour: !reduced.matches });

  let playing = !reduced.matches, last = 0, clock = start, raf = 0;
  function frame(now) {
    raf = 0;
    const dt = playing ? Math.min(0.05, (now - last) / 1000 || 0) : 0;
    last = now;
    clock += dt;
    view.heroP = clamp01(scrollY / Math.max(1, innerHeight));
    view.docP = clamp01(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    view.px += (pointer.x - view.px) * 0.04;
    view.py += (pointer.y - view.py) * 0.04;
    draw(clock, dt);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (playing && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function setPlaying(on) {
    playing = on;
    toggle.setAttribute('aria-pressed', String(!on));
    toggle.textContent = on ? 'Pause animation' : 'Play animation';
    kick();
  }
  toggle.addEventListener('click', () => setPlaying(!playing));
  toggle.hidden = false;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  addEventListener('resize', () => { measure(); kick(); });
  addEventListener('scroll', () => { if (!playing) kick(); }, { passive: true });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); document.documentElement.classList.remove('has-scene'); });
  setPlaying(playing);
  document.documentElement.classList.add('has-scene');
  setTimeout(() => { canvas.style.transition = 'opacity .25s linear'; }, 1500);
}

// ---------------------------------------------------------------------------
// Shapes. Each function returns one random point [x, y, z] of its shape,
// inside a box about five units across.

const TAU = Math.PI * 2;
function onSphere(r, R, cx = 0, cy = 0, cz = 0) {
  const u = r() * 2 - 1, th = r() * TAU, q = Math.sqrt(1 - u * u);
  return [cx + R * q * Math.cos(th), cy + R * u, cz + R * q * Math.sin(th)];
}
// A point near the line from a to b, so strokes look like soft tubes.
function onStroke(r, a, b, thick) {
  const f = r(), j = () => (r() + r() - 1) * thick;
  return [a[0] + (b[0] - a[0]) * f + j(), a[1] + (b[1] - a[1]) * f + j(), (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * f + j()];
}
function onBox(r, cx, cy, cz, w, h, d) { // surface of a box
  const p = [(r() - 0.5) * w, (r() - 0.5) * h, (r() - 0.5) * d], size = [w, h, d], k = Math.floor(r() * 3);
  p[k] = (r() < 0.5 ? -0.5 : 0.5) * size[k];
  return [cx + p[0], cy + p[1], cz + p[2]];
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

const SHAPES = {
  brain(r) {
    const k = r(), u = r() * 2 - 1, th = r() * TAU, q = Math.sqrt(1 - u * u);
    let p;
    if (k < 0.86) { // the two halves of the cerebrum, with folds
      const s = r() < 0.5 ? -1 : 1, dx = Math.abs(q * Math.cos(th)), dy = u, dz = q * Math.sin(th);
      const fold = 1 + 0.045 * Math.sin(11 * dy + 4 * Math.sin(5 * dz) + s) + 0.03 * Math.sin(9 * dz + 12 * dx);
      const shell = (0.93 + 0.07 * r()) * fold;
      let y = dy * 1.18 * shell;
      if (y < -0.62) y = -0.62 + (y + 0.62) * 0.25; // flat underside
      p = [s * (0.07 + dx * 1.12 * shell * (1 - 0.1 * dz)), y, dz * 1.72 * shell];
    } else if (k < 0.96) { // cerebellum, low at the back
      p = [q * Math.cos(th) * 0.78, -0.98 + u * 0.42 + 0.02 * Math.sin(q * Math.cos(th) * 30), -1.2 + q * Math.sin(th) * 0.52];
    } else { // brain stem
      const h = r();
      p = [Math.cos(th) * 0.2, -0.9 - h, -0.55 + Math.sin(th) * 0.2 - h * 0.15];
    }
    // Turned a quarter so the side view, the one people recognise, faces the reader.
    return [p[2] * 1.75, p[1] * 1.75 + 0.3, -p[0] * 1.75];
  },
  person(r) { // About: head and shoulders
    if (r() < 0.36) return onSphere(r, 0.95, 0, 1.25, 0);
    const th = r() * TAU, ph = Math.acos(r());
    return [2.2 * Math.sin(ph) * Math.cos(th), -2.1 + 2.0 * Math.cos(ph), 1.0 * Math.sin(ph) * Math.sin(th)];
  },
  growth(r) { // Experience: rising bars and an arrow
    if (r() < 0.74) {
      const i = Math.floor(r() * 4), h = [1.0, 1.7, 2.5, 3.4][i];
      return onBox(r, -1.8 + i * 1.2, -2.0 + h / 2, 0, 0.78, h, 0.78);
    }
    const tip = [2.3, 2.5, 0];
    return pick(r, [() => onStroke(r, [-2.4, -0.5, 0], tip, 0.07), () => onStroke(r, tip, [1.5, 2.35, 0], 0.07), () => onStroke(r, tip, [2.15, 1.7, 0], 0.07)])();
  },
  cube(r) { // Projects: a block being built
    const h = 1.55, e = () => (r() < 0.5 ? -h : h);
    if (r() < 0.55) { const p = [e(), e(), e()]; p[Math.floor(r() * 3)] = (r() * 2 - 1) * h; return p.map(v => v + (r() - 0.5) * 0.06); }
    return onBox(r, 0, 0, 0, 2 * h, 2 * h, 2 * h);
  },
  cluster(r) { // raftkv: three machines that agree, one of them the leader
    const at = [[0, 1.7, 0], [-1.75, -1.2, 0], [1.75, -1.2, 0]], k = r();
    if (k < 0.3) return onSphere(r, 0.9, ...at[0]);
    if (k < 0.52) return onSphere(r, 0.62, ...at[1]);
    if (k < 0.74) return onSphere(r, 0.62, ...at[2]);
    const i = Math.floor(r() * 3);
    return onStroke(r, at[i], at[(i + 1) % 3], 0.05);
  },
  database(r) { // chronodb: a stack of disks
    const th = r() * TAU, R = 1.7, k = r();
    if (k < 0.42) return [R * Math.cos(th), pick(r, [-1.9, -0.63, 0.63, 1.9]) + (r() - 0.5) * 0.08, R * 0.55 * Math.sin(th)];
    if (k < 0.8) return [R * Math.cos(th), (r() * 2 - 1) * 1.9, R * 0.55 * Math.sin(th)];
    const rr = R * Math.sqrt(r());
    return [rr * Math.cos(th), 1.9, rr * 0.55 * Math.sin(th)];
  },
  neighbours(r) { // annlite: groups of points, and a ring around the nearest ones
    const at = [[-1.6, 1.3, 0.3], [1.5, 1.5, -0.4], [0.1, -0.2, 0], [-1.7, -1.5, -0.3], [1.8, -1.2, 0.4]];
    if (r() < 0.2) { const th = r() * TAU; return [0.1 + 1.15 * Math.cos(th), -0.2 + 1.15 * Math.sin(th), (r() - 0.5) * 0.08]; }
    const c = pick(r, at), g = () => (r() + r() + r() - 1.5) * 0.52;
    return [c[0] + g(), c[1] + g(), c[2] + g()];
  },
  search(r) { // findex: a magnifying glass
    const k = r(), th = r() * TAU, cx = -0.45, cy = 0.5, R = 1.55;
    if (k < 0.52) { const j = (r() + r() - 1) * 0.1; return [cx + (R + j) * Math.cos(th), cy + (R + j) * Math.sin(th), (r() + r() - 1) * 0.1]; }
    if (k < 0.7) { const rr = R * Math.sqrt(r()); return [cx + rr * Math.cos(th), cy + rr * Math.sin(th), (r() - 0.5) * 0.05]; }
    return onStroke(r, [cx + R * 0.72, cy - R * 0.72, 0], [2.3, -2.35, 0], 0.14);
  },
  curves(r) { // evalstats: two overlapping bell curves, is the gap real?
    const bell = (x, m) => -1.9 + 3.7 * Math.exp(-((x - m) ** 2) / 0.9), x = (r() * 2 - 1) * 2.7, m = r() < 0.5 ? -0.65 : 0.65, k = r();
    if (k < 0.16) return [x, -1.9 + (r() - 0.5) * 0.06, (r() - 0.5) * 0.3];
    if (k < 0.72) return [x, bell(x, m) + (r() + r() - 1) * 0.06, (r() - 0.5) * 0.3 + (m < 0 ? -0.3 : 0.3)];
    return [x, -1.9 + r() * (bell(x, m) + 1.9), m < 0 ? -0.3 : 0.3];
  },
  code(r) { // Skills: the brackets of code
    const s = [[[-1.25, 1.25], [-2.5, 0]], [[-2.5, 0], [-1.25, -1.25]], [[0.5, 1.7], [-0.5, -1.7]], [[1.25, 1.25], [2.5, 0]], [[2.5, 0], [1.25, -1.25]]];
    const [a, b] = pick(r, s), p = onStroke(r, a, b, 0.1);
    p[2] = (r() - 0.5) * 0.5;
    return p;
  },
  mail(r) { // Contact: an envelope
    const w = 2.5, h = 1.65, k = r(), z = (r() - 0.5) * 0.14;
    if (k < 0.5) { const e = pick(r, [[[-w, h], [w, h]], [[w, h], [w, -h]], [[w, -h], [-w, -h]], [[-w, -h], [-w, h]]]); const p = onStroke(r, e[0], e[1], 0.05); p[2] = z; return p; }
    if (k < 0.8) { const p = r() < 0.5 ? onStroke(r, [-w, h], [0, -0.15], 0.05) : onStroke(r, [w, h], [0, -0.15], 0.05); p[2] = z; return p; }
    return [(r() * 2 - 1) * w, (r() * 2 - 1) * h, z];
  },
};

// Which shape belongs to which part of the page.
const CHAPTERS = [['about', 'person'], ['experience', 'growth'], ['projects', 'cube'], ['skills', 'code'], ['contact', 'mail']];
const PROJECT_SHAPES = { raftkv: 'cluster', chronodb: 'database', annlite: 'neighbours', findex: 'search', evalstats: 'curves' };

run(({ scene, camera, view, canvas, tour }) => {
  const rand = seeded(7);
  const COUNT = view.wide ? 9000 : 5200;
  const box = document.getElementById('thoughts'), hint = document.getElementById('scroll-hint');
  const roles = document.querySelector('.roles');
  const secs = CHAPTERS.map(c => document.getElementById(c[0]));
  if (secs.some(el => !el)) return () => {};
  if (tour) document.documentElement.classList.add('tour');

  // ---- Stops: places on the page where one shape is fully formed
  const stops = [{ shape: 'brain', y: () => innerHeight * 0.5, side: 1, hero: true }];
  const titles = [];
  CHAPTERS.forEach(([id, shape], i) => {
    const el = secs[i];
    // The shape forms in the empty screen before its section (see site.css), next to the section's name.
    stops.push({ shape, y: () => el.getBoundingClientRect().top + scrollY - innerHeight * 0.5, side: -1, title: i });
    const t = document.createElement('div'), h = el.querySelector('h2');
    t.className = 'chapter';
    const n = document.createElement('span'), b = document.createElement('strong');
    n.textContent = `0${i + 1} / ${el.querySelector('.eyebrow')?.textContent || id}`;
    b.textContent = h ? h.textContent : id;
    t.append(n, b);
    box.append(t);
    titles.push(t);
    if (id === 'projects') {
      el.querySelectorAll('.pcard').forEach(card => {
        const name = card.querySelector('h3')?.textContent.trim();
        if (PROJECT_SHAPES[name]) stops.push({ shape: PROJECT_SHAPES[name], y: () => { const r = card.getBoundingClientRect(); return r.top + scrollY + r.height / 2; }, side: -1, card: true });
      });
    }
  });

  // ---- Every shape is the same particles in different places
  const names = [...new Set(stops.map(s => s.shape))], targets = {};
  names.forEach(n => {
    const a = new Float32Array(COUNT * 3), r = seeded(101 + n.length * 7 + n.charCodeAt(0));
    for (let i = 0; i < COUNT; i++) a.set(SHAPES[n](r), i * 3);
    targets[n] = a;
  });
  const pos = new Float32Array(COUNT * 3), swirl = new Float32Array(COUNT * 3), lag = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) { swirl.set(onSphere(rand, 0.6 + rand() * 1.6), i * 3); lag[i] = rand(); }
  pos.set(targets.brain);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tint = new Float32Array(COUNT * 3), base = new THREE.Color(0xb4bcff), pale = new THREE.Color(0xffffff), mix = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const r = rand();
    mix.copy(base).lerp(pale, r > 0.7 ? 0.85 : 0.1).multiplyScalar(r < 0.25 ? 0.5 : 1);
    tint.set([mix.r, mix.g, mix.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const cloudMat = new THREE.PointsMaterial({ vertexColors: true, size: 0.085, map: roundTexture('glow'), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const cloud = new THREE.Points(geo, cloudMat);
  cloud.frustumCulled = false;
  const group = new THREE.Group();
  group.add(cloud);
  scene.add(group);
  // The soft light the shape sits in.
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: roundTexture('glow'), color: 0x5b54d6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(11);
  halo.position.z = -1.5;
  scene.add(halo);

  let ys = [], measured = '', drawn = -1, sideNow = 1, tick = 0;

  return t => {
    const vh = Math.max(1, innerHeight), c = scrollY + vh * 0.5;
    // Positions on the page only change when the layout does, so they are measured now and then.
    const key = `${view.w}x${view.h}x${document.documentElement.scrollHeight}`;
    if (key !== measured || tick++ % 30 === 0) { measured = key; ys = stops.map(s => s.y()); }

    // f is "which stop, and how far towards the next": 2.0 is stop 2 exactly, 2.5 is halfway to stop 3.
    let f = 0;
    if (tour) {
      for (let i = 0; i < stops.length - 1; i++) {
        if (c < ys[i]) break;
        const from = Math.max(ys[i], ys[i + 1] - vh * 0.85), to = ys[i + 1] - vh * 0.12;
        f = i + smooth((c - from) / Math.max(1, to - from));
      }
    }
    const i0 = Math.min(stops.length - 1, Math.floor(f)), i1 = Math.min(stops.length - 1, i0 + 1), m = f - i0;

    if (f !== drawn) { // move every particle: out into a loose swirl, then in to its new place
      drawn = f;
      const a = targets[stops[i0].shape], b = targets[stops[i1].shape], puff = Math.sin(Math.PI * m);
      for (let i = 0; i < COUNT; i++) {
        const e = smooth(m * 1.5 - lag[i] * 0.5), j = i * 3, loose = puff * (0.55 + lag[i]);
        pos[j] = a[j] + (b[j] - a[j]) * e + swirl[j] * loose;
        pos[j + 1] = a[j + 1] + (b[j + 1] - a[j + 1]) * e + swirl[j + 1] * loose;
        pos[j + 2] = a[j + 2] + (b[j + 2] - a[j + 2]) * e + swirl[j + 2] * loose;
      }
      geo.attributes.position.needsUpdate = true;
    }

    // A slow sway, a full turn during each change of shape, and a little pointer parallax.
    group.rotation.set(view.py * 0.18 + Math.sin(t * 0.35) * 0.05, Math.sin(t * 0.3) * 0.42 + view.px * 0.35 + smooth(m) * TAU, 0);
    group.position.y = Math.sin(t * 0.6) * 0.08;

    // Beside the text on a wide screen (right in the hero, left after it); centred and higher on a phone.
    const want = stops[i0].side + (stops[i1].side - stops[i0].side) * smooth(m);
    sideNow += (want - sideNow) * 0.12;
    camera.position.set(0, 0, view.wide ? 15 : 20);
    camera.lookAt(0, 0, 0);
    if (view.wide) camera.setViewOffset(view.w, view.h, -view.w * 0.24 * sideNow, 0, view.w, view.h);
    else camera.setViewOffset(view.w, view.h, 0, view.h * 0.1 * (1 - clamp01(view.heroP * 2)), view.w, view.h);

    // Sections open as they arrive and close as they leave; the canvas fades back behind their text.
    let cover = 0;
    secs.forEach((el, i) => {
      const r = el.getBoundingClientRect(), top = r.top / vh, bottom = r.bottom / vh, last = i === secs.length - 1;
      const on = top < 0.82 && (bottom > 0.3 || last);
      if (tour) el.classList.toggle('open', on);
      const here = smooth((0.95 - top) / 0.3) * (last ? 1 : smooth((bottom - 0.3) / 0.25));
      // Project cards sit in one column on a wide screen, so the shape stays bright beside them.
      cover = Math.max(cover, here * (view.wide && tour && el.id === 'projects' ? 0.1 : 1));
    });
    if (roles) { const r = roles.getBoundingClientRect(); cover = Math.max(cover, smooth((0.95 - r.top / vh) / 0.3) * smooth((r.bottom / vh - 0.05) / 0.3)); }
    if (!tour) cover = smooth(view.heroP * 1.15);
    if (!view.wide) cover = Math.max(cover, 0.22 * (1 - clamp01(view.heroP * 2))); // behind the hero text on a phone
    canvas.style.opacity = String(1 - 0.72 * cover);

    // The section's name stands beside its shape in the empty screen before the section.
    box.style.opacity = tour ? '1' : '0';
    titles.forEach((el, i) => {
      const k = stops.findIndex(s => s.title === i), d = Math.abs(c - ys[k]) / vh;
      el.style.opacity = String(tour ? 1 - smooth((d - 0.16) / 0.2) : 0);
      el.style.transform = `translateY(${((ys[k] - c) * 0.35).toFixed(1)}px)`;
    });
    if (hint) hint.style.opacity = String(1 - clamp01(view.heroP * 5));
  };
});
