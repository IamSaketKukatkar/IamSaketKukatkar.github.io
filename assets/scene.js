// A brain made of points. As the page scrolls, each region of the brain
// travels out to its own "thought" and the points become a network whose
// nodes are the sections of this page and the things I work on.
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
    g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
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
function run(build, { dim = 0.5, start = 3 } = {}) {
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
  const draw = build({ scene, camera, renderer, view });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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
    canvas.style.opacity = String(1 - dim * smooth(view.heroP * 1.15));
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

const THOUGHTS = [
  { label: 'About', sec: 'about', at: [-6.3, 2.7, 0.2] },
  { label: 'Experience', sec: 'experience', at: [-2.3, 3.5, -0.9] },
  { label: 'Projects', sec: 'projects', at: [2.7, 3.2, 0.5] },
  { label: 'Skills', sec: 'skills', at: [6.4, 2.2, -0.5] },
  { label: 'Contact', sec: 'contact', at: [5.7, -2.7, 0.1] },
  { label: 'Evaluation', at: [-6.6, -1.3, 0.6] },
  { label: 'Python', at: [-3.3, -3.2, -0.4] },
  { label: 'Systems', at: [0.7, -3.5, 0.8] },
  { label: 'Data', at: [3.3, -0.4, -1.2] },
  { label: 'Leadership', at: [-1.3, 0.3, 1.0] },
];
const LINKS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 4], [8, 2], [8, 3], [8, 7], [9, 1], [9, 5], [9, 8], [9, 6], [4, 8]];

