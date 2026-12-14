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

---

## Step b: Setup, smooth scroll and the camera moving through the layers

**Prompt that moved it forward:** "merge it and start step b".

**What we built:**
- The project: Vite, Three.js, GSAP with ScrollTrigger, and Lenis, its own
  `package.json` like book-flip.
- **The art, straight away.** The designer's pictures arrived before this step,
  so we used them from the start instead of grey placeholder boxes. Originals
  go in `art-source/` (stored as high-quality WebP: 31 MB of PNG became
  4.4 MB). `npm run clean-art` makes the web versions in `public/art/`
  (2.1 MB for all 23) with short names like `2-ship.webp`, and crops each
  element to its painted part. Several came on a full 1536 x 1024 canvas with
  the ship in one corner, which makes them very hard to place.
- **The layout (`src/scenes.js`).** The six scenes sit side by side, left to
  right, like paintings laid along a table. In each, the background stands
  furthest away and the elements stand closer, at different distances. Every
  position is one line of numbers, so moving the Mariner is one edit.
- **The camera's route.** For each scene there are three stops: arrive a little
  left and further back, pause, leave a little right and closer. A smooth curve
  through the stops (Three.js `CatmullRomCurve3`) is the whole "animation".
  No Blender, no keyframes.
- **Linger, then drift.** Each pair of stops gets the same amount of scroll.
  The moves inside a scene are short and the sweeps between scenes are long,
  so you linger on each painting, then drift quickly to the next. One-line
  reason: `getPoint` (equal share per stop) instead of `getPointAt` (equal
  share per metre), which would make every move the same speed.
- **Smooth scroll on one clock.** Lenis smooths the wheel and trackpad;
  ScrollTrigger turns the scroll into a number from 0 to 1; both run on GSAP's
  clock (`gsap.ticker`), and the picture is drawn on that same clock.
- **A temporary helper** in the bottom left: "Scene 2 of 6: The ice" and a
  progress line. The poem replaces it in step e.
- **The website builds it too.** The site's build now also builds this
  experiment into `/watercolor-scroll/demo/`, and the in-progress page links to
  it. `vercel.json` didn't change: the extra step is in the site's own build
  script.

**What we tried and changed:**
- **Hard-edged backgrounds looked like photos pinned up.** The backgrounds are
  rectangles. We fade their outer edges into the paper colour, so each scene
  reads as a wash on a sheet of paper. Step c replaces this smooth fade with
  the ragged, painted edge.
- **Long blank pauses between scenes.** With scenes 36 apart, the sweep between
  them showed a full screen of empty paper for a moment. At 30 apart you always
  see the edge of the scene you're leaving, a strip of paper, and the next one
  arriving.
- **The Mariner stood in front of the church.** Moved the church left, and
  down onto the water (it was floating in the sky).
- **Hard rectangular strips.** The glassy water (scene 4), the heat haze
  (5), the deck (5) and the moonlit ripples (6) have cut-out edges that came out
  as straight lines. Fading their edges hides it for now.

**Beginner notes:**
- **See-through pictures must be drawn back to front.** Three.js normally
  sorts them for you, but by their centre point, which goes wrong for big flat
  pictures at different depths. We set the order ourselves from each picture's
  distance (`renderOrder`), and tell see-through pictures not to block what is
  drawn after them (`depthWrite: false`).
- **Lenis and ScrollTrigger on different clocks** is the classic cause of
  jitter: the page and the picture update at slightly different moments. The
  three lines that fix it are in `src/main.js`, under "Smooth scroll".
- **Mark pictures as sRGB** (`tex.colorSpace = THREE.SRGBColorSpace`), or
  Three.js shows them washed out. We set it from the start (a known trap, not
  one we hit here).

