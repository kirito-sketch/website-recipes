// Every recipe on the site, in order. The home page, the header's recipe menu
// and the footer are all built from this list, so a new recipe is one more entry here
// (plus its own folder of pages).
import bookImage from './assets/home-book-flip.webp';
import watercolourImage from './assets/home-watercolor-scroll.webp';
import watercolourCover from './assets/cover-watercolor-scroll.webp';

export const GITHUB = 'https://github.com/kirito-sketch/website-recipes';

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
    steps: '11 steps',
    demo: '/book-flip/demo/',
    image: bookImage,
    cover: bookImage,
    imageAlt: 'The open Ramayana storybook, with Rama, Sita and Lakshmana walking into the forest',
  },
  {
    slug: 'watercolor-scroll',
    number: '02',
    name: 'Watercolour scroll',
    title: 'A poem that paints itself as you scroll',
    line: 'The Rime of the Ancient Mariner in six scenes. The verses scroll past in one long column while the scenes behind them bleed into each other like wet watercolour.',
    inspiredBy: { name: 'David Whyte: The Experience', url: 'https://davidwhyte.com/experience/' },
    tools: 'Three.js, GSAP and Lenis',
    status: 'In progress',
    steps: 'Being written',
    demo: '/watercolor-scroll/demo/',
    image: watercolourImage,
    cover: watercolourCover,
    coverAlt: 'A watercolour harbour at dusk: an old mariner in a torn coat stands in the shallows, a chapel on an island behind him, and the first lines of the poem in the sky',
    imageAlt: 'A watercolour of a calm harbour at dawn, with a stone pier and a pink sun low over the sea',
  },
];

// The newest recipe gets the big spot on the home page and the header button.
export const NEWEST = RECIPES[RECIPES.length - 1];
