// Every prompt on the watercolour recipe page, as templates filled from the
// reader’s brief. Same format as the storybook recipe (see ../prompts.js):
// a prompt’s text is a list of parts, plain strings and "filled" parts from
// the brief (shown tinted). The same templates feed the cards AND the
// download, so they can never disagree.
//
// Where these came from: experiments/watercolor-scroll/NOTES.md and
// ART-PROMPTS.md (what worked, what failed, and the replies that fixed it).

const fill = (value, placeholder) => ({ fill: true, text: String(value ?? '').trim() || `[${placeholder}]` });

function t(strings, ...values) {
  const parts = [];
  strings.forEach((s, i) => {
    if (s) parts.push(s);
    if (i < values.length) {
      const v = values[i];
      if (Array.isArray(v)) parts.push(...v);
      else if (v && typeof v === 'object' && v.fill === true) parts.push(v);
      else if (v != null) parts.push(String(v));
    }
  });
  return parts;
}

export const toText = (parts) => parts.map((p) => (typeof p === 'string' ? p : p.text)).join('');

const B = (b) => ({
  subject: fill(b.subject, 'your story or poem'),
  reference: fill(b.reference, 'a site you like'),
  audience: fill(b.audience, 'who it is for'),
  style: fill(b.style, 'your painting style'),
  mood: fill(b.mood, 'the mood'),
  count: fill(b.scenes.length, 'number of scenes'),
  code: fill(b.codeTool, 'your coding AI'),
  image: fill(b.imageTool, 'your image AI'),
});

const sceneTitle = (s, n) => fill(s.title, `scene ${n} title`);

// One line per scene: its title and what happens.
function sceneList(b) {
  const out = [];
  b.scenes.forEach((s, i) => {
    out.push(...t`
${i + 1}. "${sceneTitle(s, i + 1)}": ${fill(s.moment, `what happens in scene ${i + 1}`)}.`);
  });
  return out;
}

// The background prompts, one per scene.
function skyLines(b) {
  const out = [];
  b.scenes.forEach((s, i) => {
    const n = i + 1;
    out.push(...t`
${n}-sky: "${sceneTitle(s, n)}". The setting of this moment: ${fill(s.moment, `what happens in scene ${n}`)}. Only the place, the sky and the light: no people, no ships or animals (those are separate pictures). Solid, fills the canvas. Landscape 1536 x 1024.`);
  });
  return out;
}