**Art notes for later (from the designer's art README and our checks):**
- The scene 4, 5 and 6 backgrounds were small contact-sheet crops (about
  400 x 280) enlarged to 1536 x 1024, and most of their elements are tiny
  (the albatross is 344 x 249). Up close they look soft. Worth regenerating
  one by one before the final version; ART-PROMPTS.md will hold the prompts.
- The scene 6 stars still show the painted checkerboard.
- The scene 4 ship's reflection has a jagged cut-out edge.

---

## Step c: The paint-in effect, on one picture, with sliders

**Prompt that moved it forward:** "yes push it and do step c,d,e,f" (the
designer asked for the last four steps in one go, so from here each step is
committed on its own but reviewed together).

**How it works (`src/paintMaterial.js`), in four ideas:**
1. **A hidden timing map.** Every point of a picture gets a number from 0 to 1
   that says *when* paint reaches it. Points near the starting spot get small
   numbers, far points big ones, and we stir in noise (random blotches), so
   the edge wanders like water finding its way through paper.
2. **One slider moves the wet edge** across that map. Where the edge has
   passed, the picture shows; where it hasn't, paper.
3. **Wet paint is darker and richer** right behind the edge, and lightens as
   it "dries". Real watercolour does this.
4. **A pigment rim.** Paint pools at the edge of a wet wash and dries darker
   there, so we darken a thin band just inside the edge.

It runs as a shader (a small program on the graphics card that colours every
pixel, every frame). We replaced the reference's two colour-grading files
("LUTs", for wet and dry colour) with one line of maths each: wet paint is the
colour raised to a power, which darkens it while keeping its hue. Simpler, and
one less file to make.

**The test page:** `paint-test.html` (at `/watercolor-scroll/demo/paint-test.html`
on the website). One picture, with sliders for everything: reveal, a Play
button, edge softness, raggedness, blotch size, fibre grain, where the paint
starts, wet darkness, how long it stays wet, the rim. "Show the timing map"
draws the hidden map in grey with the wet edge in red, so you can *see* why
the paint arrives where it does. You can switch between nine pictures.

**What we tried and changed:**
- **First version looked like smoke, not paint.** A soft edge (0.09) blurred
  the boundary into a foggy dissolve. Watercolour edges are fairly crisp, with
  a darker rim. At 0.035, with a stronger rim, it reads as paint.
- **Most of the slider did nothing.** Noise mostly sits between 0.25 and 0.75,
  so the paint started late and finished at 60%. Stretching the noise to use
  the full 0 to 1 spread the reveal over the whole slider.
- **The backgrounds' faded edges** now use the same noise, so they're ragged
  instead of a neat blur (this replaces step b's soft-edge picture).

**Beginner notes:**
- **Colour in a custom shader:** end it with `#include <colorspace_fragment>`,
  or the colours come out too dark. Three.js's own materials do this for you;
  a hand-written one has to ask.
- **Distances need the picture's shape.** A wide picture measured as if it
  were square makes the paint spread as a stretched oval. We measure in real
  proportions (`setAspect`).
- **`smoothstep` with its two edges swapped** is "undefined" in shader
  language: it works on some graphics cards and not others. Write
  `1.0 - smoothstep(a, b, x)` instead.

---

## Step d: All six scenes paint themselves in as you scroll

**What we built:**
- Every picture now uses the paint-in material from step c.
- **When a scene paints:** a little before the camera arrives, so you see the
  paint spreading as you drift in (`sceneStart` in `src/scenes.js`). Scene 1
  paints as soon as the page has loaded.
- **In what order:** the sky first as a wash, then the elements from far to
  near, 0.45 seconds apart. The sky takes 2.6 seconds, each element 2.
- **Where the paint starts** can be set per picture (`from`): the ice floes
  spread from the left, the fog from its left end, the moon from its centre.
- **Scroll back up** past a scene's start and it washes away again (faster,
  1.1 seconds), so you can watch it paint twice.
- **Art fixes in `clean-art`:** the moon is cut out as a clean disc (it had a
  dark grey ring), and its stars are now their own picture, `6-stars`, with
  the painted checkerboard removed.
- **`ART-PROMPTS.md`:** what we have, what's weak, and one prompt per weak
  picture to regenerate it.

**The big decision: paint on a clock, not on the scroll.** Two ways to tie
the paint to scrolling:
1. *Scrubbed:* the reveal follows the scroll exactly. Stop scrolling halfway
   and the paint freezes halfway.
2. *Triggered:* scrolling past a point starts the paint, which then spreads on
   its own clock.

We chose triggered. Wet paint doesn't stop when your hand does, and a
half-painted, frozen scene looks broken. The camera and the poem stay scrubbed
(they follow your scroll exactly), so you're still in control of the journey.

**What we tried and changed:**
- **Scene 1 had finished before anyone saw it.** Its clock started while the
  pictures were still loading, so it
  was already painted when the page appeared. Now nothing paints until every
  picture has loaded, plus half a second for the loading screen to fade.
- **The stars' checkerboard survived the first fix.** We first kept only the
  *bright* pixels, assuming the checkerboard was grey. It's actually near-white
  but almost see-through (about 5% visible), so it passed the brightness test.
  Filtering by how *see-through* each pixel is removed it. Lesson: look at the
  actual pixel numbers before guessing.
- **The glassy water in scene 4 landed as a dark smudge.** Made it half
  see-through (`opacity: 0.45`), like a glaze over the sea.

**Beginner notes:**
- **Use a frame timer, not a frame count.** The paint grows by "seconds since
  the last frame", so it takes the same time on a fast screen (120 frames a
  second) and a slow laptop (30). We cap that number after a pause (switching
  tabs), or everything would jump to finished.
