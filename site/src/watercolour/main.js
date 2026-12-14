// The watercolour recipe page: the same shell as the storybook recipe.
// Builds the contents list from the chapters, keeps the "done" ticks in this
// browser, highlights the chapter you're reading, runs the phone menu, and
// loads the live demos once the text is on screen.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import '../style.css';
import { mountCards } from './cards.js';
import { mountChrome } from '../chrome.js';

mountCards();
mountChrome('watercolor-scroll');
// The demos use Three.js, which is big, so they load after the text.
import('./demos.js').then((m) => m.mountDemos());

const STORE_KEY = 'recipes.watercolour.done';
const chapters = [...document.querySelectorAll('section[data-chapter]')];
const steps = chapters.filter((c) => c.hasAttribute('data-step'));

// ---------- Saved ticks ----------
function loadDone() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORE_KEY)) || []);
  } catch {
    return new Set();
  }
}
const done = loadDone();
function saveDone() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...done]));
  } catch {
    /* private mode: ticks just won't persist */
  }
}

// ---------- Contents list (side column and phone drawer) ----------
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
document.querySelectorAll('nav.toc').forEach(buildToc);

function renderProgress() {
  const count = steps.filter((s) => done.has(s.id)).length;
  document.querySelectorAll('.toc-progress').forEach((p) => (p.textContent = `${count} of ${steps.length} done`));
  document.querySelectorAll('.toc-bar span').forEach((b) => (b.style.width = `${(count / steps.length) * 100}%`));
}
renderProgress();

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
const topbarCurrent = document.querySelector('.topbar-current');
function setCurrent(id) {
  document.querySelectorAll('.toc a').forEach((a) => a.setAttribute('aria-current', a.getAttribute('href') === `#${id}` ? 'true' : 'false'));
  const section = id && document.getElementById(id);
  topbarCurrent.textContent = section ? section.dataset.title : 'The idea';
}
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
  },
  { rootMargin: '-30% 0px -69% 0px' }
);
chapters.forEach((c) => observer.observe(c));
new IntersectionObserver(([e]) => e.isIntersecting && setCurrent(null), { rootMargin: '-30% 0px -69% 0px' }).observe(document.querySelector('.hero'));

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
