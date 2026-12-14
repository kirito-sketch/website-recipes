// THE BOOK, as one reusable piece: createBook(canvas, options) draws the whole
// 3D storybook into any <canvas> and returns controls (next, prev, goTo...).
// Used by this experiment's full-screen page AND by the instructions site
// (its hero, its demos, and its /book/ page), so a fix here fixes both.
//
// How the book is built (this is how real books work):
//   fixed left board : back  = spread 1, left page
//   sheet 1          : front = spread 1, right page | back = spread 2, left page
//   sheet 2          : front = spread 2, right page | back = spread 3, left page
//   fixed right board: front = spread 3, right page
// Turning a sheet hides one spread and reveals the next. GSAP animates each
// sheet's own turn progress.
import * as THREE from 'three';
import { gsap } from 'gsap';
// The story text on the pages is set in Lora (self-hosted, Latin letters only).
import '@fontsource/lora/latin-400.css';
import { SPREADS, LEFT_LAYERS, RIGHT_LAYERS, MOVE, layerUrl, layoutFor } from './pages.js';
import { makeTextTexture } from './textLayer.js';
import { makePageMaterial, makeDepthMaterial } from './pageMaterial.js';

// Each page is 2 x 3 units (the art is 2:3). The spine is at x = 0.
export const PAGE_W = 2;
export const PAGE_H = 3;
const BLOCK_T = 0.06; // thickness of the page block
const CORNER = 0.12;
const GAP = 0.006; // tiny height difference between sheets so they don't flicker
const BASE = BLOCK_T + 0.002; // a hair above the page block
export const ALL_LAYERS = [...LEFT_LAYERS, ...RIGHT_LAYERS];

const DEFAULTS = {
  background: '#141018', // what's behind the book
  ground: '#2a2030', // the "table" the book lies on
  keyboard: 'window', // 'window' = arrow keys anywhere, 'canvas' = only when the book has focus, false = off
  drag: true, // drag pages with mouse or finger
  hover: true, // layers lean toward the mouse
  // Camera framing: how much width around the open book (4 units) to keep.
  fitWidth: 4.9,
  minDistance: 6.4,
  lift: 0, // move the book up this many pixels, to leave room for controls below it
  onChange: null, // called with the open spread's index after every change
  onRelease: null, // called when a dragged page is let go: { speed, progress, finish, flick }
};

