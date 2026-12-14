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
// Fonts ship with the site (npm "fontsource" packages, Latin letters only), so
// there is no request to Google Fonts and nothing to break if it is blocked.
//   Lora    = the story text printed on the pages
//   DM Sans = the interface (test panel and anything else on screen)
import '@fontsource/lora/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import GUI from 'lil-gui';
import { gsap } from 'gsap';
import { SPREADS, LEFT_LAYERS, RIGHT_LAYERS, MOVE, layerUrl, layoutFor } from './pages.js';
import { makeTextTexture } from './textLayer.js';
import { makePageMaterial, makeDepthMaterial } from './pageMaterial.js';

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
// PCFShadowMap: filtered (soft-edged) shadows. Three r18x removed
// PCFSoftShadowMap and quietly falls back to this one anyway.
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141018');

// Camera above the "table", looking down at an angle at the open book.
// Its distance is worked out in resize() so the book fits any screen shape.
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
const CAMERA_TARGET = new THREE.Vector3(0, 0.45, 0.1);
const CAMERA_DIR = new THREE.Vector3(0, 5.9, 5.1).normalize(); // the viewing angle

// Dark ground that catches the light and the book's shadow.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: '#2a2030', roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// ---- Lights ----------------------------------------------------------------
// Ambient: soft light from everywhere, so shadows are never pitch black.
const ambient = new THREE.AmbientLight('#fff4e6', 1.1);
scene.add(ambient);
// Spot: the main light from above-left. Makes a pool of light on the table
// and casts the shadows (including a turning page's shadow on the pages below).
const spot = new THREE.SpotLight('#fff1dc', 140, 0, 0.55, 0.75, 2);
spot.position.set(-2.5, 9, 3.5);
spot.target.position.set(0.3, 0, 0);
spot.castShadow = true;
spot.shadow.mapSize.set(2048, 2048);
spot.shadow.camera.near = 4;
spot.shadow.camera.far = 20;
spot.shadow.bias = -0.0003;
spot.shadow.normalBias = 0.02;
scene.add(spot, spot.target);
// Fill: a cool, gentle light from the other side so the curl's far side isn't flat.
const fill = new THREE.DirectionalLight('#cdd6ff', 0.9);
fill.position.set(5, 5, -2);
scene.add(fill);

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

// The story text is drawn onto a canvas, and a canvas can't wait for a font:
// if Lora hasn't downloaded yet it silently uses a fallback font. So once Lora
// is ready, draw the text again.
function redrawText() {
  const ti = RIGHT_LAYERS.indexOf('text');
  rightPages.forEach((m) => m.userData.uniforms[`uLayer${ti}`].value.userData.redraw({ glow: settings.glow }));
}
document.fonts.load('50px "Lora"').then(redrawText);

// ---- The book --------------------------------------------------------------
// Each page is 2 x 3 units (the art is 2:3). The spine is at x = 0.
const PAGE_W = 2;
const PAGE_H = 3;
// Many thin strips across (80) so the page can bend smoothly; a few rows down (24)
// so the slightly diagonal curl ("corner lead") has joints too.
const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 80, 24);
geometry.translate(PAGE_W / 2, 0, 0); // left edge sits on the spine (x = 0)

// PAGE BLOCK: the stack of page edges under each side of the open book, so the
// book has thickness. Its outer corners are rounded to match the pages.
const BLOCK_T = 0.06; // thickness
const CORNER = 0.12;
function pageBlock(side) {
  // side = +1 for the right half, -1 for the left half
  const w = PAGE_W;
  const h = PAGE_H;
  const r = CORNER;
  const shape = new THREE.Shape();
  shape.moveTo(0, -h / 2);
  shape.lineTo(w - r, -h / 2);
  shape.quadraticCurveTo(w, -h / 2, w, -h / 2 + r);
  shape.lineTo(w, h / 2 - r);
  shape.quadraticCurveTo(w, h / 2, w - r, h / 2);
  shape.lineTo(0, h / 2);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: BLOCK_T, bevelEnabled: false, curveSegments: 8 });
  if (side < 0) geo.scale(-1, 1, 1);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: '#e4d6b8', roughness: 0.95, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
scene.add(pageBlock(1), pageBlock(-1));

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
    if (!mat) continue;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    // The shadow pass must curl the page too (see makeDepthMaterial).
    mesh.customDepthMaterial = makeDepthMaterial(mat.userData.uniforms);
    group.add(mesh);
  }
  scene.add(group);
  return { ...plan, group };
});
const S = sheets.length;

