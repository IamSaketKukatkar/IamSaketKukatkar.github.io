// A brain made of points, with one glowing node for each section of the page.
// Scrolling turns the brain to bring the next node to the front, flies into
// it, and the section opens. Scrolling on flies back out to the whole brain.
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

// One node per page section; `dir` is where on the brain it sits.
const NODES = [
  { label: 'About', sec: 'about', dir: [-0.75, 0.55, 0.55] },
  { label: 'Experience', sec: 'experience', dir: [0.7, 0.7, 0.1] },
  { label: 'Projects', sec: 'projects', dir: [-0.5, 0.35, -0.8] },
  { label: 'Skills', sec: 'skills', dir: [0.85, -0.05, -0.5] },
  { label: 'Contact', sec: 'contact', dir: [0.25, 0.5, 0.85] },
];
// Smaller nodes with no section, so the brain reads as a network.
const MINOR = [[0, 1, 0], [-0.9, 0, -0.2], [0.9, 0.3, 0.4], [0, 0.6, -0.8], [-0.3, 0.9, 0.3], [0.4, 0.1, 0.95], [-0.6, -0.1, 0.8], [0.5, 0.85, -0.3], [0, 0.3, -1]];
const GAP = 1.0; // screens of empty scroll before each section, where the fly-in plays (matches site.css)