export function createBook(canvas, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const events = new AbortController(); // removes every listener on dispose()
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal });

  // ---- Renderer, scene, camera ---------------------------------------------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  // PCFShadowMap: filtered (soft-edged) shadows. Three r18x removed
  // PCFSoftShadowMap and quietly falls back to this one anyway.
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.background);

  // Camera above the "table", looking down at an angle at the open book.
  // Its distance is worked out in resize() so the book fits any shape.
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  const CAMERA_TARGET = new THREE.Vector3(0, 0.45, 0.1);
  const CAMERA_DIR = new THREE.Vector3(0, 5.9, 5.1).normalize(); // the viewing angle

  // Ground that catches the light and the book's shadow.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: opts.ground, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- Lights ----------------------------------------------------------------
  // Ambient: soft light from everywhere, so shadows are never pitch black.
  const ambient = new THREE.AmbientLight('#fff4e6', 1.1);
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
  // Fill: a cool, gentle light from the other side so the curl's far side isn't flat.
  const fill = new THREE.DirectionalLight('#cdd6ff', 0.9);
  fill.position.set(5, 5, -2);
  scene.add(ambient, spot, spot.target, fill);

  // ---- Textures ------------------------------------------------------------
  // Keep downloaded pictures in memory, so a book made again (the recipe page's
  // demos come and go as you scroll) reuses them instead of downloading again.
  THREE.Cache.enabled = true;
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const textures = [];

  // An empty, fully transparent texture for layers that don't exist yet.
  const emptyTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  emptyTex.needsUpdate = true;

  function prepare(tex) {
    tex.colorSpace = THREE.SRGBColorSpace; // the art is in normal screen colours
    tex.anisotropy = maxAniso; // keeps the page sharp when seen at an angle
    textures.push(tex);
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
    const m = makePageMaterial(
      layers.map((n) => layerTexture(spread, n)),
      { back }
    );
    m.userData.spreadIndex = spreadIndex;
    m.userData.layers = layers;
    return m;
  }
  const leftPages = SPREADS.map((_, k) => makeSide(k, LEFT_LAYERS, true));
  const rightPages = SPREADS.map((_, k) => makeSide(k, RIGHT_LAYERS, false));

  // ---- Live settings ---------------------------------------------------------
  const settings = {
    duration: 1.4, // seconds per page turn
    ease: 'power2.inOut',
    reveal: 1, // how much a page "settles" as it's revealed (0 = off)
    glow: 0.6,
    gutter: 0.35,
    curl: 1.2,
    lead: 0.15,
    paper: 0.6,
    hover: opts.hover ? 0.3 : 0, // how strongly the layers follow the mouse (0 = off)
    parallax: 1, // multiplies every move factor (0 = flat, for comparisons)
    wireframe: false,
  };
  const move = { ...MOVE };
  const layouts = SPREADS.map((s) => Object.fromEntries(ALL_LAYERS.map((n) => [n, layoutFor(s, n)])));
  const show = Object.fromEntries(ALL_LAYERS.map((n) => [n, true]));

  // The story text is drawn onto a canvas, and a canvas can't wait for a font:
  // if Lora hasn't downloaded yet it silently uses a fallback font. So once Lora
  // is ready, draw the text again.
  function redrawText() {
    const ti = RIGHT_LAYERS.indexOf('text');
    rightPages.forEach((m) => m.userData.uniforms[`uLayer${ti}`].value.userData.redraw({ glow: settings.glow }));
  }
  document.fonts.load('50px "Lora"').then(redrawText);

  // ---- The book --------------------------------------------------------------
  // Many thin strips across (80) so the page can bend smoothly; a few rows down (24)
  // so the slightly diagonal curl ("corner lead") has joints too.
  const geometry = new THREE.PlaneGeometry(PAGE_W, PAGE_H, 80, 24);
  geometry.translate(PAGE_W / 2, 0, 0); // left edge sits on the spine (x = 0)

  // PAGE BLOCK: the stack of page edges under each side of the open book, so the
  // book has thickness. Its outer corners are rounded to match the pages.
  function pageBlock(side) {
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
  const blocks = [pageBlock(1), pageBlock(-1)];
  scene.add(...blocks);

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
  function sheetHeight(i, progress) {
    const right = BASE + (S - 1 - i) * GAP;
    const left = BASE + i * GAP;
    return right + (left - right) * progress;
  }

  // ---- Hover parallax state ----------------------------------------------------
  // The layers lean a little toward the mouse. `hover` eases toward the mouse
  // position each frame (so it glides instead of jumping).
  const hover = new THREE.Vector2();
  const hoverTarget = new THREE.Vector2();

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
      for (const [mat, parallax] of [
        [sheet.front, frontParallax],
        [sheet.back, backParallax],
      ]) {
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
          u.uXform.value[li].set(l.scale, l.x, l.y, move[name] * settings.parallax);
          u.uVisible.value[li] = show[name] ? 1 : 0;
        });
      }
    });
  }

  // ---- Turning pages (GSAP) -------------------------------------------------
  // Each sheet animates on its own, so clicking quickly just starts the next
  // sheet while the previous one is still in the air (like riffling a book).
  let current = 0; // which spread is open (0 = spread 1)
  let drag = null;
  const changed = () => opts.onChange?.(current);

  function turn(i, to) {
    gsap.to(sheets[i], {
      progress: to,
      duration: settings.duration,
      ease: settings.ease,
      overwrite: true, // if this sheet was already moving, take over smoothly
    });
  }
  function next() {
    if (drag || current >= N - 1) return; // a page is in your hand, or last spread
    turn(current + 1, 1);
    current++;
    changed();
  }
  function prev() {
    if (drag || current <= 0) return; // first spread
    turn(current, 0);
    current--;
    changed();
  }
  // Jump to any spread: turn the pages one after another with a short stagger,
  // so it riffles instead of all sheets moving at once.
  function goTo(target) {
    const steps = target - current;
    for (let k = 0; k < Math.abs(steps); k++) gsap.delayedCall(k * 0.18, steps > 0 ? next : prev);
  }

  // ---- Dragging pages with the mouse (or a finger) ---------------------------
  // Press on the right half of the book and drag left to turn forward; press on
  // the left half and drag right to turn back. The page follows the pointer.
  // Let go past halfway (or flick it) and the turn finishes; otherwise it falls back.
  //
  // To know where the pointer is ON THE TABLE (not just on the screen), we shoot
  // a ray from the camera through the pointer and see where it hits a flat
  // plane at the book's height. It accounts for perspective, so the page edge
  // stays under your finger at any camera angle or canvas size.
  const raycaster = new THREE.Raycaster();
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BASE);
  const ndc = new THREE.Vector2();
  const hit = new THREE.Vector3();
  function pointerNdc(e, out) {
    const r = canvas.getBoundingClientRect();
    return out.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  function tableX(e) {
    raycaster.setFromCamera(pointerNdc(e, ndc), camera);
    return raycaster.ray.intersectPlane(tablePlane, hit) ? hit : null;
  }
  function dragTarget(p) {
    if (!opts.drag || !p || Math.abs(p.x) > PAGE_W + 0.2 || Math.abs(p.z) > PAGE_H / 2 + 0.2) return null;
    if (p.x > 0 && current < N - 1) return { index: current + 1, dir: 1 }; // forward
    if (p.x < 0 && current > 0) return { index: current, dir: -1 }; // back
    return null;
  }
  const busy = () => sheets.some((s) => gsap.isTweening(s));

  on(canvas, 'pointerdown', (e) => {
    if (busy()) return; // let a running turn finish first
    const p = tableX(e);
    const target = dragTarget(p);
    if (!target) return;
    canvas.setPointerCapture(e.pointerId); // keep getting moves even off the canvas
    const sheet = sheets[target.index];
    drag = { ...target, sheet, startX: p.x, startP: sheet.progress, track: [{ x: p.x, t: e.timeStamp }] };
    canvas.style.cursor = 'grabbing';
  });

  on(canvas, 'pointermove', (e) => {
    if (e.pointerType === 'mouse') pointerNdc(e, hoverTarget);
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

    opts.onRelease?.({ speed: towardTurn, progress: p, dir, finish, flick: Math.abs(towardTurn) > 2.5 });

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
      changed();
    }
  }
  on(canvas, 'pointerup', endDrag);
  on(canvas, 'pointercancel', endDrag);
  on(canvas, 'pointerleave', (e) => e.pointerType === 'mouse' && hoverTarget.set(0, 0)); // relax

  // ---- Keyboard ----------------------------------------------------------------
  if (opts.keyboard) {
    const keyTarget = opts.keyboard === 'canvas' ? canvas : window;
    on(keyTarget, 'keydown', (e) => {
      if (e.key === 'ArrowRight') {
        next();
        if (opts.keyboard === 'canvas') e.preventDefault();
      }
      if (e.key === 'ArrowLeft') {
        prev();
        if (opts.keyboard === 'canvas') e.preventDefault();
      }
    });
  }

  // ---- Size and render loop ------------------------------------------------------
  // Fit the book to the canvas: move the camera back far enough that the open
  // book (4 units wide, plus margin) fits across, with a minimum distance so a
  // page standing up mid-turn still fits vertically.
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
    const distForWidth = opts.fitWidth / 2 / (Math.tan(halfFov) * camera.aspect);
    const dist = Math.max(distForWidth, opts.minDistance);
    camera.position.copy(CAMERA_TARGET).addScaledVector(CAMERA_DIR, dist);
    camera.lookAt(CAMERA_TARGET);
    // Shift the picture (not the book) so it sits higher in the canvas.
    if (opts.lift) camera.setViewOffset(w, h, 0, opts.lift, w, h);
    camera.updateProjectionMatrix();
  }
  const sizeWatcher = new ResizeObserver(resize);
  sizeWatcher.observe(canvas);
  resize();

  function frame() {
    hover.lerp(hoverTarget, 0.06); // glide toward the mouse
    syncUniforms();
    renderer.render(scene, camera);
  }
  let running = false;
  function start() {
    if (running) return;
    running = true;
    renderer.setAnimationLoop(frame);
  }
  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }
  start();

  // Free the graphics memory (browsers allow only a few 3D canvases at once).
  function dispose() {
    stop();
    events.abort();
    sizeWatcher.disconnect();
    gsap.killTweensOf(sheets);
    geometry.dispose();
    blocks.forEach((b) => {
      b.geometry.dispose();
      b.material.dispose();
    });
    ground.geometry.dispose();
    ground.material.dispose();
    [...leftPages, ...rightPages].forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.forceContextLoss(); // give the browser its 3D slot back now, not whenever it gets round to it
  }

  return {
    renderer,
    scene,
    camera,
    lights: { ambient, spot, fill },
    sheets,
    settings,
    move,
    layouts,
    show,
    hoverTarget,
    spreads: SPREADS,
    count: N,
    get current() {
      return current;
    },
    next,
    prev,
    goTo,
    redrawText,
    resize,
    start,
    stop,
    dispose,
  };
}
