// The home page and the simple cover pages of recipes still being built:
// the shared header and footer, the newest recipe in the big spot, and a
// card for every recipe, all from the shared list.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource/dm-mono/latin-400.css';
import './style.css';
import { RECIPES, NEWEST } from './recipes.js';
import { mountChrome } from './chrome.js';

const facts = (r) => `
  <dl class="facts">
    <div><dt>Inspired by</dt><dd><a href="${r.inspiredBy.url}" rel="noopener">${r.inspiredBy.name}</a></dd></div>
    <div><dt>Made with</dt><dd>${r.tools}</dd></div>
    <div><dt>Steps</dt><dd>${r.steps}</dd></div>
    <div><dt>Status</dt><dd><span class="status-dot" data-status="${r.status}"></span>${r.status}</dd></div>
  </dl>`;

function card(r) {
  const li = document.createElement('li');
  li.className = 'recipe-card';
  li.innerHTML = `
    <a class="recipe-link" href="/${r.slug}/">
      <span class="recipe-pic"><img src="${r.image}" alt="${r.imageAlt}" width="960" height="640" loading="lazy" /></span>
      <span class="recipe-meta"><span>Recipe ${r.number}</span><span><span class="status-dot" data-status="${r.status}"></span>${r.status}</span></span>
      <span class="recipe-title">${r.title}</span>
    </a>
    <p>${r.line}</p>
    <p class="recipe-small">Made with ${r.tools}.</p>`;
  return li;
}

function comingNext() {
  const li = document.createElement('li');
  li.className = 'recipe-card recipe-next';
  const n = String(RECIPES.length + 1).padStart(2, '0');
  li.innerHTML = `
    <div class="recipe-next-box">
      <span class="recipe-meta"><span>Recipe ${n}</span><span>Coming next</span></span>
      <span class="recipe-title">The next website that stops me scrolling</span>
      <p>Every recipe starts the same way: one effect I can't stop looking at, rebuilt in small steps.</p>
    </div>`;
  return li;
}

const featured = document.querySelector('.featured');
if (featured) {
  const r = NEWEST;
  featured.innerHTML = `
    <a class="featured-pic" href="/${r.slug}/"><img src="${r.cover}" alt="${r.coverAlt}" width="1600" height="1000" /></a>
    <div class="featured-text">
      <p class="label">Newest recipe · ${r.number}</p>
      <h3><a href="/${r.slug}/">${r.title}</a></h3>
      <p>${r.line}</p>
      ${facts(r)}
      <p class="buttons"><a class="button" href="${r.demo}">Try the demo</a> <a class="button button-quiet" href="/${r.slug}/">Read the recipe</a></p>
    </div>`;
}

const list = document.querySelector('.recipe-list');
if (list) list.append(...RECIPES.map(card), comingNext());

// Cover pages fill in their facts from the list too.
const coverFacts = document.querySelector('.cover-facts');
if (coverFacts) {
  const r = RECIPES.find((x) => x.slug === document.body.dataset.recipe);
  coverFacts.outerHTML = facts(r);
}

mountChrome(document.body.dataset.recipe);