- **Headless test browsers are slow at graphics,** so screenshots of
  animations show different moments than you'd see. Check the timing yourself
  in a real browser.

---

## Step e: The poem, appearing in step with the scroll

**What we built:**
- **The poem is real text** in the page (`index.html`), not part of the
  pictures: screen readers can read it, you can select it, search engines see
  it. The code only fades each line in and out (`src/poem.js`).
- **Line by line:** as you drift into a scene, the scene number (I to VI)
  appears, then each line in turn, fading in, rising a few pixels and going
  from blurred to sharp. As you leave, the whole stanza fades and blurs away.
  The last stanza stays.
- **Scrubbed, not timed:** unlike the paint, the words follow the scroll
  exactly. Scroll half a line further and the line is half there. One-line
  reason: you choose your own reading speed.
- **A title** at the very top (*The Rime of the Ancient Mariner*, Samuel Taylor
  Coleridge, "Scroll to begin"), which fades as you start, and a short
  **ending** credit with a link back to this recipe.
- **The font:** EB Garamond (free, from Google Fonts, installed with
  `@fontsource/eb-garamond`), a classic book face that suits a poem from 1798.
- The "Scene 2 of 6" helper from step b is gone.

**Readable over any painting:** the words sit on a soft wash of paper colour,
a blurred oval that comes and goes with them, like a patch of the paper left
unpainted. The night stanza (VI) uses pale ink on a dark wash. Stanza II sits
on the right, because the ice cliff fills the left.

**What we tried and changed:**
- **The wash showed up before the words.** It was always at full strength while
  the stanza was "on", so you saw an empty pale oval for a moment. Now its
  strength follows the most visible line.
- **The wash sat off to the right of the words.** The text box was wider than
  the text, and the oval is centred on the box. `width: max-content` makes
  the box hug the words.

**Beginner notes:**
- **Blurring text is costly.** We only change a line's style when its value
  actually changes, and switch blur off completely (`filter: none`) once a line
  is sharp. People who ask their computer for reduced motion get a plain fade,
  with no blur or movement.
- **Old words: "swound"** (a swoon, a faint) and **"Thorough"** (through) are
  Coleridge's own spellings. Keep them: they're in the text you were given.

---

## Step f: Paper grain, idle motion, polish, and phones

**Paper grain (`src/paper.js`).** A small picture of paper texture is made in
the browser when the page opens (no file to download): soft unevenness at
three sizes plus a fine "tooth", made so it repeats without seams. It's laid
over the whole page with `mix-blend-mode: multiply`, which only darkens, so
the paintings look painted *on* the paper. The words sit above it, so they
stay crisp.

**Idle motion: alive when you stop scrolling.** Each picture can have gentle
motion (`idle` in `src/scenes.js`): ships bob and roll on the swell, the
albatross glides up and down and drifts, the fog drifts sideways, and water
shimmers inside its picture (the shader nudges where it reads the picture,
in slow waves). The heat haze shimmers hardest. The camera "breathes", like a
hand holding it. Every motion is a slow sine wave (a smooth back-and-forth),
each with its own speed and starting point, so nothing moves in step.

One deliberate exception: **the ship in scene 4 doesn't move at all.** The
stanza is "Day after day, day after day, / We stuck, nor breath nor motion",
and after five scenes of gentle movement, total stillness is what you notice.

**Phones.**
- **The view widens on tall screens.** The normal view on a phone showed a thin
  slice of each scene. Now the camera widens its view until at least 15 metres
  of the sky fits across (`resize()` in `src/main.js`). The scenes become a
  band in the middle with paper above and below.
- **The poem moves below the painting,** onto that paper, at phone size. The
  night stanza goes back to dark ink there, since it sits on paper, not sky.
- **Lighter work for the phone:** fewer pixels (at most 1.5 per screen dot, not
  2), no edge smoothing, and simpler noise in the paint (3 layers, not 5).
- `100lvh` for the full-screen canvas, so it doesn't jump when the phone's
  address bar slides away.

**Reduced motion.** People who ask their device for less motion get no idle
movement, no smooth-scroll effect, and a plain fade for the words (no blur or
movement). The paint still spreads: it's how the pictures appear, not
decoration.

**Polish:** the loading screen in the poem's serif, a page description for
search engines and link previews, and the browser bar in paper colour on
phones.

**What we tried and changed:**
- **The first paper grain looked like marble** (big grey blotches). We cut its
  strength by about two thirds. It should be felt more than seen.
