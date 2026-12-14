// The book's content: one entry per page.
// Each page has image layers (back to front) plus body text drawn in code.
// To swap art, replace the files in public/art/ with the same names.

export const LAYER_NAMES = ['background', 'midground', 'characters', 'foreground', 'headline'];

export const PAGES = [
  {
    id: 'p1',
    title: 'The Forest Path',
    text: "Prince Rama gave up his crown to keep his father's promise. With Sita and his brother Lakshmana, he walked away from Ayodhya and into fourteen years of forest.",
    textColor: '#2b1d3a',
    missing: [],
  },
  {
    id: 'p2',
    title: 'The Great Leap',
    text: 'Ravana had carried Sita away to his island kingdom of Lanka. To find her, Hanuman crouched on the shore, took one great breath, and leapt across the whole ocean.',
    textColor: '#f6ead0',
    missing: ['headline'], // "The Great Leap" headline not generated yet
  },
  {
    id: 'p3',
    title: 'Coming Home',
    text: 'After the battle was won, Rama and Sita came home at last. The people of Ayodhya lit lamps on every roof and doorstep, so the whole city glowed to welcome them.',
    textColor: '#2b1d3a',
    missing: [],
  },
];

export function layerUrl(pageId, index) {
  return `/art/${pageId}-${index + 1}-${LAYER_NAMES[index]}.webp`;
}
