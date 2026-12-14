import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { SCENES, SKY_Z, SKY_W, cameraDrift } from './scenes.js';
import { createPaintMaterial, setAspect } from './paintMaterial.js';
import { setupPoem } from './poem.js';
import { createTransition } from './transition.js';
import { addPaperGrain } from './paper.js';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/eb-garamond/latin-500.css';

// ---------- What this device can handle ----------
// Phones and small tablets get a lighter version: fewer pixels drawn, simpler
// noise in the paint. People who ask for less motion get no idle movement and
// no smooth-scroll effect.
const isSmall = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const NOISE_DETAIL = isSmall ? 3 : 5;

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('sea');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isSmall });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2));
renderer.setClearColor(0xf1ebdf); // the paper colour, same as the page

// One group of pictures per scene. Only the scenes on screen are drawn.
const scene = new THREE.Scene();
const groups = SCENES.map(() => { const g = new THREE.Group(); scene.add(g); return g; });
const FOV = 35;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

// On a tall phone screen the normal view shows only a thin slice of each
// scene. So we widen the view until at least WIDTH_TO_SHOW of the sky (in our
// made-up metres, at the sky's distance) fits across. The scenes then sit as a
// band in the middle with paper above and below, where the poem goes.
const WIDTH_TO_SHOW = 15;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const normalHeight = 2 * -SKY_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const neededHeight = Math.max(normalHeight, WIDTH_TO_SHOW / camera.aspect);
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(neededHeight / 2 / -SKY_Z));
  camera.updateProjectionMatrix();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  for (const t of targets) t.setSize(size.x, size.y);
  transition.material.uniforms.uAspect.value = w / h;
  if (poem) { poem.measure(); measureScenes(); }
}

