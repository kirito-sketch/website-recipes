# Watercolour scroll: build log

Raw notes for this tutorial's instructions. Honest record: what we tried, what
worked, what failed and why, including dead ends.

**Goal:** a scroll experience for *The Rime of the Ancient Mariner* (Samuel
Taylor Coleridge, public domain), told in 6 scenes. As you scroll, the camera
drifts across the sea, each scene paints itself in watercolour, and its stanza
appears beside it. Inspired by the effect on davidwhyte.com/experience
(Awwwards Site of the Month). Effect only: no code, artwork or poem text copied.

**Stack:** Vite + Three.js + GSAP (with ScrollTrigger) + Lenis, plain
JavaScript. All work in `/experiments/watercolor-scroll`, with its own
`package.json`, like book-flip.

---

## Step 0: Planning (before any code)

**What moved it forward (from the designer's brief):**
- "Study it for the effect only. Do NOT copy its code, artwork or poem text."
- "I want NO Blender": art is flat watercolour layers, placed as flat planes at
  different depths, so a camera moving in code gives the parallax.
- "'Paint-in' reveal shader: each layer dissolves in using a noise texture, so
  edges spread raggedly like wet paint... This is the most important effect."
- "Read /experiments/book-flip... Follow the same conventions for the new
  tutorial so both feel like one series."

**What the designer found by inspecting the reference** (we worked from these
notes; the effect only shows in a live 3D browser, so fetching the page as
text would not have shown it): Three.js, Lenis smooth scroll, GSAP
ScrollTrigger; a camera moving through a landscape; elements that "paint in"
one by one at set points on the scroll, with ragged, bleeding edges; a custom
paint shader with watercolour and noise textures, paper grain, two colour
grades (wet "ink" and dry pigment) and a reveal value per object; grass and
leaves swaying; the poem appearing line by line, fading in and un-blurring.

**The plan we agreed on:** a) the site restructure, b) setup, smooth scroll and
the camera moving through the layers, c) the paint-in shader on one layer with
sliders, d) all 6 scenes revealing on scroll, e) the poem, f) paper grain,
idle motion, polish, phones.

**Risks identified up front:**
1. Making the paint-in look like watercolour, not like a "dissolve" effect: the
   noise shape, a darker rim at the wet edge and the colour bleed all need
   tuning by eye (step c gets sliders for each).
2. See-through layers in 3D must be drawn strictly back to front, or edges get
   grey halos and layers flicker. We set the drawing order ourselves.
3. Keeping scroll, camera, reveals and text in sync without jitter: Lenis and
   ScrollTrigger must run on the same clock (a known beginner trap).
4. A camera path without Blender that feels like drifting, not sliding on rails.
5. Phones: six scenes of layered pictures plus a noise shader is heavy.
6. Art that lines up across layers (the book-flip traps: fake transparency,
   drifting style).

**A change of plan before any code: one website for the whole series.** The
first idea was a placeholder list at `/` and the tutorial at its own address.
The designer's correction: "i will be remaking several websites, see how to
make them and then create instructions like how i did with the storybook
flipbook", and "in the website we need to be able to switch between different
websites", and "in the home page we should tell that this is the purpose of
the website and show options for websites that are recipes". So the recipe
site (`/site`) becomes the home of the whole series, with a switcher. See step
a.

**The art arrived early.** The designer sent two zips of ChatGPT watercolours
(24 images, all 6 scenes) before step a. Notes from checking them, for the art
stage:
- Scenes 1 and 2 are full-size (1536 x 1024 or 1024 x 1536), with real
  transparency on the elements.
- Most scene 3 to 6 elements are small crops from contact sheets (the
  albatross is 344 x 259 pixels), so they will look soft at full screen. Fine
  for testing; worth regenerating one by one for the final version.
- The scene 6 stars layer has a **painted checkerboard** instead of real
  transparency: the same trap as book-flip.
- The scene 4 ship's reflection has a jagged cut-out edge.
- Backgrounds are wide (3:2), some elements are tall. Unlike book-flip, each
  layer here keeps its own size and placement, so that's fine.

---

## Step a: One website for the whole series

**Prompts that moved it forward:** the three quotes above, then "yes" to this
layout:

| Address | What it shows |
|---|---|
| `/` | Home: what the site is for, and the list of recipes |
| `/book-flip/` | The book flip recipe (was at `/`) |
| `/book-flip/demo/` | The book on its own, full screen (was `/book/`) |
| `/watercolor-scroll/` | This recipe: an "in progress" page for now |
| `/watercolor-scroll/demo/` | The watercolour scroll itself (from step b) |

**What we did (in `/site`):**
- Moved the book flip recipe and its full-screen page into `site/book-flip/`.
- New home page: says what the site is for (rebuild websites you love with AI,
  one step at a time, and turn the log into a recipe), then a card per recipe
  (picture, status, one line, what inspired it, the tools), then "how every
  recipe works" in four lines.
- New `src/recipes.js`: the one list of recipes. The home cards and the
  switcher are both built from it. **One-line reason:** adding recipe 3 is one
  more entry there plus its folder, nothing else.
- The switcher: at the top of the side contents, "Website recipes" (a link
  home) and a "Switch recipe" menu listing every recipe, with the current one
  marked. Also in the phone drawer, and on the in-progress page.
- `/watercolor-scroll/` is a short "in progress" page with the switcher.

**A planned change we didn't need:** book-flip loads its pictures from
`/art/...` (the site root), and we expected to change that line in
`pages.js` to make the book work under `/book-flip/`. But the book's pages are
built by the website itself, which still serves the art from the root. So
**book-flip's code is untouched**.

**What `/watercolor-scroll/demo/` will need (step b):** the watercolour scroll
is its own project, so the website's build will also build it, telling Vite
its address with the `base` setting (`/watercolor-scroll/demo/`), and copy
the result in. The scroll's own code will build its picture addresses from
`import.meta.env.BASE_URL` from day one, so it works at any address.

**Tested:**
- The website's checks (now 48): the book recipe and its full-screen page at
  their new addresses, the switcher (every recipe listed, the current one
  marked, a link home), the home page (purpose, two recipe cards, both
  pictures load), the in-progress page opens from its card. No errors or
  missing files.
- Built from a clean copy holding only the files saved in git (what Vercel
  gets): all four pages are there.

**Beginner notes:**
- In Vite, a link that starts with `/` (like `/src/main.js`) means "from the
  project's top folder", so moving a page into a subfolder doesn't break it.
  Links starting with `./` or `../` are relative to the page and do break.
  We switched the moved pages to `/` links.
- Old links: `/book/` needs a redirect on Vercel (`vercel.json`). Links to a
  chapter of the old recipe page (like `/#layers`) can't be redirected: the
  part after `#` never reaches the server. They land on the home page, which
  links to the recipe.
