// Steps 5 to 10: the layers, the parallax, the page curl, turning the pages,
// turning them by hand, and light and paper, each shown on the real 3D book. Every chapter keeps its own small "model" (plain numbers),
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

// ---------- Step 8: turning the pages ----------
// This demo turns its sheets itself (one tween per sheet, like the book does),
// so the page's own buttons can change the ease, the duration and the stagger.
const EASES = ['none', 'power1.inOut', 'power2.inOut', 'power4.inOut'];
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function easeCurve(name) {
  const f = gsap.parseEase(name);
  const pts = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    return `${(t * 100).toFixed(1)},${(56 - f(t) * 52).toFixed(1)}`;
  });
  return `M${pts.join(' L')}`;
}

function mountFlip() {
  const section = document.getElementById('flip');
  const plate = section.querySelector('.scrolly-plate');
  const model = { sheets: [0, 0], ease: 'power2.inOut', duration: 1.4, stagger: 0.18 };
  const demo = bookDemo(plate, {
    apply(book) {
      book.sheets[1].progress = model.sheets[0];
      book.sheets[2].progress = model.sheets[1];
    },
  });
  // A tweenable stand-in per sheet; its onUpdate copies the number onto the book.
  const proxies = [0, 1].map((i) => ({
    get progress() {
      return model.sheets[i];
    },
    set progress(v) {
      model.sheets[i] = v;
    },
  }));
  const stop = () => proxies.forEach((p) => gsap.killTweensOf(p));
  const turn = (i, to, delay = 0) =>
    gsap.to(proxies[i], { progress: to, duration: model.duration, ease: model.ease, delay, overwrite: true, onUpdate: demo.sync });

  // Timing: an ease picker with its curve, a duration slider and a turn button.
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-4 -4 108 64');
  svg.setAttribute('class', 'ease-curve');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.append(path);
  const drawCurve = () => path.setAttribute('d', easeCurve(model.ease));
  const easeButtons = EASES.map((name) => {
    const b = el('button', { type: 'button', class: 'demo-choice', 'aria-pressed': String(name === model.ease), text: name });
    b.addEventListener('click', () => {
      model.ease = name;
      easeButtons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      drawCurve();
    });
    return b;
  });
  drawCurve();
  const duration = slider('Duration', { min: 0.4, max: 3, step: 0.1, value: 1.4, format: (v) => `${v.toFixed(1)}s` }, (v) => (model.duration = v));
  const turnButton = el('button', { type: 'button', class: 'demo-action', text: 'Turn the page' });
  turnButton.addEventListener('click', () => {
    const open = model.sheets[0] > 0.5;
    turn(0, open ? 0 : 1);
    turnButton.textContent = open ? 'Turn the page' : 'Turn it back';
  });
  const timing = el(
    'div',
    { class: 'demo-group', 'data-for': 'timing' },
    el('div', { class: 'ease-pick', role: 'group', 'aria-label': 'Ease' }, ...easeButtons),
    svg,
    duration.node,
    turnButton,
  );

  // Riffle: jump across every sheet, each one starting a little after the last.
  const stagger = slider('Gap between sheets', { min: 0, max: 0.6, step: 0.02, value: 0.18, format: (v) => `${v.toFixed(2)}s` }, (v) => (model.stagger = v));
  const jump = (to) => {
    const order = to === 1 ? [0, 1] : [1, 0];
    order.forEach((i, k) => turn(i, to, k * model.stagger));
  };
  const toEnd = el('button', { type: 'button', class: 'demo-action', text: 'Jump to the last spread' });
  const toStart = el('button', { type: 'button', class: 'demo-action', text: 'Back to the first' });
  toEnd.addEventListener('click', () => jump(1));
  toStart.addEventListener('click', () => jump(0));
  const riffle = el('div', { class: 'demo-group', 'data-for': 'riffle' }, toEnd, toStart, stagger.node);
  plate.querySelector('.demo-tools').append(timing, riffle);

  let last = null;
  return scrollChapter(section, {
    stages: thirds(['sheets', 'timing', 'riffle'], [0.5, 0.5, 0.5], [
      'Each sheet has one number: 0 on the right, 1 on the left.',
      'Pick an ease and a duration, then turn the page.',
      'Every sheet starts a little after the one before.',
    ]),
    update({ stage, local }) {
      if (stage === 'sheets') {
        stop();
        model.sheets[0] = clamp01(local * 2.2 - 0.1);
        model.sheets[1] = clamp01(local * 2.2 - 1.1);
      } else if (stage !== last) {
        // A fresh start for the buttons: the book closed back to spread 1.
        stop();
        model.sheets[0] = model.sheets[1] = 0;
        turnButton.textContent = 'Turn the page';
      }
      last = stage;
      demo.sync();
    },
  });
}