// Each scene is drawn to its own hidden picture first, then the two are mixed
// on screen (see transition.js). sRGB storage keeps dark colours smooth.
const makeTarget = () => {
  const t = new THREE.WebGLRenderTarget(1, 1, { samples: isSmall ? 0 : 4 });
  t.texture.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const targets = [makeTarget(), makeTarget()];
const transition = createTransition();
let poem = null;
resize();
window.addEventListener('resize', resize);

// ---------- Load the paintings and stand them up ----------
const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
const artUrl = (name) => `${import.meta.env.BASE_URL}art/${name}.webp`;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

// Every picture, with what it needs to paint itself in.
const paintings = [];

// Every picture gets at least a slightly faded, ragged edge (ELEMENT_SOFT): a few
// came with a faint haze around them whose rectangular edge shows on paper, and
// on tall phone screens some pictures' bottom edges come into view.
const ELEMENT_SOFT = 0.06;

function addPainting({ art, x, y, z, w, h, soft = ELEMENT_SOFT, from = [0.5, 0.35], opacity = 1, idle = null, scene: sceneIndex, order }) {
  const group = groups[sceneIndex];
  const material = createPaintMaterial({ origin: from, soft, seed: paintings.length * 13.7, octaves: NOISE_DETAIL });
  material.uniforms.uOpacity.value = opacity;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.set(x, y, z);
  // Draw far pictures first and near ones last, so see-through edges blend
  // with whatever is behind them. Lower renderOrder = drawn earlier.
  mesh.renderOrder = Math.round(z * 100);
  mesh.visible = false; // until its picture has arrived
  group.add(mesh);

  loader.load(artUrl(art), (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const aspect = tex.image.width / tex.image.height;
    const width = w ?? h * aspect;
    mesh.scale.set(width, width / aspect, 1);
    material.uniforms.uMap.value = tex;
    setAspect(material, aspect);
    mesh.visible = true;
  });

  paintings.push({ art, mesh, material, scene: sceneIndex, order, reveal: 0, startAt: Infinity, idle, home: mesh.position.clone(), phase: paintings.length * 1.7 });
}

SCENES.forEach((s, i) => {
  addPainting({ art: `${i + 1}-sky`, x: 0, y: 0, z: SKY_Z, w: SKY_W, soft: 0.14, from: [0.45, 0.55], scene: i, order: 0 });
  // Elements paint in after the sky, far ones first.
  [...s.layers]
    .sort((a, b) => a.z - b.z)
    .forEach((layer, j) => addPainting({ ...layer, scene: i, order: j + 1 }));
});

// ---------- Smooth scroll ----------
// Lenis smooths the page scroll, on GSAP's clock so everything moves in step.
const lenis = new Lenis({ lerp: 0.08, smoothWheel: !reducedMotion });
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

// ---------- The poem, and which scene is behind it ----------
// The poem is one long column (poem.js). Scene i belongs to stanza i. Halfway
// between two stanzas, the next scene bleeds in over the last: the change
// starts a little before the halfway point and ends a little after, and it
// follows the scroll exactly, so you can stop in the middle of it.
poem = setupPoem({ reducedMotion });
let mids = []; // the halfway points between stanzas, from the top of the page
function measureScenes() {
  const m = poem.stanzas.map((s) => s.middle);
  mids = m.slice(0, -1).map((y, i) => ({ at: (y + m[i + 1]) / 2, gap: m[i + 1] - y }));
}
poem.measure();
measureScenes();
document.fonts.ready.then(() => { poem.measure(); measureScenes(); });

// The state of the scroll, worked out once per frame.
const view = { from: 0, to: 0, mix: 0, progress: 0, local: [] };
function readScroll() {
  const scroll = lenis.scroll;
  const vh = window.innerHeight;
  const centre = scroll + vh / 2; // the middle of the screen, on the page
  view.from = 0; view.to = 0; view.mix = 0;
  for (let i = 0; i < mids.length; i++) {
    const w = Math.min(vh * 0.4, mids[i].gap * 0.4); // half the length of the change
    if (centre >= mids[i].at + w) { view.from = view.to = i + 1; continue; }
    if (centre > mids[i].at - w) {
      const t = (centre - (mids[i].at - w)) / (2 * w);
      view.from = i; view.to = i + 1; view.mix = t * t * (3 - 2 * t);
    }
    break;
  }
  // How far through its own stretch each scene is (for the camera drift).
  const max = Math.max(1, document.documentElement.scrollHeight - vh);
  view.progress = Math.min(1, scroll / max);
  SCENES.forEach((_, i) => {
    const start = i === 0 ? vh / 2 : mids[i - 1].at;
    const end = i === SCENES.length - 1 ? max + vh / 2 : mids[i].at;
    view.local[i] = Math.min(1, Math.max(0, (centre - start) / (end - start)));
  });
  return { scroll, vh };
}

// Which scene is showing (used by the automated checks).
const currentScene = () => (view.mix < 0.5 ? view.from : view.to);

// ---------- Mouse parallax ----------
// Moving the mouse moves the camera a little. Near pictures shift more than
// far ones, so the scene feels deep, like looking past the edge of a window.
// It eases towards the mouse, so it glides rather than jumps. Not on touch
// screens, and not for people who ask for reduced motion.
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
if (!reducedMotion) {
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse.x = 0; mouse.y = 0; });
}
const PARALLAX = { x: 0.9, y: 0.5 }; // how far the camera moves at the screen's edge
const drift = new THREE.Vector3();
const look = new THREE.Vector3();

function placeCamera(i, t) {
  cameraDrift(view.local[i], drift);
  camera.position.set(drift.x + mouse.sx * PARALLAX.x, drift.y - mouse.sy * PARALLAX.y, drift.z);
  // Look at a point on the sky that moves only a little with the mouse, so
  // the camera turns slightly too: the sky stays put, the near things slide.
  // The scroll drift turns the camera back towards the middle too, so the
  // edges of the sky stay out of view.
  look.set(drift.x * 0.35 + mouse.sx * PARALLAX.x * 0.25, drift.y * 0.4, drift.z - 20);
  camera.lookAt(look);
  if (!reducedMotion) {
    // The camera "breathes": a tiny, slow drift, like a hand holding it.
    camera.position.x += 0.05 * Math.sin(t * 0.21);
    camera.position.y += 0.035 * Math.sin(t * 0.17 + 1);
  }
}

