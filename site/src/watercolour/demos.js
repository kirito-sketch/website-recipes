// The live demos on the watercolour recipe page.
//  - hero: swaps the cover picture for the real scroll, in a frame
//  - stack (step 2) and parallax (step 5): the first scene's four paintings,
//    stood at their real distances with CSS 3D (no WebGL needed)
//  - paint (step 6) and bleed (step 8): the experiment's own shaders, in Three.js
//  - lines (step 7): the line fade, inside a small scrolling box
// The paintings are served by the built scroll at /watercolor-scroll/demo/art/.
import * as THREE from 'three';
import { createPaintMaterial } from '../../../experiments/watercolor-scroll/src/paintMaterial.js';
import { createTransition } from '../../../experiments/watercolor-scroll/src/transition.js';

const ART = '/watercolor-scroll/demo/art/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);

export function mountDemos() {
  mountHero();
  document.querySelectorAll('[data-demo="stack"], [data-demo="parallax"]').forEach(mountStack);
  const paint = document.querySelector('[data-demo="paint"]');
  if (paint) mountPaint(paint);
  const bleed = document.querySelector('[data-demo="bleed"]');
  if (bleed) mountBleed(bleed);
  const lines = document.querySelector('[data-demo="lines"]');
  if (lines) mountLines(lines);
}

// ---------- Hero: play the real thing in place ----------
function mountHero() {
  const plate = document.querySelector('.wc-hero');
  const button = plate?.querySelector('.wc-play');
  if (!button) return;
  button.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.className = 'wc-hero-frame';
    frame.src = '/watercolor-scroll/demo/';
    frame.title = 'The Rime of the Ancient Mariner, a watercolour scroll. Scroll inside it.';
    plate.querySelector('.wc-hero-img').replaceWith(frame);
    button.remove();
    frame.focus();
  });
}

// ---------- The first scene as a stack of paintings ----------
// Same numbers as the experiment's scenes.js. The camera sits at z = 0.
const SCENE_ONE = [
  { art: '1-sky', x: 0, y: 0, z: -20, w: 26, ratio: 1536 / 1024, label: 'Background, 20 away' },
  { art: '1-church', x: -1.2, y: -0.3, z: -17, w: 5, ratio: 1362 / 655, label: 'Chapel, 17' },
  { art: '1-mariner', x: 2.6, y: -0.7, z: -10, h: 5.4, ratio: 576 / 1534, label: 'Mariner, 10' },
  { art: '1-pilings', x: -3.8, y: -2.1, z: -9, w: 4.2, ratio: 1153 / 1017, label: 'Pilings, 9' },
];
const VISIBLE_W = 22; // how much of the 26-wide sky fits across the frame

