// The full-screen book (this experiment's page). All of the book itself lives
// in book.js so the instructions site can use exactly the same code.
import '@fontsource/dm-sans/latin-400.css'; // interface font (test panel)
import '@fontsource/dm-sans/latin-500.css';
import { gsap } from 'gsap';
import { createBook } from './book.js';
import { attachNav } from './nav.js';
import { attachTestPanel } from './testPanel.js';

let updateNav = () => {};
let panel = null;
const book = createBook(document.getElementById('scene'), {
  keyboard: 'window', // arrow keys anywhere on the page
  onChange: () => {
    updateNav();
    panel?.onSpreadChange(); // test panel follows the open spread
  },
});

updateNav = attachNav(book, {
  prevButton: document.querySelector('.nav-prev'),
  nextButton: document.querySelector('.nav-next'),
  dotsContainer: document.querySelector('.dots'),
});
panel = attachTestPanel(book);

// For automated screenshots/testing: lets a script pose the book exactly.
window.__book = { ...book, gsap, get current() { return book.current; } };
