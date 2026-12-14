// Every prompt on the page, as templates filled from the reader's brief.
//
// A prompt's text is a list of parts: plain strings, and "filled" parts that
// came from the brief (shown tinted, so readers see what changed for them).
// The same templates feed the cards AND the "download all my prompts" file,
// so they can never disagree.
//
// Where these came from: experiments/book-flip/NOTES.md and ART-PROMPTS.md
// (what worked, what failed, and the replies that fixed it).

// A value from the brief. Empty answers show a visible placeholder.
const fill = (value, placeholder) => ({ fill: true, text: String(value ?? '').trim() || `[${placeholder}]` });

// Tagged template: t`text ${fill(...)} more text` -> parts.
function t(strings, ...values) {
  const parts = [];
  strings.forEach((s, i) => {
    if (s) parts.push(s);
    if (i < values.length) {
      const v = values[i];
      // Check for a list first: arrays have a built-in .fill() method, so
      // "'fill' in v" is true for them too.
      if (Array.isArray(v)) parts.push(...v);
      else if (v && typeof v === 'object' && v.fill === true) parts.push(v);
      else if (v != null) parts.push(String(v));
    }
  });
  return parts;
}

export const toText = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('');

// Shorthands for brief values.
const B = (b) => ({
  subject: fill(b.subject, 'your subject'),
  audience: fill(b.audience, 'who it is for'),
  style: fill(b.style, 'your art style'),
  mood: fill(b.mood, 'the mood'),
  characters: fill(b.characters, 'your main characters'),
  count: fill(b.spreads.length, 'number of spreads'),
  turns: fill(b.spreads.length - 1, 'number of turns'),
  images: fill(b.spreads.length * 5, 'number of images'),
  code: fill(b.codeTool, 'your coding AI'),
  image: fill(b.imageTool, 'your image AI'),
});

