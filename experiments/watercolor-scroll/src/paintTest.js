// Step c test page: one picture, painted in by the paint-in material, with sliders.
import * as THREE from 'three';
import GUI from 'lil-gui';
import gsap from 'gsap';
import { createPaintMaterial, setOrigin, PAINT_DEFAULTS } from './paintMaterial.js';

const ART = ['2-ship', '1-mariner', '3-albatross', '2-ice-cliff', '1-pilings', '6-ship', '1-sky', '2-sky', '4-sky'];

const canvas = document.getElementById('sea');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0xf1ebdf);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 0, 14);

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);

const material = createPaintMaterial({ seed: 7.3 });
const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
scene.add(mesh);

const loader = new THREE.TextureLoader();
function show(name) {
  loader.load(`${import.meta.env.BASE_URL}art/${name}.webp`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const aspect = tex.image.width / tex.image.height;
    const h = Math.min(6, 9 / aspect);
    mesh.scale.set(h * aspect, h, 1);
    material.uniforms.uMap.value = tex;
    material.uniforms.uSoft.value = name.endsWith('-sky') ? 0.12 : 0;
    material.uniforms.uAspect.value = aspect;
    setOrigin(material, params.originX, params.originY);
  });
}

const params = {
  picture: ART[0],
  reveal: 0.55,
  ...PAINT_DEFAULTS,
  originX: 0.5,
  originY: 0.4,
  seconds: 3,
  timingMap: false,
  Play() {
    gsap.fromTo(params, { reveal: 0 }, { reveal: 1, duration: params.seconds, ease: 'none', onUpdate: () => gui.controllersRecursive().forEach((c) => c.updateDisplay()) });
  },
  'Reset to defaults'() {
    Object.assign(params, PAINT_DEFAULTS);
    gui.controllersRecursive().forEach((c) => c.updateDisplay());
  },
};

const gui = new GUI({ title: 'Paint-in' });
gui.add(params, 'picture', ART).onChange(show);
gui.add(params, 'reveal', 0, 1, 0.001);
gui.add(params, 'Play');
gui.add(params, 'seconds', 0.5, 8, 0.1).name('play length (s)');
const look = gui.addFolder('How the paint spreads');
look.add(params, 'edge', 0.01, 0.3, 0.005).name('edge softness');
look.add(params, 'ragged', 0, 1, 0.01).name('raggedness');
look.add(params, 'noiseScale', 0.5, 10, 0.1).name('blotch size (small →)');
look.add(params, 'grain', 0, 0.2, 0.005).name('fibre grain');
look.add(params, 'originX', 0, 1, 0.01).name('starts at (left → right)').onChange(() => setOrigin(material, params.originX, params.originY));
look.add(params, 'originY', 0, 1, 0.01).name('starts at (bottom → top)').onChange(() => setOrigin(material, params.originX, params.originY));
const wet = gui.addFolder('Wet paint');
wet.add(params, 'wet', 0, 1.5, 0.01).name('wet darkness');
wet.add(params, 'dryTime', 0.02, 0.6, 0.01).name('stays wet for');
wet.add(params, 'rim', 0, 1, 0.01).name('pigment rim');
gui.add(params, 'timingMap').name('Show the timing map');
gui.add(params, 'Reset to defaults');

show(params.picture);

gsap.ticker.add((time) => {
  const u = material.uniforms;
  u.uReveal.value = params.reveal;
  u.uEdge.value = params.edge;
  u.uRagged.value = params.ragged;
  u.uNoiseScale.value = params.noiseScale;
  u.uGrain.value = params.grain;
  u.uRim.value = params.rim;
  u.uWet.value = params.wet;
  u.uDryTime.value = params.dryTime;
  u.uDebug.value = params.timingMap ? 1 : 0;
  u.uTime.value = time;
  renderer.render(scene, camera);
});

window.__paint = { params, material, show };