// ---------- Step 9: mouse and touch ----------
function mountMouse() {
  const section = document.getElementById('mouse');
  const plate = section.querySelector('.scrolly-plate');
  const note = plate.querySelector('.release-note');
  const fill = plate.querySelector('.drag-fill');
  const text = plate.querySelector('.drag-text');
  const meter = plate.querySelector('.drag-meter');

  const demo = bookDemo(plate, {
    options: {
      drag: true,
      hover: true,
      onRelease({ speed, progress, dir, finish, flick }) {
        const through = Math.round((dir === 1 ? progress : 1 - progress) * 100);
        const how = flick
          ? `a flick at ${Math.abs(speed).toFixed(1)} (over 2.5)`
          : `speed ${Math.abs(speed).toFixed(1)}, not a flick`;
        note.textContent = `Let go at ${through}%, ${how}: the page ${finish ? 'finishes the turn' : 'falls back'}.`;
      },
    },
    apply() {},
  });

  // The meter: how far through its turn the page in your hand is.
  const rest = [0, 0]; // where each sheet last lay still, so we know which way it's going
  gsap.ticker.add(() => {
    const book = demo.book;
    if (!book) return;
    let shown = null;
    [1, 2].forEach((s, i) => {
      const p = book.sheets[s].progress;
      if (p <= 0.0001 || p >= 0.9999) rest[i] = Math.round(p);
      else shown = rest[i] === 0 ? p : 1 - p;
    });
    meter.dataset.state = shown === null ? 'idle' : shown > 0.5 ? 'past' : 'before';
    fill.style.transform = `scaleX(${shown ?? 0})`;
    text.textContent =
      shown === null
        ? book.current === 0
          ? 'Drag the right-hand page'
          : 'Drag either page'
        : `${Math.round(shown * 100)}% turned: ${shown > 0.5 ? 'let go and it finishes' : 'let go and it falls back'}`;
  });

  const reset = el('button', { type: 'button', class: 'demo-action', text: 'Back to the first spread' });
  reset.addEventListener('click', () => demo.book?.goTo(0));
  plate.querySelector('.demo-tools').append(reset);

  return scrollChapter(section, {
    stages: thirds(['drag', 'flick', 'touch'], [0.5, 0.5, 0.5], [
      'Drag the right-hand page to the left.',
      'Try a short, fast flick.',
      'With a mouse, the layers also lean toward it.',
    ]),
    update() {},
  });
}

// ---------- Step 10: light and paper ----------
// Not a scroll chapter: one book with a page half lifted (so the curled shadow
// shows) and a switch for each finishing touch.
function mountPolish() {
  const plate = document.querySelector('#polish .polish-plate');
  const on = { spot: true, fill: true, grain: true, spine: true, glow: true };
  let full = null; // the book's own values, read from the first book made
  const demo = bookDemo(plate, {
    apply(book) {
      full ||= {
        spot: book.lights.spot.intensity,
        fill: book.lights.fill.intensity,
        paper: book.settings.paper,
        gutter: book.settings.gutter,
        glow: book.settings.glow,
      };
      book.lights.spot.intensity = on.spot ? full.spot : 0;
      book.lights.fill.intensity = on.fill ? full.fill : 0;
      book.settings.paper = on.grain ? full.paper : 0;
      book.settings.gutter = on.spine ? full.gutter : 0;
      book.settings.glow = on.glow ? full.glow : 0;
      book.sheets[1].progress = 0.32;
    },
  });
  const LABELS = { spot: 'spot light', fill: 'fill light', grain: 'paper grain', spine: 'spine shadow', glow: 'text glow' };
  const group = el('div', { class: 'demo-toggles', role: 'group', 'aria-label': 'Finishing touches' });
  for (const [key, label] of Object.entries(LABELS)) {
    group.append(
      toggle(label, true, (v) => {
        on[key] = v;
        demo.sync();
      }).node,
    );
  }
  plate.querySelector('.demo-tools').append(group);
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
  const steps = plate.querySelector('.scrolly-steps');
  if (steps) steps.after(b);
  else plate.querySelector('.demo-controls').prepend(b);
}

export function mountBookChapters() {
  document.querySelectorAll('.scrolly-plate .demo-stage').forEach((s) => foldTools(s.closest('.scrolly-plate')));
  return { layers: mountLayers(), parallax: mountParallax(), curl: mountCurl(), flip: mountFlip(), mouse: mountMouse(), polish: mountPolish() };
}
