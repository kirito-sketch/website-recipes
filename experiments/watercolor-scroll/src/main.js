import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { SCENES, SCENE_GAP, SKY_Z, SKY_W, cameraStops, sceneStart } from './scenes.js';
import { createPaintMaterial, setAspect } from './paintMaterial.js';
import { setupPoem } from './poem.js';
import { addPaperGrain } from './paper.js';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/eb-garamond/latin-500.css';

gsap.registerPlugin(ScrollTrigger);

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

const scene = new THREE.Scene();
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
}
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
  const material = createPaintMaterial({ origin: from, soft, seed: paintings.length * 13.7, octaves: NOISE_DETAIL });
  material.uniforms.uOpacity.value = opacity;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.position.set(x, y, z);
  // Draw far pictures first and near ones last, so see-through edges blend
  // with whatever is behind them. Lower renderOrder = drawn earlier.
  mesh.renderOrder = Math.round(z * 100);
  mesh.visible = false; // until its picture has arrived
  scene.add(mesh);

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
  const cx = i * SCENE_GAP;
  addPainting({ art: `${i + 1}-sky`, x: cx, y: 0, z: SKY_Z, w: SKY_W, soft: 0.14, from: [0.45, 0.55], scene: i, order: 0 });
  // Elements paint in after the sky, far ones first.
  [...s.layers]
    .sort((a, b) => a.z - b.z)
    .forEach((layer, j) => addPainting({ ...layer, x: cx + layer.x, scene: i, order: j + 1 }));
});

// ---------- The camera's route ----------
// A smooth curve through hand-placed stops (see scenes.js). No Blender: the
// "animation" is just a list of points and a curve that passes through them.
const route = new THREE.CatmullRomCurve3(
  cameraStops().map((p) => new THREE.Vector3(...p)),
  false,
  'centripetal',
);
const look = new THREE.Vector3();

function placeCamera(progress) {
  // getPoint (not getPointAt) gives each pair of stops the same share of the
  // scroll. The pans between scenes are long, so they pass quickly; the short
  // moves inside a scene pass slowly. That is the "linger, then drift" rhythm.
  route.getPoint(progress, camera.position);
  look.set(camera.position.x, camera.position.y * 0.4, camera.position.z - 20);
  camera.lookAt(look);
}

// ---------- Smooth scroll, kept in step with GSAP ----------
// Lenis smooths the page scroll. ScrollTrigger turns the scroll into a number
// from 0 to 1. Both must run on GSAP's clock, or the picture jitters.
const lenis = new Lenis({ lerp: 0.08, smoothWheel: !reducedMotion });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0);

let progress = 0;
ScrollTrigger.create({
  trigger: '#journey',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate: (self) => { progress = self.progress; },
});

// ---------- The poem ----------
const updatePoem = setupPoem({ reducedMotion });

// Which scene the camera is in (used by the automated checks).
const currentScene = () => Math.min(SCENES.length - 1, Math.max(0, Math.round(camera.position.x / SCENE_GAP)));

// ---------- Painting in, scene by scene ----------
// A scene "starts" a little before the camera arrives (see sceneStart in
// scenes.js). From then on its pictures paint themselves in, one after
// another: the sky first, then the far elements, then the near ones. The
// painting runs on a clock, not on the scroll, so the paint keeps spreading
// even if you stop scrolling, like real wet paint. Scroll back up past the
// start and the scene washes away again, so you can watch it paint twice.
const PAINT_SECONDS = { sky: 2.6, element: 2.0 };
const PAINT_GAP = 0.45;    // seconds between one picture and the next
const WASH_SECONDS = 1.1;  // how fast a scene washes away when you scroll back

const sceneOn = SCENES.map(() => false);
let lastTime = 0;
let ready = false; // nothing paints until every picture has loaded

function updatePainting(now, dt) {
  if (!ready) return;
  SCENES.forEach((_, i) => {
    const on = progress >= sceneStart(i);
    if (on && !sceneOn[i]) {
      paintings.filter((p) => p.scene === i).forEach((p) => { p.startAt = now + p.order * PAINT_GAP; });
    }
    sceneOn[i] = on;
  });
  for (const p of paintings) {
    if (sceneOn[p.scene]) {
      if (now >= p.startAt) p.reveal = Math.min(1, p.reveal + dt / (p.order === 0 ? PAINT_SECONDS.sky : PAINT_SECONDS.element));
    } else {
      p.reveal = Math.max(0, p.reveal - dt / WASH_SECONDS);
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
  // The camera "breathes": a tiny, slow drift, like a hand holding it.
  camera.position.x += 0.05 * Math.sin(t * 0.21);
  camera.position.y += 0.035 * Math.sin(t * 0.17 + 1);
}

// ---------- Draw every frame ----------
gsap.ticker.add((time) => {
  const dt = Math.min(0.1, time - lastTime); // seconds since the last frame (capped after a pause)
  lastTime = time;
  placeCamera(progress);
  updateIdle(time);
  updatePainting(time, dt);
  updatePoem(progress);
  renderer.render(scene, camera);
});

addPaperGrain(document.querySelector('.paper'));

manager.onLoad = () => {
  document.querySelector('.loading').classList.add('is-done');
  // Start the clock once the paper is showing, so scene 1 paints in front of you.
  setTimeout(() => { ready = true; }, 500);
};

// For automated checks (and curious people in the browser console).
window.__sea = { scene, camera, lenis, paintings, currentScene, getProgress: () => progress };
