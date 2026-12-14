// The lil-gui test panel (closed by default; press G to show or hide it).
// Sliders change the book's live settings; "copy layout + move values" copies
// the numbers so they can be pasted back to the AI to make them permanent.
import GUI from 'lil-gui';
import { ALL_LAYERS } from './book.js';

export function attachTestPanel(book) {
  const { settings, move, layouts, show, lights } = book;
  const gui = new GUI({ title: 'Book: test panel' }).close();
  gui.add(book, 'prev').name('◀ previous spread (left arrow)');
  gui.add(book, 'next').name('next spread ▶ (right arrow)');
  gui.add(settings, 'duration', 0.4, 3, 0.05).name('turn duration (s)');
  gui.add(settings, 'reveal', 0, 2, 0.05).name('reveal settle');
  gui.add(settings, 'gutter', 0, 0.8, 0.01).name('spine shadow');

  const curl = gui.addFolder('curl').close();
  curl.add(settings, 'curl', 0, 4, 0.01).name('curl amount');
  curl.add(settings, 'lead', 0, 0.5, 0.01).name('corner lead');
  curl.add(settings, 'paper', 0, 1, 0.01).name('paper grain');
  curl.add(settings, 'wireframe').name('show mesh');

  const light = gui.addFolder('lights').close();
  light.add(lights.ambient, 'intensity', 0, 3, 0.01).name('ambient');
  light.add(lights.spot, 'intensity', 0, 400, 1).name('spot');
  light.add(lights.fill, 'intensity', 0, 3, 0.01).name('fill');

  const moves = gui.addFolder('parallax: move per layer').close();
  moves.add(settings, 'hover', 0, 1, 0.01).name('follow mouse');
  ALL_LAYERS.forEach((n) => moves.add(move, n, -0.5, 0.5, 0.005));

  let layoutFolder;
  function buildLayoutFolder() {
    if (layoutFolder) layoutFolder.destroy();
    const k = book.current;
    layoutFolder = gui.addFolder(`layout fixes: spread ${k + 1}`);
    ALL_LAYERS.forEach((n) => {
      const f = layoutFolder.addFolder(n).close();
      f.add(layouts[k][n], 'scale', 0.4, 1.5, 0.005);
      f.add(layouts[k][n], 'x', -0.5, 0.5, 0.005);
      f.add(layouts[k][n], 'y', -0.5, 0.5, 0.005);
    });
    layoutFolder.close();
  }
  buildLayoutFolder();

  gui.addFolder('body text').close().add(settings, 'glow', 0, 1, 0.01).name('glow strength').onChange(book.redrawText);
  const showFolder = gui.addFolder('show layers').close();
  ALL_LAYERS.forEach((n) => showFolder.add(show, n));

  gui.add({ copy: copyLayout }, 'copy').name('copy layout + move values');
  function copyLayout() {
    const out = { MOVE: move, layouts: Object.fromEntries(book.spreads.map((s, i) => [s.id, layouts[i]])) };
    const json = JSON.stringify(out, null, 2);
    console.log(json);
    navigator.clipboard?.writeText(json).then(
      () => alert('Copied! Paste it into the chat.'),
      () => alert('Could not copy automatically: open the browser console to see the values.')
    );
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'g' || e.key === 'G') gui.show(gui._hidden);
  });

  return { gui, onSpreadChange: buildLayoutFolder };
}
