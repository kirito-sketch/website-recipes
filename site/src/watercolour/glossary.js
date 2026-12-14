// The words to use with AI for the watercolour scroll, each with a one-line
// meaning. "chapter" links a term to the step where it matters most.

export const TERMS = [
  { term: 'Scene', chapter: 'anatomy', meaning: 'One painted moment of the story: a background and a few pictures standing in front of it.' },
  { term: 'Layer', chapter: 'anatomy', meaning: 'One flat picture in a scene: the background, or one element such as a ship or a bird.' },
  { term: 'Element', chapter: 'art', meaning: 'A picture with a see-through background that stands in front of the scene’s background.' },
  { term: 'Transparent PNG or WebP (true alpha)', chapter: 'art', meaning: 'An image whose empty areas are really see-through, not a painted grey and white checkerboard.' },
  { term: 'Contact sheet', chapter: 'art', meaning: 'Many small pictures on one image. Pictures cut from one come out too small: ask for one image per reply.' },
  { term: 'WebP', chapter: 'art', meaning: 'An image format that keeps transparency at a fraction of the size of PNG.' },
  { term: 'Lenis', chapter: 'setup', meaning: 'A small library that smooths the page scroll, so wheels and trackpads glide.' },
  { term: 'GSAP ticker', chapter: 'setup', meaning: 'GSAP’s clock. Running the scroll and the drawing on it keeps them in step, with no jitter.' },
  { term: 'Colour space (sRGB)', chapter: 'setup', meaning: 'Tells Three.js your pictures are normal screen colours. Without it they look washed out.' },
  { term: 'Depth (z)', chapter: 'depth', meaning: 'How far a picture stands from the camera. The sky is furthest; near pictures move more.' },
  { term: 'Parallax', chapter: 'depth', meaning: 'Near things sliding more than far ones as the view moves, which the eye reads as depth.' },
  { term: 'renderOrder', chapter: 'depth', meaning: 'The order Three.js draws pictures in. See-through pictures must be drawn far to near.' },
  { term: 'depthWrite: false', chapter: 'depth', meaning: 'Tells a see-through picture not to hide what is drawn after it, which prevents grey halos.' },
  { term: 'Shader', chapter: 'paint', meaning: 'A small program on the graphics card that decides the colour of every pixel, every frame.' },
  { term: 'Uniform', chapter: 'paint', meaning: 'A value sent from JavaScript to a shader, like the reveal or the mix.' },
  { term: 'Noise (fbm)', chapter: 'paint', meaning: 'Smooth random hills and valleys, in layers of smaller and smaller sizes. Makes edges ragged.' },
  { term: 'Timing map', chapter: 'paint', meaning: 'A hidden number per point saying when the paint reaches it. The wet edge moves across it.' },
  { term: 'Reveal', chapter: 'paint', meaning: 'One number from 0 to 1 that moves the wet edge: 0 is bare paper, 1 is fully painted.' },
  { term: 'Wet edge and rim', chapter: 'paint', meaning: 'The darker, richer paint just behind the edge, and the thin band where pigment pools.' },
  { term: 'Triggered', chapter: 'paint', meaning: 'Started by the scroll, then running on its own clock. The paint works this way.' },
  { term: 'Scrubbed', chapter: 'poem', meaning: 'Following the scroll exactly: scroll half way and it is half done. The words and the bleed work this way.' },
  { term: 'Render target', chapter: 'bleed', meaning: 'A hidden picture Three.js can draw a scene into, to use later like any other picture.' },
  { term: 'Full-screen shader', chapter: 'bleed', meaning: 'A shader on one flat shape that covers the screen, used here to mix two finished scenes.' },
  { term: 'Mix blend mode: multiply', chapter: 'life', meaning: 'Lays one layer over another by darkening only, so white leaves things as they are.' },
  { term: 'Sine wave', chapter: 'life', meaning: 'A smooth back-and-forth. Several at different speeds make motion that never repeats exactly.' },
  { term: 'Reduced motion', chapter: 'phones', meaning: 'A setting visitors can turn on in their device. Respect it: no drifting, no blur, plain fades.' },
  { term: 'Pixel ratio', chapter: 'phones', meaning: 'How many drawn pixels per screen dot. Capping it keeps phones fast with no visible loss.' },
  { term: 'Base path', chapter: 'online', meaning: 'The folder a site lives in online. Vite’s base setting fixes every address in one place.' },
];

// "Say this, not that", per chapter.
export const SAY = {
  anatomy: [
    ['flat pictures at different depths, with Three.js', 'make it 3D'],
    ['the words scroll; the scene behind them changes', 'a scrolling animation'],
  ],
  art: [
    ['one image per reply, REAL transparent background', 'make all the pictures'],
    ['only the place, the sky and the light', 'the scene'],
  ],
  setup: [['Lenis driven by gsap.ticker, lagSmoothing(0)', 'smooth scrolling']],
  depth: [
    ['renderOrder from z, depthWrite: false', 'fix the layers'],
    ['the camera follows the mouse, looking back at the sky', 'make it move with the mouse'],
  ],
  paint: [
    ['a timing map from distance and noise, with a wet edge and a rim', 'a dissolve effect'],
    ['triggered on a clock, not scrubbed', 'animate it on scroll'],
  ],
  poem: [['real text, faded by its position on the screen', 'animate the text']],
  bleed: [['two render targets mixed in a full-screen shader', 'crossfade the scenes']],
  life: [['slow sine waves with different speeds and phases', 'make it float']],
  phones: [['widen the view until 15 units of sky fit across', 'make it responsive']],
  online: [['build with --base and BASE_URL for every address', 'deploy it']],
};