function mountStack(plate) {
  const box = plate.querySelector('.wc-stack');
  const world = document.createElement('div');
  world.className = 'wc-world';
  box.appendChild(world);
  const layers = SCENE_ONE.map((l) => {
    const el = document.createElement('div');
    el.className = 'wc-layer';
    el.innerHTML = `<img src="${ART}${l.art}.webp" alt="" draggable="false" /><span class="wc-tag">${l.label}</span>`;
    world.appendChild(el);
    return { ...l, el };
  });

  const isParallax = plate.dataset.demo === 'parallax';
  let stage = plate.dataset.stage;
  let k = 1; // pixels per unit, on the sky's plane
  const cam = { x: 0, y: 0, tx: 0, ty: 0 };

  // CSS perspective is a camera P pixels in front of the screen. Put the sky
  // (20 away) on the screen plane: then P = 20 units, and a painting at
  // distance d sits P - d units in front of it, which makes it grow exactly
  // as Three.js would draw it.
  function layout() {
    const W = box.clientWidth;
    k = W / VISIBLE_W;
    const P = 20 * k;
    box.style.perspective = `${P}px`;
    layers.forEach((l) => {
      const w = (l.w ?? l.h * l.ratio) * k;
      const h = w / l.ratio;
      const depth = -l.z * k;
      let z = P - depth;
      let s = 1;
      if (stage === 'flat') {
        // Same size and place on screen, but all flat against the sky.
        s = P / depth;
        z = 0;
      }
      if (stage === 'apart') z = (P - depth) * 0.75;
      l.el.style.width = `${w * s}px`;
      l.el.style.height = `${h * s}px`;
      l.el.style.transform = `translate(-50%, -50%) translate3d(${l.x * k * s}px, ${-l.y * k * s}px, ${z}px)`;
    });
    world.style.transform =
      stage === 'apart'
        ? `translateZ(${-P * 0.55}px) rotateY(-42deg) rotateX(4deg)`
        : `translate3d(${-cam.x * k}px, ${cam.y * k}px, 0)`;
  }

  function setStage(next) {
    stage = next;
    plate.dataset.stage = next;
    plate.querySelectorAll('.scrolly-steps button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.stage === next)),
    );
    const caption = plate.querySelector('.scrolly-caption');
    const text = {
      together: 'The first scene, as you see it.',
      apart: 'The same four paintings, seen from the side: each stands at its own distance.',
      depth: 'Move your mouse over the scene (or drag). The near things slide most.',
      flat: 'Every painting at the same distance: now it all slides together, like a photo.',
    };
    if (caption) caption.textContent = text[next];
    layout();
  }
  plate.querySelectorAll('.scrolly-steps button').forEach((b) =>
    b.addEventListener('click', () => setStage(b.dataset.stage)),
  );

  new ResizeObserver(layout).observe(box);
  layout();

  if (!isParallax || reduced) return;
  // The mouse (or a finger) moves the camera up to 0.9 across and 0.5 up,
  // the same as the scroll. It eases there, so it glides.
  function aim(e) {
    const r = box.getBoundingClientRect();
    cam.tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * 0.9;
    cam.ty = ((e.clientY - r.top) / r.height - 0.5) * 2 * 0.5;
    start();
  }
  box.addEventListener('pointermove', aim);
  box.addEventListener('pointerleave', () => {
    cam.tx = 0;
    cam.ty = 0;
    start();
  });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, -0.2], ArrowDown: [0, 0.2] }[e.key];
    if (!step) return;
    e.preventDefault();
    cam.tx = Math.max(-0.9, Math.min(0.9, cam.tx + step[0]));
    cam.ty = Math.max(-0.5, Math.min(0.5, cam.ty + step[1]));
    start();
  });
  let running = false;
  let last = 0;
  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const f = 1 - Math.exp(-dt * 4);
    cam.x += (cam.tx - cam.x) * f;
    cam.y += (cam.ty - cam.y) * f;
    layout();
    if (Math.abs(cam.tx - cam.x) + Math.abs(cam.ty - cam.y) > 0.001) requestAnimationFrame(tick);
    else running = false;
  }
}

// ---------- A small Three.js stage, drawn only when something changes ----------
function makeStage(plate) {
  const canvas = plate.querySelector('canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    plate.querySelector('.wc-fallback')?.removeAttribute('hidden');
    plate.querySelector('.wc-canvas-box')?.setAttribute('hidden', '');
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0xf1ebdf);
  const scene = new THREE.Scene();
  // A flat camera that shows exactly a 1.5 by 1 window: the shape of a sky.
  const camera = new THREE.OrthographicCamera(-0.75, 0.75, 0.5, -0.5, 0.1, 10);
  camera.position.z = 5;
  let draw = () => renderer.render(scene, camera);
  const stage = {
    renderer,
    scene,
    camera,
    setDraw(fn) {
      draw = fn;
    },
    render: () => draw(),
  };
  new ResizeObserver(() => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    stage.render();
  }).observe(canvas);
  return stage;
}

const loader = new THREE.TextureLoader();
function loadTexture(name) {
  return new Promise((resolve, reject) =>
    loader.load(
      `${ART}${name}.webp`,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        resolve(t);
      },
      undefined,
      reject,
    ),
  );
}

// Plays a value from 0 to 1 over `seconds`, calling `set` each frame.
function player(seconds, set) {
  let raf = 0;
  return {
    play() {
      cancelAnimationFrame(raf);
      const t0 = performance.now();
      const step = (now) => {
        const t = clamp01((now - t0) / 1000 / seconds);
        set(t);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    },
    stop() {
      cancelAnimationFrame(raf);
    },
  };
}

// Starts `fn` once, the first time the plate scrolls into view.
function whenSeen(el, fn) {
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      io.disconnect();
      fn();
    }
  }, { threshold: 0.4 });
  io.observe(el);
}

