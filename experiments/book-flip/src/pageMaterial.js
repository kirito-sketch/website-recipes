// One material that draws ALL the layers of ONE side of a page.
//
// We start from Three's standard LIT material (MeshStandardMaterial) and inject
// our own shader code (onBeforeCompile) instead of writing a shader from
// scratch. Reason: we get Three's lights and shadows for free, and only replace
// the parts we need (the curl and the layer stacking).
//
// For each layer the FRAGMENT shader:
//  1. works out WHERE to read the image (layout: size + position fix-ups),
//  2. slides that spot sideways by  moveFactor x parallax  (the parallax),
//     plus a small  moveFactor x mouse  shift (hover parallax),
//  3. blends the layer on top using its transparency:
//       colour = mix(colour, layer.rgb, layer.alpha)
//
// The VERTEX shader bends the page (the curl), see CURL_GLSL below.
//
// Each sheet of the book has two of these materials: one for its front
// (a right-hand page) and one for its back (a left-hand page once turned).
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
  curledNormal = vec3(-sin(angle), 0.0, cos(angle)); // which way the front surface faces
}
`;

// ROUNDED CORNERS: only the OUTER corners of a page are rounded (the spine side
// stays square, like the reference). Returns the distance to the rounded edge:
// negative = inside the page, positive = outside (cut away).
const CORNER_GLSL = /* glsl */ `
uniform float uCorner;
float cornerDist(vec2 uv) {
  vec2 p = vec2(uv.x * uPageW, uv.y * uPageH);            // position on the page in units
  vec2 q = vec2(max(p.x - (uPageW - uCorner), 0.0),
                max(max(uCorner - p.y, p.y - (uPageH - uCorner)), 0.0));
  return length(q) - uCorner;
}
`;

/**
 * @param textures  one texture per layer, back to front
 * @param options.back  true for the BACK of a sheet (a left-hand page once turned).
 *   The back is seen from behind, so we flip the images left-right to read correctly.
 */
export function makePageMaterial(textures, { back = false } = {}) {
  const count = textures.length;
  const material = new THREE.MeshStandardMaterial({
    side: back ? THREE.BackSide : THREE.FrontSide,
    roughness: 0.85, // paper is matte
    metalness: 0,
    // Soft, smooth edges on the rounded corners: the corner mask is used as
    // transparency, and "alpha to coverage" turns it into anti-aliased edges
    // without the sorting problems of real transparency.
    alphaToCoverage: true,
  });

  // Values we can change from JavaScript while it runs.
  const uniforms = {
    uProgress: { value: 0 }, // the sheet's turn, 0 (flat right) to 1 (flat left): drives the curl
    // Parallax, kept separate from the curl so a page can settle its layers
    // while it lies still (e.g. the page revealed under a turning page).
    uParallax: { value: 0 },
    // Hover parallax: a small shift that follows the mouse while the book is
    // still, so you can tell the layers apart before turning a page.
    // Multiplied by each layer's move factor, like the turn parallax.
    uHover: { value: new THREE.Vector2() },
    uCurl: { value: 1.2 }, // 0 = stiff card, higher = curlier
    uLead: { value: 0.15 }, // near corner leads the turn
    uPageW: { value: 2 },
    uPageH: { value: 3 },
    uGutter: { value: 0.35 }, // darkening near the spine, like a real book's fold
    uCorner: { value: 0.12 }, // corner radius, in page units (page is 2 x 3)
    uPaperTex: { value: PAPER_TEXTURE }, // fine paper grain
    uPaperStrength: { value: 0.6 },
    uVisible: { value: new Array(count).fill(1) }, // 1 = show, 0 = hide (testing)
    // Per layer: (scale, shiftX, shiftY, moveFactor)
    uXform: { value: Array.from({ length: count }, () => new THREE.Vector4(1, 0, 0, 0)) },
  };
  textures.forEach((tex, i) => {
    uniforms[`uLayer${i}`] = { value: tex };
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // Vertex shader: bend the page, and pass the texture coordinates (uv) on.
    // uv_vertex runs first in Three's shader, so we curl there and then hand
    // the result to Three's position (begin_vertex) and normal steps.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPageUv;\n${CURL_GLSL}`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPageUv = uv;\ncurlPage(position);')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = curledNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = curledPos;');

    const samplers = Array.from({ length: count }, (_, i) => `uniform sampler2D uLayer${i};`).join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec2 vPageUv;
${samplers}
uniform float uParallax;
uniform vec2 uHover;
uniform float uGutter;
uniform float uPageW;
uniform float uPageH;
uniform sampler2D uPaperTex;
uniform float uPaperStrength;
${CORNER_GLSL}
uniform float uVisible[${count}];
uniform vec4 uXform[${count}];

// The point on the artwork this pixel shows. On the back of a sheet the page
// is seen from behind, so left and right swap: flip u.
vec2 artUv() {
  return vec2(${back ? '1.0 - vPageUv.x' : 'vPageUv.x'}, vPageUv.y);
}

// Where on the layer image this point of the page should read from.
vec2 layerUv(vec4 xf) {
  vec2 uv = (artUv() - 0.5 - xf.yz) / xf.x + 0.5; // undo size + position fix-ups
  uv.x += xf.w * uParallax;                         // parallax slide (page turn)
  uv += xf.w * uHover;                              // parallax shift (mouse)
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
${Array.from({ length: count - 1 }, (_, k) => `pageColour = addLayer(pageColour, uLayer${k + 1}, uXform[${k + 1}], uVisible[${k + 1}]);`).join('\n')}

// Gutter: a soft shadow along the spine, where the paper curves into the fold.
// vPageUv.x is the distance from the spine (0) to the outer edge (1) on both sides.
pageColour *= 1.0 - uGutter * (1.0 - smoothstep(0.0, 0.12, vPageUv.x));

// Paper grain: a tiling noise texture multiplied over everything, so the
// flat digital art feels printed on paper.
float grain = texture2D(uPaperTex, vPageUv * vec2(uPageW, uPageH) * 0.6).r;
pageColour *= mix(1.0, grain, uPaperStrength);

// Rounded outer corners: fade to transparent just outside the curve.
float d = cornerDist(vPageUv);
float aa = max(fwidth(d), 1e-4); // never 0: smoothstep with equal edges is undefined on the GPU
diffuseColor.a = 1.0 - smoothstep(-aa, aa, d);

diffuseColor.rgb = pageColour;
`
      );
  };

  material.userData.uniforms = uniforms;
  return material;
}

// SHADOWS: Three draws shadows in a separate pass with its own simple material
// that knows nothing about our curl. Without this, a curling page would cast
// the shadow of a FLAT page. So the shadow pass gets the same curl (sharing the
// same values) and the same rounded corners.
export function makeDepthMaterial(uniforms) {
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPageUv;\n${CURL_GLSL}`)
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvPageUv = uv;\ncurlPage(position);')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = curledNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = curledPos;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPageUv;\nuniform float uPageW;\nuniform float uPageH;\n${CORNER_GLSL}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (cornerDist(vPageUv) > 0.0) discard;');
  };
  return depth;
}

// PAPER GRAIN: made once in code (no image file): random speckles plus faint
// horizontal fibres, values around 1.0 so it only slightly darkens/lightens.
function makePaperTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 236 + Math.random() * 19; // mostly light grey to white
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 140; i++) {
    ctx.strokeStyle = Math.random() > 0.5 ? '#000' : '#fff';
    ctx.lineWidth = Math.random() * 1.2;
    const y = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(Math.random() * size, y);
    ctx.lineTo(Math.random() * size, y + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const PAPER_TEXTURE = makePaperTexture();
