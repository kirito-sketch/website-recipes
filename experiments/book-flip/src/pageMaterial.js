// One material that draws ALL of a page's layers.
//
// We start from a standard Three.js material and inject our own shader code
// (onBeforeCompile) instead of writing a shader from scratch. Reason: in step f
// we switch the base to a lit material and get Three's lights and shadows for
// free, without rewriting this layer code.
//
// For each layer the shader:
//  1. works out WHERE to read the image (layout: size + position fix-ups),
//  2. slides that spot sideways by  moveFactor x flipProgress  (the parallax),
//  3. blends the layer on top using its transparency:
//       colour = mix(colour, layer.rgb, layer.alpha)
import * as THREE from 'three';

export const LAYER_COUNT = 6; // 5 painted layers + 1 text layer

export function makePageMaterial(textures) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

  // Values we can change from JavaScript while it runs.
  const uniforms = {
    uProgress: { value: 0 }, // flip progress, 0 (flat) to 1 (turned)
    uVisible: { value: new Array(LAYER_COUNT).fill(1) }, // 1 = show, 0 = hide (testing)
    // Per layer: (scale, shiftX, shiftY, moveFactor)
    uXform: { value: Array.from({ length: LAYER_COUNT }, () => new THREE.Vector4(1, 0, 0, 0)) },
  };
  textures.forEach((tex, i) => {
    uniforms[`uLayer${i}`] = { value: tex };
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // Vertex shader: pass the page's texture coordinates (uv) to the fragment shader.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPageUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPageUv = uv;');

    const samplers = Array.from({ length: LAYER_COUNT }, (_, i) => `uniform sampler2D uLayer${i};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vPageUv;
${samplers}
uniform float uProgress;
uniform float uVisible[${LAYER_COUNT}];
uniform vec4 uXform[${LAYER_COUNT}];

// Where on the layer image this point of the page should read from.
vec2 layerUv(vec4 xf) {
  vec2 uv = (vPageUv - 0.5 - xf.yz) / xf.x + 0.5; // undo size + position fix-ups
  uv.x += xf.w * uProgress;                       // parallax slide
  return uv;
}

vec3 addLayer(vec3 colour, sampler2D layer, vec4 xf, float visible) {
  vec2 uv = layerUv(xf);
  vec4 c = texture2D(layer, uv);
  // Outside the image = nothing (stops edge pixels smearing across the page).
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return mix(colour, c.rgb, c.a * inside * visible);
}`
      )
      .replace(
        '#include <map_fragment>',
        `
vec3 pageColour = texture2D(uLayer0, layerUv(uXform[0])).rgb * uVisible[0];
${Array.from({ length: LAYER_COUNT - 1 }, (_, k) => `pageColour = addLayer(pageColour, uLayer${k + 1}, uXform[${k + 1}], uVisible[${k + 1}]);`).join('\n')}
diffuseColor.rgb = pageColour;
`
      );
  };

  material.userData.uniforms = uniforms;
  return material;
}