run(({ scene, camera, view, canvas, tour }) => {
  const rand = seeded(7);
  const COUNT = view.wide ? 7000 : 4200;
  const box = document.getElementById('thoughts'), hint = document.getElementById('scroll-hint');
  const tag = document.createElement('span');
  box.append(tag);
  const secs = NODES.map(n => document.getElementById(n.sec));
  const roles = document.querySelector('.roles');
  if (secs.some(el => !el)) return () => {};
  if (tour) document.documentElement.classList.add('tour');

  // ---- One random point on the surface of a brain shape
  function brainPoint(out) {
    const r = rand(), u = rand() * 2 - 1, th = rand() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    if (r < 0.86) { // the two halves of the cerebrum, with folds
      const s = rand() < 0.5 ? -1 : 1, dx = Math.abs(q * Math.cos(th)), dy = u, dz = q * Math.sin(th);
      const fold = 1 + 0.045 * Math.sin(11 * dy + 4 * Math.sin(5 * dz) + s) + 0.03 * Math.sin(9 * dz + 12 * dx);
      const shell = (0.93 + 0.07 * rand()) * fold;
      let y = dy * 1.18 * shell;
      if (y < -0.62) y = -0.62 + (y + 0.62) * 0.25; // flat underside
      out.set(s * (0.07 + dx * 1.12 * shell * (1 - 0.1 * dz)), y, dz * 1.72 * shell);
    } else if (r < 0.96) { // cerebellum, low at the back
      out.set(q * Math.cos(th) * 0.78, -0.98 + u * 0.42 + 0.02 * Math.sin(q * Math.cos(th) * 30), -1.2 + q * Math.sin(th) * 0.52);
    } else { // brain stem
      const h = rand();
      out.set(Math.cos(th) * 0.2, -0.9 - h, -0.55 + Math.sin(th) * 0.2 - h * 0.15);
    }
    return out.multiplyScalar(2.1);
  }

  const pos = new Float32Array(COUNT * 3), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) { brainPoint(v); pos.set([v.x, v.y, v.z], i * 3); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  // Most points are the accent colour; a few are paler or dimmer, which gives the cloud depth.
  const tint = new Float32Array(COUNT * 3), base = new THREE.Color(0xa5b4fc), pale = new THREE.Color(0xeef1ff), mix = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    const r = rand();
    mix.copy(base).lerp(pale, r > 0.86 ? 0.8 : 0).multiplyScalar(r < 0.3 ? 0.55 : 1);
    tint.set([mix.r, mix.g, mix.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  const cloudMat = new THREE.PointsMaterial({ vertexColors: true, size: 0.042, transparent: true, opacity: 0.9, depthWrite: false });
  const cloud = new THREE.Points(geo, cloudMat);
  cloud.frustumCulled = false;
  const group = new THREE.Group();
  group.add(cloud);
  scene.add(group);

  // ---- Nodes sit on the surface: the brain point that lies furthest along each direction
  function onSurface(dir) {
    w.set(...dir).normalize();
    let best = 0, score = -Infinity;
    for (let i = 0; i < COUNT; i++) { const s = pos[i * 3] * w.x + pos[i * 3 + 1] * w.y + pos[i * 3 + 2] * w.z; if (s > score) { score = s; best = i; } }
    return new THREE.Vector3(pos[best * 3], pos[best * 3 + 1], pos[best * 3 + 2]);
  }
  const spots = [...NODES.map(n => onSurface(n.dir)), ...MINOR.map(onSurface)];
  const facing = NODES.map((n, k) => new THREE.Quaternion().setFromUnitVectors(spots[k].clone().normalize(), new THREE.Vector3(0, 0, 1)));
  const reach = NODES.map((n, k) => spots[k].length());

  // Every node is wired to its two nearest neighbours.
  const LINKS = [];
  spots.forEach((a, i) => {
    spots.map((b, j) => [a.distanceTo(b), j]).filter(d => d[1] !== i).sort((x, y) => x[0] - y[0]).slice(0, 2)
      .forEach(([, j]) => { if (!LINKS.some(l => (l[0] === i && l[1] === j) || (l[0] === j && l[1] === i))) LINKS.push([i, j]); });
  });
  const linkPos = new Float32Array(LINKS.length * 6);
  LINKS.forEach(([a, b], k) => { spots[a].toArray(linkPos, k * 6); spots[b].toArray(linkPos, k * 6 + 3); });
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
  group.add(new THREE.LineSegments(linkGeo, new THREE.LineBasicMaterial({ color: 0x55648c, transparent: true, opacity: 0.45 })));

  // Signals: small bright dots that travel along the links.
  const sigPos = new Float32Array(LINKS.length * 3), sigGeo = new THREE.BufferGeometry();
  sigGeo.setAttribute('position', new THREE.BufferAttribute(sigPos, 3));
  const signals = new THREE.Points(sigGeo, new THREE.PointsMaterial({ color: 0xeef1ff, size: 0.1, map: roundTexture('glow'), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  signals.frustumCulled = false;
  group.add(signals);
  const sigSpeed = LINKS.map(() => 0.1 + rand() * 0.14), sigShift = LINKS.map(() => rand());

  const glowTex = roundTexture('glow');
  const glows = spots.map((p, k) => {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: k < NODES.length ? 0x8f9cff : 0x7f8df0, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.position.copy(p);
    g.scale.setScalar(k < NODES.length ? 0.95 : 0.5);
    group.add(g);
    return g;
  });
  // The ring that bursts out of a node as its section opens.
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: roundTexture('ring'), color: 0xc7d0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(ring);

  const idle = new THREE.Quaternion(), wobble = new THREE.Quaternion(), euler = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
  let shownTag = -1;

  return t => {
    const vh = Math.max(1, innerHeight), last = NODES.length - 1;
    // k is the section being read or the next one coming up.
    let k = last, rect = null;
    for (let i = 0; i <= last; i++) { const r = secs[i].getBoundingClientRect(); if (r.bottom > 0.3 * vh || i === last) { k = i; rect = r; break; } }
    const top = rect.top / vh, bottom = rect.bottom / vh;
    // Scroll decides everything: turn towards the node, fly in, and fly out again at the end of the section.
    const turn = tour ? smooth((0.3 + GAP - top) / (GAP - 0.3 + 0.0001)) : 0;
    const flyIn = tour ? smooth((1.0 - top) / 0.38) : 0;
    const flyOut = k === last ? 1 : smooth((bottom - 0.3) / 0.25);
    const zoom = flyIn * flyOut;
    if (tour) secs.forEach((el, i) => el.classList.toggle('open', i === k && zoom > 0.5));

    // Orientation: a slow idle sway before the first node, then node to node.
    idle.setFromAxisAngle(UP, 0.55 + Math.sin(t * 0.25) * 0.45);
    group.quaternion.slerpQuaternions(k > 0 ? facing[k - 1] : idle, facing[k], turn);
    const calm = 1 - 0.75 * zoom;
    euler.set((view.py * 0.15 + Math.sin(t * 0.4) * 0.04) * calm, (view.px * 0.3 + Math.sin(t * 0.3) * 0.1) * calm * (k > 0 || turn > 0 ? 1 : 0.3), 0);
    group.quaternion.premultiply(wobble.setFromEuler(euler));
    group.position.y = Math.sin(t * 0.6) * 0.08 * (1 - zoom);
    group.updateMatrixWorld();

    // Camera: far for the whole brain, close for one node.
    const side = 1 - smooth(view.heroP * 1.2); // in the hero the brain sits beside the text
    // On a phone the whole brain only fits from further back.
    const far = view.wide ? 14 : 17 + 5 * (1 - side), near = reach[k] + (view.wide ? 3.2 : 4);
    camera.position.set(0, 0, far + (near - far) * zoom);
    camera.lookAt(0, 0, reach[k] * zoom);
    if (view.wide) camera.setViewOffset(view.w, view.h, -view.w * 0.23 * side, 0, view.w, view.h);
    else camera.setViewOffset(view.w, view.h, 0, view.h * 0.06 * side, view.w, view.h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    for (let i = 0; i < LINKS.length; i++) {
      const a = spots[LINKS[i][0]], b = spots[LINKS[i][1]], f = (t * sigSpeed[i] + sigShift[i]) % 1;
      sigPos[i * 3] = a.x + (b.x - a.x) * f; sigPos[i * 3 + 1] = a.y + (b.y - a.y) * f; sigPos[i * 3 + 2] = a.z + (b.z - a.z) * f;
    }
    sigGeo.attributes.position.needsUpdate = true;
    glows.forEach((g, i) => { g.material.opacity = i === k ? 0.35 + 0.45 * Math.max(turn, zoom) : i < NODES.length ? 0.3 : 0.2; });
    const burst = smooth((zoom - 0.5) / 0.5);
    ring.position.copy(spots[k]);
    ring.scale.setScalar(0.3 + burst * 3.2);
    ring.material.opacity = 0.5 * Math.sin(Math.PI * burst);

    // The canvas fades back wherever page text is on screen, so the text stays easy to read.
    let cover = tour ? smooth((0.95 - top) / 0.3) * (k === last ? 1 : smooth((bottom - 0.3) / 0.25)) : smooth(view.heroP * 1.15);
    if (roles && tour) { const r = roles.getBoundingClientRect(); cover = Math.max(cover, smooth((0.95 - r.top / vh) / 0.3) * smooth((r.bottom / vh - 0.05) / 0.3)); }
    canvas.style.opacity = String(1 - (tour ? 0.66 : 0.5) * cover);
    cloudMat.opacity = view.wide ? 0.9 : 0.68 + 0.22 * (1 - side);

    // The node's name shows only in the empty stretch before its section, never over page text.
    const named = tour ? smooth((1.3 - top) / 0.1) * (1 - smooth((0.8 - top) / 0.14)) : 0;
    box.style.opacity = String(named);
    if (named > 0) {
      if (shownTag !== k) { shownTag = k; tag.textContent = NODES[k].label; }
      v.copy(spots[k]).applyMatrix4(group.matrixWorld).project(camera);
      tag.style.transform = `translate(${((v.x + 1) / 2) * view.w}px, ${((1 - v.y) / 2) * view.h - 26 - 60 * zoom}px) translate(-50%, -100%)`;
    }
    if (hint) hint.style.opacity = String(1 - clamp01(view.heroP * 5));
  };
});
