// A small robot floats beside the headline and watches the pointer with its
// head and eyes. As the page scrolls it breaks into glowing particles, which
// settle into a new shape for each section and each project, beside the text
// that shape belongs to.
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
  const view = { w: 1, h: 1, wide: true, heroP: 0, docP: 0, px: 0, py: 0, ptr: { x: 0, y: 0, at: -1e9 } };
  const pointer = { x: 0, y: 0 };
  const seen = e => { view.ptr.x = e.clientX; view.ptr.y = e.clientY; view.ptr.at = performance.now(); };
  addEventListener('pointerdown', seen, { passive: true });
  addEventListener('pointermove', e => {
    seen(e);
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
// The robot's body is an egg: [radius, height below the neck].
const BODY = [[0, 0], [0.55, -0.02], [1.0, -0.25], [1.22, -0.9], [1.15, -1.7], [0.85, -2.4], [0.4, -2.85], [0, -2.95]];
function bodyRadius(y) {
  for (let i = 1; i < BODY.length; i++) {
    if (y >= BODY[i][1]) { const a = BODY[i - 1], b = BODY[i]; return a[0] + (b[0] - a[0]) * ((a[1] - y) / Math.max(1e-6, a[1] - b[1])); }
  }
  return 0;
}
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
  robot(r) { // the same outline as the solid robot below
    const k = r();
    if (k < 0.36) { const p = onSphere(r, 1.25); return [p[0] * 1.18, 1.15 + p[1], p[2] * 1.05]; }
    if (k < 0.45) { const rr = 0.22 * Math.sqrt(r()), th = r() * TAU; return [(r() < 0.5 ? -0.53 : 0.53) + rr * Math.cos(th), 1.2 + 1.45 * rr * Math.sin(th), 1.3]; }
    if (k < 0.8) { const y = -r() * 2.95, th = r() * TAU, R = bodyRadius(y); return [R * Math.cos(th), -0.3 + y, 0.85 * R * Math.sin(th)]; }
    if (k < 0.9) return onSphere(r, 0.36, r() < 0.5 ? -1.85 : 1.85, -1.6, 0.35);
    if (k < 0.95) return onSphere(r, 0.3, r() < 0.5 ? -1.5 : 1.5, 1.15, 0);
    return r() < 0.5 ? onStroke(r, [0, 2.4, 0], [0, 2.9, 0], 0.03) : onSphere(r, 0.14, 0, 3.0, 0);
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

run(({ scene, camera, renderer, view, canvas, tour }) => {
  const rand = seeded(7);
  const COUNT = view.wide ? 9000 : 5200;
  const box = document.getElementById('thoughts'), hint = document.getElementById('scroll-hint');
  const roles = document.querySelector('.roles');
  const secs = CHAPTERS.map(c => document.getElementById(c[0]));
  if (secs.some(el => !el)) return () => {};
  if (tour) document.documentElement.classList.add('tour');

  // ---- Stops: places on the page where one shape is fully formed
  const stops = [{ shape: 'robot', y: () => innerHeight * 0.5, side: 1, hero: true }];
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
  pos.set(targets.robot);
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


  // ---- The robot, built from plain shapes so the page loads no model file
  const fades = [];
  const keep = (m, o = 1) => { fades.push([m, o]); return m; };
  const solid = o => keep(new THREE.MeshStandardMaterial(o));
  const shell = solid({ color: 0xe8ecf6, roughness: 0.32, metalness: 0.2 });
  const dark = solid({ color: 0x1b2130, roughness: 0.45, metalness: 0.5 });
  const glass = solid({ color: 0x070a12, roughness: 0.12, metalness: 0.7 });
  const lit = keep(new THREE.MeshBasicMaterial({ color: 0xa8ecff }));
  const glowTex = roundTexture('glow');
  const glowSprite = (color, size, opacity) => {
    const sp = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }), opacity));
    sp.scale.setScalar(size);
    return sp;
  };
  const part = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };

  // Something for the shiny parts to reflect: a dark room with three soft lamps.
  const room = new THREE.Scene();
  part(new THREE.SphereGeometry(20, 16, 8), new THREE.MeshBasicMaterial({ color: 0x10131c, side: THREE.BackSide }), room);
  [[0xffffff, 0, 9, 4, 9], [0x7a6cff, -10, 2, 3, 6], [0x58c4ff, 10, 0, 2, 5], [0xffffff, 3, 2, 12, 3]].forEach(([c, x, y, z, sz]) => {
    part(new THREE.SphereGeometry(sz, 12, 8), new THREE.MeshBasicMaterial({ color: c }), room, x, y, z);
  });
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.6), rim = new THREE.DirectionalLight(0x8f7dff, 2.2);
  key.position.set(3, 5, 6);
  rim.position.set(-5, 2, -4);
  scene.add(key, rim);

  const bot = new THREE.Group(), head = new THREE.Group(), skull = new THREE.Group(), eyes = new THREE.Group();
  group.add(bot);
  head.position.y = 1.15;
  skull.scale.set(1.18, 1, 1.05);
  bot.add(head);
  head.add(skull);
  skull.add(eyes);
  const R = 1.25;
  part(new THREE.SphereGeometry(R, 56, 40), shell, skull);
  part(new THREE.SphereGeometry(R * 1.012, 56, 24, Math.PI / 2 - 1.02, 2.04, 1.02, 0.98), glass, skull); // the dark face plate
  const eyeGeo = new THREE.CircleGeometry(0.2, 32), eyeL = [];
  [-0.37, 0.37].forEach(a => {
    const hold = new THREE.Group();
    hold.rotation.set(-0.03, a, 0);
    const e = part(eyeGeo, lit, hold, 0, 0, R * 1.03);
    e.scale.y = 1.45;
    const g = glowSprite(0x58b6ff, 1.0, 0.4);
    g.position.z = R * 1.035;
    hold.add(g);
    eyes.add(hold);
    eyeL.push(e);
  });
  const smile = new THREE.Group();
  smile.rotation.x = 0.4;
  part(new THREE.TorusGeometry(0.15, 0.022, 8, 24, Math.PI), lit, smile, 0, 0, R * 1.03).rotation.z = Math.PI;
  eyes.add(smile);
  [-1, 1].forEach(sd => { // ears
    const ear = part(new THREE.CylinderGeometry(0.3, 0.34, 0.2, 32), dark, head, sd * (R * 1.18 + 0.04), 0, 0);
    ear.rotation.z = Math.PI / 2;
    part(new THREE.CircleGeometry(0.16, 24), lit, head, sd * (R * 1.18 + 0.145), 0, 0).rotation.y = sd * Math.PI / 2;
  });
  part(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 12), dark, head, 0, R + 0.22, 0);
  const bulb = part(new THREE.SphereGeometry(0.13, 20, 14), lit, head, 0, R + 0.6, 0);
  const bulbGlow = glowSprite(0x7a8cff, 1.1, 0.6);
  bulbGlow.position.y = R + 0.6;
  head.add(bulbGlow);
  part(new THREE.CylinderGeometry(0.3, 0.36, 0.5, 24), dark, bot, 0, -0.2, 0); // neck
  const profile = new THREE.SplineCurve(BODY.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(48);
  profile[0].x = profile[profile.length - 1].x = 0;
  const body = part(new THREE.LatheGeometry(profile, 56), shell, bot, 0, -0.3, 0);
  body.scale.z = 0.85;
  part(new THREE.TorusGeometry(0.27, 0.05, 12, 32), dark, bot, 0, -1.35, 1.02);
  part(new THREE.CircleGeometry(0.22, 32), lit, bot, 0, -1.35, 1.03);
  const core = glowSprite(0x6c7dff, 1.5, 0.5);
  core.position.set(0, -1.35, 1.1);
  bot.add(core);
  const hands = [-1, 1].map(sd => {
    const h = part(new THREE.SphereGeometry(0.36, 28, 20), shell, bot, sd * 1.85, -1.6, 0.35);
    h.scale.set(0.82, 1.1, 0.82);
    return h;
  });
  const under = glowSprite(0x6c5cff, 4.2, 0.55); // the light it floats on
  under.scale.y = 0.9;
  under.position.y = -3.75;
  bot.add(under);

  const look = { yaw: 0, pitch: 0, ey: 0, ep: 0, blink: 0, nextBlink: 2.5, faded: -1 };
  const headAt = new THREE.Vector3();
  function driveRobot(t, dt, k) {
    const state = k + (view.wide ? 0 : 2);
    if (state !== look.faded) { // k is 0 when the robot is solid and 1 when it has turned into particles
      look.faded = state;
      bot.visible = k < 0.999;
      fades.forEach(([m, o]) => { m.transparent = k > 0 || m.isSpriteMaterial; m.opacity = o * (1 - k); });
      bot.scale.setScalar((view.wide ? 1 : 0.74) * (1 - 0.12 * k));
    }
    if (!bot.visible) return;
    // Where the pointer is, measured from the robot's head on the screen.
    headAt.set(0, 1.15, 0).applyMatrix4(bot.matrixWorld).project(camera);
    const sx = (headAt.x * 0.5 + 0.5) * view.w, sy = (0.5 - headAt.y * 0.5) * view.h;
    let ty, tp;
    if (performance.now() - view.ptr.at < 3500) {
      ty = Math.max(-1, Math.min(1, (view.ptr.x - sx) / (view.w * 0.45)));
      tp = Math.max(-1, Math.min(1, (view.ptr.y - sy) / (view.h * 0.5)));
    } else { // nobody is moving a pointer (or it is a phone): look around, and mostly at the reader
      ty = Math.sin(t * 0.55) * Math.sin(t * 0.21) * 0.7 + (view.wide ? -0.25 : 0);
      tp = Math.sin(t * 0.43 + 1) * 0.22;
    }
    const ease = 1 - Math.exp(-dt * 7), quick = 1 - Math.exp(-dt * 16);
    look.yaw += (ty * 0.72 - look.yaw) * ease;
    look.pitch += (tp * 0.42 - look.pitch) * ease;
    look.ey += (ty * 0.2 - look.ey) * quick; // the eyes get there first
    look.ep += (tp * 0.13 - look.ep) * quick;
    head.rotation.set(look.pitch, look.yaw, -look.yaw * 0.08);
    eyes.rotation.set(look.ep, look.ey, 0);
    bot.rotation.set(look.pitch * 0.12, look.yaw * 0.28, 0);
    // On a phone the robot has the top of the first screen to itself and scrolls away with the page.
    const lift = view.wide ? 0 : (Math.min(scrollY, view.h * 2) + view.h * 0.235) * (13.77 / view.h);
    bot.position.y = 0.15 + Math.sin(t * 1.3) * 0.09 + lift;
    // Blink now and then.
    look.nextBlink -= dt;
    if (look.nextBlink < 0) { look.blink = 1; look.nextBlink = 2.2 + (Math.sin(t * 12.9898) * 0.5 + 0.5) * 3.5; }
    look.blink = Math.max(0, look.blink - dt * 7);
    const lid = 1.45 * (1 - 0.92 * Math.sin(Math.PI * look.blink));
    eyeL.forEach(e => { e.scale.y = lid; });
    // A wave hello in the first seconds, then the hands just hover.
    const hello = smooth((t - 3.2) / 0.5) * (1 - smooth((t - 5.6) / 0.6));
    hands[0].position.set(-1.85, -1.6 + Math.sin(t * 1.3 + 1.2) * 0.1, 0.35);
    hands[1].position.set(1.85 + hello * (0.25 + Math.sin(t * 9) * 0.22), -1.6 + Math.sin(t * 1.3 + 2.4) * 0.1 + hello * 2.1, 0.35);
    const pulse = 0.75 + 0.25 * Math.sin(t * 2.4);
    bulb.scale.setScalar(0.9 + 0.15 * pulse);
    bulbGlow.material.opacity = 0.6 * pulse * (1 - k);
    core.material.opacity = 0.5 * pulse * (1 - k);
  }

  let ys = [], measured = '', drawn = -1, sideNow = 1, tick = 0;

  return (t, dt) => {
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

    // In the hero the robot is solid; as the first scroll begins it fades into the particles.
    const k = !tour ? 0 : i0 === 0 ? smooth(m * 3.2) : 1;
    cloudMat.opacity = 0.95 * k;
    // A slow sway, a full turn during each change of shape, and a little pointer parallax.
    group.rotation.set((view.py * 0.18 + Math.sin(t * 0.35) * 0.05) * k, (Math.sin(t * 0.3) * 0.42 + view.px * 0.35) * k + smooth(m) * TAU, 0);
    group.position.y = Math.sin(t * 0.6) * 0.08 * k;
    group.updateMatrixWorld();
    driveRobot(t, dt, k);

    // Beside the text on a wide screen (right in the hero, left after it); centred and higher on a phone.
    const want = stops[i0].side + (stops[i1].side - stops[i0].side) * smooth(m);
    sideNow += (want - sideNow) * 0.12;
    camera.position.set(0, 0, view.wide ? 15 : 20);
    camera.lookAt(0, 0, 0);
    if (view.wide) camera.setViewOffset(view.w, view.h, -view.w * 0.24 * sideNow, 0, view.w, view.h);
    else camera.clearViewOffset();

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
