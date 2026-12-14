// The finished book at the top of the page, turnable right away.
import { createBook } from '../../experiments/book-flip/src/book.js';
import { attachNav } from '../../experiments/book-flip/src/nav.js';

export function mountHeroBook() {
  const plate = document.querySelector('.hero-plate');
  const canvas = plate?.querySelector('.hero-book');
  if (!canvas) return null;

  let book;
  try {
    let update = () => {};
    book = createBook(canvas, {
      background: '#221a16', // the plate colour, so the canvas blends in
      ground: '#2e231d', // a warm table under the book
      // The space above the book is where a turning page stands up, so the
      // camera stays far enough back for the whole page to fit. On phones the
      // book is nudged up a little to clear the arrows below it.
      minDistance: canvas.clientWidth < 600 ? 6.4 : 7.2,
      lift: canvas.clientWidth < 600 ? 16 : 0,
      keyboard: 'canvas', // arrow keys only when the book has focus, not while reading
      onChange: () => update(),
    });
    update = attachNav(book, {
      prevButton: plate.querySelector('.hero-prev'),
      nextButton: plate.querySelector('.hero-next'),
      dotsContainer: plate.querySelector('.hero-dots'),
    });
  } catch (err) {
    // No WebGL: say so instead of showing an empty box.
    console.warn('Book not shown:', err);
    canvas.hidden = true;
    plate.querySelector('.hero-controls').hidden = true;
    plate.querySelector('.hero-fallback').hidden = false;
    return null;
  }

  // Only draw while the book is on screen, to save battery further down the page.
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? book.start() : book.stop())).observe(plate);
  return book;
}
