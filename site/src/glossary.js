// The words to use with AI, each with a one-line meaning.
// "chapter" links a term to the step where it matters most.

export const TERMS = [
  { term: 'Spread', chapter: 'anatomy', meaning: 'The two pages you see side by side when a book lies open.' },
  { term: 'Sheet', chapter: 'anatomy', meaning: 'One physical leaf of paper. Its front is a right-hand page and its back is the next left-hand page.' },
  { term: 'Layer', chapter: 'layers', meaning: 'One picture in the stack that makes a page: background, midground, characters, foreground, headline.' },
  { term: 'Transparent PNG (true alpha)', chapter: 'art', meaning: 'An image whose empty areas are really see-through, not a painted grey and white checkerboard.' },
  { term: 'Character reference sheet', chapter: 'art', meaning: 'One image showing every character, attached to later prompts so they look the same throughout.' },
  { term: 'Bleed', chapter: 'parallax', meaning: 'Extra picture beyond the page edge, so a layer can slide without showing its own edge.' },
  { term: 'Layered parallax', chapter: 'parallax', meaning: 'Layers sliding by different amounts as something moves, which the eye reads as depth.' },
  { term: 'Move factor', chapter: 'parallax', meaning: 'How far one layer slides, as a share of the page width. Bigger feels closer.' },
  { term: 'Flip progress', chapter: 'curl', meaning: 'One number per sheet, from 0 (lying on the right) to 1 (turned onto the left), that drives the whole turn.' },
  { term: 'Vertex shader', chapter: 'curl', meaning: 'A small program on the graphics card that moves the points of a shape. It bends the page.' },
  { term: 'Fragment shader', chapter: 'layers', meaning: 'A small program on the graphics card that decides the colour of every pixel. It stacks the layers.' },
  { term: 'Material', chapter: 'layers', meaning: 'What a 3D surface looks like: its colours, images and how it reacts to light.' },
  { term: 'onBeforeCompile', chapter: 'layers', meaning: 'A Three.js hook that lets you add your own shader code to a built-in material and keep its lights and shadows.' },
  { term: 'Uniform', chapter: 'layers', meaning: 'A value sent from JavaScript to a shader, like the flip progress or a move factor.' },
  { term: 'Normals', chapter: 'curl', meaning: 'Which way each point of a surface faces. Lights use them, so they must bend with the page.' },
  { term: 'Colour space (sRGB)', chapter: 'layers', meaning: 'Tells Three.js your images are normal screen colours. Without it the art looks washed out.' },
  { term: 'Tween', chapter: 'flip', meaning: 'An animation of a value from where it is to a target over time. GSAP makes these.' },
  { term: 'Easing', chapter: 'flip', meaning: 'How speed changes during an animation: slow start, slow end, or both.' },
  { term: 'Z-fighting', chapter: 'flip', meaning: 'Flickering when two surfaces sit at exactly the same height. Fixed with a tiny gap.' },
  { term: 'Raycaster', chapter: 'mouse', meaning: 'Shoots an invisible line from the camera through the pointer to find what it is over.' },
  { term: 'Pointer capture', chapter: 'mouse', meaning: 'Keeps a drag working even when the pointer leaves the page area.' },
  { term: 'Flick', chapter: 'mouse', meaning: 'A quick release that finishes a turn even from a short drag.' },
  { term: 'Hover parallax', chapter: 'mouse', meaning: 'Layers leaning slightly toward the mouse while the book is still.' },
  { term: 'Gutter', chapter: 'polish', meaning: 'The fold between the two pages, where the paper darkens as it curves in.' },
  { term: 'Custom depth material', chapter: 'polish', meaning: 'The material Three.js uses to draw shadows. Give it the curl too, or shadows stay flat.' },
  { term: 'Alpha to coverage', chapter: 'polish', meaning: 'A way to get smooth cut-out edges, like rounded corners, without transparency sorting problems.' },
  { term: 'Dev server', chapter: 'setup', meaning: 'A local web address that shows your site and reloads every time you save.' },
  { term: 'Build', chapter: 'online', meaning: 'Turning your project into small, fast files ready for the web.' },
  { term: 'Deploy', chapter: 'online', meaning: 'Putting the built files on a server so anyone with the link can open them.' },
];

// "Words that work" panels: what to say, and the vague version that sends AI
// the wrong way.
export const SAY = {
  anatomy: [
    ['two-page spreads; each sheet has a right page on its front and the next left page on its back', 'a book with some pages'],
  ],
  art: [
    ['a real transparent background (true alpha), not a painted checkerboard', 'no background'],
    ['use the attached character sheet as the exact reference', 'keep the characters consistent'],
  ],
  setup: [['Vite + Three.js + GSAP, plain JavaScript, no framework', 'a modern 3D website']],
  layers: [['all layers in ONE material, stacked in the fragment shader', 'put the images on top of each other']],
  parallax: [
    ['layered parallax with a move factor per layer', 'make it 3D'],
    ['far layers barely move, near layers move a lot', 'more movement'],
  ],
  curl: [
    ['curl in the vertex shader, driven by flip progress from 0 to 1', 'animate the page turning'],
    ['bend along a circular arc so the paper never stretches', 'make it look realistic'],
  ],
  flip: [['one GSAP tween per sheet with overwrite: true', 'smooth animation']],
  mouse: [
    ['Raycaster against a plane at the book’s height', 'follow the mouse'],
    ['flick speed measured over the last 100 ms', 'make it feel natural'],
  ],
  polish: [['a customDepthMaterial with the same curl', 'add shadows']],
  online: [['a vercel.json that builds the subfolder', 'deploy it']],
};
