// Step 2 demo: the book comes apart as you scroll.
//   stage 1 "spread": the open book
//   stage 2 "sheet":  one sheet lifts, showing a page on each side
//   stage 3 "layers": every page splits into its stack of pictures
//
// Built from plain HTML images with CSS 3D, not WebGL: the real book draws all
// its layers into one surface, so it can't pull them apart, and browsers only
// allow a few 3D canvases at once. Same pictures, same layout numbers.
import { gsap } from 'gsap';
import { scrollChapter } from './scrolly.js';
import { SPREADS, layerUrl, layoutFor } from '../../experiments/book-flip/src/pages.js';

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

// The three views, and where each sits on the scroll (0 = start, 1 = end).
export const STAGES = [
  { name: 'spread', from: 0, to: 0.33, rest: 0.3, state: { turn: 0, tilt: 0, explode: 0 }, caption: 'An open book: one spread, two pages.' },
  { name: 'sheet', from: 0.33, to: 0.7, rest: 0.5, state: { turn: 0.75, tilt: 0.65, explode: 0 }, caption: 'One sheet lifting: page 2 on its front, page 3 on its back.' },
  { name: 'layers', from: 0.7, to: 1, rest: 0.75, state: { turn: 0, tilt: 1, explode: 1 }, caption: 'Each page pulled apart into its layers.' },
];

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
    // The browser's own lazy-loading never decides that tilted 3D images are on
    // screen, so mountAnatomy sets the real address itself when the demo is near.
    const img = el('img', '', { alt: '', decoding: 'async' });
    img.dataset.src = layerUrl(spread.id, name);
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
  // Load the pictures once the demo is within a screen of view, not with the page.
  const load = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      book.querySelectorAll('img[data-src]').forEach((img) => (img.src = img.dataset.src));
      load.disconnect();
    },
    { rootMargin: '100% 0px' },
  );
  load.observe(plate);

  // The three numbers everything is drawn from, written as CSS variables.
  // (Loop over our own three names: GSAP adds a hidden property of its own to the object.)
  const state = { ...STAGES[0].state };
  const draw = () => {
    for (const k of ['turn', 'tilt', 'explode']) book.style.setProperty(`--${k}`, state[k].toFixed(4));
  };

  // Scroll scrubs this timeline: hold, lift the sheet to show its front (page 2),
  // carry it over to show its back (page 3), put it back, pull the layers apart, hold.
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power1.inOut' }, onUpdate: draw });
  tl.to(state, { turn: 0.3, tilt: 0.65, duration: 0.14 }, 0.16)
    .to(state, { turn: 0.75, duration: 0.14 }, 0.36)
    .to(state, { turn: 0, tilt: 1, duration: 0.1 }, 0.62)
    .to(state, { explode: 1, duration: 0.18 }, 0.72)
    .set({}, {}, 1);

  return scrollChapter(section, {
    stages: STAGES,
    update({ p, stage, reduced }) {
      if (reduced) {
        Object.assign(state, STAGES.find((s) => s.name === stage).state);
        draw();
      } else tl.progress(p);
    },
  });
}
