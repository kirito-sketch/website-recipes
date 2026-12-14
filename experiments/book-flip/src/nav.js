// Arrow buttons + dot pagination for a book made with createBook().
// Pass the buttons and the dots container; this wires them up and keeps
// their state (disabled arrows, current dot) in step with the book.
export function attachNav(book, { prevButton, nextButton, dotsContainer, dotLabel = (s, k) => `Page ${k + 1}: ${s.title}` }) {
  prevButton?.addEventListener('click', book.prev);
  nextButton?.addEventListener('click', book.next);
  const dots = dotsContainer
    ? book.spreads.map((s, k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', dotLabel(s, k));
        b.addEventListener('click', () => book.goTo(k));
        dotsContainer.appendChild(b);
        return b;
      })
    : [];

  // Call after every change of spread.
  function update() {
    const k = book.current;
    if (prevButton) prevButton.disabled = k === 0;
    if (nextButton) nextButton.disabled = k === book.count - 1;
    dots.forEach((d, i) => d.setAttribute('aria-current', i === k ? 'true' : 'false'));
  }
  update();
  return update;
}
