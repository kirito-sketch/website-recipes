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
