# Book flip: build log

Raw notes for the phase 2 instructions. Honest record: what we tried, what
worked, what failed and why, including dead ends.

**Goal:** a 3D book with page-curl flips and layered parallax, inspired by the
effect on howtotalktowhitekidsaboutracism.com (Hello Monday). Effect only: no
code, artwork or text copied.

**Stack:** Vite + Three.js + GSAP, plain JavaScript. lil-gui for test sliders.
All work in `/experiments/book-flip`.

---

## Step 0: Planning (before any code)

**What moved it forward (from the designer's brief):**
- "I want NO Blender: do the page curl in code with a vertex shader, driven by
  a single 'flip progress' value from 0 to 1 that GSAP animates."
- "All layers live in ONE material, combined in a custom fragment shader...
  Each layer has its own move factor."
- "BEFORE writing any code: explain your plan in plain language... Wait for my
  go-ahead." and "work in small steps... stop and wait for my feedback."

**The plan we agreed on (6 steps):**
a) setup + dev server, b) one flat page with stacked layers, c) layer
parallax shader with a test slider, d) page curl in the vertex shader,
e) flipping between pages with GSAP, f) lighting, paper texture, rounded
corners, UI.

**Risks we identified up front:**
1. The curl itself (no Blender shapes, so it's all maths; easy to look stiff).
2. Lighting a bent page: the shader must also bend the "which way the surface
   faces" info (normals) or the curl looks flat.
3. Parallax edges: sliding layers can reveal empty strips; the art needs
   margin, or the slides stay small.
4. Thickness: real thickness on a bending sheet is hard; plan is a thick static
   page block + thin turning sheet.
5. Stacked pages flickering (z-fighting).
6. Vercel needs "Root Directory" set to the subfolder.

**Open questions we asked; the designer didn't answer them before saying "start",
so we went with these defaults:** open book (left and right pages), plain
paper on the back of each page, lil-gui OK as a dev tool.

---

## Step 0.5: Making the art with ChatGPT

**What moved it forward:** "Let's assume that we are creating the story of
Ramayana in such a book flip format. Two or three flips is the max."

**Tried first:** one long message of 17 separate prompts (style setup,
character sheet, then one prompt per layer).
**Result:** the designer's verdict was "this is not working". Too many separate
copy-pastes to manage. The character reference sheet from it was great, though,
and we kept it.

**What worked:** "just give me 1 prompt that encompasses all of the things we
need and do mention transparent bg where needed". One master prompt with all
rules + all 15 layers, the reference sheet attached, and the user types "next"
after each image (ChatGPT only makes one image per reply, so no single prompt
can return 15 files). Full prompts: [ART-PROMPTS.md](ART-PROMPTS.md).

**Problems with what ChatGPT produced (beginner traps!):**
- **Fake transparency.** 8 of the 14 transparent layers came back with a grey
  and white checkerboard *painted into the image* instead of real
  transparency. It looks transparent in ChatGPT's preview but isn't. Page 2's
  layers were fine; pages 1 and 3 were not. Same prompt, inconsistent results.
- **Wrong size headlines.** Both headlines came out 667 x 2000 (1:3) instead of
  1024 x 1536 (2:3), even though the prompt asked for 2:3.
- **Two versions of the page 1 background.** We used the second (stronger orange,
  with steps down to the river). The first one is kept as `p1-1-background-v1.webp`.
- **Missing:** `p2-5-headline` ("The Great Leap") hasn't been made yet.
- **The files arrived as .webp** (from the chat upload), not .png.

**How we fixed it: `npm run clean-art`** (`scripts/clean-art.mjs`), using the
`sharp` image library:
- Finds very light, colourless pixels (the checkerboard is all greys from 239
  to 255) and removes any connected patch that touches the image edge or is
  bigger than 300 pixels. The art has dark outlines, so the removal stops at
  the outline.
- Small light patches inside the art (pearls, jasmine flowers) are kept.
- The 1-pixel soft edge next to removed areas is faded out to avoid a white halo.
- Headlines are cropped to the lettering and re-placed on a 1024 x 1536 canvas.
- Output goes to `public/art/` as WebP. **Why WebP:** PNGs at this size are
  about 2 MB each; WebP keeps transparency at roughly 1/5 the size.

**Tuning the cleanup (a dead end, then a fix):** the first version only removed
enclosed gaps bigger than 1500 px. Result: white specks stayed between tree
branches and near Rama's bow. Lowered it to 300 px: specks gone, and Sita's
white flowers still survive. One tiny sliver in the banyan tree remains;
invisible against the sky.

**Tip for the instructions:** tell beginners to check transparency by putting
the image on a dark background. If you see a faint grid, it's fake.

---

## Step a: Project setup + dev server

**What we did:**
- `package.json` by hand (rather than the `npm create vite` template), so
  there's no demo code to delete. Scripts: `dev`, `build`, `preview`,
  `clean-art`.
- Installed: `three` 0.187, `gsap` 3.15, `lil-gui` 0.21, plus dev tools `vite`
  8.4 and `sharp` 0.35.
- `index.html` holds just a `<canvas>`; `src/main.js` makes a Three.js renderer,
  a dark scene, a camera looking down at an angle (like looking at a book on a
  table), a dark ground plane and a temporary spinning cube as a marker.

**What worked:** `npm run dev` serves on http://localhost:5173. `npm run build`
works.

**Beginner notes:**
- The build prints "Some chunks are larger than 500 kB". That's just Three.js
  being a big library. It's a warning, not an error; ignore it for now.
- The canvas needs CSS `display:block` and the page needs `overflow:hidden`,
  or you get a scrollbar and a thin white gap under the 3D view.
- Cap the pixel ratio at 2 (`setPixelRatio(Math.min(devicePixelRatio, 2))`),
  or high-density phones render 3x the pixels for no visible gain.

**How to run it yourself:**
```
cd experiments/book-flip
npm install
npm run dev
```

**Vercel (for later):** in project settings, set Root Directory to
`experiments/book-flip`. Vercel detects Vite automatically (build: `npm run build`,
output: `dist`).

---

## Step b: One flat page with all layers stacked in one material

**What moved it forward:** "yes push it and continue to step b". (First push to
GitHub happened here, after the designer okayed it. An automatic environment
check had asked us to push earlier; we waited, because the brief says "Ask me
before pushing".)

**What we built:**
- `src/pages.js`: the book's content as data (page id, headline, body text,
  text colour, and a list of missing layers). Swapping art = replacing files in
  `public/art/` with the same names.
- `src/pageMaterial.js`: ONE material per page that reads all 6 layers (5
  painted + 1 text) and stacks them in the fragment shader:
  `colour = mix(colour, layer.rgb, layer.alpha)` for each layer, back to front.
- `src/textLayer.js`: draws the body text onto a transparent 1024 x 1536
  canvas, which becomes layer 6. It sits on the page surface like the art, so
  later it will bend and slide too.
- A lil-gui panel: pick page 1/2/3 (or press keys 1, 2, 3) and switch each layer
  on and off to check the stacking.

**Technical choices (one line each):**
- **Built on Three's `MeshBasicMaterial` + `onBeforeCompile`, not a blank
  `ShaderMaterial`:** in step f we swap in a lit material and keep this exact
  layer code, getting Three's lights and shadows for free.
- **Our code replaces Three's `#include <map_fragment>` step:** that's the
  spot where Three normally reads a single image, so it's the natural place
  to read our stack instead.
- **`texture.colorSpace = SRGBColorSpace` on every layer:** without it the art
  looks washed out and too light (a classic beginner trap).
- **`anisotropy` set to the max:** keeps the page sharp when viewed at a slant,
  instead of going blurry toward the top.
- **Missing layers (the p2 headline) use a 1x1 transparent texture,** so the
  shader code is the same for every page.
- **Page size 2 x 3 units,** matching the 2:3 art so nothing stretches. The
  page's left edge sits on the spine (x = 0), ready for flipping.

**What worked:** all three pages stack correctly; transparency from the
cleaned layers looks clean against the backgrounds.

**What didn't work / found problems:**
- **Camera too far:** the page was small on screen. Moved it closer
  (position 0, 5.6, 3.4).
- **Body text is hard to read.** The text band (bottom 18%) collides with the
  foreground layer (lotus leaves, waves, diyas) and, on page 1, the
  characters' feet. The prompt asked for the foreground to hug the corners,
  but ChatGPT made it taller than asked, and the characters bigger than asked
  (about 60% of the height, not 50%). Lesson for the instructions: AI art
  rarely follows exact percentages, so plan for a way to adjust layout in code.
- **Headline touches the characters' heads** on pages 1 and 3, for the same
  reason (characters too big).
- **Screenshot glitch (not a real bug):** headless screenshots showed a dark
  box under the lil-gui panel. Nothing in the page is there; it vanishes when
  the panel is hidden. It's the screenshot tool, not the site.

**Beginner notes:**
- A sampler (texture) can be passed into a GLSL function (`addLayer(colour,
  layer, visible)`), which keeps the stacking code short.
- Body text font is Georgia for now (a placeholder; it's on every computer).

---

## Step c: Layer parallax + layout fixes + text glow

**What moved it forward:** "yes push it and do step c with both fixes", meaning
both (1) per-layer size/position controls and (2) a soft glow behind the
body text.

**First, we measured the art** (a quick script finding where each layer's
visible pixels are). ChatGPT's characters span 21-22% to 77-83% of the page
height (we asked for about 50%), and headlines are 25% tall. Measuring first
meant the starting numbers were calculated, not guessed.

**What we built:**
- **Parallax in the shader.** Each layer has a "move factor". The shader reads
  each layer from a spot shifted sideways by `move x flipProgress`. Starting
  values (fraction of page width at full flip): background 0.02, midground
  0.05, characters 0.09, foreground 0.12, headline 0.06, text 0.03. Bigger =
  feels closer.
- **Layout fixes in the shader**, the same mechanism: per layer, per page
  `scale`, `x`, `y`. The art files are untouched; the shader just reads them
  smaller, bigger or shifted. Characters at 80%, headlines at 65% moved up.
- **Text glow:** a soft oval of colour painted behind the words on the text
  canvas (cream on pages 1 and 3, dark indigo on page 2). It fades to nothing
  at its edges, so there's no hard box.
- **Test panel:** flip progress slider (also the left/right arrow keys), a
  "play" button (space) that uses GSAP to animate 0 → 1 → 0, sliders for every
  move factor and layout value, glow strength, and a **"copy layout + move
  values"** button that copies the numbers so the designer can paste them back
  to the AI to make them permanent.
- All numbers live in `src/pages.js` as plain data.

**Dead end 1: edges showing during the slide.** With the trees, gateway
pillars and waves at their original size, sliding them left revealed a strip
at the right edge where the layer simply ended. **Fix: "bleed".** Enlarge any
layer that touches the page edge so there's spare art beyond the edge
(background 106%, midground 110%, foreground 120%). Lesson for the art prompts:
ask for edge-touching layers with extra margin, or plan to enlarge them.

**Dead end 2 (our mistake): the page 3 diyas disappeared.** Scaling grows a
layer from the page CENTRE, so enlarging a layer that sits at the bottom also
pushes it further down. On page 3 the diyas went right off the page. Fixed by
re-tuning each page's foreground `y` after scaling. Beginner trap: when you
scale a layer that hugs an edge, re-check its position.

**Technical choices (one line each):**
- **Outside-the-image pixels count as transparent** (`step()` checks in the
  shader): otherwise the GPU repeats the edge pixels and smears them across
  the page.
- **Layout and parallax use the same maths** (move where we read the image), so
  there's one simple formula instead of two systems.
- **Uniforms are refreshed every frame from plain JS objects:** sliders just
  change numbers; no extra wiring per slider.

**What worked:** all three pages slide convincingly in depth. The characters
move against the background, and the foreground moves most. With the glow, the
text reads on all pages.

**Open taste questions for the designer:** the page 1 lotuses are now mostly
cropped at the bottom, and the move amounts may want to be stronger or subtler.

---

## Step d: The page curl (vertex shader, no Blender)

**What moved it forward:** "yes push it and do step d". The original brief:
"do the page curl in code with a vertex shader, driven by a single 'flip
progress' value from 0 to 1."

**The idea, in plain words:**
- The page is a mesh of 80 thin vertical strips (and 24 rows), so it has
  joints to bend at. A flat plane with no subdivisions can only rotate, not
  bend.
- Every point on the page gets an ANGLE: 0 = lying flat on the right, 180° =
  lying flat on the left.
- Near the spine the angle rises late; at the outer edge it rises early. So the
  outer edge leads, like lifting a page by its edge:
  - spine angle  = 180° x progress^(1+curl)
  - edge angle   = 180° x (1 - (1-progress)^(1+curl))
- In between, the angle changes evenly, which bends the page into a circular
  arc. We "walk" along the arc to place each point, so the page never
  stretches or shrinks. That's what keeps it looking like paper, not rubber.
- `curl` = 0 turns it like a stiff card. 1.2 is our default.
- `corner lead` (0.15): the near corner starts a little earlier than the far
  one, so the fold runs slightly diagonally instead of perfectly straight.
  Small values only; it bends each row slightly differently.

**Technical choices (one line each):**
- **The curl formula has an exact closed form** (sines and cosines of the arc),
  so there's no loop or simulation, and the GPU does it per point, instantly.
- **When the page is (almost) flat, use a straight line instead of the arc
  formula,** because the arc formula divides by the curvature, which would be
  zero (a divide-by-zero glitch).
- **The angle always stays between 0° and 180°,** so the page can never dip
  through the table.
- **We also compute which way each point faces (the "normal")** in the same
  function. It isn't needed yet, but the real lights in step f need it, or the
  bent page will be lit as if it were flat (risk #2 from the plan).
- **Where to inject:** in Three's basic material, `uv_vertex` runs first in the
  vertex shader, so we calculate the curl there and then replace
  `begin_vertex` (position) and `beginnormal_vertex` (normal) with our results.
  Beginner trap: if you replace `begin_vertex` but the normal step runs before
  it, the variables don't exist yet and the shader won't compile. Check the
  order in `node_modules/three/src/renderers/shaders/ShaderLib/`.
- **Back of the page = plain paper colour**, using `gl_FrontFacing` (the GPU
  tells the shader which side is being drawn).
- **Temporary fake shading:** with no lights yet, a bent page looks flat (one
  colour), so the shader darkens parts that face away from an imaginary light.
  It's switchable in the panel, and step f replaces it with real lights.

**What worked:** first try, the page curls, the near corner leads, the art
and the parallax layers bend with the surface, the back shows paper, and it
lands flat on the left.

**What didn't work:**
- **Camera:** mid-flip, the standing page went off the top of the screen.
  Moved the camera back and up (position 0, 6.4, 5.2, looking at 0, 0.5, 0.1).
  The book is smaller on screen as a result; we'll reframe once there's a full
  open book (steps e/f).
- **Observation, not a bug:** because the edge leads, the front art turns away
  from view quite early (around progress 0.35), so most of the parallax you
  see happens in the first third of the flip. Worth tuning once real flips
  exist (step e).

**Panel additions:** curl amount, corner lead, temporary shading on/off, and
"show mesh" (wireframe) to see the strips the page bends along.

---

## Step e: A real book, with page turns animated by GSAP

**What moved it forward:** "yes push it and do step e".

**What we built:**
- **All 3 pages are real sheets**, stacked. Page 1 is on top. Each sheet has its
  own `progress` (0 = on the right pile, 1 = turned onto the left pile).
- **GSAP animates one sheet's progress per turn** (`gsap.to(sheet, { progress: 1 })`,
  1.4 s, `power2.inOut` easing). Right arrow = next page, left arrow =
  previous page. The test panel has the same two buttons plus a duration slider.
- **Stacking heights:** sheets are 0.006 units apart so they don't flicker
  (z-fighting). On the right pile the top sheet is highest; on the left pile the
  most recently turned sheet is highest. A turning sheet glides between the two.
- **"Reveal settle" parallax (new idea, beyond the brief):** the page UNDER a
  turning page starts with its layers offset, and they glide into place as the
  page above lands. So the reveal feels alive, not just the page leaving.
  - Implementation: split the shader's single "progress" into two values:
    `uProgress` (drives the curl) and `uParallax` (drives the layer slide).
  - For each sheet: parallax = its own progress − (1 − progress of the sheet
    above it).
  - Both movements flow the same way (left, toward the spine), so they read as
    one motion.

**Technical choices (one line each):**
- **One tween per sheet with `overwrite: true`:** pressing quickly starts the
  next sheet while the last is still in the air (like riffling a real book),
  and reversing mid-turn takes over smoothly instead of jumping.
- **GSAP animates a plain JavaScript number,** and the render loop copies it
  into the shader every frame. GSAP doesn't need to know anything about
  Three.js.
- **Same geometry shared by all sheets,** with a different material per sheet:
  less memory, and the curl lives in the shader anyway.
- **`window.__book` exposes the sheets** so test scripts can pose the book at
  exact moments (used for the screenshots). Harmless; can be removed later.

**Tested:**
- Posed both turns at 21 points each: page 1 turns and reveals page 2; page 2
  turns and reveals page 3.
- Two fast right-arrow presses → both sheets end at progress 1. Then one left
  press → page 2 comes back. No errors.

**What didn't work / found problems:**
- **Screenshot GIF glitch (our tooling, not the site):** resizing an animated
  image AFTER joining the frames flattened it to 1 frame. Resize frames first,
  then join.
- **Known limitation:** if two sheets are mid-air at once (very fast clicks),
  their heights cross over halfway and they could briefly pass through each
  other. Not seen in tests; watch for it.
- **The left page is a big blank cream rectangle.** It's the back of the turned
  sheet (plain paper, as decided in step 0). It works, but it looks empty.
  Design question for step f.

---

## Step e, part 2: Rebuilt as two-page SPREADS (a change of direction)

**What moved it forward:** the designer compared our screenshots to the
reference: "on the left side of the book. its white, but in the reference its
different". In the reference, each view is ONE continuous spread: illustration on
the left, headline and text on the right, with the background flowing across
the spine. Ours had each picture on the right page only, and the left side was
just the blank back of the turned page. Then: "yes push it and rebuild as spreads".

**Lesson for the instructions:** we decided "plain paper on the back of pages"
in step 0 without looking closely at how the reference handles the left page.
Study the reference's page STRUCTURE (what's on each side of each sheet) before
building, not just its effects.

**How real books work (and how we built it):** the left page you see is the
BACK of the sheet you just turned. So each turning sheet carries the right half of
one spread on its front and the left half of the NEXT spread on its back:

| part | front (right-hand page) | back (left-hand page) |
|---|---|---|
| fixed left board | n/a | spread 1 left |
| sheet 1 | spread 1 right | spread 2 left |
| sheet 2 | spread 2 right | spread 3 left |
| fixed right board | spread 3 right | n/a |

3 spreads, 2 turns, same as before.

**New art needed: a right-hand background per spread.** We gave the designer a
ChatGPT prompt to create "the matching RIGHT-HAND page" for each background.
- **Beginner trap:** ChatGPT replied "I don't see a new image attached". The prompt
  said "the attached image", but we never told the designer to attach it. Fix:
  attach that page's background in the same message, and ask to "match the
  horizon height, sky colours, river waterline and riverbank exactly where the
  two images meet".
- **Page 1's right-hand background arrived.** We checked the join by putting the
  two halves side by side: river, waterline, ground and sky match (waterline
  about 2 px off). One hard cut remains: Ayodhya's buildings stop dead at the
  spine. Accepted; the spine shadow and the trees cover it.
- **Pages 2 and 3 aren't made yet.** `npm run clean-art` now writes a MIRRORED copy
  of the left background as a placeholder. Mirroring always joins seamlessly at
  the spine, but landmarks appear twice (two moons and two Lankas on spread 2).
  Drop the real images into `art-source/` as `p2-1-background-right` and
  `p3-1-background-right`, re-run the script, and they replace the placeholders.

**What changed in the code:**
- `pages.js` is now a list of SPREADS. Left page layers: background, midground,
  characters, foreground. Right page layers: background-right, headline, text.
- **Each sheet = two surfaces sharing one bent mesh:** a front one (only drawn
  when seen from the front) and a back one (only drawn from behind). Both use
  the same curl, so they bend together.
- **Back pages are mirrored in the shader** (`u = 1 - u`): you see the back of
  a sheet from behind, so without it the art reads backwards.
- **Parallax now works on both sides:** a page's parallax is 0 when it's fully on
  show, and moves away from 0 while it's being covered or uncovered. So the
  outgoing spread slides out and the incoming spread settles in, on both the
  left and right pages, always flowing the same way.
- **Spine shadow (gutter):** a soft darkening in the 12% of each page nearest
  the spine, like paper curving into a real book's fold. It also hides the
  seam between the two halves of a spread.
- **Body text is bigger** (50 px instead of 40) since it has a page to
  itself, and the glow is gentler (0.6). Text position is now per spread
  (`textBand`). On spread 1 the text first landed on the river, so it moved up
  into the calm sky under the headline; spreads 2 and 3 keep it at the bottom.
- The camera now frames the whole open book.

**Tested:** posed both turns at 21 points each; two quick right-arrow presses
open spread 3, and one left press goes back to spread 2. No errors.

**Tooling note:** the dev server we started for screenshots has a time limit
in this cloud environment and was stopped mid-session. The frames captured
before it stopped were fine. Restarted it with a longer limit.

---

## Step f: Lights, shadows, paper, rounded corners, thickness, UI

**What moved it forward:** "yes push it and do step f".

**What we built:**
1. **Real lighting.** The page material switched from Three's unlit
   `MeshBasicMaterial` to the lit `MeshStandardMaterial` (roughness 0.85 = matte
   paper). Because we built the layer code with `onBeforeCompile` from the
   start (step b), this was a one-line swap: the layer and curl code didn't
   change. The temporary fake shading from step d was deleted.
   - Ambient light (warm, 1.1): shadows are never pitch black.
   - Spot light (warm, intensity 140, above-left): a pool of light on the
     table, and it casts the shadows.
   - Directional fill (cool, 0.9, from the right): the far side of a curling
     page isn't flat and dark.
   - The curl's "normals" from step d now pay off: the bent page is lit
     correctly along its curve.
2. **Shadows that curl.** Three draws shadows in a separate pass with its own
   simple material that knows nothing about our curl, so a curling page would
   cast the shadow of a FLAT page. Fix: give each page a `customDepthMaterial`
   with the same curl code, sharing the same values (`makeDepthMaterial`).
   Beginner trap: this is easy to miss, because the page itself looks right.
   Only the shadow is wrong.
3. **Paper grain:** a small noise texture (speckles plus faint fibres) generated
   in code, tiled and multiplied over the art. No image file is needed. A
   slider controls the strength.
4. **Rounded corners:** only the OUTER corners of the spread, like the
   reference. The shader measures each pixel's distance to the rounded edge
   and fades it out. "Alpha to coverage" turns that fade into smooth edges
   without the sorting problems of real transparency. The shadow pass cuts
   the same corners, so the shadows are rounded too.
5. **Thickness:** a block of "page edges" under each half of the book (an
   extruded rounded rectangle, 0.06 thick, cream). The pages sit on top.
6. **UI:** thin arrow buttons left and right (hidden at the first/last spread),
   dot pagination at the bottom (click to jump; jumping several spreads turns
   the pages one after another, 0.18 s apart, so it riffles). The keyboard still
   works. The buttons have accessible labels and visible focus outlines.
7. **The camera fits the screen:** the distance is calculated from the screen
   shape so the open book always fits across, with a minimum so a standing
   page still fits vertically.
8. **The test panel is closed by default;** press G to hide or show it. New
   panel controls: light strengths and paper grain.

**Dead end (our bug): pages mostly see-through.** The first lit screenshot
showed only a strip of art around the edges, with the middle of every page
transparent. Cause: in the rounded-corner code, the edge-softening width
(`fwidth`) is exactly 0 in the flat middle of a page, and GLSL's `smoothstep(a, b, x)`
is UNDEFINED when a equals b. The GPU returned garbage. Fix: never let the width
reach 0 (`max(fwidth(d), 1e-4)`). Beginner trap worth a callout: it looked
fine in our heads and broke only on the GPU.

**Found on a phone-sized screen:** the right arrow sat on top of the page text.
Fix: on tall, narrow screens (`max-aspect-ratio: 1/1`) the arrows move down
into the bottom row beside the dots.
**Known limitation:** on a phone held upright, the open book is small and the
body text is tiny. Phase 1 is desktop-first; a phone layout (e.g. one page at
a time) would be its own experiment.

**Tested:**
- Clicked through with a script: start → next (spread 2) → dot 3 → dot 1. The
  arrow disabled states and the active dot are correct at each step, with no errors.
- Phone-size (iPhone 13) render: no errors.
- `npm run build` succeeds (the 680 kB JS is mostly Three.js; 183 kB gzipped).

**Still open:**
- Right-hand backgrounds for spreads 2 and 3 (mirrored placeholders now).
- The "The Great Leap" headline.
- Real fonts (Georgia is a placeholder).
- Tuning by the designer's eye (move amounts, curl, lights) via the test
  panel and the "copy layout + move values" button.

## Deploy: Vercel

**Prompt that moved it forward:** "deploy it on vercel, i have the project here but it is not coming up in vercel"

**Why it was not showing up.** Two separate causes, both common:
1. **Vercel looked in the wrong folder.** By default Vercel builds the *top* of the repo. Our repo's top folder has no `package.json` (the site lives in `experiments/book-flip`), so Vercel finds nothing to build and serves an empty or 404 page.
2. **Vercel publishes the `main` branch.** Our work happens on a separate branch. Anything not merged into `main` only shows up as a "preview" deployment, not on the main link.

**Fix in the repo.** A `vercel.json` at the top of the repo tells Vercel where the site is:
- install: `npm ci --prefix experiments/book-flip`
- build: `npm run build --prefix experiments/book-flip`
- output folder: `experiments/book-flip/dist`

Also added `"engines": {"node": ">=20.19"}` to `package.json`, because Vite 8 needs at least that Node version. (One-line reason: it stops a confusing build failure if Vercel ever picks an older Node.)

**Tested:** copied only the files tracked by git into an empty folder (the same thing Vercel gets), ran exactly those install and build commands, served the result and opened it in a browser: the book rendered, with no errors and no missing images.

**Beginner traps**
- If you *also* set "Root Directory" to `experiments/book-flip` in the Vercel settings, that is fine too: Vercel then ignores the top-level `vercel.json` and detects Vite by itself. Pick one approach, do not mix half of each.
- If the repo does not even appear in Vercel's "Import" list, that is a GitHub permission problem, not a code problem: Vercel's GitHub app has not been given access to that repo (GitHub settings, Applications, Vercel, Repository access).
- `dist/` is in `.gitignore` on purpose. Vercel builds it fresh; never commit it.

## Fonts: Lora and DM Sans

**Prompt:** "swap in a real font lora and dm sans"

- **Lora** for the story text printed on the pages, **DM Sans** for the interface (the test panel, and any future on-screen labels).
- Installed with npm as `@fontsource/lora` and `@fontsource/dm-sans`, importing only the Latin files and only the weights used (Lora 400, DM Sans 400 and 500). One-line reason: the font files ship with the site, so there is no call to Google Fonts and no layout jump from a slow third party.
- **Trap: canvas text does not wait for fonts.** The story text is drawn onto a canvas, then used as a texture. If Lora has not finished downloading, the canvas silently draws in the fallback font and never updates. Fix: `document.fonts.load('50px "Lora"')`, then redraw the text textures.
- **Trap: lil-gui ignores the page font.** It has its own setting, the CSS variable `--font-family` on `.lil-gui`.
- Checked in the browser that `Lora 400` and `DM Sans` are actually loaded (not just a look-alike fallback).
- Side fix: Three r18x removed `PCFSoftShadowMap` and printed a warning while falling back to `PCFShadowMap`. Now set to `PCFShadowMap` directly: same look, clean console.

## Drag to turn, and parallax you can actually see

**Prompt:** "when i use my mouse to move pages it should move and also the effect of all of the layers moving is not that much. i am not knowing that the layers are different and that they are moving as the pages are moving"

### Drag to turn
- Press on the right half of the book and drag left to turn forward; press on the left half and drag right to go back. The page follows the pointer. Works with a finger too.
- Let go past halfway and the turn finishes; before halfway it falls back. A quick **flick** overrides that: flick the way the page turns and it finishes even from a small drag; flick back and it cancels.
- **Where is the pointer on the table?** Screen pixels are not enough, because the book is seen in perspective. A ray is shot from the camera through the pointer and we find where it hits a flat plane at the book's height (`Raycaster` + `Plane`). One-line reason: the page edge then stays under your finger at any camera angle or screen size.
- Dragging across the whole open book (two page widths) = one full turn.
- On release, GSAP animates only the *rest* of the turn (shorter duration, `power2.out` because the page is already moving).
- `setPointerCapture`: keeps receiving moves even if the pointer leaves the canvas mid-drag.
- CSS `touch-action: none` on the canvas: a finger drag turns the page instead of scrolling or zooming.
- The cursor turns into a hand (grab) over a page that can be turned, and a closed hand while dragging.
- Arrows, keys and new drags are ignored while a page is in your hand or still moving, so they can't fight each other.

**Trap: "flick, then hold still" counted as a flick.** The first version measured speed over the last few moves, however old. Fixed: only moves from the last 100 ms count.

**Testing trap:** the test browser renders 3D in software, so it only manages about 2 pointer events a second, and every "flick" looked slow. Flicks were tested by firing pointer events inside the page with real 12 ms spacing instead. Checked: quick flick turns, flick-then-hold falls back, flick back from the left half turns back, drag past halfway then flick backwards cancels.

### Stronger parallax
- Move amounts were too timid (0.02 to 0.12 of a page width). Now: background 0.03, midground 0.10, characters 0.20, foreground 0.32; right page: background 0.03, text 0.09, headline 0.16.
- **The lesson:** depth comes from the *difference* between layers. The far layer must almost stay put while the near layer moves a lot. Raising all layers equally just slides the whole picture.
- The background stays tiny (0.03) because it is the only layer that must always cover the page: its 6% bleed covers up to 0.03 of sliding.

### Hover parallax (new)
- While the book is still, the layers lean slightly away from the mouse, each by its own move factor, so you can see that they are separate before turning a page.
- Shader: `uv += moveFactor * uHover`, next to the turn parallax.
- The value glides toward the mouse each frame (`lerp` 0.06) instead of jumping, and relaxes to centre when the mouse leaves the window. Mouse only: a finger has no hover.
- Test panel: "parallax: move per layer" > "follow mouse" (0 = off, default 0.3).

## The book as a reusable module

The book now lives in `src/book.js` as `createBook(canvas, options)`, so the instructions site can show the same book. `main.js` is a thin wrapper that adds the arrows, dots and test panel. Options: background and table colours, keyboard (`'window'`, `'canvas'` or off), drag, hover, camera framing (`fitWidth`, `minDistance`, `lift`), and `onChange`. It sizes itself to its canvas (not the window), and `dispose()` frees the graphics memory. The drag and flick tests passed unchanged after the move.
