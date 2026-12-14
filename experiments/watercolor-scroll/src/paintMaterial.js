// The "paint-in" material: how a picture appears as if wet watercolour were
// spreading across the paper.
//
// The idea in plain words:
//  1. Every point of the picture gets a number between 0 and 1 that says WHEN
//     the paint reaches it. Points near the starting spot (the "origin") get
//     small numbers; far points get big ones. Then we stir in some noise
//     (random blotches), so the edge isn't a neat circle but a ragged,
//     wandering shape, like water finding its way through paper fibres.
//  2. One slider, reveal (0 to 1), moves a "wet edge" through those numbers.
//     Where the edge has passed, the picture shows. Where it hasn't, paper.
//  3. Right behind the edge the paint is still wet: darker and richer. It
//     lightens as it "dries". Real watercolour does this.
//  4. Pigment pools at the edge of a wet wash and dries darker there: the
//     "rim". We darken a thin band just inside the edge.
//
// Everything runs on the graphics card (a "shader"), once per pixel, every
// frame, so it stays smooth.

import * as THREE from 'three';

// Settings that look good; the test page (paint-test.html) lets you change them.
export const PAINT_DEFAULTS = {
  edge: 0.035,       // how soft the wet edge is
  ragged: 0.55,      // how much the noise breaks up the edge (0 = neat circle)
  noiseScale: 3.2,   // size of the blotches (bigger number = smaller blotches)
  grain: 0.06,       // fine, fibrous breakup right at the edge
  rim: 0.75,         // how dark the pigment rim is
  wet: 0.6,          // how much darker and richer wet paint is
  dryTime: 0.25,     // how far behind the edge paint stays wet
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uReveal;
  uniform float uEdge;
  uniform float uRagged;
  uniform float uNoiseScale;
  uniform float uGrain;
  uniform float uRim;
  uniform float uWet;
  uniform float uDryTime;
  uniform vec2 uOrigin;
  uniform float uAspect;
  uniform float uMaxDist;
  uniform float uSeed;
  uniform float uSoft;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uWave;
  uniform float uDebug;
  varying vec2 vUv;

  // Value noise: smooth random hills and valleys.
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Layers of noise at smaller and smaller sizes: blotches with ragged detail.
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < OCTAVES; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }

  void main() {
    // Idle motion for water: a slow sideways shimmer (0 = off).
    vec2 uv = vUv;
    uv.x += sin(uv.y * 38.0 + uTime * 0.9) * 0.0016 * uWave;
    uv.y += sin(uv.x * 23.0 + uTime * 0.6) * 0.0009 * uWave;
    vec4 tex = texture2D(uMap, uv);

    // 1. When does the paint arrive here? Distance from the origin, stirred with noise.
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    float dist = length((vUv - uOrigin) * vec2(uAspect, 1.0)) / uMaxDist;
    // Noise sits mostly between 0.25 and 0.75; stretch it to use the full 0 to 1.
    float blotch = clamp((fbm(q * uNoiseScale + uSeed) - 0.5) * 1.8 + 0.5, 0.0, 1.0);
    float fibre = noise(q * uNoiseScale * 9.0 + uSeed * 1.7) - 0.5;
    float field = mix(dist, blotch, uRagged) + fibre * uGrain;

    // 2. Where is the wet edge now? reveal 0 = before any paint, 1 = all dry.
    float front = uReveal * (1.0 + uEdge + uDryTime + 0.15) - uEdge;
    float paint = 1.0 - smoothstep(front - uEdge, front, field);

    // 3. Wet paint behind the edge: darker and richer, then it dries.
    float age = front - field;
    float wet = 1.0 - smoothstep(0.0, uDryTime, age);
    vec3 col = tex.rgb;
    col = mix(col, pow(col, vec3(1.0 + uWet)), wet * paint);

    // 4. The pigment rim: a thin dark band just inside the edge.
    float rim = paint * (1.0 - smoothstep(0.0, uEdge * 1.4, age));
    col = mix(col, col * col, uRim * rim);

    // Pictures that are rectangles get ragged, faded edges so they sit on the paper.
    float soft = 1.0;
    if (uSoft > 0.0) {
      float d = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      // Noise only pulls the edge inward, so the very edge is always fully clear.
      // (Pushing outward too left a faint straight cut where it reached the edge.)
      d -= blotch * uSoft * 0.7;
      soft = smoothstep(0.0, uSoft, d);
    }

    gl_FragColor = vec4(col, tex.a * paint * soft * uOpacity);
    // Test page only: show the "when does the paint arrive" map in grey
    // (black = first, white = last), and the wet edge in red.
    if (uDebug > 0.5) gl_FragColor = vec4(mix(vec3(field), vec3(0.9, 0.1, 0.1), rim), 1.0);
    #include <colorspace_fragment>
  }
`;

// origin: where the paint starts, in picture coordinates (0,0 = bottom left, 1,1 = top right).
export function createPaintMaterial({ map = null, aspect = 1, origin = [0.5, 0.4], seed = Math.random() * 100, soft = 0, octaves = 5, wave = 0 } = {}) {
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: { OCTAVES: octaves },
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: map },
      uReveal: { value: 0 },
      uEdge: { value: PAINT_DEFAULTS.edge },
      uRagged: { value: PAINT_DEFAULTS.ragged },
      uNoiseScale: { value: PAINT_DEFAULTS.noiseScale },
      uGrain: { value: PAINT_DEFAULTS.grain },
      uRim: { value: PAINT_DEFAULTS.rim },
      uWet: { value: PAINT_DEFAULTS.wet },
      uDryTime: { value: PAINT_DEFAULTS.dryTime },
      uOrigin: { value: new THREE.Vector2(...origin) },
      uAspect: { value: aspect },
      uMaxDist: { value: 1 },
      uSeed: { value: seed },
      uSoft: { value: soft },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
      uWave: { value: wave },
      uDebug: { value: 0 },
    },
  });
  setAspect(material, aspect);
  return material;
}

// The picture's shape matters: distances are measured in real proportions, so
// the paint spreads as a blob, not a stretched oval.
export function setAspect(material, aspect) {
  const u = material.uniforms;
  u.uAspect.value = aspect;
  const o = u.uOrigin.value;
  const corners = [[0, 0], [1, 0], [0, 1], [1, 1]];
  u.uMaxDist.value = Math.max(...corners.map(([x, y]) => Math.hypot((x - o.x) * aspect, y - o.y)));
}

export function setOrigin(material, x, y) {
  material.uniforms.uOrigin.value.set(x, y);
  setAspect(material, material.uniforms.uAspect.value);
}
