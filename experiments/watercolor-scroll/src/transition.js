// The change from one scene to the next: a watercolour bleed.
//
// The idea in plain words:
//  1. Each scene is drawn to its own hidden picture (a "render target"), with
//     all its layers already stacked. So the change is between two finished
//     paintings, and no layer of the old scene shows through gaps in the new one.
//  2. A full-screen shader mixes the two pictures. Like the paint-in, every
//     point gets a number that says WHEN the new scene reaches it: mostly
//     noise (blotches), plus a little "lower first", so the new scene seeps up
//     from the bottom like water soaking into paper.
//  3. One value, mix (0 to 1), follows the scroll exactly between two verses.
//     Behind the moving edge the new scene shows; ahead of it, the old one.
//  4. Right at the edge, pigment pools: a faint darker rim, and the old
//     painting smudges a little, as if the wet edge were pushing it along.

import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0); // covers the whole screen
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D tA;    // the scene we're leaving
  uniform sampler2D tB;    // the scene arriving
  uniform float uMix;      // 0 = all A, 1 = all B
  uniform float uAspect;
  uniform float uSoft;     // how soft the bleeding edge is
  uniform float uSeed;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    // When does the new scene arrive here? Blotches, a little lower first,
    // and a fine fibre texture right at the edge.
    float blotch = clamp((fbm(q * 1.8 + uSeed) - 0.5) * 1.8 + 0.5, 0.0, 1.0);
    float fibre = noise(q * 40.0 + uSeed) - 0.5;
    float field = mix(vUv.y, blotch, 0.7) + fibre * 0.03;

    // Where is the edge? It starts below 0 and ends above 1, so mix 0 and 1
    // show exactly one scene each.
    float front = uMix * (1.0 + 2.0 * uSoft) - uSoft;
    float m = 1.0 - smoothstep(front - uSoft, front + uSoft, field);

    // Near the edge, the old painting is nudged along by the wet front.
    float near = exp(-pow((field - front) / uSoft, 2.0));
    vec2 push = vec2(blotch - 0.5, 0.6) * 0.012 * near;
    vec4 a = texture2D(tA, vUv - push);
    vec4 b = texture2D(tB, vUv);
    vec3 col = mix(a.rgb, b.rgb, m);

    // Pigment pools just inside the new wash: a faint darker rim.
    float rim = m * (1.0 - m) * 4.0;
    col *= 1.0 - 0.1 * rim;

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createTransition() {
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tA: { value: null },
      tB: { value: null },
      uMix: { value: 0 },
      uAspect: { value: 1 },
      uSoft: { value: 0.09 },
      uSeed: { value: 3.1 },
    },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const camera = new THREE.Camera(); // not used: the quad already covers the screen
  return { scene, camera, material };
}