// ---------- Painting in, scene by scene ----------
// The first scene paints itself in when the page opens: the sky first, then
// the far elements, then the near ones. Every later scene arrives with its sky
// already there (the bleed from the last scene brings it in), and its
// elements paint themselves in as it arrives. The painting runs on a clock,
// not on the scroll, so the paint keeps spreading even if you stop scrolling,
// like real wet paint. A scene that goes off screen is wiped, so it paints
// itself in again when you come back.
const PAINT_SECONDS = { sky: 2.6, element: 2.0 };
const PAINT_GAP = 0.45;    // seconds between one picture and the next

const sceneOn = SCENES.map(() => false);
// Only the very first scene paints its sky in, and only the first time.
const first = SCENES.map((_, i) => i === 0);
let lastTime = 0;
let ready = false; // nothing paints until every picture has loaded

function updatePainting(now, dt) {
  if (!ready) return;
  SCENES.forEach((_, i) => {
    const on = i === view.from || (i === view.to && view.mix > 0);
    if (on && !sceneOn[i]) {
      paintings.filter((p) => p.scene === i).forEach((p) => {
        // A later scene's sky comes in with the bleed, so it's there at once.
        if (p.order === 0 && first[i] === false) { p.reveal = 1; p.startAt = -Infinity; return; }
        p.startAt = now + (first[i] ? p.order : p.order - 1) * PAINT_GAP;
      });
      first[i] = false;
    }
    sceneOn[i] = on;
  });
  for (const p of paintings) {
    if (sceneOn[p.scene]) {
      if (now >= p.startAt) p.reveal = Math.min(1, p.reveal + dt / (p.order === 0 ? PAINT_SECONDS.sky : PAINT_SECONDS.element));
    } else {
      p.reveal = 0; // off screen: wiped, ready to paint again
    }
    p.material.uniforms.uReveal.value = p.reveal;
  }
}

// ---------- Idle motion: alive even when you stop scrolling ----------
// Slow sine waves (smooth back-and-forth) with different speeds and starting
// points, so nothing moves in step with anything else. See "idle" in scenes.js.
function updateIdle(t) {
  if (reducedMotion) return;
  for (const p of paintings) {
    const m = p.idle;
    if (!m) continue;
    const ph = p.phase;
    p.mesh.position.x = p.home.x + (m.drift ?? 0) * Math.sin(t * 0.13 + ph);
    p.mesh.position.y = p.home.y + (m.bob ?? 0) * Math.sin(t * 0.8 + ph);
    p.mesh.rotation.z = (m.rock ?? 0) * Math.sin(t * 0.55 + ph * 2);
    p.material.uniforms.uWave.value = m.wave ?? 0;
  }
  for (const p of paintings) p.material.uniforms.uTime.value = t;
}

// ---------- Draw every frame ----------
function drawScene(i, target, t) {
  groups.forEach((g, k) => { g.visible = k === i; });
  placeCamera(i, t);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
}

gsap.ticker.add((time) => {
  const dt = Math.min(0.1, time - lastTime); // seconds since the last frame (capped after a pause)
  lastTime = time;
  const { scroll, vh } = readScroll();
  const k = 1 - Math.exp(-dt * 3); // the mouse eases in over about a second
  mouse.sx += (mouse.x - mouse.sx) * k;
  mouse.sy += (mouse.y - mouse.sy) * k;
  updateIdle(time);
  updatePainting(time, dt);
  poem.update(scroll, vh);

  const u = transition.material.uniforms;
  drawScene(view.from, targets[0], time);
  if (view.mix > 0) drawScene(view.to, targets[1], time);
  u.tA.value = targets[0].texture;
  u.tB.value = view.mix > 0 ? targets[1].texture : targets[0].texture;
  u.uMix.value = view.mix;
  renderer.setRenderTarget(null);
  renderer.render(transition.scene, transition.camera);
});

addPaperGrain(document.querySelector('.paper'));

manager.onLoad = () => {
  document.querySelector('.loading').classList.add('is-done');
  // Start the clock once the paper is showing, so scene 1 paints in front of you.
  setTimeout(() => { ready = true; }, 500);
  poem.measure();
  measureScenes();
};

// For automated checks (and curious people in the browser console).
window.__sea = { scene, camera, lenis, paintings, currentScene, getProgress: () => view.progress, view };
