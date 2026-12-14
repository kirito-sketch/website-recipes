// The reader's brief: a few answers about THEIR book. Every prompt on the page
// is filled in from this. Saved in this browser (localStorage), so the page
// stays theirs when they come back. Starts with the Ramayana example.

const KEY = 'recipes.bookflip.brief';

export const EXAMPLE = {
  subject: 'the Ramayana',
  reference: 'How to Talk to White Kids About Racism (howtotalktowhitekidsaboutracism.com)',
  audience: 'children and their families',
  style:
    'Indian folk painting: flat shapes, bold dark outlines, decorative patterns and a hand-printed texture, in indigo, saffron, vermilion, leaf green, turmeric and cream',
  mood: 'warm and hopeful',
  characters:
    'Rama (blue-skinned, calm, bow and quiver, saffron forest clothes), Sita (gentle, red and cream sari, flowers in her hair), Lakshmana (alert, bow, green forest clothes) and Hanuman (strong, joyful, golden-orange fur, a mace, a long curling tail)',
  spreads: [
    { title: 'The Forest Path', moment: 'Rama, Sita and Lakshmana leave the city of Ayodhya and walk into the forest at dawn' },
    { title: 'The Great Leap', moment: 'Hanuman leaps across the night ocean to the island of Lanka, under a full moon' },
    { title: 'Coming Home', moment: 'Rama and Sita return, and the whole city lights oil lamps on every roof to welcome them' },
  ],
  codeTool: 'Claude Code',
  imageTool: 'ChatGPT',
};

export const MIN_SPREADS = 2;
export const MAX_SPREADS = 6;

const clone = (o) => JSON.parse(JSON.stringify(o));

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.spreads)) return { ...clone(EXAMPLE), ...saved };
  } catch {
    /* blocked or corrupted storage: use the example */
  }
  return clone(EXAMPLE);
}

let brief = load();
const listeners = new Set();

export function getBrief() {
  return brief;
}

export function isExample() {
  return JSON.stringify(brief) === JSON.stringify(EXAMPLE);
}

function changed() {
  try {
    localStorage.setItem(KEY, JSON.stringify(brief));
  } catch {
    /* private mode: changes still work, they just won't be remembered */
  }
  listeners.forEach((fn) => fn(brief));
}

export function updateBrief(patch) {
  brief = { ...brief, ...patch };
  changed();
}

export function setSpread(i, patch) {
  brief.spreads = brief.spreads.map((s, k) => (k === i ? { ...s, ...patch } : s));
  changed();
}

export function setSpreadCount(n) {
  const count = Math.max(MIN_SPREADS, Math.min(MAX_SPREADS, n));
  const spreads = brief.spreads.slice(0, count);
  while (spreads.length < count) spreads.push({ title: '', moment: '' });
  brief.spreads = spreads;
  changed();
}

export function resetBrief() {
  brief = clone(EXAMPLE);
  changed();
}

export function onBriefChange(fn) {
  listeners.add(fn);
}
