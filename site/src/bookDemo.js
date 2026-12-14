// A real 3D book inside a demo plate, made only while it's near the screen.
//
// Browsers allow only a few 3D canvases at once, so each demo creates its book
// when it comes within about half a screen of view and frees it again when it
// leaves. `apply(book)` copies the demo's own settings onto a fresh book, so a
// book made again later looks exactly as it did.
import { createBook } from '../../experiments/book-flip/src/book.js';

export function bookDemo(plate, { options = {}, apply }) {
  const stage = plate.querySelector('.demo-stage');
  let book = null;
  let canvas = null;
  let failed = false;

  function mount() {
    if (book || failed) return;
    canvas = document.createElement('canvas');
    canvas.className = 'demo-book';
    stage.append(canvas);
    try {
      book = createBook(canvas, {
        background: '#221a16', // the plate colour
        ground: '#2e231d',
        keyboard: false, // the page's own scrolling and buttons drive these books
        drag: false,
        hover: false,
        ...options,
      });
    } catch (err) {
      // No WebGL: say so instead of showing an empty box.
      console.warn('Demo book not shown:', err);
      failed = true;
      canvas.remove();
      const note = document.createElement('p');
      note.className = 'plate-note';
      note.textContent = 'This demo needs WebGL, which this browser has turned off.';
      stage.append(note);
      return;
    }
    apply(book);
    plate.dataset.book = 'ready';
  }

  function unmount() {
    if (!book) return;
    book.dispose();
    canvas.remove();
    book = null;
    canvas = null;
    delete plate.dataset.book;
  }

  new IntersectionObserver(([e]) => (e.isIntersecting ? mount() : unmount()), { rootMargin: '50% 0px' }).observe(plate);

  return {
    get book() {
      return book;
    },
    // Call after changing the demo's settings.
    sync() {
      if (book) apply(book);
    },
  };
}
