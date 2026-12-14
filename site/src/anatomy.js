// Step 2 demo: the book comes apart as you scroll.
//   stage 1 "spread": the open book
//   stage 2 "sheet":  one sheet lifts, showing a page on each side
//   stage 3 "layers": every page splits into its stack of pictures
//
// Built from plain HTML images with CSS 3D, not WebGL: the real book draws all
// its layers into one surface, so it can't pull them apart, and browsers only
// allow a few 3D canvases at once. Same pictures, same layout numbers.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SPREADS, layerUrl, layoutFor } from '../../experiments/book-flip/src/pages.js';

gsap.registerPlugin(ScrollTrigger);

const LEFT = ['background', 'midground', 'characters', 'foreground'];
const RIGHT = ['background-right', 'headline', 'text'];
const NAMES = {
  background: 'background',
  midground: 'midground',
  characters: 'characters',
  foreground: 'foreground',
  'background-right': 'background',
  headline: 'title',
  text: 'text, drawn by code',
};

// Where each stage sits on the scroll, from 0 (start) to 1 (end).
export const STAGES = {
  spread: { at: 0.12, state: { turn: 0, tilt: 0, explode: 0 }, caption: 'An open book: one spread, two pages.' },
  sheet: { at: 0.52, state: { turn: 0.75, tilt: 0.65, explode: 0 }, caption: 'One sheet lifting: page 2 on its front, page 3 on its back.' },
  layers: { at: 0.92, state: { turn: 0, tilt: 1, explode: 1 }, caption: 'Each page pulled apart into its layers.' },
};
const stageAt = (p) => (p < 0.33 ? 'spread' : p < 0.7 ? 'sheet' : 'layers');

function el(tag, cls, attrs = {}) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  Object.assign(n, attrs);
  return n;
}

// One layer: a page-sized box that clips its picture, like a sheet of glass.
function layer(spread, name, index, page) {
  const box = el('div', 'anat-layer');
  box.style.setProperty('--i', index);
  box.dataset.layer = name;
  const clip = el('div', 'anat-clip');
  if (name === 'text') {
    const [from] = spread.textBand || [0.72, 0.95];
    const p = el('p', 'anat-text', { textContent: spread.text });
    p.style.top = `${from * 100}%`;
    p.style.color = spread.textColor;
    p.style.setProperty('--glow', spread.glowColor);
    clip.append(p);
  } else {
    const l = layoutFor(spread, name);
    // Not lazy-loaded: the browser never decides that tilted 3D images are on screen.
    const img = el('img', '', { src: layerUrl(spread.id, name), alt: '', decoding: 'async' });
    img.style.transform = `translate(${l.x * 100}%, ${-l.y * 100}%) scale(${l.scale})`;
    clip.append(img);
  }
  box.append(clip, el('span', 'anat-tag', { textContent: NAMES[name] }));
  return box;
}

function page(spread, names, cls, label) {
  const p = el('div', `anat-page ${cls}`);
  names
    .filter((n) => !spread.missing?.includes(n))
    .forEach((n, i) => p.append(layer(spread, n, i, label)));
  return p;
}

function buildBook(scene) {
  const [a, b] = SPREADS;
  const book = el('div', 'anat-book');
  const sheet = el('div', 'anat-sheet');
  const front = page(a, RIGHT, 'anat-face front', 'page 2');
  const back = page(b, LEFT, 'anat-face back', 'page 3');
  front.append(el('span', 'anat-side', { textContent: 'Front of the sheet: page 2' }));
  back.append(el('span', 'anat-side', { textContent: 'Back of the sheet: page 3' }));
  sheet.append(front, back);
  book.append(
    page(a, LEFT, 'anat-left', 'page 1'),
    page(b, ['background-right', 'text'], 'anat-under', 'page 4'), // what the sheet uncovers
    sheet
  );
  scene.append(book);
  return book;
}

export function mountAnatomy() {
  const section = document.getElementById('anatomy');
  const plate = section?.querySelector('[data-demo="anatomy"]');
  if (!plate) return null;
  const book = buildBook(plate.querySelector('.anat-scene'));
  const buttons = [...plate.querySelectorAll('.anat-steps button')];
  const caption = plate.querySelector('.anat-caption');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // The three numbers everything is drawn from, written as CSS variables.
  const state = { ...STAGES.spread.state };
  // (Loop over our own three names: GSAP adds a hidden property of its own to the object.)
  const draw = () => {
    for (const k of ['turn', 'tilt', 'explode']) book.style.setProperty(`--${k}`, state[k].toFixed(4));
  };
  draw();

  // Scroll scrubs this timeline: hold, lift the sheet, hold, put it back, pull the layers apart, hold.
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power1.inOut' }, onUpdate: draw });
  // The sheet lifts to show its front (page 2), then carries on over to show its back (page 3).
  tl.to(state, { turn: 0.3, tilt: 0.65, duration: 0.14 }, 0.16)
    .to(state, { turn: 0.75, duration: 0.14 }, 0.36)
    .to(state, { turn: 0, tilt: 1, duration: 0.1 }, 0.62)
    .to(state, { explode: 1, duration: 0.18 }, 0.72)
    .set({}, {}, 1);

  let stage = 'spread';
  function setStage(name) {
    if (name === stage) return;
    stage = name;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.stage === name)));
    caption.textContent = STAGES[name].caption;
    plate.dataset.stage = name;
  }
  plate.dataset.stage = stage;

  const beats = section.querySelector('.beats');
  const trigger = ScrollTrigger.create({
    trigger: beats,
    start: 'top 55%',
    end: 'bottom 90%', // finish while the demo is still pinned
    onUpdate(self) {
      const name = stageAt(self.progress);
      if (reduced.matches) {
        // Reduced motion: jump between the three views, no in-between movement.
        Object.assign(state, STAGES[name].state);
        draw();
      } else {
        gsap.to(tl, { progress: self.progress, duration: 0.5, ease: 'power2.out', overwrite: true });
      }
      setStage(name);
    },
  });

  // The buttons scroll the page to that part, so the text and the picture stay together.
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      const y = trigger.start + (trigger.end - trigger.start) * STAGES[b.dataset.stage].at;
      window.scrollTo({ top: y, behavior: reduced.matches ? 'auto' : 'smooth' });
    })
  );

  return { trigger, state, timeline: tl };
}