// Height of a sheet: on the right pile the top sheet is highest; once turned,
// the most recently turned sheet is highest on the left pile. In between, glide.
const GAP = 0.006; // tiny height difference between sheets so they don't flicker
const BASE = BLOCK_T + 0.002; // a hair above the page block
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
  paper: 0.6,
  hover: 0.3, // how strongly the layers follow the mouse (0 = off)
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
      u.uHover.value.set(hover.x * settings.hover, hover.y * settings.hover);
      u.uCurl.value = settings.curl;
      u.uLead.value = settings.lead;
      u.uGutter.value = settings.gutter;
      u.uPaperStrength.value = settings.paper;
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
  if (drag) return; // a page is in your hand
  if (current >= N - 1) return; // last spread
  turn(current + 1, 1);
  current++;
  onSpreadChange();
}

function prev() {
  if (drag) return;
  if (current <= 0) return; // first spread
  turn(current, 0);
  current--;
  onSpreadChange();
}

// Jump to any spread (from the dots): turn the pages one after another with a
// short stagger, so it riffles instead of all sheets moving at once.
function goTo(target) {
  const steps = target - current;
  for (let k = 0; k < Math.abs(steps); k++) {
    gsap.delayedCall(k * 0.18, steps > 0 ? next : prev);
  }
}

// ---- Dragging pages with the mouse (or a finger) ---------------------------
// Press on the right half of the book and drag left to turn forward; press on
// the left half and drag right to turn back. The page follows the pointer.
// Let go past halfway (or flick it) and the turn finishes; otherwise it falls back.
//
// To know where the pointer is ON THE TABLE (not just on the screen), we shoot
// a ray from the camera through the pointer and see where it hits a flat
// plane at the book's height. One-line reason: it accounts for perspective, so
// the page edge stays under your finger at any camera angle or screen size.
const raycaster = new THREE.Raycaster();
const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BASE);
const ndc = new THREE.Vector2();
const hit = new THREE.Vector3();
function tableX(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  return raycaster.ray.intersectPlane(tablePlane, hit) ? hit : null;
}

// Which sheet would a drag starting here turn? null = nothing to turn.
function dragTarget(p) {
  if (!p || Math.abs(p.x) > PAGE_W + 0.2 || Math.abs(p.z) > PAGE_H / 2 + 0.2) return null;
  if (p.x > 0 && current < N - 1) return { index: current + 1, dir: 1 }; // forward
  if (p.x < 0 && current > 0) return { index: current, dir: -1 }; // back
  return null;
}
const busy = () => sheets.some((s) => gsap.isTweening(s));

let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (busy()) return; // let a running turn finish first
  const p = tableX(e);
  const target = dragTarget(p);
  if (!target) return;
  canvas.setPointerCapture(e.pointerId); // keep getting moves even off the canvas
  const sheet = sheets[target.index];
  drag = { ...target, sheet, startX: p.x, startP: sheet.progress, track: [{ x: p.x, t: e.timeStamp }] };
  canvas.style.cursor = 'grabbing';
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    hoverTarget.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  }
  const p = tableX(e);
  if (!drag) {
    canvas.style.cursor = !busy() && dragTarget(p) ? 'grab' : '';
    return;
  }
  if (!p) return;
  // Dragging across the whole open book (2 page widths) = one full turn.
  const moved = (drag.startX - p.x) / (2 * PAGE_W);
  drag.sheet.progress = THREE.MathUtils.clamp(drag.startP + moved, 0, 1);
  drag.track.push({ x: p.x, t: e.timeStamp });
  if (drag.track.length > 6) drag.track.shift(); // only the last few moves count for a flick
});

