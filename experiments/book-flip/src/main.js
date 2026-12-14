// Step e (rebuilt as SPREADS): each view is one two-page spread, like a real
// picture book: illustration on the left, headline and text on the right.
//
// How the book is built (this is how real books work):
//   fixed left board : back  = spread 1, left page
//   sheet 1          : front = spread 1, right page | back = spread 2, left page
//   sheet 2          : front = spread 2, right page | back = spread 3, left page
//   fixed right board: front = spread 3, right page
// Turning a sheet hides one spread and reveals the next. GSAP animates each
// sheet's own turn progress. Right arrow = next spread, left arrow = previous.
import * as THREE from 'three';
import GUI from 'lil-gui';
import { gsap } from 'gsap';
import { SPREADS, LEFT_LAYERS, RIGHT_LAYERS, MOVE, layerUrl, layoutFor } from './pages.js';
import { makeTextTexture } from './textLayer.js';
import { makePageMaterial } from './pageMaterial.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141018');

// Camera above the "table", looking down at an angle at the open book.
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 6.4, 5.2);
camera.lookAt(0, 0.5, 0.1);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshBasicMaterial({ color: '#221a2a' })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// ---- Textures ------------------------------------------------------------
const loader = new THREE.TextureLoader();
const maxAniso = renderer.capabilities.getMaxAnisotropy();

// An empty, fully transparent texture for layers that don't exist yet.
const emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
emptyTex.needsUpdate = true;

function prepare(tex) {
  tex.colorSpace = THREE.SRGBColorSpace; // the art is in normal screen colours
  tex.anisotropy = maxAniso; // keeps the page sharp when seen at an angle
  return tex;
}

function layerTexture(spread, name) {
  if (name === 'text') return prepare(makeTextTexture(spread));
  if (spread.missing.includes(name)) return emptyTex;
  return prepare(loader.load(layerUrl(spread.id, name)));
}

// One material per page side: left pages are sheet BACKS, right pages are FRONTS.
function makeSide(spreadIndex, layers, back) {
  const spread = SPREADS[spreadIndex];
  const textures = layers.map((n) => layerTexture(spread, n));
  const m = makePageMaterial(textures, { back });
  m.userData.spreadIndex = spreadIndex;
  m.userData.layers = layers;
  return m;
}
const leftPages = SPREADS.map((_, k) => makeSide(k, LEFT_LAYERS, true));
const rightPages = SPREADS.map((_, k) => makeSide(k, RIGHT_LAYERS, false));
const allPages = [...leftPages, ...rightPages];

// ---- The book --------------------------------------------------------------
// Each page is 2 x 3 units (the art is 2:3). The spine is at x = 0.
const PAGE_W = 2;
const PAGE_H = 3;
// Many thin strips across (80) so the page can bend smoothly; a few rows down (24)
// so the slightly diagonal curl ("corner lead") has joints too.
const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 80, 24);
geometry.translate(PAGE_W / 2, 0, 0); // left edge sits on the spine (x = 0)

const N = SPREADS.length;
const sheetPlan = [
  { front: null, back: leftPages[0], progress: 1 }, // fixed left board
  ...Array.from({ length: N - 1 }, (_, k) => ({ front: rightPages[k], back: leftPages[k + 1], progress: 0 })),
  { front: rightPages[N - 1], back: null, progress: 0 }, // fixed right board
];
const sheets = sheetPlan.map((plan) => {
  const group = new THREE.Group();
  group.rotation.x = -Math.PI / 2; // lie flat, top of the art pointing away from us
  for (const mat of [plan.front, plan.back]) {
    if (mat) group.add(new THREE.Mesh(geometry, mat));
  }
  scene.add(group);
  return { ...plan, group };
});
const S = sheets.length;

// Height of a sheet: on the right pile the top sheet is highest; once turned,
// the most recently turned sheet is highest on the left pile. In between, glide.
const GAP = 0.006; // tiny height difference between sheets so they don't flicker
const BASE = 0.01; // a hair above the ground
function sheetHeight(i, progress) {
  const right = BASE + (S - 1 - i) * GAP;
  const left = BASE + i * GAP;
  return right + (left - right) * progress;
}

// ---- Live settings (start from pages.js, changed by the panel) ------------
const settings = {
  duration: 1.4, // seconds per page turn
  reveal: 1, // how much a page "settles" as it's revealed (0 = off)
  glow: 0.6,
  gutter: 0.35,
  curl: 1.2,
  lead: 0.15,
  fakeShade: true,
  wireframe: false,
};
let current = 0; // which spread is open (0 = spread 1)
const move = { ...MOVE };
const ALL = [...LEFT_LAYERS, ...RIGHT_LAYERS];
const layouts = SPREADS.map((s) => Object.fromEntries(ALL.map((n) => [n, layoutFor(s, n)])));
const show = Object.fromEntries(ALL.map((n) => [n, true]));