// The per-spread lines of the art master prompt.
function spreadLines(b) {
  const out = [];
  b.spreads.forEach((s, i) => {
    const n = i + 1;
    const title = fill(s.title, `spread ${n} title`);
    const moment = fill(s.moment, `what happens in spread ${n}`);
    out.push(...t`
SPREAD ${n}: "${title}". ${moment}.
p${n}-1-background: the full scene for the LEFT page. Solid, fills the canvas.
p${n}-2-midground: things that frame the left and right sides (trees, buildings, rocks, clouds). TRANSPARENT background.
p${n}-3-characters: the characters in this moment, centred. TRANSPARENT background.
p${n}-4-foreground: big close-up details in the bottom corners (leaves, flowers, waves). TRANSPARENT background.
p${n}-5-headline: the words "${title}", hand-lettered. TRANSPARENT background.
`);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Each prompt: id, chapter (section id), title, tool ('image' | 'code'),
// text(brief) -> parts, why (one or two sentences), fixes [{ problem, text }].
// ---------------------------------------------------------------------------
export const PROMPTS = [
  // ===== Step 2: what it's made of =====
  {
    id: '2.1',
    chapter: 'anatomy',
    title: 'Study the reference before you build',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`I want to build an interactive storybook website about ${x.subject}, inspired by ${fill(b.reference, 'a site you like')}. I want something similar, not a copy: I will not use its code, art or text.

Before we write any code, describe how a book like that is built, in plain language:
1. What is on each side of each turning sheet? (In a real book, the left page you see is the BACK of the sheet you just turned.)
2. How many layers of pictures does each page need for a parallax effect, and what goes in each layer?
3. What should the page turn feel like: stiff card or curling paper?

Then propose a plan for a ${x.count}-spread version, in small steps I can check one by one. Don't write code yet.`;
    },
    why: 'I first assumed the left page could be plain paper, and had to rebuild the whole book later. Asking about the structure first (what is on each side of each sheet) saves that rebuild.',
    fixes: [],
  },

  // ===== Step 3: making the pictures =====
  {
    id: '3.1',
    chapter: 'art',
    title: 'A character sheet, made first',
    tool: 'image',
    text: (b) => {
      const x = B(b);
      return t`Create a character reference sheet for a storybook about ${x.subject}, for ${x.audience}.

Style: ${x.style}. Mood: ${x.mood}.

Characters: ${x.characters}.

Each figure full-body, front view, standing side by side on a plain cream background. No text.`;
    },
    why: 'Image AIs forget what characters look like between images. You attach this sheet to every later prompt, so faces and clothes stay the same across the book.',
    fixes: [
      { problem: 'A character looks different from the description', text: () => t`Keep everything else the same, but change only this character: [what to change].` },
    ],
  },
  {
    id: '3.2',
    chapter: 'art',
    title: 'One master prompt for every layer',
    tool: 'image',
    text: (b) => {
      const x = B(b);
      return t`Use the attached character sheet as the exact reference for the style, colours and the look of every character.

I'm building a ${x.count}-spread storybook about ${x.subject} for a website. Each page is made of separate image LAYERS stacked on top of each other, so all layers of a spread must line up exactly. You will make ${x.images} images in total, ONE image per reply, in the order below. After each image, tell me its file name and wait for me to type "next".

RULES FOR EVERY IMAGE
- Portrait 2:3, 1024 x 1536.
- Style: ${x.style}. Mood: ${x.mood}.
- Keep important things inside the central 80% of the frame.
- The BACKGROUND layer is solid and fills the whole canvas.
- Every other layer must have a REAL TRANSPARENT BACKGROUND: true alpha, not a painted checkerboard, no paper colour, no ground, no shadows. It contains ONLY the things described.
- MIDGROUND frames the sides and leaves the centre open.
- CHARACTERS are centred, about the middle 50% of the height.
- FOREGROUND hugs the bottom corners and bleeds off the edges; the centre and top two thirds stay empty.
- HEADLINE is hand-lettered text only, centred in the top 20%, spelled exactly as given.
- No other text anywhere.
${spreadLines(b)}
Start now with p1-1-background.`;
    },
    why: 'One long prompt with all the rules beats many small ones: I tried 17 separate prompts first and lost track. Image tools make one picture per reply, so "type next" walks through the list while the rules stay in the conversation.',
    fixes: [
      { problem: 'It shows a grey and white checkerboard instead of transparency', text: () => t`Not transparent: that checkerboard is painted into the image. Regenerate it with a real transparent background (true alpha).` },
      { problem: 'The style drifts away from the first images', text: () => t`Match the attached character sheet and the first background more closely: same outlines, colours and texture.` },
      { problem: 'The layers of a spread don’t line up', text: () => t`[Attach this spread's background.] Match this composition exactly: same horizon height and the same open space in the centre.` },
    ],
  },
  {
    id: '3.3',
    chapter: 'art',
    title: 'The right-hand page of each spread',
    tool: 'image',
    text: (b) => {
      const x = B(b);
      return t`[Attach the LEFT background of this spread in the same message.]

Make the matching RIGHT-hand page for this background, in the same style (${x.style}), as if the two images were one wide picture split down the middle.

Match the horizon height, the sky colours and any water or ground line EXACTLY where the two images meet at the left edge. Keep the top 30% calm and simple: a headline and a short paragraph will sit there. Portrait 2:3, 1024 x 1536, solid, no text.`;
    },
    why: 'The right page shows the headline and the story text, so it needs its own calm background that continues the left picture. Without the attached image, the AI answers "I don’t see an image" (that happened to me).',
    fixes: [
      { problem: 'The two halves don’t join at the middle', text: () => t`The join doesn't match. At the left edge, the horizon must be at [height]% from the top and the [river / ground] line at [height]%. Keep everything else.` },
    ],
  },
  {
    id: '3.4',
    chapter: 'art',
    title: 'Clean the fake transparency with code',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`Some of my transparent PNG layers have a fake grey and white checkerboard painted into them instead of real transparency.

Write a small Node script (use the "sharp" image library) that, for every layer except the backgrounds:
- finds very light, colourless pixels (the checkerboard greys, about 228 to 255),
- removes any connected patch of them that touches the image edge or is larger than 300 pixels (so small white details like flowers or pearls survive),
- softly fades the 1-pixel edge next to removed areas, so there's no white halo,
- crops headline layers to their lettering and places them back on a 1024 x 1536 canvas,
- saves everything as WebP into public/art/.

Add it as "npm run clean-art". My art is drawn with dark outlines, so the removal stops at the outlines.`;
    },
    why: 'More than half of my transparent layers came back with a painted checkerboard, from the same prompt that worked for others. Fixing it in code is faster and more reliable than asking the image AI again and again.',
    fixes: [
      { problem: 'White specks are left between branches', text: () => t`There are still white specks in small gaps. Lower the size limit for enclosed patches (try 300 pixels instead of 1500), but keep small white details like flowers.` },
    ],
  },

  // ===== Step 4: setting up =====
  {
    id: '4.1',
    chapter: 'setup',
    title: 'How we will work (send this first)',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`I'm a designer, not a front-end developer. We'll build a 3D storybook website about ${x.subject} together.

How I want to work:
- Explain your plan in plain language before writing code, and wait for my go-ahead.
- Work in small steps. Stop after each one so I can check it in the browser.
- Give a one-line reason for every technical choice.
- After each working step, commit with a clear message. Ask me before pushing to GitHub.
- Keep a NOTES.md log: what we tried, what worked, what failed and why, my prompts that moved things forward, and beginner traps.`;
    },
    why: 'This message decides how the whole build goes. Small steps with a stop after each one mean you always have something working, and you catch problems while they are still small.',
    fixes: [],
  },
  {
    id: '4.2',
    chapter: 'setup',
    title: 'Set up the project',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`Set up a new project for the storybook: Vite + Three.js + GSAP, plain JavaScript, no framework.

- Write package.json by hand (no template demo code) with the scripts dev, build and preview.
- index.html holds just a full-screen <canvas>.
- src/main.js: a WebGLRenderer (cap the pixel ratio at 2), a dark scene, a camera looking down at an angle like at a book on a table, a dark ground plane, and a temporary cube so I can see it works.
- The canvas needs display: block and the page overflow: hidden, so there are no scrollbars.

Then tell me the exact command to start the dev server and the address to open.`;
    },
    why: 'Vite gives you a page that reloads every time you save. Three.js draws the 3D book, and GSAP animates it. Plain JavaScript keeps it simple, with no framework to learn.',
    fixes: [
      { problem: 'The build warns that "chunks are larger than 500 kB"', text: () => t`The build says some chunks are larger than 500 kB. Is that a real problem, or just the size of Three.js?` },
    ],
  },

  // ===== Step 5: the layers =====
  {
    id: '5.1',
    chapter: 'layers',
    title: 'All layers in one page material',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`Make one flat page (2 x 3 units, to match my 2:3 art) that shows all the layers of a page stacked in ONE material.

- Start from Three's MeshStandardMaterial and inject code with onBeforeCompile, replacing the "#include <map_fragment>" step with our stacking: for each layer, back to front, colour = mix(colour, layer.rgb, layer.alpha).
- Set texture.colorSpace = SRGBColorSpace and max anisotropy on every layer.
- Treat anything outside a layer's image as transparent, so edge pixels don't smear.
- A missing layer uses a 1x1 transparent texture, so every page uses the same code.
- Draw the body text on a transparent canvas the size of the art and use it as one more layer.
- Keep the book's content as data in src/pages.js: one entry per spread, with its layer files and text.
- Add a small lil-gui test panel to switch each layer on and off.

My book has ${x.count} spreads.`;
    },
    why: 'One material for all the layers means they bend together as one sheet of paper later. Building on the standard material from day one means real lights and shadows work later without rewriting anything.',
    fixes: [
      { problem: 'The colours look washed out and too light', text: () => t`The art looks washed out compared with the original files. Set colorSpace to SRGBColorSpace on every texture.` },
      { problem: 'The art came out bigger or smaller than asked', text: () => t`Image AIs don't follow exact sizes. Add per-layer layout values (scale, x, y) for each spread, applied in the shader by changing where each layer is read, plus sliders in the test panel and a "copy values" button so I can paste the numbers back to you.` },
    ],
  },

  // ===== Step 6: the parallax =====
  {
    id: '6.1',
    chapter: 'parallax',
    title: 'Give each layer a move factor',
    tool: 'code',
    text: () => t`Add layered parallax inside the page shader: give each layer its own "move factor", and slide where it is read by move factor x parallax.

- Keep the parallax value (uParallax) separate from the turn progress, so a page can settle its layers while it lies still.
- Start values, as a fraction of the page width: background 0.03, midground 0.10, characters 0.20, foreground 0.32; right page: background 0.03, text 0.09, headline 0.16.
- Far layers barely move and near layers move a lot: the DIFFERENCE between them is what reads as depth.
- Enlarge layers that touch the page edges ("bleed": background 106%, midground 110%, foreground 120%) so sliding never shows their edge.
- Add a slider per move factor to the test panel.`,
    why: 'The words "layered parallax" and "move factor" tell the AI exactly what to build. My first values (0.02 to 0.12) were so small that nobody could tell the layers were separate, so these start bigger.',
    fixes: [
      { problem: 'An empty strip appears at the edge while it slides', text: () => t`A strip of empty page shows at the edge while the layers slide. Enlarge the layers that touch the page edges (bleed) so there's spare art beyond the edge.` },
      { problem: 'A layer slid off the page after enlarging it', text: () => t`After enlarging the foreground, it moved off the bottom of the page: scaling grows from the centre. Re-tune that layer's y position for each spread.` },
    ],
  },
  {
    id: '6.2',
    chapter: 'parallax',
    title: 'Make the revealed page settle in',
    tool: 'code',
    text: () => t`When a page turns, make the page underneath come alive too: its layers start offset and glide into place as the turning page lands ("reveal settle").

For each side: parallax = 0 when the page is fully on show, moving away from 0 while it is being covered or uncovered, always flowing the same way as the turn.`,
    why: 'The reveal is half of what you notice in a page turn. Without it, only the page leaving moves, and the new spread just appears.',
    fixes: [],
  },

  // ===== Step 7: the page curl =====
  {
    id: '7.1',
    chapter: 'curl',
    title: 'Curl the page in the vertex shader',
    tool: 'code',
    text: () => t`Make the page curl as it turns, in the vertex shader. No Blender: drive it with one "flip progress" value from 0 to 1.

- Subdivide the page into thin vertical strips (80 across, 24 down), so it can bend.
- Give every point an angle from 0 (flat on the right) to 180 degrees (flat on the left). Near the spine the angle rises late, at the outer edge it rises early, so the edge leads:
  spine angle = PI x progress^(1 + curl), edge angle = PI x (1 - (1 - progress)^(1 + curl)).
- In between, the angle changes evenly, which bends the page into a circular arc. Place each point by walking along the arc, so the paper never stretches.
- When the page is almost flat, use a straight line instead (the arc formula divides by the curvature).
- Add a small "corner lead" so the near corner lifts a little earlier than the far one.
- Also compute the normals (which way each point faces), or the bent page will be lit as if it were flat.
- Inject after "#include <uv_vertex>", then replace begin_vertex and beginnormal_vertex with our results.
- Test panel: progress, curl amount, corner lead, and "show mesh" (wireframe).`,
    why: '"Vertex shader", "flip progress from 0 to 1" and "the paper never stretches" are the words that matter. Without them, AIs often rotate a stiff card, or make a page that bends like rubber.',
    fixes: [
      { problem: 'The shader won’t compile after the change', text: () => t`The shader doesn't compile. Check the order of Three's chunks: our curl runs after uv_vertex, and both begin_vertex and beginnormal_vertex must use values that already exist at that point.` },
      { problem: 'The curled page looks flat and evenly lit', text: () => t`The curled page is lit as if it were flat. Bend the normals with the curl too, in the same function.` },
    ],
  },

  // ===== Step 8: turning pages =====
  {
    id: '8.1',
    chapter: 'flip',
    title: 'Build the book as spreads and sheets',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`Build the book like a real one, with ${x.count} two-page spreads and ${x.turns} turning sheets:
- a fixed left board (its back is spread 1's left page),
- each turning sheet carries spread N's RIGHT page on its front and spread N+1's LEFT page on its back,
- a fixed right board (its front is the last spread's right page).

Each sheet is two surfaces sharing one bent mesh: a front one (FrontSide) and a back one (BackSide). Mirror the art on the back (u = 1 - u), or it reads backwards.

Animate each sheet's own progress with GSAP: gsap.to(sheet, { progress: 1, duration: 1.4, ease: "power2.inOut", overwrite: true }). Stack sheets a tiny height apart (0.006) so they don't flicker, the top sheet highest on each pile.

Add thin arrow buttons left and right (hidden at the first and last spread), dots at the bottom that jump to a spread (turning pages one after another, 0.18 s apart), and the arrow keys.`;
    },
    why: 'The left page you see is the back of the sheet you just turned. Saying that explicitly, with the front/back table, is what gets you a real book instead of pictures that swap.',
    fixes: [
      { problem: 'The left page is blank paper', text: () => t`The left page is just blank paper. Each turning sheet should carry the next spread's LEFT page on its back, like a real book.` },
      { problem: 'Pages flicker where they overlap', text: () => t`The stacked pages flicker where they overlap (z-fighting). Give each sheet a tiny height difference, and let a turning sheet glide between the two piles.` },
    ],
  },

  // ===== Step 9: mouse and touch =====
  {
    id: '9.1',
    chapter: 'mouse',
    title: 'Drag a page to turn it',
    tool: 'code',
    text: () => t`Let people turn pages by dragging, with a mouse or a finger.

- Press on the right half of the book and drag left to turn forward; press on the left half and drag right to go back. The page follows the pointer.
- Find where the pointer is on the table with a Raycaster against a flat plane at the book's height, so it works with perspective.
- Dragging across the whole open book (two page widths) = one full turn.
- On release: past halfway, finish the turn; before halfway, fall back. A quick flick overrides that. Measure the flick speed only over the last 100 ms, so "flick, then hold still" doesn't count.
- On release, animate only the rest of the turn (shorter, ease "power2.out").
- Use setPointerCapture, and touch-action: none on the canvas.
- Show a grab cursor over a page that can turn, and grabbing while dragging.`,
    why: 'The 100 ms window matters: my first version counted a flick even when you held still before letting go. Naming "Raycaster against a plane" stops the AI from using screen pixels, which drift with perspective.',
    fixes: [
      { problem: 'The page jumps when I grab it', text: () => t`The page jumps when I start dragging. Measure the drag from where I pressed (start position and start progress), not from the page edge.` },
    ],
  },
  {
    id: '9.2',
    chapter: 'mouse',
    title: 'Layers that lean toward the mouse',
    tool: 'code',
    text: () => t`While the book is still, make its layers shift slightly with the mouse (hover parallax), each by its own move factor, so people can see the layers are separate before they turn a page.

- Add a uHover value to the shader: uv += moveFactor x uHover.
- Ease it toward the mouse every frame (lerp 0.06) instead of jumping, and relax it to centre when the mouse leaves the window.
- Mouse only: a finger has no hover.
- Add a "follow mouse" strength slider (default 0.3, 0 = off).`,
    why: 'Most people never turn a page slowly enough to notice parallax. A gentle lean toward the mouse shows the depth the moment they arrive.',
    fixes: [],
  },

  // ===== Step 10: light and paper =====
  {
    id: '10.1',
    chapter: 'polish',
    title: 'Real light and shadows that curl',
    tool: 'code',
    text: () => t`Add real lighting:
- a warm ambient light (so shadows are never black),
- a warm spot light from above-left that casts soft shadows (shadow map 2048),
- a cool, gentle directional fill light from the other side.

Shadows: Three draws them in a separate pass that doesn't know about our curl, so a curling page would cast a FLAT shadow. Give each page a customDepthMaterial with the same curl code, sharing the same values.`,
    why: 'The shadow fix is easy to miss, because the page itself looks right; only its shadow is wrong. Naming customDepthMaterial saves a long hunt.',
    fixes: [],
  },
  {
    id: '10.2',
    chapter: 'polish',
    title: 'Paper, corners, thickness and fonts',
    tool: 'code',
    text: () => t`Finishing touches:
- Paper grain: a small noise texture made in code (speckles and faint fibres), tiled and multiplied over the art, with a strength slider.
- A soft spine shadow on the 12% of each page nearest the fold.
- Rounded OUTER corners only: fade pixels by their distance to the rounded edge, with alphaToCoverage for smooth edges. Use max(fwidth(d), 1e-4) as the softening width, because smoothstep is undefined when both edges are equal. Cut the same corners in the shadow pass.
- Thickness: a block of page edges under each half of the book.
- Fit the camera to the screen, so the open book always fits across.
- Body text in a real font (self-hosted with @fontsource). Redraw the text canvas once the font has loaded: a canvas doesn't wait for fonts.`,
    why: 'Each of these is small, but together they turn a 3D demo into something that feels like an object. The fwidth and font-loading lines prevent two bugs I hit.',
    fixes: [
      { problem: 'Most of the page is see-through after adding rounded corners', text: () => t`After adding rounded corners, most of each page is see-through. fwidth is 0 in the flat middle of the page and smoothstep(a, a, x) is undefined: clamp the width with max(fwidth(d), 1e-4).` },
    ],
  },

  // ===== Step 11: online =====
  {
    id: '11.1',
    chapter: 'online',
    title: 'Put it online with Vercel',
    tool: 'code',
    text: () => t`Help me put the site online with Vercel, step by step, as for someone who has never deployed anything.

- Make sure the build works locally (npm run build) and dist/ is in .gitignore.
- If the site is in a subfolder of the repository, add a vercel.json at the top that installs and builds that folder and serves its dist folder, so I don't need to change Vercel's settings.
- Require Node 20.19 or newer in package.json (Vite needs it).
- Tell me what to click in Vercel to import the GitHub repository, and which branch it publishes.`,
    why: 'Most "it doesn’t show up on Vercel" problems are one of two things: Vercel builds the wrong folder, or it publishes a different branch from the one you worked on.',
    fixes: [
      { problem: 'The repository doesn’t appear in Vercel’s import list', text: () => t`My repository doesn't appear in Vercel's import list. How do I give Vercel's GitHub app access to it?` },
    ],
  },
];

export function promptsFor(chapter) {
  return PROMPTS.filter((p) => p.chapter === chapter);
}

// Everything, filled from the brief, as one Markdown file.
export function allPromptsMarkdown(b, chapterTitles) {
  const lines = [`# Storybook prompts: ${b.subject || 'my book'}`, '', 'From the storybook recipe. Filled in from my brief.', ''];
  let lastChapter = null;
  for (const p of PROMPTS) {
    if (p.chapter !== lastChapter) {
      lines.push(`## ${chapterTitles[p.chapter] || p.chapter}`, '');
      lastChapter = p.chapter;
    }
    const tool = p.tool === 'image' ? b.imageTool : b.codeTool;
    lines.push(`### ${p.id} ${p.title} (paste into ${tool || 'your AI'})`, '', '```text', toText(p.text(b)).trim(), '```', '');
    for (const f of p.fixes) {
      lines.push(`If ${f.problem.charAt(0).toLowerCase()}${f.problem.slice(1)}:`, '', '```text', toText(f.text(b)).trim(), '```', '');
    }
  }
  return lines.join('\n');
}
