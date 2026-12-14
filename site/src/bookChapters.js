// Steps 5, 6 and 7: the layers, the parallax and the page curl, each shown on
// the real 3D book. Every chapter keeps its own small "model" (plain numbers),
// the scroll and the buttons change the model, and apply() copies it onto the
// book. The book redraws from those numbers every frame.
import { gsap } from 'gsap';
import { MOVE } from '../../experiments/book-flip/src/pages.js';
import { ALL_LAYERS } from '../../experiments/book-flip/src/book.js';
import { scrollChapter } from './scrolly.js';
import { bookDemo } from './bookDemo.js';

const thirds = (names, rests, captions) =>
  names.map((name, i) => ({ name, from: i / 3, to: (i + 1) / 3, rest: rests[i], caption: captions[i] }));
const lift = (local, height) => height * Math.sin(Math.PI * local); // up and back down within a stage

// ---------- Small controls ----------
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}
function toggle(label, pressed, onChange) {
  const b = el('button', { type: 'button', class: 'demo-toggle', 'aria-pressed': String(pressed), text: label });
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    onChange(on);
  });
  return { node: b, set: (on) => b.setAttribute('aria-pressed', String(on)) };
}
function slider(label, { min, max, step, value, format = (v) => v.toFixed(2) }, onInput) {
  const id = `s-${Math.random().toString(36).slice(2, 8)}`;
  const input = el('input', { type: 'range', id, min, max, step, value });
  const out = el('output', { for: id, text: format(value) });
  input.addEventListener('input', () => {
    out.textContent = format(+input.value);
    onInput(+input.value);
  });
  const node = el('div', { class: 'demo-slider' }, el('label', { for: id, text: label }), input, out);
  return {
    node,
    set(v) {
      input.value = v;
      out.textContent = format(v);
    },
  };
}

// ---------- Step 5: the layers ----------
const GROUPS = {
  background: ['background', 'background-right'],
  midground: ['midground'],
  characters: ['characters'],
  foreground: ['foreground'],
  title: ['headline'],
  text: ['text'],
};
// Back to front, each page in step with the other.
const BUILD = [['background'], ['midground'], ['characters', 'title'], ['foreground', 'text']];

function mountLayers() {
  const section = document.getElementById('layers');
  const plate = section.querySelector('.scrolly-plate');
  const model = { on: Object.fromEntries(Object.keys(GROUPS).map((g) => [g, true])), progress: 0 };
  const demo = bookDemo(plate, {
    apply(book) {
      for (const [g, names] of Object.entries(GROUPS)) names.forEach((n) => (book.show[n] = model.on[g]));
      book.sheets[1].progress = model.progress;
    },
  });

  const toggles = {};
  const tools = el('div', { class: 'demo-toggles', role: 'group', 'aria-label': 'Layers' });
  for (const g of Object.keys(GROUPS)) {
    toggles[g] = toggle(g, true, (on) => {
      model.on[g] = on;
      demo.sync();
    });
    tools.append(toggles[g].node);
  }
  plate.querySelector('.demo-tools').append(tools);
  const setAll = (fn) => {
    for (const g of Object.keys(GROUPS)) {
      model.on[g] = fn(g);
      toggles[g].set(model.on[g]);
    }
  };

  let last = null;
  return scrollChapter(section, {
    stages: thirds(['build', 'one', 'toggle'], [0.9, 0.5, 0.5], [
      'Layers added one at a time, back to front.',
      'The page bends, and every layer bends with it.',
      'Switch each layer on and off with the buttons.',
    ]),
    update({ stage, local }) {
      if (stage === 'build') {
        const n = Math.min(4, 1 + Math.floor(local * 4.4)); // how many layers are on so far
        const on = new Set(BUILD.slice(0, n).flat());
        setAll((g) => on.has(g));
        model.progress = 0;
      } else if (stage === 'one') {
        if (last !== 'one') setAll(() => true);
        model.progress = lift(local, 0.42);
      } else if (last !== 'toggle') {
        // Entering "switch off": start with every layer on, then it's yours to change.
        setAll(() => true);
        model.progress = 0;
      }
      last = stage;
      demo.sync();
    },
  });
}

// ---------- Step 6: the parallax ----------
const SAME = 0.14; // "every layer the same": one move factor for all

