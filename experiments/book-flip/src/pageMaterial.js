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
//
// And in the VERTEX shader it bends the page (the curl), see CURL_GLSL below.
import * as THREE from 'three';

// THE CURL
// The page is a mesh of thin vertical strips. Each point is a distance s from
// the spine. We give every point an angle: 0 = lying flat on the right,
// PI (180 degrees) = lying flat on the left.
//   angle at the spine:      a0 = PI * progress^(1+curl)        (rises late)
//   angle at the outer edge: a1 = PI * (1 - (1-progress)^(1+curl)) (rises early)
// In between, the angle changes evenly, which bends the page into a circular
// arc. We then "walk" along the arc to find each point's position, so the
// page never stretches: it stays exactly as wide as it was.
// curl = 0 turns it like a stiff card; bigger values curl it more.
// "lead" makes the near (bottom) corner lift a little earlier than the top.
const CURL_GLSL = /* glsl */ `
uniform float uProgress;
uniform float uCurl;
uniform float uLead;
uniform float uPageW;
uniform float uPageH;
varying vec3 vCurlNormal;
vec3 curledPos;
vec3 curledNormal;

void curlPage(vec3 p) {
  float s = p.x;                                   // distance from spine
  float t = p.y / uPageH + 0.5;                    // 0 = near (bottom) edge, 1 = far (top) edge
  float pr = clamp(uProgress + uLead * (0.5 - t) * sin(PI * uProgress), 0.0, 1.0);
  float e = 1.0 + uCurl;
  float a0 = PI * pow(pr, e);
  float a1 = PI * (1.0 - pow(1.0 - pr, e));
  float k = (a1 - a0) / uPageW;                    // how fast the angle changes = how curved
  float x, z;
  if (abs(k) < 1e-4) {                             // (nearly) flat: a straight line
    x = s * cos(a0);
    z = s * sin(a0);
  } else {                                         // an arc
    x = (sin(a0 + k * s) - sin(a0)) / k;
    z = (cos(a0) - cos(a0 + k * s)) / k;
  }
  float angle = a0 + k * s;
  curledPos = vec3(x, p.y, z + p.z);
  curledNormal = vec3(-sin(angle), 0.0, cos(angle)); // which way the surface faces
}
`;

export const LAYER_COUNT = 6; // 5 painted layers + 1 text layer

export function makePageMaterial(textures) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

  // Values we can change from JavaScript while it runs.
  const uniforms = {
    uProgress: { value: 0 }, // flip progress, 0 (flat) to 1 (turned): drives the curl
    // Parallax amount, kept separate from the curl so the page UNDER a turning
    // page can settle its layers (-1 -> 0) while it stays flat. Usually = progress.
    uParallax: { value: 0 },
    uCurl: { value: 1.2 }, // 0 = stiff card, higher = curlier
    uLead: { value: 0.15 }, // near corner leads the turn
    uPageW: { value: 2 },
    uPageH: { value: 3 },
    uFakeShade: { value: 1 }, // temporary shading so the curl is visible before real lights (step f)
    uPaper: { value: new THREE.Color('#efe4cc') }, // back of the page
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
    // Vertex shader: bend the page, and pass the texture coordinates (uv) on.
    // uv_vertex runs first in Three's shader, so we curl there and then hand
    // the result to Three's position (begin_vertex) and normal steps.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPageUv;\n${CURL_GLSL}`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPageUv = uv;\ncurlPage(position);\nvCurlNormal = curledNormal;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = curledNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = curledPos;');

    const samplers = Array.from({ length: LAYER_COUNT }, (_, i) => `uniform sampler2D uLayer${i};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vPageUv;
varying vec3 vCurlNormal;
${samplers}
uniform float uParallax;
uniform float uFakeShade;
uniform vec3 uPaper;
uniform float uVisible[${LAYER_COUNT}];
uniform vec4 uXform[${LAYER_COUNT}];

// Where on the layer image this point of the page should read from.
vec2 layerUv(vec4 xf) {
  vec2 uv = (vPageUv - 0.5 - xf.yz) / xf.x + 0.5; // undo size + position fix-ups
  uv.x += xf.w * uParallax;                       // parallax slide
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
// The back of the page is plain paper.
if (!gl_FrontFacing) pageColour = uPaper;

// TEMPORARY fake light so you can see the bend before step f adds real lights:
// surfaces facing up-and-towards-us are brighter, ones turned away are darker.
vec3 n = normalize(vCurlNormal) * (gl_FrontFacing ? 1.0 : -1.0);
float shade = 0.55 + 0.45 * max(dot(n, normalize(vec3(-0.35, -0.3, 1.0))), 0.0);
pageColour *= mix(1.0, shade, uFakeShade);

diffuseColor.rgb = pageColour;
`
      );
  };

  material.userData.uniforms = uniforms;
  return material;
}
