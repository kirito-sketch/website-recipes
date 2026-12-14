// Step a: an empty, dark 3D scene with a camera looking down at a ground.
// Later steps add the book on top of this.
import * as THREE from 'three';

const canvas = document.getElementById('scene');

// The renderer draws the 3D scene into the canvas.
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
scene.background = new THREE.Color('#141018');

// Camera: slightly above the "table", looking down at where the book will sit.
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0, 9, 7);
camera.lookAt(0, 0, 0);

// A dark ground plane so we can see the scene is alive.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshBasicMaterial({ color: '#221a2a' })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

// A small marker where the book's spine will be. Temporary, removed in step b.
const marker = new THREE.Mesh(
  new THREE.BoxGeometry(0.3, 0.3, 0.3),
  new THREE.MeshNormalMaterial()
);
marker.position.y = 0.15;
scene.add(marker);

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((time) => {
  marker.rotation.y = time * 0.001;
  renderer.render(scene, camera);
});
