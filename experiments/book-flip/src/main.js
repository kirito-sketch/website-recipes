// Step d: the page CURLS as it turns (bent in the vertex shader), and the layers
// still slide inside it (parallax from step c).
// Drag "flip progress" (or left/right arrow keys, or space to play).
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
const page = new THREE.Mesh(geometry, materials[0]);
page.rotation.x = -Math.PI / 2; // lie flat, top of the art pointing away from us
page.position.y = 0.01; // a hair above the ground so they don't flicker
scene.add(page);

// ---- Live settings (start from pages.js, changed by the panel) ------------
const settings = { page: 1, progress: 0, glow: 0.85, curl: 1.2, lead: 0.15, fakeShade: true, wireframe: false };
const move = { ...MOVE };
const layouts = PAGES.map((p) => Object.fromEntries(ALL_LAYERS.map((n) => [n, layoutFor(p, n)])));
const show = Object.fromEntries(ALL_LAYERS.map((n) => [n, true]));

const current = () => settings.page - 1;

// Copy the live settings into every page material's shader values.
function syncUniforms() {
  materials.forEach((m, pi) => {
    const u = m.userData.uniforms;
    u.uProgress.value = settings.progress;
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

function setPage(n) {
  settings.page = n;
  page.material = materials[n - 1];
  buildLayoutFolder();
  gui.controllersRecursive().forEach((c) => c.updateDisplay());
}

// ---- Test panel ----------------------------------------------------------
const gui = new GUI({ title: 'Step d: curl' });
gui.add(settings, 'page', { '1: The Forest Path': 1, '2: The Great Leap': 2, '3: Coming Home': 3 })
  .name('page')
  .onChange(setPage);
gui.add(settings, 'progress', 0, 1, 0.001).name('flip progress').listen();
gui.add({ play: () => playPreview() }, 'play').name('▶ play 0 → 1 → 0');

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
  layoutFolder = gui.addFolder(`layout fixes: page ${settings.page}`);
  ALL_LAYERS.forEach((n) => {
    const f = layoutFolder.addFolder(n).close();
    const l = layouts[current()][n];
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

// Preview: GSAP animates the progress value there and back.
function playPreview() {
  gsap.killTweensOf(settings);
  settings.progress = 0;
  gsap.to(settings, { progress: 1, duration: 1.4, ease: 'power2.inOut', yoyo: true, repeat: 1 });
}

// Keys: 1-3 pick a page, left/right arrows nudge the progress, space plays.
window.addEventListener('keydown', (e) => {
  const n = Number(e.key);
  if (n >= 1 && n <= 3) setPage(n);
  if (e.key === 'ArrowRight') settings.progress = Math.min(1, settings.progress + 0.05);
  if (e.key === 'ArrowLeft') settings.progress = Math.max(0, settings.progress - 0.05);
  if (e.key === ' ') playPreview();
});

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