- **Hard straight lines on phones.** The taller phone view showed edges that
  were always off-screen on a laptop: the bottom of the ice floes, and a faint
  haze around the ship picture whose rectangle edge showed against the paper.
  Every picture now gets a slightly faded, ragged edge, and the floes a wide one.
- **A faint straight cut along the top of the scene 2 sky, even with the fade
  on.** We found it by hiding the pictures one at a time, then changing the
  fade width: the cut didn't move, so it wasn't a picture's content. The cause:
  to make the faded edge ragged, we pushed it in and out with noise, and where
  the noise pushed *outward* at the very edge, the fade never reached zero.
  Now the noise only pulls the edge inward. This bug was in every faded edge
  all along; the phone view just made it visible.

**Beginner notes:**
- **Test on a tall screen early.** A wide screen hides your pictures' edges;
  a phone shows them all. Chrome's device toolbar (Cmd/Ctrl + Shift + M in
  the developer tools) is enough to see it.
- **To find which layer causes a glitch, hide them one at a time.** It's quicker
  than guessing. We did it from the browser console with
  `__sea.paintings[3].mesh.visible = false`.
- **"Multiply" for texture over everything:** white leaves things as they are,
  grey darkens. So a mostly white texture adds grain without washing anything
  out.

## Step g: one long scroll, scenes that bleed into each other, mouse parallax

**Prompt that moved it forward:** "the poem verses should be in a single smooth scroll with the images in the background changing as we keep scrolling, and the change also should be like a good fade that is shown on the reference website, with a nice parallax whenever we move the mouse."

**What was wrong with the old version:** each stanza appeared in a fixed spot, then vanished before the next one appeared, while the camera slid sideways from scene to scene across bare paper. It read as six separate slides, not one poem.

**What changed**
- **One column of text.** The title, the six stanzas and the ending are now ordinary text in the page, one after another, and they scroll past like any page (smoothed by Lenis). Each line still fades in and comes into focus, but now it happens as the line rises from the bottom of the screen, and it fades away again near the top (`src/poem.js`). There's 70% of a screen of space between stanzas: that's where the scene changes.
- **The paintings stay put behind the words.** The scenes are no longer laid side by side. Each is its own group of pictures in the same spot, and only the one or two on screen are drawn.
- **The change between scenes is a watercolour bleed** (`src/transition.js`). Each scene is first drawn to its own hidden picture (a "render target"), then a full-screen shader mixes the two. Like the paint-in, every point gets a "when does the new scene arrive here" number, mostly noise blotches plus a little "lower first", so the new scene seeps up through the old one like water soaking into paper. At the moving edge there's a faint darker rim, and the old painting is nudged a little, as if the wet front were pushing it. The change follows the scroll exactly: it starts a little before the halfway point between two stanzas and ends a little after, so you can stop in the middle of it.
- **Why two hidden pictures, not just fading the layers?** The layers are see-through at their edges. Fading the old scene's layers out and the new one's in, all at once, lets the old ship show through gaps in the new sky. Mixing two finished paintings avoids that.
- **The paint-in is kept.** The first scene still paints itself in when the page opens. Every later scene arrives with its sky (the bleed brings it), then its ships, birds and water paint themselves in on the clock, as before. A scene that goes off screen is wiped, so it paints again when you come back.
- **Mouse parallax.** Moving the mouse moves the camera up to 0.9 m sideways and 0.5 m up or down, easing towards it over about a second. The camera keeps looking at nearly the same point on the sky, so the sky barely moves while the near pictures (the pilings, the mariner) slide the most: that difference is what makes it feel deep. Not on touch screens, and not for people who ask for reduced motion.
- **Inside a scene** the camera still drifts slowly while its verse is on screen (`cameraDrift` in `src/scenes.js`), and it turns back towards the middle as it goes, so the paper edges of the sky stay out of view.

**Hiccups**
- At the very end, the credits sat too low on the screen to have finished fading in. They now have more room below them.
- In the last scene the camera's drift showed the paper edge of the night sky on the right. Turning the camera back towards the middle as it drifts fixed it.

**Checked:** screenshots at the top, mid-stanza, 44%, 50% and 56% of the way between two stanzas, the end, and with the mouse at the far left and far right; the same on a phone. No console errors. The site's automated check now also scrolls halfway between two verses and checks the bleed is part-way through.

## Step h: the recipe page

The instructions now live at `/watercolor-scroll/` on the site: 11 steps with prompts that rewrite themselves for your own story, and live demos. The step 6 and step 8 demos import this experiment's `paintMaterial.js` and `transition.js` directly, so the recipe shows the real shaders, not copies. The full log of building the page is in `site/NOTES.md`, "The watercolour recipe page".