// ---------- Step 6: the paint-in ----------
function mountPaint(plate) {
  const stage = makeStage(plate);
  if (!stage) return;
  const slider = plate.querySelector('input[type="range"]');
  const out = plate.querySelector('output');
  const mapButton = plate.querySelector('.wc-map');

  // The ice scene's sky, then its ship half a second behind, as in the scroll.
  const sky = createPaintMaterial({ aspect: 1.5, origin: [0.5, 0.35], seed: 4.2 });
  const ship = createPaintMaterial({ aspect: 1367 / 994, origin: [0.5, 0.35], seed: 9.7 });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), sky);
  const shipMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52 / (1367 / 994)), ship);
  shipMesh.position.set(0.26, 0.03, 0.1);
  stage.scene.add(skyMesh, shipMesh);

  function set(r) {
    sky.uniforms.uReveal.value = r;
    ship.uniforms.uReveal.value = clamp01((r - 0.22) / 0.78);
    slider.value = r;
    out.textContent = r.toFixed(2);
    stage.render();
  }
  const anim = player(3.2, set);
  slider.addEventListener('input', () => {
    anim.stop();
    set(Number(slider.value));
  });
  plate.querySelector('.wc-replay').addEventListener('click', () => anim.play());
  mapButton.addEventListener('click', () => {
    const on = mapButton.getAttribute('aria-pressed') !== 'true';
    mapButton.setAttribute('aria-pressed', String(on));
    sky.uniforms.uDebug.value = on ? 1 : 0;
    ship.uniforms.uDebug.value = on ? 1 : 0;
    stage.render();
  });

  Promise.all([loadTexture('2-sky'), loadTexture('2-ship')]).then(([a, b]) => {
    sky.uniforms.uMap.value = a;
    ship.uniforms.uMap.value = b;
    set(0);
    // Paints itself once when you reach it (or shows finished, for reduced motion).
    whenSeen(plate, () => (reduced ? set(1) : anim.play()));
  });
}

// ---------- Step 8: the bleed ----------
function mountBleed(plate) {
  const stage = makeStage(plate);
  if (!stage) return;
  const slider = plate.querySelector('input[type="range"]');
  const out = plate.querySelector('output');
  const { scene, camera, material } = createTransition();
  material.uniforms.uAspect.value = 1.5;
  stage.setDraw(() => stage.renderer.render(scene, camera));

  function set(m) {
    material.uniforms.uMix.value = m;
    slider.value = m;
    out.textContent = m.toFixed(2);
    stage.render();
  }
  const anim = player(2.8, (t) => set(ease(t)));
  slider.addEventListener('input', () => {
    anim.stop();
    set(Number(slider.value));
  });
  plate.querySelector('.wc-replay').addEventListener('click', () => anim.play());

  Promise.all([loadTexture('1-sky'), loadTexture('2-sky')]).then(([a, b]) => {
    material.uniforms.tA.value = a;
    material.uniforms.tB.value = b;
    set(Number(slider.value));
  });
}

// ---------- Step 7: lines that fade by where they are ----------
// The same curve as the scroll: a line arrives over the lowest fifth of the
// box, and leaves over the top sixth. Blur and a small lift go with it.
function mountLines(plate) {
  const box = plate.querySelector('.wc-lines');
  const lines = [...box.querySelectorAll('.wc-lines-inner p:not(.wc-gap)')];
  const last = new Map();
  function update() {
    const r = box.getBoundingClientRect();
    const vh = r.height;
    lines.forEach((p) => {
      const pr = p.getBoundingClientRect();
      const y = pr.top + pr.height / 2 - r.top;
      const arrive = ease(clamp01((0.94 * vh - y) / (0.25 * vh)));
      const leave = ease(clamp01((y - 0.04 * vh) / (0.2 * vh)));
      const v = Math.round(Math.min(arrive, leave) * 100) / 100;
      if (last.get(p) === v) return;
      last.set(p, v);
      p.style.opacity = v;
      if (reduced) return;
      p.style.filter = v > 0.99 ? 'none' : `blur(${((1 - v) * 5).toFixed(2)}px)`;
      p.style.transform = `translateY(${((1 - arrive) * 12).toFixed(1)}px)`;
    });
  }
  box.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(box);
  update();
}
