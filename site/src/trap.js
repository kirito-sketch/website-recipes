// Step 3: the checkerboard trap. Two versions of the same layer on a dark
// background, and two buttons to switch between them.
const CAPTIONS = {
  before: 'On a dark background, the painted checkerboard shows as a pale box.',
  after: 'After the clean-up: only the figures, with real transparency.',
};

export function mountTrap() {
  const plate = document.querySelector('.trap-plate');
  if (!plate) return;
  const caption = plate.querySelector('.trap-caption');
  const buttons = plate.querySelectorAll('button[data-show]');
  buttons.forEach((b) =>
    b.addEventListener('click', () => {
      plate.dataset.show = b.dataset.show;
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      caption.textContent = CAPTIONS[b.dataset.show];
    }),
  );
}