function mountParallax() {
  const section = document.getElementById('parallax');
  const plate = section.querySelector('.scrolly-plate');
  const model = { progress: 0, same: false, strength: 1 };
  const demo = bookDemo(plate, {
    options: { hover: true },
    apply(book) {
      for (const n of ALL_LAYERS) book.move[n] = model.same ? SAME : MOVE[n];
      book.settings.parallax = model.strength;
      book.sheets[1].progress = model.progress;
    },
  });

  const same = toggle('Same amount for every layer', false, (on) => {
    model.same = on;
    demo.sync();
  });
  const strength = slider('How far the layers slide', { min: 0, max: 2, step: 0.1, value: 1, format: (v) => `${v.toFixed(1)}×` }, (v) => {
    model.strength = v;
    demo.sync();
  });
  plate.querySelector('.demo-tools').append(same.node, strength.node);

  // A pretend mouse for the "lean" part, until a real one comes along.
  const stageEl = plate.querySelector('.demo-stage');
  let realMouse = false;
  stageEl.addEventListener('pointerenter', (e) => (realMouse = e.pointerType === 'mouse'));
  stageEl.addEventListener('pointerleave', () => (realMouse = false));
  let stageName = 'slide';
  gsap.ticker.add((time) => {
    const book = demo.book;
    if (!book || realMouse) return;
    if (stageName === 'hover') book.hoverTarget.set(Math.cos(time * 0.9) * 0.7, Math.sin(time * 0.9) * 0.45);
    else book.hoverTarget.set(0, 0);
  });

  let last = null;
  return scrollChapter(section, {
    stages: thirds(['slide', 'flat', 'hover'], [0.5, 0.5, 0.5], [
      'Each layer slides by its own move factor.',
      'Every layer moves the same amount: it looks flat.',
      'The layers lean toward the mouse.',
    ]),
    update({ stage, local }) {
      if (stage !== last) {
        model.same = stage === 'flat';
        same.set(model.same);
      }
      model.progress = stage === 'hover' ? 0 : lift(local, 0.5);
      stageName = stage;
      last = stage;
      demo.sync();
    },
  });
}

// ---------- Step 7: the page curl ----------
function mountCurl() {
  const section = document.getElementById('curl');
  const plate = section.querySelector('.scrolly-plate');
  const model = { progress: 0, curl: 1.2, lead: 0.15, strips: false };
  const demo = bookDemo(plate, {
    apply(book) {
      book.settings.curl = model.curl;
      book.settings.lead = model.lead;
      book.settings.wireframe = model.strips;
      book.sheets[1].progress = model.progress;
    },
  });

  const change = (key) => (v) => {
    model[key] = v;
    demo.sync();
  };
  const turn = slider('Turn', { min: 0, max: 1, step: 0.01, value: 0 }, change('progress'));
  const curl = slider('Curl', { min: 0, max: 3, step: 0.1, value: 1.2, format: (v) => v.toFixed(1) }, change('curl'));
  const lead = slider('Corner lead', { min: 0, max: 0.4, step: 0.01, value: 0.15 }, change('lead'));
  const strips = toggle('Show the strips', false, change('strips'));
  plate.querySelector('.demo-tools').append(turn.node, curl.node, lead.node, strips.node);

  const LOOKS = {
    card: { curl: 0, lead: 0, strips: false },
    arc: { curl: 1.2, lead: 0, strips: true },
    lead: { curl: 1.2, lead: 0.15, strips: false },
  };
  let last = null;
  return scrollChapter(section, {
    stages: thirds(['card', 'arc', 'lead'], [0.4, 0.4, 0.4], [
      'Curl 0: the page turns like a stiff card.',
      'Curl 1.2, with the strips showing.',
      'Corner lead 0.15: the fold runs slightly diagonally.',
    ]),
    update({ stage, local }) {
      if (stage !== last) {
        // Each part starts from its own settings; the sliders are yours after that.
        Object.assign(model, LOOKS[stage]);
        curl.set(model.curl);
        lead.set(model.lead);
        strips.set(model.strips);
      }
      model.progress = lift(local, 0.85);
      turn.set(model.progress);
      last = stage;
      demo.sync();
    },
  });
}

// Phones: the controls fold away behind one button, so the book keeps its room.
function foldTools(plate) {
  const tools = plate.querySelector('.demo-tools');
  tools.id ||= `${plate.dataset.demo}-tools`;
  const b = el('button', { type: 'button', class: 'tools-toggle', 'aria-expanded': 'false', 'aria-controls': tools.id, text: 'Controls' });
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    b.textContent = open ? 'Done' : 'Controls';
    plate.dataset.tools = open ? 'open' : 'closed';
  });
  plate.querySelector('.scrolly-steps').after(b);
}

export function mountBookChapters() {
  document.querySelectorAll('.scrolly-plate .demo-stage').forEach((s) => foldTools(s.closest('.scrolly-plate')));
  return { layers: mountLayers(), parallax: mountParallax(), curl: mountCurl() };
}
