// The recipe switcher at the top of the side contents: the series name (a link
// home) and a short menu of every recipe, with the one you're on marked.
import { RECIPES } from './recipes.js';

export function mountSwitcher(current) {
  document.querySelectorAll('.switcher').forEach((nav) => {
    const home = document.createElement('a');
    home.className = 'series-home';
    home.href = '/';
    home.textContent = 'Website recipes';

    const menu = document.createElement('details');
    menu.className = 'recipe-menu';
    const summary = document.createElement('summary');
    summary.textContent = 'Switch recipe';
    const list = document.createElement('ul');
    for (const r of RECIPES) {
      const a = document.createElement('a');
      a.href = `/${r.slug}/`;
      a.innerHTML = `<span class="recipe-num">${r.number}</span> ${r.name}`;
      if (r.slug === current) a.setAttribute('aria-current', 'page');
      const li = document.createElement('li');
      li.append(a);
      list.append(li);
    }
    menu.append(summary, list);
    nav.append(home, menu);
  });
}
