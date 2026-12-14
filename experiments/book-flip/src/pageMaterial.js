// One material that draws ALL of a page's layers.
//
// We start from a standard Three.js material and inject our own shader code
// (onBeforeCompile) instead of writing a shader from scratch. Reason: in step f
// we switch the base to a lit material and get Three's lights and shadows for
// free, without rewriting this layer code.
//
// The layer stacking: start with layer 0 (background), then for each layer on
// top, blend it in using its own transparency (alpha):
//   colour = mix(colour, layer.rgb, layer.alpha)
import * as THREE from 'three';

export const LAYER_COUNT = 6; // 5 painted layers + 1 text layer

export function makePageMaterial(textures) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

  // Values we can change from JavaScript while it runs.
  const uniforms = {
    uVisible: { value: new Array(LAYER_COUNT).fill(1) }, // 1 = show, 0 = hide (for testing)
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

    // Fragment shader: declare the layers, then replace the normal "texture map"
    // step with our layer stacking.
    const samplers = Array.from({ length: LAYER_COUNT }, (_, i) => `uniform sampler2D uLayer${i};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vPageUv;
${samplers}
uniform float uVisible[${LAYER_COUNT}];

vec3 addLayer(vec3 colour, sampler2D layer, float visible) {
  vec4 c = texture2D(layer, vPageUv);
  return mix(colour, c.rgb, c.a * visible);
}`
      )
      .replace(
        '#include <map_fragment>',
        `
vec3 pageColour = texture2D(uLayer0, vPageUv).rgb * uVisible[0];
${Array.from({ length: LAYER_COUNT - 1 }, (_, k) => `pageColour = addLayer(pageColour, uLayer${k + 1}, uVisible[${k + 1}]);`).join('\n')}
diffuseColor.rgb = pageColour;
`
      );
  };

  material.userData.uniforms = uniforms;
  return material;
}
