// Every recipe on the site, in order. The home page and the recipe switcher
// are both built from this list, so a new recipe is one more entry here
// (plus its own folder of pages).
import bookImage from './assets/home-book-flip.webp';
import watercolourImage from './assets/home-watercolor-scroll.webp';

export const RECIPES = [
  {
    slug: 'book-flip',
    number: '01',
    name: 'Storybook flip',
    title: 'A storybook you can turn with your hand',
    line: 'A 3D picture book of the Ramayana: pages that curl as they turn, pictures in layers that slide apart, and pages you can drag.',
    inspiredBy: { name: 'How to Talk to White Kids About Racism', url: 'https://howtotalktowhitekidsaboutracism.com/' },
    tools: 'Three.js and GSAP',
    status: 'Finished',
    image: bookImage,
    imageAlt: 'The open Ramayana storybook, with Rama, Sita and Lakshmana walking into the forest',
  },
  {
    slug: 'watercolor-scroll',
    number: '02',
    name: 'Watercolour scroll',
    title: 'A poem that paints itself as you scroll',
    line: 'The Rime of the Ancient Mariner in six scenes. The camera drifts across the sea, and each scene paints itself in watercolour as its verse appears.',
    inspiredBy: { name: 'David Whyte: The Experience', url: 'https://davidwhyte.com/experience/' },
    tools: 'Three.js, GSAP and Lenis',
    status: 'In progress',
    image: watercolourImage,
    imageAlt: 'A watercolour of a calm harbour at dawn, with a stone pier and a pink sun low over the sea',
  },
];
