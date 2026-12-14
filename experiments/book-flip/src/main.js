// Step b: one flat page lying on the table, showing all its layers stacked
// by a single material. A small panel lets you switch pages and toggle layers.
import * as THREE from 'three';
import GUI from 'lil-gui';
import { PAGES, LAYER_NAMES, layerUrl } from './pages.js';
import { makeTextTexture } from './textLayer.js';
import { makePageMaterial, LAYER_COUNT } from './pageMaterial.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141018');

// Camera above the "table", looking down at an angle.
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 5.6, 3.4);
camera.lookAt(0, 0, 0.15);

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
  textures.push(prepare(makeTextTexture(page.text, page.textColor)));
  return textures;
}

// ---- The page ------------------------------------------------------------
// The art is 2:3, so the page is 2 units wide and 3 tall.
const PAGE_W = 2;
const PAGE_H = 3;
const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H);
geometry.translate(PAGE_W / 2, 0, 0); // left edge sits on the spine (x = 0)

const materials = PAGES.map((p) => makePageMaterial(loadPageTextures(p)));
const page = new THREE.Mesh(geometry, materials[0]);
page.rotation.x = -Math.PI / 2; // lie flat, top of the art pointing away from us
page.position.y = 0.01; // a hair above the ground so they don't flicker
scene.add(page);

// ---- Test panel ----------------------------------------------------------
const settings = { page: 1 };
const layerToggles = Object.fromEntries([...LAYER_NAMES, 'body text'].map((n) => [n, true]));

const gui = new GUI({ title: 'Step b: layers' });
gui.add(settings, 'page', { '1: The Forest Path': 1, '2: The Great Leap': 2, '3: Coming Home': 3 })
  .name('page')
  .onChange((v) => {
    page.material = materials[v - 1];
    applyToggles();
  });
const layerFolder = gui.addFolder('show layers');
Object.keys(layerToggles).forEach((name) => layerFolder.add(layerToggles, name).onChange(applyToggles));

function applyToggles() {
  const vis = page.material.userData.uniforms.uVisible.value;
  Object.values(layerToggles).forEach((on, i) => {
    if (i < LAYER_COUNT) vis[i] = on ? 1 : 0;
  });
}

// Number keys 1-3 also switch pages.
window.addEventListener('keydown', (e) => {
  const n = Number(e.key);
  if (n >= 1 && n <= 3) {
    settings.page = n;
    gui.controllersRecursive()[0].updateDisplay();
    page.material = materials[n - 1];
    applyToggles();
  }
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

renderer.setAnimationLoop(() => renderer.render(scene, camera));
