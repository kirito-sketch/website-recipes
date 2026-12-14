// /book-flip/demo/: the finished book, full screen, with the test panel (press G).
import '@fontsource-variable/figtree/wght.css';
import { createBook } from '../../experiments/book-flip/src/book.js';
import { attachNav } from '../../experiments/book-flip/src/nav.js';
import { attachTestPanel } from '../../experiments/book-flip/src/testPanel.js';
import './book-page.css';

let updateNav = () => {};
let panel = null;
const book = createBook(document.getElementById('scene'), {
  keyboard: 'window',
  onChange: () => {
    updateNav();
    panel?.onSpreadChange();
  },
});
updateNav = attachNav(book, {
  prevButton: document.querySelector('.nav-prev'),
  nextButton: document.querySelector('.nav-next'),
  dotsContainer: document.querySelector('.dots'),
});
panel = attachTestPanel(book);
panel.gui.hide(); // the panel is for tinkering; G shows it