run(({ scene, camera, view }) => {
  const rand = seeded(7);
  const COUNT = view.wide ? 7000 : 4200;
  const box = document.getElementById('thoughts'), hint = document.getElementById('scroll-hint');
  const tags = THOUGHTS.map(th => { const s = document.createElement('span'); s.textContent = th.label; box.append(s); return s; });
  const secs = THOUGHTS.map(th => (th.sec ? document.getElementById(th.sec) : null));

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

  // ---- Each point remembers where it starts and which thought it travels to
  const start = new Float32Array(COUNT * 3), local = new Float32Array(COUNT * 3), pos = new Float32Array(COUNT * 3);
  const home = new Uint8Array(COUNT), other = new Int8Array(COUNT), along = new Float32Array(COUNT), delay = new Float32Array(COUNT);
  const v = new THREE.Vector3(), hubDir = THOUGHTS.map(th => new THREE.Vector3(...th.at).normalize());
  for (let i = 0; i < COUNT; i++) {
    brainPoint(v);
    start.set([v.x, v.y, v.z], i * 3);
    v.normalize();
    let best = 0, score = -2;
    hubDir.forEach((d, k) => { const s = d.dot(v); if (s > score) { score = s; best = k; } });
    home[i] = best;
    const mine = LINKS.filter(l => l.includes(best));
    if (rand() < 0.16 && mine.length) { // some points string out along a link, like a signal on its way
      const l = mine[Math.floor(rand() * mine.length)];
      other[i] = l[0] === best ? l[1] : l[0];
      along[i] = rand() * 0.5;
      local.set([(rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08], i * 3);
    } else {
      other[i] = -1;
      const rr = 0.62 * Math.cbrt(rand()), uu = rand() * 2 - 1, tt = rand() * Math.PI * 2, qq = Math.sqrt(1 - uu * uu);
      local.set([rr * qq * Math.cos(tt), rr * uu, rr * qq * Math.sin(tt)], i * 3);
    }
    delay[i] = rand();
  }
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
  const linkPos = new Float32Array(LINKS.length * 6), linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPos, 3));
  const linkMat = new THREE.LineBasicMaterial({ color: 0x55648c, transparent: true, opacity: 0 });
  const links = new THREE.LineSegments(linkGeo, linkMat);
  links.frustumCulled = false;
  group.add(links);

  // Signals: small bright dots that travel along the links once the brain has opened.
  const SIGNALS = LINKS.length * 2, sigPos = new Float32Array(SIGNALS * 3), sigGeo = new THREE.BufferGeometry();
  sigGeo.setAttribute('position', new THREE.BufferAttribute(sigPos, 3));
  const sigMat = new THREE.PointsMaterial({ color: 0xeef1ff, size: 0.11, map: roundTexture('glow'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const signals = new THREE.Points(sigGeo, sigMat);
  signals.frustumCulled = false;
  group.add(signals);
  const sigSpeed = Array.from({ length: SIGNALS }, () => 0.12 + rand() * 0.16), sigShift = Array.from({ length: SIGNALS }, () => rand());

  // A soft glow behind each thought; the one for the section on screen is brightest.
  const glowTex = roundTexture('glow');
  const glows = THOUGHTS.map(() => {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7f8df0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.scale.setScalar(3.4);
    group.add(g);
    return g;
  });
  const lit = THOUGHTS.map(() => 0);

  const hub = new Float32Array(THOUGHTS.length * 3);
  let laidFor = '', drawnOpen = -1, active = -1, tick = 0, driftX = 0, driftY = 0;
  function layout() { // thought positions depend on the window shape
    const sx = view.wide ? Math.min(1.25, camera.aspect / 1.75) : camera.aspect * 0.66, sy = view.wide ? 1 : 1.5;
    THOUGHTS.forEach((th, k) => hub.set([th.at[0] * sx, th.at[1] * sy, th.at[2]], k * 3));
    LINKS.forEach(([a, b], k) => { linkPos.set(hub.subarray(a * 3, a * 3 + 3), k * 6); linkPos.set(hub.subarray(b * 3, b * 3 + 3), k * 6 + 3); });
    glows.forEach((g, k) => g.position.set(hub[k * 3], hub[k * 3 + 1], hub[k * 3 + 2] - 0.4));
    linkGeo.attributes.position.needsUpdate = true;
    drawnOpen = -1;
  }

  return t => {
    const key = `${view.w}x${view.h}`;
    if (key !== laidFor) { laidFor = key; layout(); }
    const open = smooth(clamp01(scrollY / (0.85 * innerHeight)));
    if (open !== drawnOpen) {
      drawnOpen = open;
      for (let i = 0; i < COUNT; i++) {
        const e = smooth(open * 1.4 - delay[i] * 0.4), a = home[i] * 3, j = i * 3;
        let tx = hub[a], ty = hub[a + 1], tz = hub[a + 2];
        if (other[i] >= 0) { const b = other[i] * 3, f = along[i]; tx += (hub[b] - tx) * f; ty += (hub[b + 1] - ty) * f; tz += (hub[b + 2] - tz) * f; }
        pos[j] = start[j] + (tx + local[j] - start[j]) * e;
        pos[j + 1] = start[j + 1] + (ty + local[j + 1] - start[j + 1]) * e;
        pos[j + 2] = start[j + 2] + (tz + local[j + 2] - start[j + 2]) * e;
      }
      geo.attributes.position.needsUpdate = true;
    }
    const wired = smooth((open - 0.55) / 0.45);
    linkMat.opacity = 0.55 * wired;
    sigMat.opacity = 0.9 * wired;
    if (wired > 0) {
      for (let k = 0; k < SIGNALS; k++) {
        const l = LINKS[k % LINKS.length], back = k >= LINKS.length;
        const f = (t * sigSpeed[k] + sigShift[k]) % 1, a = (back ? l[1] : l[0]) * 3, b = (back ? l[0] : l[1]) * 3;
        sigPos[k * 3] = hub[a] + (hub[b] - hub[a]) * f;
        sigPos[k * 3 + 1] = hub[a + 1] + (hub[b + 1] - hub[a + 1]) * f;
        sigPos[k * 3 + 2] = hub[a + 2] + (hub[b + 2] - hub[a + 2]) * f;
      }
      sigGeo.attributes.position.needsUpdate = true;
    }
    glows.forEach((g, k) => { lit[k] += ((k === active ? 1 : 0) - lit[k]) * 0.06; g.material.opacity = wired * (0.1 + 0.34 * lit[k]); });
    // On a phone the brain sits behind the text, so it is drawn fainter until it opens.
    cloudMat.opacity = view.wide ? 0.9 : 0.68 + 0.22 * open;
    group.rotation.set(view.py * 0.15 * (1 - open), (0.55 + Math.sin(t * 0.25) * 0.45 + view.px * 0.4) * (1 - open), 0);
    group.position.y = Math.sin(t * 0.6) * 0.08;

    // Which section is on screen decides which thought is lit and where the view leans.
    if (tick++ % 8 === 0) {
      let now = -1;
      secs.forEach((el, k) => { if (!el) return; const r = el.getBoundingClientRect(); if (r.top < innerHeight * 0.5 && r.bottom > innerHeight * 0.5) now = k; });
      if (now !== active) { active = now; tags.forEach((s, k) => s.classList.toggle('on', k === active)); }
    }
    driftX += ((active >= 0 ? hub[active * 3] * 0.1 : 0) - driftX) * 0.03;
    driftY += ((active >= 0 ? hub[active * 3 + 1] * 0.1 : 0) - driftY) * 0.03;
    camera.position.set(driftX, driftY, view.wide ? 14 : 17 + open * 4);
    camera.lookAt(driftX * 0.6, driftY * 0.6, 0);
    if (view.wide) camera.setViewOffset(view.w, view.h, -view.w * 0.23 * (1 - open), 0, view.w, view.h);
    else camera.setViewOffset(view.w, view.h, 0, view.h * 0.06 * (1 - open), view.w, view.h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    const shown = smooth((open - 0.6) / 0.4);
    box.style.opacity = String(shown);
    if (hint) hint.style.opacity = String(1 - clamp01(open * 5));
    if (shown > 0) {
      THOUGHTS.forEach((th, k) => {
        v.set(hub[k * 3], hub[k * 3 + 1] + 0.75, hub[k * 3 + 2]).applyMatrix4(group.matrixWorld).project(camera);
        tags[k].style.transform = `translate(${((v.x + 1) / 2) * view.w}px, ${((1 - v.y) / 2) * view.h}px) translate(-50%, -100%)`;
      });
    }
  };
}, { dim: 0.5 });
