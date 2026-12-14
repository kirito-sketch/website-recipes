// The instructions site: page shell.
// Builds the contents list from the chapters in index.html, keeps the
// "done" ticks in this browser, highlights the chapter you're reading,
// and runs the phone menu.
import '@fontsource-variable/bricolage-grotesque/opsz.css'; // headings (size-aware shapes)
import '@fontsource-variable/figtree/wght.css'; // reading + interface
import '@fontsource/dm-mono/latin-400.css'; // prompts + labels
import '@fontsource/dm-mono/latin-500.css';
import './style.css';
import { mountCards } from './cards.js';
import { mountTrap } from './trap.js';
import { mountSwitcher } from './switcher.js';

// Brief form, prompt cards, "words that work", glossary (all filled from the brief).
mountCards();
mountSwitcher('book-flip');
mountTrap(); // step 3: before and after the checkerboard clean-up
// The 3D book is big (Three.js), so it loads after the text is on screen.
import('./hero.js').then((m) => m.mountHeroBook());
import('./anatomy.js').then((m) => m.mountAnatomy());
import('./bookChapters.js').then((m) => m.mountBookChapters());

const STORE_KEY = 'recipes.bookflip.done';
const chapters = [...document.querySelectorAll('section[data-chapter]')];
const steps = chapters.filter((c) => c.hasAttribute('data-step'));

// ---------- Saved ticks ----------
function loadDone() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORE_KEY)) || []);
  } catch {
    return new Set(); // storage blocked or corrupted: start fresh, never crash
  }
}
const done = loadDone();
function saveDone() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...done]));
  } catch {
    /* private mode etc.: ticks just won't persist */
  }
}

// ---------- Contents list (built twice: side column and phone drawer) ----------
function buildToc(nav) {
  const ol = document.createElement('ol');
  chapters.forEach((section) => {
    const li = document.createElement('li');
    const isStep = section.hasAttribute('data-step');
    const n = isStep ? steps.indexOf(section) + 1 : null;
    if (isStep) {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'tick';
      box.dataset.id = section.id;
      box.checked = done.has(section.id);
      box.setAttribute('aria-label', `Mark step ${n}, ${section.dataset.title}, as done`);
      li.appendChild(box);
    } else {
      li.className = 'no-tick ref';
    }
    const a = document.createElement('a');
    a.href = `#${section.id}`;
    a.innerHTML = isStep ? `<span class="num">${String(n).padStart(2, '0')}</span>` : '';
    a.append(section.dataset.title);
    li.appendChild(a);
    ol.appendChild(li);
  });
  nav.appendChild(ol);

  const progress = document.createElement('div');
  progress.innerHTML = '<p class="toc-progress"></p><div class="toc-bar"><span></span></div>';
  nav.appendChild(progress);
}
const navs = [...document.querySelectorAll('nav.toc')];
navs.forEach(buildToc);

function renderProgress() {
  const count = steps.filter((s) => done.has(s.id)).length;
  document.querySelectorAll('.toc-progress').forEach((p) => {
    p.textContent = `${count} of ${steps.length} done`;
  });
  document.querySelectorAll('.toc-bar span').forEach((b) => {
    b.style.width = `${(count / steps.length) * 100}%`;
  });
}
renderProgress();

// One tick changes both lists (side + phone) and is saved.
document.addEventListener('change', (e) => {
  const box = e.target.closest('.tick');
  if (!box) return;
  const id = box.dataset.id;
  if (box.checked) done.add(id);
  else done.delete(id);
  document.querySelectorAll(`.tick[data-id="${id}"]`).forEach((b) => (b.checked = box.checked));
  saveDone();
  renderProgress();
});

// ---------- Which chapter am I reading? ----------
// A chapter counts as "current" when it crosses a line 30% down the screen.
const topbarCurrent = document.querySelector('.topbar-current');
function setCurrent(id) {
  document.querySelectorAll('.toc a').forEach((a) => {
    a.setAttribute('aria-current', a.getAttribute('href') === `#${id}` ? 'true' : 'false');
  });
  const section = id && document.getElementById(id);
  topbarCurrent.textContent = section ? section.dataset.title : 'The story';
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) setCurrent(entry.target.id);
    }
  },
  { rootMargin: '-30% 0px -69% 0px' }
);
chapters.forEach((c) => observer.observe(c));
// Above the first chapter (the hero), nothing is current.
new IntersectionObserver(([e]) => e.isIntersecting && setCurrent(null), {
  rootMargin: '-30% 0px -69% 0px',
}).observe(document.querySelector('.hero'));

// ---------- Phone menu ----------
const toggle = document.querySelector('.topbar-toggle');
const drawer = document.getElementById('drawer');
function openDrawer(open) {
  drawer.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? 'Close' : 'Contents';
  if (open) drawer.querySelector('a[aria-current="true"], a')?.focus();
}
toggle.addEventListener('click', () => openDrawer(drawer.hidden));
drawer.addEventListener('click', (e) => {
  if (e.target.closest('a')) openDrawer(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !drawer.hidden) {
    openDrawer(false);
    toggle.focus();
  }
});
