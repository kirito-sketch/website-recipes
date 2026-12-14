// The reader's brief for the watercolour recipe: a few answers about THEIR
// story. Every prompt on the page is filled in from this. Saved in this
// browser (localStorage), so the page stays theirs when they come back.
// Starts with the Ancient Mariner example.

const KEY = 'recipes.watercolour.brief';

export const EXAMPLE = {
  subject: 'The Rime of the Ancient Mariner by Samuel Taylor Coleridge',
  reference: 'David Whyte: The Experience (davidwhyte.com/experience)',
  audience: 'people who love poetry and old sea stories',
  style:
    'traditional watercolour on cold-press paper: soft wet-in-wet washes, visible paper grain, pigment pooling at the edges, a muted palette like a 19th-century illustrated edition',
  mood: 'haunting, quiet and vast',
  scenes: [
    { title: 'The Mariner', moment: 'an old sailor stands in the shallows of a harbour at dusk, a wedding chapel on an island behind him', elements: 'the Mariner, the chapel on its island, the harbour pilings' },
    { title: 'The ice', moment: 'a sailing ship trapped among towering ice, cold blues and whites, fog', elements: 'the ice cliff, the ship, the far icebergs, the ice floes' },
    { title: 'The Albatross', moment: 'a great white albatross glides out of the fog above the ship', elements: 'the albatross, the misty ship, a band of fog' },
    { title: 'The painted ocean', moment: 'dead calm: the ship stuck on a glassy sea under a hot, hazy sky', elements: 'the ship and its reflection, a strip of glassy water' },
    { title: 'Water, water', moment: 'harsh sun and thirst on a cracked, dry deck', elements: 'the dry deck, a band of heat haze' },
    { title: 'The moon and the return', moment: 'a calm night sea with a long path of moonlight, the ship sailing home', elements: 'the moon, a few stars, the ship, moonlit ripples' },
  ],
  codeTool: 'Claude Code',
  imageTool: 'ChatGPT',
};

export const MIN_SCENES = 2;
export const MAX_SCENES = 8;

const clone = (o) => JSON.parse(JSON.stringify(o));

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.scenes)) return { ...clone(EXAMPLE), ...saved };
  } catch {
    /* blocked or corrupted storage: use the example */
  }
  return clone(EXAMPLE);
}

let brief = load();
const listeners = new Set();

export const getBrief = () => brief;
export const isExample = () => JSON.stringify(brief) === JSON.stringify(EXAMPLE);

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

export function setScene(i, patch) {
  brief.scenes = brief.scenes.map((s, k) => (k === i ? { ...s, ...patch } : s));
  changed();
}

export function setSceneCount(n) {
  const count = Math.max(MIN_SCENES, Math.min(MAX_SCENES, n));
  const scenes = brief.scenes.slice(0, count);
  while (scenes.length < count) scenes.push({ title: '', moment: '', elements: '' });
  brief.scenes = scenes;
  changed();
}

export function resetBrief() {
  brief = clone(EXAMPLE);
  changed();
}

export function onBriefChange(fn) {
  listeners.add(fn);
}
