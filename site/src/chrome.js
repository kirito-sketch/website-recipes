// The site header and footer, the same on every page. Each page has an empty
// <header class="site-header"> and <footer class="site-footer">; this fills
// them from the recipe list, so a new recipe shows up everywhere at once.
import { RECIPES, NEWEST, GITHUB } from './recipes.js';
import { logoSvg } from './logo.js';

const recipeLinks = (current, withPictures) =>
  RECIPES.map((r) => {
    const here = r.slug === current ? ' aria-current="page"' : '';
    const pic = withPictures ? `<img src="${r.image}" alt="" width="96" height="64" />` : '';
    return `<li><a href="/${r.slug}/"${here}>${pic}<span class="menu-text"><span class="menu-num">${r.number}</span> ${r.name}<span class="menu-status">${r.status}</span></span></a></li>`;
  }).join('');

function header(current) {
  return `
  <div class="sh-inner">
    <a class="sh-brand" href="/">${logoSvg('sh-mark')}<span>Website Recipes</span></a>
    <nav class="sh-nav" aria-label="Site">
      <details class="sh-drop">
        <summary>Recipes</summary>
        <ul class="sh-panel">${recipeLinks(current, true)}</ul>
      </details>
      <a href="/#how">How it works</a>
      <a href="${GITHUB}" rel="noopener">GitHub</a>
    </nav>
    <a class="sh-cta" href="/${NEWEST.slug}/">Newest recipe</a>
    <details class="sh-menu">
      <summary>Menu</summary>
      <div class="sh-sheet">
        <p class="sh-sheet-title">Recipes</p>
        <ul>${recipeLinks(current, true)}</ul>
        <p class="sh-sheet-links"><a href="/#how">How it works</a> <a href="${GITHUB}" rel="noopener">GitHub</a></p>
      </div>
    </details>
  </div>`;
}

function footer() {
  const year = new Date().getFullYear();
  return `
  <div class="sf-inner">
    <div class="sf-top">
      <div class="sf-pitch">
        <p class="sf-big">Rebuild one effect at a time. Keep the notes. Share the recipe.</p>
        <a class="button button-light" href="/${NEWEST.slug}/">See the newest recipe</a>
      </div>
      <nav class="sf-col" aria-label="Recipes">
        <p class="sf-head">Recipes</p>
        <ul>${RECIPES.map((r) => `<li><a href="/${r.slug}/">${r.name}</a></li>`).join('')}</ul>
      </nav>
      <nav class="sf-col" aria-label="The series">
        <p class="sf-head">The series</p>
        <ul>
          <li><a href="/#how">How it works</a></li>
          <li><a href="${GITHUB}" rel="noopener">The code on GitHub</a></li>
        </ul>
      </nav>
      <div class="sf-col">
        <p class="sf-head">Made with</p>
        <ul class="sf-plain">
          <li>Claude Code</li>
          <li>Three.js, GSAP and Lenis</li>
          <li>Vite, on Vercel</li>
        </ul>
      </div>
    </div>
    <p class="sf-word" aria-hidden="true">${logoSvg('sf-mark')}<span>Website Recipes</span></p>
    <div class="sf-small">
      <p>Made by a designer with AI. Each recipe studies a website for its effect only: no code, art or text is copied.</p>
      <p>© ${year} Website Recipes</p>
    </div>
  </div>`;
}

// Close an open menu when you click elsewhere or press Escape.
function closeOnOutside(details) {
  document.addEventListener('click', (e) => {
    if (details.open && !details.contains(e.target)) details.open = false;
  });
  details.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && details.open) {
      details.open = false;
      details.querySelector('summary').focus();
    }
  });
}

export function mountChrome(current) {
  const head = document.querySelector('.site-header');
  if (head) {
    head.innerHTML = header(current);
    head.querySelectorAll('details').forEach(closeOnOutside);
  }
  const foot = document.querySelector('.site-footer');
  if (foot) foot.innerHTML = footer();
}