function endDrag(e) {
  if (!drag) return;
  const { sheet, dir, track } = drag;
  drag = null;
  canvas.style.cursor = '';
  if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);

  // Flick speed, in table units per second (negative = moving left). Only the
  // last tenth of a second counts: flick, then hold still = not a flick.
  const recent = track.filter((m) => e.timeStamp - m.t < 100);
  const a = recent[0];
  const b = recent[recent.length - 1];
  const speed = a && b.t > a.t ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
  const towardTurn = -speed * dir; // positive = flicking the way the page turns
  const p = sheet.progress;
  let finish = dir === 1 ? p > 0.5 : p < 0.5; // past halfway?
  if (towardTurn > 2.5) finish = true;
  if (towardTurn < -2.5) finish = false;

  const to = dir === 1 ? (finish ? 1 : 0) : finish ? 0 : 1;
  gsap.to(sheet, {
    progress: to,
    // The page is already partly turned, so only animate the rest of the way.
    duration: settings.duration * Math.max(0.3, Math.abs(to - p)),
    ease: 'power2.out', // already moving, so no ease-in
    overwrite: true,
  });
  if (finish) {
    current += dir;
    onSpreadChange();
  }
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ---- Hover parallax ---------------------------------------------------------
// The layers lean a little toward the mouse. `hover` eases toward the mouse
// position each frame (so it glides instead of jumping).
const hover = new THREE.Vector2();
const hoverTarget = new THREE.Vector2();
document.documentElement.addEventListener('mouseleave', () => hoverTarget.set(0, 0)); // mouse left the window: relax

// ---- Arrow buttons + dots ----------------------------------------------------
const prevBtn = document.querySelector('.nav-prev');
const nextBtn = document.querySelector('.nav-next');
const dotsNav = document.querySelector('.dots');
prevBtn.addEventListener('click', prev);
nextBtn.addEventListener('click', next);
const dots = SPREADS.map((s, k) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', `Page ${k + 1}: ${s.title}`);
  b.addEventListener('click', () => goTo(k));
  dotsNav.appendChild(b);
  return b;
});

function onSpreadChange() {
  prevBtn.disabled = current === 0;
  nextBtn.disabled = current === N - 1;
  dots.forEach((d, k) => d.setAttribute('aria-current', k === current ? 'true' : 'false'));
  buildLayoutFolder(); // test panel follows the open spread
}

// ---- Test panel ----------------------------------------------------------
// Test panel (closed by default; press G to show/hide it).
const gui = new GUI({ title: 'Book: test panel' }).close();
gui.add({ prev }, 'prev').name('◀ previous spread (left arrow)');
gui.add({ next }, 'next').name('next spread ▶ (right arrow)');
gui.add(settings, 'duration', 0.4, 3, 0.05).name('turn duration (s)');
gui.add(settings, 'reveal', 0, 2, 0.05).name('reveal settle');
gui.add(settings, 'gutter', 0, 0.8, 0.01).name('spine shadow');

const curlFolder = gui.addFolder('curl').close();
curlFolder.add(settings, 'curl', 0, 4, 0.01).name('curl amount');
curlFolder.add(settings, 'lead', 0, 0.5, 0.01).name('corner lead');
curlFolder.add(settings, 'paper', 0, 1, 0.01).name('paper grain');
curlFolder.add(settings, 'wireframe').name('show mesh');

const lightFolder = gui.addFolder('lights').close();
lightFolder.add(ambient, 'intensity', 0, 3, 0.01).name('ambient');
lightFolder.add(spot, 'intensity', 0, 400, 1).name('spot');
lightFolder.add(fill, 'intensity', 0, 3, 0.01).name('fill');

const moveFolder = gui.addFolder('parallax: move per layer').close();
moveFolder.add(settings, 'hover', 0, 1, 0.01).name('follow mouse');
ALL.forEach((n) => moveFolder.add(move, n, -0.5, 0.5, 0.005));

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
onSpreadChange();

const textFolder = gui.addFolder('body text').close();
textFolder.add(settings, 'glow', 0, 1, 0.01).name('glow strength').onChange(redrawText);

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
  if (e.key === 'g' || e.key === 'G') gui.show(gui._hidden);
});

// For automated screenshots/testing: lets a script pose the book exactly.
window.__book = { sheets, next, prev, gsap, move, settings, hoverTarget, get current() { return current; } };

// ---- Render loop -----------------------------------------------------------
// Fit the book to the screen: move the camera back far enough that the open
// book (4 units wide, plus margin) fits across, with a minimum distance so a
// page standing up mid-turn still fits vertically.
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
  const needWidth = 4.9; // book + margin
  const distForWidth = needWidth / 2 / (Math.tan(halfFov) * camera.aspect);
  const dist = Math.max(distForWidth, 6.4);
  camera.position.copy(CAMERA_TARGET).addScaledVector(CAMERA_DIR, dist);
  camera.lookAt(CAMERA_TARGET);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop(() => {
  hover.lerp(hoverTarget, 0.06); // glide toward the mouse
  syncUniforms();
  renderer.render(scene, camera);
});
