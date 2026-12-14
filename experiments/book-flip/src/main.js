// Step e: a real book. All pages are stacked sheets; GSAP animates each sheet's
// own flip progress. Right arrow = next page, left arrow = previous page.
import * as THREE from 'three';
import GUI from 'lil-gui';
import { gsap } from 'gsap';
import { PAGES, LAYER_NAMES, ALL_LAYERS, MOVE, layerUrl, layoutFor } from './pages.js';
import { makeTextTexture } from './textLayer.js';
import { makePageMaterial } from './pageMaterial.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141018');

// Camera above the "table", looking down at an angle.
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

function loadPageTextures(page) {
  const textures = LAYER_NAMES.map((name, i) =>
    page.missing.includes(name) ? emptyTex : prepare(loader.load(layerUrl(page.id, i)))
  );
  textures.push(prepare(makeTextTexture(page)));
  return textures;
}

// ---- The page ------------------------------------------------------------
// The art is 2:3, so the page is 2 units wide and 3 tall.
const PAGE_W = 2;
const PAGE_H = 3;
// Many thin strips across (80) so the page can bend smoothly; a few rows down (24)
// so the slightly diagonal curl ("corner lead") has joints too.
const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 80, 24);
geometry.translate(PAGE_W / 2, 0, 0); // left edge sits on the spine (x = 0)

const materials = PAGES.map((p) => makePageMaterial(loadPageTextures(p)));

// One sheet per page, stacked. Sheet 0 (page 1) is on top of the pile.
// Each sheet has its own flip progress, animated by GSAP.
const GAP = 0.006; // tiny height difference between sheets so they don't flicker
const BASE = 0.01; // a hair above the ground
const N = PAGES.length;
const sheets = PAGES.map((p, i) => {
  const mesh = new THREE.Mesh(geometry, materials[i]);
  mesh.rotation.x = -Math.PI / 2; // lie flat, top of the art pointing away from us
  scene.add(mesh);
  return { mesh, progress: 0 };
});

// Height of a sheet: on the right pile the top sheet is highest; once turned,
// the most recently turned sheet is highest on the left pile. In between, glide.
function sheetHeight(i, progress) {
  const right = BASE + (N - 1 - i) * GAP;
  const left = BASE + i * GAP;
  return right + (left - right) * progress;
}

// ---- Live settings (start from pages.js, changed by the panel) ------------
const settings = {
  duration: 1.4, // seconds per page turn
  reveal: 1, // how much the page underneath "settles" as it's revealed (0 = off)
  glow: 0.85,
  curl: 1.2,
  lead: 0.15,
  fakeShade: true,
  wireframe: false,
};
let current = 0; // which page is showing on the right (0 = page 1)
const move = { ...MOVE };
const layouts = PAGES.map((p) => Object.fromEntries(ALL_LAYERS.map((n) => [n, layoutFor(p, n)])));
const show = Object.fromEntries(ALL_LAYERS.map((n) => [n, true]));

// Copy the live settings into every sheet's shader values.
function syncUniforms() {
  sheets.forEach((sheet, pi) => {
    const m = sheet.mesh.material;
    const u = m.userData.uniforms;
    // Curl follows the sheet's own progress.
    u.uProgress.value = sheet.progress;
    // Parallax: the sheet's own turn, minus a "settling" offset while the sheet
    // above it is still covering it. When the sheet above lands, that offset
    // reaches 0 and the layers glide into place.
    const above = pi === 0 ? 1 : sheets[pi - 1].progress;
    u.uParallax.value = sheet.progress - (1 - above) * settings.reveal;
    sheet.mesh.position.y = sheetHeight(pi, sheet.progress);
    u.uCurl.value = settings.curl;
    u.uLead.value = settings.lead;
    u.uFakeShade.value = settings.fakeShade ? 1 : 0;
    m.wireframe = settings.wireframe;
    ALL_LAYERS.forEach((name, i) => {
      const l = layouts[pi][name];
      u.uXform.value[i].set(l.scale, l.x, l.y, move[name]);
      u.uVisible.value[i] = show[name] ? 1 : 0;
    });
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
  if (current >= N - 1) return; // last page: nothing left to turn
  turn(current, 1);
  current++;
  buildLayoutFolder();
}

function prev() {
  if (current <= 0) return; // first page
  current--;
  turn(current, 0);
  buildLayoutFolder();
}

// ---- Test panel ----------------------------------------------------------
const gui = new GUI({ title: 'Step e: page turns' });
gui.add({ prev }, 'prev').name('◀ previous page (left arrow)');
gui.add({ next }, 'next').name('next page ▶ (right arrow)');
gui.add(settings, 'duration', 0.4, 3, 0.05).name('turn duration (s)');
gui.add(settings, 'reveal', 0, 2, 0.05).name('reveal settle');

const curlFolder = gui.addFolder('curl');
curlFolder.add(settings, 'curl', 0, 4, 0.01).name('curl amount');
curlFolder.add(settings, 'lead', 0, 0.5, 0.01).name('corner lead');
curlFolder.add(settings, 'fakeShade').name('temporary shading');
curlFolder.add(settings, 'wireframe').name('show mesh');

const moveFolder = gui.addFolder('parallax: move per layer');
ALL_LAYERS.forEach((n) => moveFolder.add(move, n, -0.3, 0.3, 0.005));

let layoutFolder;
function buildLayoutFolder() {
  if (layoutFolder) layoutFolder.destroy();
  layoutFolder = gui.addFolder(`layout fixes: page ${current + 1}`);
  ALL_LAYERS.forEach((n) => {
    const f = layoutFolder.addFolder(n).close();
    const l = layouts[current][n];
    f.add(l, 'scale', 0.4, 1.5, 0.005);
    f.add(l, 'x', -0.5, 0.5, 0.005);
    f.add(l, 'y', -0.5, 0.5, 0.005);
  });
  layoutFolder.close();
}
buildLayoutFolder();

const textFolder = gui.addFolder('body text');
textFolder.add(settings, 'glow', 0, 1, 0.01).name('glow strength').onChange((g) => {
  materials.forEach((m) => m.userData.uniforms.uLayer5.value.userData.redraw({ glow: g }));
});

const showFolder = gui.addFolder('show layers').close();
ALL_LAYERS.forEach((n) => showFolder.add(show, n));

gui.add({ copy: copyLayout }, 'copy').name('copy layout + move values');

// Copies the current numbers so they can be pasted back into pages.js.
function copyLayout() {
  const out = {
    MOVE: move,
    layouts: Object.fromEntries(PAGES.map((p, i) => [p.id, layouts[i]])),
  };
  const json = JSON.stringify(out, null, 2);
  console.log(json);
  navigator.clipboard?.writeText(json).then(
    () => alert('Copied! Paste it into the chat.'),
    () => alert('Could not copy automatically: open the browser console to see the values.')
  );
}

// Keys: right arrow = next page, left arrow = previous page.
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
