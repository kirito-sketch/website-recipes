// The book's content: one entry per page.
// Each page has image layers (back to front) plus body text drawn in code.
// To swap art, replace the files in public/art/ with the same names.

export const LAYER_NAMES = ['background', 'midground', 'characters', 'foreground', 'headline'];
export const ALL_LAYERS = [...LAYER_NAMES, 'text'];

// PARALLAX: how far each layer slides inside the page during a flip
// (as a fraction of the page width at full flip progress).
// Bigger number = feels closer to you. Shared by all pages.
export const MOVE = {
  background: 0.02,
  midground: 0.05,
  characters: 0.09,
  foreground: 0.12,
  headline: 0.06,
  text: 0.03,
};

// LAYOUT: per-page fixes for art that didn't come out at the size we asked for.
//   scale: 1 = as generated, 0.8 = 80% size (shrinks toward the page centre)
//   x, y:  shift as a fraction of the page (y positive = up)
// Anything not listed uses { scale: 1, x: 0, y: 0 }.
// Tip: tune these with the sliders, then press "copy layout" and paste here.
// Layers that touch the page edges are slightly enlarged ("bleed") so that
// sliding them never reveals their edge.
const BACKGROUND_BLEED = { scale: 1.06, x: 0, y: 0 };
const MIDGROUND_BLEED = { scale: 1.1, x: 0, y: 0 };

export const PAGES = [
  {
    id: 'p1',
    title: 'The Forest Path',
    text: "Prince Rama gave up his crown to keep his father's promise. With Sita and his brother Lakshmana, he walked away from Ayodhya and into fourteen years of forest.",
    textColor: '#2b1d3a',
    glowColor: '#f7ecd2',
    missing: [],
    layout: {
      background: BACKGROUND_BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.8, x: 0, y: 0 },
      foreground: { scale: 1.2, x: 0, y: -0.06 },
      headline: { scale: 0.65, x: 0, y: 0.135 },
    },
  },
  {
    id: 'p2',
    title: 'The Great Leap',
    text: 'Ravana had carried Sita away to his island kingdom of Lanka. To find her, Hanuman crouched on the shore, took one great breath, and leapt across the whole ocean.',
    textColor: '#f6ead0',
    glowColor: '#14204a',
    missing: ['headline'], // "The Great Leap" headline not generated yet
    layout: {
      background: BACKGROUND_BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.8, x: 0, y: 0.03 },
      foreground: { scale: 1.2, x: 0, y: -0.04 },
      headline: { scale: 0.65, x: 0, y: 0.135 },
    },
  },
  {
    id: 'p3',
    title: 'Coming Home',
    text: 'After the battle was won, Rama and Sita came home at last. The people of Ayodhya lit lamps on every roof and doorstep, so the whole city glowed to welcome them.',
    textColor: '#2b1d3a',
    glowColor: '#f7ecd2',
    missing: [],
    layout: {
      background: BACKGROUND_BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.8, x: 0, y: 0 },
      foreground: { scale: 1.2, x: 0, y: 0.1 },
      headline: { scale: 0.65, x: 0, y: 0.135 },
    },
  },
];

export function layerUrl(pageId, index) {
  return `/art/${pageId}-${index + 1}-${LAYER_NAMES[index]}.webp`;
}

export function layoutFor(page, layerName) {
  return { scale: 1, x: 0, y: 0, ...(page.layout[layerName] || {}) };
}
