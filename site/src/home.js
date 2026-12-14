// The home page and the simple "in progress" recipe pages: the series intro
// and one card per recipe, from the shared list.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource/dm-mono/latin-400.css';
import './style.css';
import { RECIPES } from './recipes.js';
import { mountSwitcher } from './switcher.js';

function card(r) {
  const li = document.createElement('li');
  li.className = 'recipe-card';
  li.innerHTML = `
    <a class="recipe-link" href="/${r.slug}/">
      <img src="${r.image}" alt="${r.imageAlt}" width="960" height="640" loading="lazy" />
      <span class="recipe-meta"><span class="recipe-num">Recipe ${r.number}</span> <span class="recipe-status">${r.status}</span></span>
      <span class="recipe-title">${r.title}</span>
    </a>
    <p>${r.line}</p>
    <p class="recipe-small">Inspired by <a href="${r.inspiredBy.url}" rel="noopener">${r.inspiredBy.name}</a>. Made with ${r.tools}.</p>`;
  return li;
}

const list = document.querySelector('.recipe-list');
if (list) list.append(...RECIPES.map(card));
mountSwitcher(document.body.dataset.recipe);
