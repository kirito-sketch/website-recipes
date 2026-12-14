import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { SCENES, SCENE_GAP, SKY_Z, SKY_W, cameraStops } from './scenes.js';

gsap.registerPlugin(ScrollTrigger);

// ---------- Renderer, scene, camera ----------
const canvas = document.getElementById('sea');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0xf1ebdf); // the paper colour, same as the page

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
window.addEventListener('resize', resize);

// ---------- Soft edges for the backgrounds ----------
// The background paintings are rectangles. To make them sit on the paper like
// a wash instead of a photo, we fade their edges out. This small black-to-white
// picture says how see-through each part is (white = solid, black = gone).
function makeSoftEdge(size = 256, edge = 0.14) {
  const data = new Uint8Array(size * size * 4);
  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1), v = y / (size - 1);
      const d = Math.min(u, v, 1 - u, 1 - v); // distance to the nearest edge
      const a = Math.round(smooth(0, edge, d) * 255);
      const i = (y * size + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = a;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.needsUpdate = true;
  return tex;
}
// One soft-edge picture per fade width, made once and shared.
const softEdges = new Map();
const softEdgeFor = (edge) => {
  if (!softEdges.has(edge)) softEdges.set(edge, makeSoftEdge(256, edge));
  return softEdges.get(edge);
};

// ---------- Load the paintings and stand them up ----------
const manager = new THREE.LoadingManager();
const loader = new THREE.TextureLoader(manager);
const artUrl = (name) => `${import.meta.env.BASE_URL}art/${name}.webp`;
const maxAniso = renderer.capabilities.getMaxAnisotropy();

function addPainting({ art, x, y, z, w, h, soft = false }) {
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false, // see-through pictures must not hide what is drawn after them
    alphaMap: soft ? softEdgeFor(soft) : null,
  });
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
    material.map = tex;
    material.needsUpdate = true;
    mesh.visible = true;
  });
  return mesh;
}

SCENES.forEach((s, i) => {
  const cx = i * SCENE_GAP;
  addPainting({ art: `${i + 1}-sky`, x: cx, y: 0, z: SKY_Z, w: SKY_W, soft: 0.14 });
  s.layers.forEach((layer) => addPainting({ ...layer, x: cx + layer.x }));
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
const lenis = new Lenis({ lerp: 0.08 });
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

// ---------- Step b helper: where am I? ----------
const hudScene = document.querySelector('.hud-scene');
const hudBar = document.querySelector('.hud-bar span');
let shownScene = -1;
function updateHud() {
  const i = Math.min(SCENES.length - 1, Math.max(0, Math.round(camera.position.x / SCENE_GAP)));
  if (i !== shownScene) {
    shownScene = i;
    hudScene.textContent = `Scene ${i + 1} of ${SCENES.length}: ${SCENES[i].title}`;
  }
  hudBar.style.width = `${(progress * 100).toFixed(1)}%`;
}

// ---------- Draw every frame ----------
gsap.ticker.add(() => {
  placeCamera(progress);
  updateHud();
  renderer.render(scene, camera);
});

manager.onLoad = () => document.querySelector('.loading').classList.add('is-done');

// For automated checks (and curious people in the browser console).
window.__sea = { scene, camera, lenis, getProgress: () => progress };
