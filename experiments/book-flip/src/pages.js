// The book's content: one entry per SPREAD (two facing pages).
//   Left page  = the illustration (background, midground, characters, foreground)
//   Right page = background-right + headline + body text (drawn in code)
// To swap art, replace the files in public/art/ with the same names
// (or put new originals in art-source/ and run `npm run clean-art`).

export const LEFT_LAYERS = ['background', 'midground', 'characters', 'foreground'];
export const RIGHT_LAYERS = ['background-right', 'headline', 'text'];

// File name for an image layer of a spread.
const FILES = {
  background: '1-background',
  midground: '2-midground',
  characters: '3-characters',
  foreground: '4-foreground',
  'background-right': '1-background-right',
  headline: '5-headline',
};
export function layerUrl(spreadId, layer) {
  return `/art/${spreadId}-${FILES[layer]}.webp`;
}

// PARALLAX: how far each layer slides inside its page during a turn
// (fraction of the page width). Bigger number = feels closer to you.
// The far layers barely move and the near ones move a lot: it's the GAP
// between them that makes you see depth. (The first values, 0.02 to 0.12, were
// too timid: you couldn't tell the layers were separate.)
export const MOVE = {
  background: 0.03,
  midground: 0.1,
  characters: 0.2,
  foreground: 0.32,
  'background-right': 0.03,
  headline: 0.16,
  text: 0.09,
};

// LAYOUT: per-spread fixes for art that didn't come out at the size we asked for.
//   scale: 1 = as generated, 0.8 = 80% size (shrinks toward the page centre)
//   x, y:  shift as a fraction of the page (y positive = up)
// Layers that touch the page edges are enlarged ("bleed") so sliding never
// reveals their edge. Tip: tune with the sliders, press "copy layout", paste here.
const BLEED = { scale: 1.06, x: 0, y: 0 };
const MIDGROUND_BLEED = { scale: 1.1, x: 0, y: 0 };
const HEADLINE = { scale: 0.85, x: 0, y: 0.03 };

export const SPREADS = [
  {
    id: 'p1',
    title: 'The Forest Path',
    text: "Prince Rama gave up his crown to keep his father's promise. With Sita and his brother Lakshmana, he walked away from Ayodhya and into fourteen years of forest.",
    textColor: '#2b1d3a',
    glowColor: '#f7ecd2',
    textBand: [0.3, 0.58], // in the calm sky, under the headline (the river is lower down)
    missing: [],
    layout: {
      background: BLEED,
      'background-right': BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.85, x: 0, y: 0 },
      foreground: { scale: 1.2, x: 0, y: -0.06 },
      headline: HEADLINE,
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
      background: BLEED,
      'background-right': BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.85, x: 0, y: 0.03 },
      foreground: { scale: 1.2, x: 0, y: -0.04 },
      headline: HEADLINE,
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
      background: BLEED,
      'background-right': BLEED,
      midground: MIDGROUND_BLEED,
      characters: { scale: 0.85, x: 0, y: 0 },
      foreground: { scale: 1.2, x: 0, y: 0.1 },
      headline: HEADLINE,
    },
  },
];

export function layoutFor(spread, layerName) {
  return { scale: 1, x: 0, y: 0, ...(spread.layout[layerName] || {}) };
}