// Copy the live settings into every page's shader values.
function syncUniforms() {
  sheets.forEach((sheet, i) => {
    sheet.group.position.y = sheetHeight(i, sheet.progress);
    // Parallax: 0 when a page is fully on show, moving away from 0 as it gets
    // covered or uncovered. So pages slide out as they leave and settle in as
    // they arrive.
    const above = i === 0 ? 1 : sheets[i - 1].progress; // sheet covering our front
    const below = i === S - 1 ? 0 : sheets[i + 1].progress; // sheet covering our back
    const frontParallax = sheet.progress - (1 - above) * settings.reveal;
    const backParallax = (sheet.progress - 1) * settings.reveal + below;
    for (const [mat, parallax] of [[sheet.front, frontParallax], [sheet.back, backParallax]]) {
      if (!mat) continue;
      const u = mat.userData.uniforms;
      u.uProgress.value = sheet.progress;
      u.uParallax.value = parallax;
      u.uCurl.value = settings.curl;
      u.uLead.value = settings.lead;
      u.uGutter.value = settings.gutter;
      u.uFakeShade.value = settings.fakeShade ? 1 : 0;
      mat.wireframe = settings.wireframe;
      mat.userData.layers.forEach((name, li) => {
        const l = layouts[mat.userData.spreadIndex][name];
        u.uXform.value[li].set(l.scale, l.x, l.y, move[name]);
        u.uVisible.value[li] = show[name] ? 1 : 0;
      });
    }
  });
}

// ---- Turning pages (GSAP) -------------------------------------------------
// Each sheet animates on its own, so clicking quickly just starts the next
// sheet while the previous one is still in the air (like riffling a book).
function turn(i, to) {
  gsap.to(sheets[i], {
    progress: to,
    duration: settings.duration,
    ease: 'power2.inOut',
    overwrite: true, // if this sheet was already moving, take over smoothly
  });
}

function next() {
  if (current >= N - 1) return; // last spread
  turn(current + 1, 1);
  current++;
  buildLayoutFolder();
}

function prev() {
  if (current <= 0) return; // first spread
  turn(current, 0);
  current--;
  buildLayoutFolder();
}

// ---- Test panel ----------------------------------------------------------
const gui = new GUI({ title: 'Book: spreads' });
gui.add({ prev }, 'prev').name('◀ previous spread (left arrow)');
gui.add({ next }, 'next').name('next spread ▶ (right arrow)');
gui.add(settings, 'duration', 0.4, 3, 0.05).name('turn duration (s)');
gui.add(settings, 'reveal', 0, 2, 0.05).name('reveal settle');
gui.add(settings, 'gutter', 0, 0.8, 0.01).name('spine shadow');

const curlFolder = gui.addFolder('curl').close();
curlFolder.add(settings, 'curl', 0, 4, 0.01).name('curl amount');
curlFolder.add(settings, 'lead', 0, 0.5, 0.01).name('corner lead');
curlFolder.add(settings, 'fakeShade').name('temporary shading');
curlFolder.add(settings, 'wireframe').name('show mesh');

const moveFolder = gui.addFolder('parallax: move per layer').close();
ALL.forEach((n) => moveFolder.add(move, n, -0.3, 0.3, 0.005));

let layoutFolder;
function buildLayoutFolder() {
  if (layoutFolder) layoutFolder.destroy();
  layoutFolder = gui.addFolder(`layout fixes: spread ${current + 1}`);
  ALL.forEach((n) => {
    const f = layoutFolder.addFolder(n).close();
    const l = layouts[current][n];
    f.add(l, 'scale', 0.4, 1.5, 0.005);
    f.add(l, 'x', -0.5, 0.5, 0.005);
    f.add(l, 'y', -0.5, 0.5, 0.005);
  });
  layoutFolder.close();
}
buildLayoutFolder();

const textFolder = gui.addFolder('body text').close();
textFolder.add(settings, 'glow', 0, 1, 0.01).name('glow strength').onChange((g) => {
  const ti = RIGHT_LAYERS.indexOf('text');
  rightPages.forEach((m) => m.userData.uniforms[`uLayer${ti}`].value.userData.redraw({ glow: g }));
});

const showFolder = gui.addFolder('show layers').close();
ALL.forEach((n) => showFolder.add(show, n));

gui.add({ copy: copyLayout }, 'copy').name('copy layout + move values');

// Copies the current numbers so they can be pasted back into pages.js.
function copyLayout() {
  const out = {
    MOVE: move,
    layouts: Object.fromEntries(SPREADS.map((s, i) => [s.id, layouts[i]])),
  };
  const json = JSON.stringify(out, null, 2);
  console.log(json);
  navigator.clipboard?.writeText(json).then(
    () => alert('Copied! Paste it into the chat.'),
    () => alert('Could not copy automatically: open the browser console to see the values.')
  );
}

// Keys: right arrow = next spread, left arrow = previous spread.
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') next();
  if (e.key === 'ArrowLeft') prev();
});

// For automated screenshots/testing: lets a script pose the book exactly.
window.__book = { sheets, next, prev, gsap };

// ---- Render loop -----------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop(() => {
  syncUniforms();
  renderer.render(scene, camera);
});
