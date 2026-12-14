// The poem: each stanza's lines appear one by one as you drift into its scene,
// fading in and coming into focus (from blurred to sharp), then the whole
// stanza fades and blurs away as you leave.
//
// Unlike the paint, this follows the scroll exactly ("scrubbed"): scroll half
// a line further and the line is half there. Reading is something you control.

import { SCENES, SEGMENTS, sceneArrive, sceneLeave } from './scenes.js';

const ONE = 1 / SEGMENTS; // the scroll between two camera stops
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t); // gentle start and finish

export function setupPoem({ reducedMotion = false } = {}) {
  const title = document.querySelector('.title');
  const ending = document.querySelector('.ending');
  const stanzas = [...document.querySelectorAll('.stanza')].map((el) => {
    const i = Number(el.dataset.scene);
    const lines = [...el.querySelectorAll('.line, .stanza-num')];
    // Lines arrive between just before the camera reaches the scene and its
    // middle stop. The last stanza never leaves.
    const inFrom = i === 0 ? 0.012 : sceneArrive(i) - 0.35 * ONE;
    const inTo = sceneArrive(i) + 0.9 * ONE;
    const outFrom = i === SCENES.length - 1 ? Infinity : sceneLeave(i) + 0.05 * ONE;
    return { el, lines, inFrom, inTo, outFrom, last: [] };
  });

  const LINE = 0.4 * ONE;  // how much scroll one line takes to appear
  const OUT = 0.35 * ONE;  // how much scroll the stanza takes to leave

  function style(node, shown, cache, k) {
    // Only touch the page when something changed: cheaper, smoother.
    const v = Math.round(shown * 100) / 100;
    if (cache[k] === v) return;
    cache[k] = v;
    node.style.opacity = v;
    if (reducedMotion) return;
    node.style.filter = v >= 1 ? 'none' : `blur(${((1 - v) * 7).toFixed(1)}px)`;
    node.style.transform = v >= 1 ? 'none' : `translateY(${((1 - v) * 10).toFixed(1)}px)`;
  }

  return function update(progress) {
    // The title is there at the very top and fades as you start to scroll.
    const t = 1 - clamp01(progress / 0.012);
    title.style.opacity = t;
    title.style.visibility = t <= 0 ? 'hidden' : 'visible';

    for (const s of stanzas) {
      const n = s.lines.length;
      const step = (s.inTo - s.inFrom - LINE) / Math.max(1, n - 1);
      const out = ease(clamp01((progress - s.outFrom) / OUT));
      s.el.style.visibility = progress < s.inFrom - 0.001 || out >= 1 ? 'hidden' : 'visible';
      let most = 0;
      s.lines.forEach((line, k) => {
        const shown = ease(clamp01((progress - (s.inFrom + k * step)) / LINE)) * (1 - out);
        most = Math.max(most, shown);
        style(line, shown, s.last, k);
      });
      // The paper wash behind the words comes and goes with the first words.
      const wash = Math.round(most * 100) / 100;
      if (s.wash !== wash) { s.wash = wash; s.el.style.setProperty('--wash', wash); }
    }

    const e = ease(clamp01((progress - 0.985) / 0.012));
    ending.style.opacity = e;
    ending.style.visibility = e <= 0 ? 'hidden' : 'visible';
  };
}