// The element prompts, one per element, from each scene’s list.
function elementLines(b) {
  const out = [];
  b.scenes.forEach((s, i) => {
    const n = i + 1;
    const list = String(s.elements || '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!list.length) {
      out.push(...t`
${n}-[element]: ${fill('', `one thing from scene ${n}`)}. TRANSPARENT background. Square 1024 x 1024.`);
      return;
    }
    for (const thing of list) {
      // A short file name: no "a" or "the", only letters, numbers and dashes.
      const name = thing.toLowerCase().replace(/^(the|a|an)\s+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      out.push(...t`
${n}-${fill(name, 'name')}: ${fill(thing, 'the element')}, as in "${sceneTitle(s, n)}". TRANSPARENT background. Square 1024 x 1024, filling about 80% of it.`);
    }
  });
  return out;
}

// ---------------------------------------------------------------------------
// Each prompt: id, chapter (section id), title, tool ('image' | 'code'),
// text(brief) -> parts, why (one or two sentences), fixes [{ problem, text }].
// ---------------------------------------------------------------------------
export const PROMPTS = [
  // ===== Step 2: what it’s made of =====
  {
    id: '2.1',
    chapter: 'anatomy',
    title: 'Study the reference, then plan',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`I want to build a scrolling website that tells ${x.subject} in ${x.count} watercolour scenes, for ${x.audience}. I’m inspired by ${x.reference}. I want the same kind of feeling, not a copy: I won’t use its code, art or text.

The effect I want:
- The words scroll past in one long column, like a normal page.
- Behind them, one painted scene at a time. Between two parts of the text, the next scene bleeds in over the last, like wet watercolour, following the scroll.
- Each scene is a stack of flat painted pictures at different distances, so moving the mouse moves near things more than far ones.
- Pictures "paint themselves in" with a ragged, wet edge when they first appear.

No Blender and no 3D models: only flat pictures placed in 3D space with Three.js.

Before any code, explain in plain words how a page like this is built: what the parts are, how the scroll drives them, and what could go wrong. Then propose a plan in small steps I can check one by one. Don’t write code yet.`;
    },
    why: 'Naming the four parts up front (text column, scene stacks, bleed, paint-in) gets you a plan that fits together. Saying "no 3D models" stops the AI from suggesting Blender.',
    fixes: [],
  },

  // ===== Step 3: making the pictures =====
  {
    id: '3.1',
    chapter: 'art',
    title: 'The style rules (send once, first)',
    tool: 'image',
    text: (b) => {
      const x = B(b);
      return t`I’m making a watercolour scroll story of ${x.subject} for a website. The mood is ${x.mood}. I’ll ask for one image per reply. Every image:
- ${x.style}. Not digital, not glossy, not 3D.
- One image per reply, at full size. Never a sheet of several images.
- No text, no signature, no frame, no border.
When I say "TRANSPARENT", the background must be REAL transparency (alpha), not a painted checkerboard, not white, not paper. Only the object itself, with soft painted edges.

Reply "ready" and wait for my first picture.`;
    },
    why: 'The rules stay in the conversation, so every later picture keeps the same style without repeating them. "Never a sheet of several images" matters: my first set was made on contact sheets, and the pictures cut from them were too small and soft.',
    fixes: [
      { problem: 'It made a grid of small pictures in one image', text: () => t`That’s a sheet of several pictures. Please make only the first one, alone, at full size (1536 x 1024).` },
    ],
  },
  {
    id: '3.2',
    chapter: 'art',
    title: 'One background per scene',
    tool: 'image',
    text: (b) => t`Make these one at a time. After each, I’ll type "next".
${skyLines(b)}`,
    why: 'The background is the whole scene minus anything that should move on its own. Leaving the ship or people out means they can be separate pictures, standing closer to the camera.',
    fixes: [
      { problem: 'The background includes the ship or the people', text: (b) => t`Please make it again without ${fill(b.scenes[0]?.elements?.split(',')[0], 'the main subject')} or anything else that could move: only the place, the sky and the light.` },
    ],
  },
  {
    id: '3.3',
    chapter: 'art',
    title: 'The elements, each on its own',
    tool: 'image',
    text: (b) => t`Now the separate pictures that stand in front of the backgrounds. One per reply, I’ll type "next" after each. Each must have a REAL transparent background.
${elementLines(b)}`,
    why: 'Each element only needs to look right on its own: you place and size it later in code. So, unlike a storybook, nothing has to line up with the background on the same canvas.',
    fixes: [
      { problem: 'The background shows a grey and white checkerboard', text: () => t`The background is a painted checkerboard, not real transparency. Please make it again with a real transparent (alpha) background: only the object, nothing behind it.` },
      { problem: 'It has a hard, straight edge where it was cut out', text: () => t`The bottom edge is cut off in a straight line. Please make it again with every edge fading softly into nothing, like a watercolour vignette.` },
    ],
  },
  {
    id: '3.4',
    chapter: 'art',
    title: 'A clean-up script for the pictures',
    tool: 'code',
    text: () => t`I’ve put my original pictures in art-source/, one folder per scene. Write a script (npm run clean-art, using the sharp package) that makes web versions in public/art/:
- Short names: scene number + what it is (like 1-sky, 1-mariner). Backgrounds end in "-sky".
- Backgrounds: converted to WebP as they are.
- Elements: cropped to the painted part (many come on a big canvas with the object in one corner), then WebP with transparency.
- Remove a painted checkerboard if there is one: test how SEE-THROUGH each pixel is, not how bright it is. Show me the numbers for one pixel of the checkerboard first.
- Print each file’s size when it’s done.`,
    why: 'Cropping makes placing easy: the picture’s size is the painting’s size. And the checkerboard in my stars was near-white but about 95% see-through, so a brightness test missed it. Looking at the actual pixel numbers found it.',
    fixes: [
      { problem: 'The checkerboard is still there after the script', text: () => t`The checkerboard survived. Print the colour AND alpha of five pixels from it, then filter by alpha (keep only pixels more than about 45% opaque, fading in from 15%) instead of by brightness.` },
    ],
  },

  // ===== Step 4: setting up =====
  {
    id: '4.1',
    chapter: 'setup',
    title: 'How we work (send this first)',
    tool: 'code',
    text: () => t`Before we start, how I’d like to work. I’m a designer, not a developer.
- Work in small steps. After each one, stop and tell me what to look at in the browser.
- Explain each choice in one plain sentence.
- Keep a NOTES.md log: what we tried, what worked, what failed and why.
- Ask before adding a new library.
- Never copy code, art or text from the site that inspired this.`,
    why: 'This sets the rhythm for the whole build. The log is what this recipe was written from, and it is where you will find what you did when something breaks a week later.',
    fixes: [],
  },
  {
    id: '4.2',
    chapter: 'setup',
    title: 'Set up the project',
    tool: 'code',
    text: (b) => t`Set up the project: Vite, Three.js, GSAP and Lenis, plain JavaScript, no framework.
- index.html with a full-screen canvas fixed behind the page, and a tall page so there’s something to scroll.
- Lenis for smooth scrolling, run on GSAP’s clock: lenis.raf inside gsap.ticker, and gsap.ticker.lagSmoothing(0). Draw the 3D picture on that same clock.
- Load the pictures from public/art/ using import.meta.env.BASE_URL, so the site works in a subfolder later.
- Mark every picture as sRGB (texture.colorSpace = THREE.SRGBColorSpace).
- Show one picture, 1-sky, on a flat plane, so I can see it working.
We’ll have ${fill(b.scenes.length, 'a few')} scenes. Tell me what to type to start it.`,
    why: 'Lenis and the 3D picture on two different clocks is the classic cause of jitter. Setting the clock, the base address and the colour space on day one avoids three bugs later.',
    fixes: [
      { problem: 'The pictures look washed out', text: () => t`My pictures look washed out and pale. Set texture.colorSpace = THREE.SRGBColorSpace on every texture.` },
      { problem: 'The scene jitters while scrolling', text: () => t`The picture jitters while I scroll. Make sure Lenis is driven by gsap.ticker (lenis.raf(time * 1000)), with lagSmoothing(0), and the render happens in the same ticker.` },
    ],
  },

  // ===== Step 5: depth and parallax =====
  {
    id: '5.1',
    chapter: 'depth',
    title: 'Stand the pictures up at different depths',
    tool: 'code',
    text: (b) => {
      const x = B(b);
      return t`Put all ${x.count} scenes in a file called scenes.js, one entry per scene, so I can move a picture by editing one line.
- Each scene is a group of flat pictures (planes) in front of the camera. The background ("sky") stands furthest away, at z = -20, and is wide enough to fill the view. The elements stand closer, between z = -19 and z = -8.
- For each element: x, y, z, and a width OR a height (the other side comes from the picture’s shape).
- See-through pictures must be drawn back to front: set renderOrder from each picture’s distance, and depthWrite: false on every picture.
- For now, show only scene 1, and give me a list of numbers to change to move things.`;
    },
    why: 'Distance is what makes the depth. A picture at z = -10 slides twice as far as one at z = -20 when the camera moves. Sorting the see-through pictures yourself avoids grey halos and flicker.',
    fixes: [
      { problem: 'Grey halos or flickering around pictures', text: () => t`I see grey halos and flickering where see-through pictures overlap. Set renderOrder from each picture’s z (far first) and depthWrite: false on all of them.` },
    ],
  },
  {
    id: '5.2',
    chapter: 'depth',
    title: 'Mouse parallax',
    tool: 'code',
    text: () => t`Add mouse parallax:
- Moving the mouse moves the camera a little: up to 0.9 sideways and 0.5 up or down at the edge of the screen.
- The camera keeps looking at almost the same point on the sky (it follows only a quarter of the mouse), so the sky barely moves and the near pictures slide the most.
- Ease towards the mouse over about a second, so it glides instead of jumping. Use the time since the last frame, so it feels the same on any screen.
- Only for a real mouse (pointerType "mouse"), not touch screens. Off when the visitor asks for reduced motion.
- Also a slow drift while each scene is on screen: a little left and further back, to a little right and closer.`,
    why: 'If the camera only slides, everything shifts together and it looks like a flat picture moving. Turning it slightly back towards the sky is what makes near things move more than far ones.',
    fixes: [
      { problem: 'You can see the edge of the sky when the mouse is at the side', text: () => t`At the edge of the screen I can see where the sky picture ends. Make the camera look back towards the middle as it drifts (follow only a third of the drift with the look point), or make the sky a little wider.` },
    ],
  },

  // ===== Step 6: the paint-in =====
  {
    id: '6.1',
    chapter: 'paint',
    title: 'The paint-in shader, with sliders',
    tool: 'code',
    text: () => t`Make a shader material that makes a picture appear as if wet watercolour were spreading across the paper. In plain words:
1. A hidden timing map: every point gets a number from 0 to 1 saying WHEN the paint reaches it. Distance from a starting point, mixed with noise (layered value noise, 5 layers), so the edge wanders. Stretch the noise to use the full 0 to 1.
2. One value, reveal (0 to 1), moves a wet edge across that map. Behind it the picture shows, ahead of it nothing. Edge softness about 0.035: crisp, not foggy.
3. Just behind the edge the paint is darker and richer (the colour raised to a power), and it lightens as it "dries".
4. A thin darker rim just inside the edge, where pigment pools.
Measure distances in the picture’s real proportions, so the paint spreads as a blob, not an oval. End the shader with #include <colorspace_fragment>.

Make a test page with one picture and sliders for every setting, a Play button, and a "show the timing map" switch that draws the map in grey with the wet edge in red.`,
    why: 'The sliders are how you tune it by eye: my first edge was too soft and looked like smoke. The timing map switch shows you why the paint goes where it goes.',
    fixes: [
      { problem: 'It looks like smoke or fog, not paint', text: () => t`The edge looks like smoke. Make it much crisper (edge softness about 0.035) and make the darker rim stronger.` },
      { problem: 'Most of the reveal slider does nothing', text: () => t`The paint starts late and is finished at 60% of the slider. The noise only spans about 0.25 to 0.75: stretch it to use the full 0 to 1 before mixing it in.` },
      { problem: 'The colours come out too dark', text: () => t`The colours are too dark in my shader. Add #include <colorspace_fragment> at the end of the fragment shader.` },
    ],
  },
  {
    id: '6.2',
    chapter: 'paint',
    title: 'Paint each scene in when it arrives',
    tool: 'code',
    text: () => t`Use the paint-in material on every picture. When a scene first appears:
- The first scene: the sky first, then the elements from far to near, 0.45 seconds apart. Sky 2.6 seconds, each element 2.
- Run the paint on a clock (seconds since the last frame, capped after a pause), not on the scroll, so it keeps spreading when I stop scrolling.
- Nothing paints until every picture has loaded, plus half a second for the loading screen to fade.
- Let me set where the paint starts on each picture (from: [across, up]).
- A scene that goes off screen is wiped, so it paints again when I come back.`,
    why: 'Wet paint doesn’t stop when your hand does: a scene frozen half-painted looks broken. And without the "wait until loaded" rule, the first scene finished painting before anyone could see it.',
    fixes: [
      { problem: 'The first scene is already painted when the page appears', text: () => t`The first scene has finished painting by the time the loading screen goes. Start the paint clock only after every picture has loaded, plus half a second.` },
    ],
  },

  // ===== Step 7: the words =====
  {
    id: '7.1',
    chapter: 'poem',
    title: 'The text, in one long scroll',
    tool: 'code',
    text: (b) => t`Put the text of ${fill(b.subject, 'my story')} in index.html as real text: a title, then one block per scene (${fill(b.scenes.length, 'one per scene')} blocks), then a short ending. One long column that scrolls past like a normal page, with about 70% of a screen of space between blocks.
- Each line fades in, rises about 14 pixels and goes from blurred to sharp as it comes up from the bottom of the screen, and fades away again near the top. Follow the scroll exactly.
- Measure where each line sits once (and again on resize and when the fonts have loaded), then only compare that with the scroll each frame.
- Only change a line’s style when its value changes, and switch the blur off completely once a line is sharp.
- A soft wash of paper colour behind each block (a blurred oval), so the words stay readable over any painting. Its strength follows the most visible line.
- For reduced motion: a plain fade, no blur or movement.
I’ll paste the text for each block.`,
    why: 'Real text can be read aloud, selected and found by search engines. Measuring once and comparing with the scroll keeps it smooth; reading positions from the page every frame makes it stutter.',
    fixes: [
      { problem: 'An empty pale oval shows before the words', text: () => t`The wash appears before the words. Make its strength follow the most visible line in its block.` },
      { problem: 'The wash sits off to one side of the words', text: () => t`The wash isn’t centred on the words. Give each block width: max-content so the box hugs the text.` },
    ],
  },

  // ===== Step 8: the bleed between scenes =====
  {
    id: '8.1',
    chapter: 'bleed',
    title: 'Scenes that bleed into each other',
    tool: 'code',
    text: () => t`Now change the scene behind the text as I scroll, with a watercolour bleed:
- Scene i belongs to text block i. Halfway between two blocks, the next scene bleeds in over the last. The change starts a little before the halfway point and ends a little after (40% of a screen each way), and it follows the scroll exactly.
- Draw each of the two scenes into its own render target (sRGB, 4 samples), then mix them in a full-screen shader. Only draw the second scene while a change is happening.
- The mix: every point gets a "when does the new scene arrive here" number, mostly noise blotches plus a little "lower first", so it seeps up like water. A soft edge (about 0.09), a faint darker rim at the edge, and the old picture nudged slightly along the edge.
- When the change starts, the new scene’s sky is there at once, and its elements paint themselves in on the clock.`,
    why: 'Fading the layers of two scenes directly lets the old ship show through gaps in the new sky. Drawing each scene as a finished picture first, then mixing the two, avoids that.',
    fixes: [
      { problem: 'Parts of the old scene show through the new one', text: () => t`During the change I can see the old scene’s pictures through the new one. Draw each scene into its own render target and mix the two finished pictures, instead of fading the layers.` },
      { problem: 'The change happens while the words are in the middle of the screen', text: () => t`The scene changes while I’m still reading. Put the halfway point between the middles of two text blocks, and add more space between blocks.` },
    ],
  },

  // ===== Step 9: paper and life =====
  {
    id: '9.1',
    chapter: 'life',
    title: 'Paper grain and gentle motion',
    tool: 'code',
    text: () => t`Two finishing touches:
1. Paper grain: make a small, seamless paper texture in the browser (soft unevenness at three sizes plus a fine tooth, no image file), and lay it over the whole page with mix-blend-mode: multiply, under the text. Keep it subtle: felt more than seen.
2. Idle motion, so it’s alive when I stop scrolling: per picture, optional bob (rise and fall), rock (tilt), drift (slide sideways) and wave (water shimmer inside the picture, by nudging where the shader reads it). Each a slow sine wave with its own speed and starting point. The camera "breathes" a tiny amount. Nothing moves for reduced motion.`,
    why: 'Multiply only darkens, so the grain sits in the paintings like real paper. Slow sine waves that never line up are what make the motion feel natural rather than mechanical.',
    fixes: [
      { problem: 'The paper grain looks like marble', text: () => t`The paper grain looks like marble, with big grey blotches. Cut its strength by about two thirds.` },
    ],
  },

  // ===== Step 10: phones =====
  {
    id: '10.1',
    chapter: 'phones',
    title: 'Phones and reduced motion',
    tool: 'code',
    text: () => t`Make it work well on phones:
- On tall screens, widen the camera’s view until at least 15 units of the sky fit across, so the scenes become a band in the middle with paper above and below.
- Fewer pixels (pixel ratio at most 1.5), no antialias, and fewer noise layers in the shaders (3 instead of 5).
- Use 100lvh for the full-screen canvas, so it doesn’t jump when the address bar slides away.
- Give every picture a slightly faded, ragged edge, since phones show edges a laptop never does. The noise must only pull the edge inward, never push it out.
Then check it at 390 x 844 and tell me what you see.`,
    why: 'A phone shows parts of the scene a laptop never does, including the hard bottom edges of pictures. That is how I found a faint straight line that had been in every faded edge all along.',
    fixes: [
      { problem: 'A faint straight line at the edge of a picture', text: () => t`There’s a faint straight line along one edge of a picture even with the fade on. Hide pictures one at a time to find which one; if the line doesn’t move when I change the fade width, the noise is pushing the edge outward. Make the noise only pull it inward.` },
    ],
  },

  // ===== Step 11: online =====
  {
    id: '11.1',
    chapter: 'online',
    title: 'Put it online with Vercel',
    tool: 'code',
    text: () => t`Help me put the site online with Vercel, step by step, as for someone who has never deployed anything.
- Make sure npm run build works and dist/ is in .gitignore.
- If the site lives in a subfolder of a bigger site, build it with Vite’s base setting (vite build --base /my-folder/) and check every picture still loads.
- Require Node 20.19 or newer in package.json.
- Tell me what to click in Vercel to import the GitHub repository, and which branch it publishes.`,
    why: 'Pictures loaded from "/art/..." break as soon as the site moves into a subfolder. Building every address from import.meta.env.BASE_URL from day one (step 4) is what lets the base setting fix it in one place.',
    fixes: [
      { problem: 'The pictures are missing online but work on my computer', text: () => t`Online, the pictures are missing (404). Build every picture address from import.meta.env.BASE_URL, and build with --base set to the folder the site lives in.` },
    ],
  },
];

export function promptsFor(chapter) {
  return PROMPTS.filter((p) => p.chapter === chapter);
}

// Everything, filled from the brief, as one Markdown file.
export function allPromptsMarkdown(b, chapterTitles) {
  const lines = [`# Watercolour scroll prompts: ${b.subject || 'my story'}`, '', 'From the watercolour scroll recipe. Filled in from my brief.', ''];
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
