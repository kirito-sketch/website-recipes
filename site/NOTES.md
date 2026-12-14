# Instructions site: build log

The phase 2 site that teaches people how to make a storybook like the one in `experiments/book-flip`.
Design: `docs/plans/2026-12-14-instructions-site-design.md`. Step plans live next to it.

## Step 1: The shell (layout, fonts, contents, checklist)

**Prompts that moved it forward**
- "Make sure to avoid all of the things that are indicative of an AI-generated website… no pills, no high letter spacings, no colour differences in the heading, [no] one italic and one colour accent [word in the heading]."
- "sans serif only please, and more rounded corners and a warmer, pleasing effect."
- "2nd font pairing is good": Bricolage Grotesque, Figtree, DM Mono.
- "one long page with side table of contents, but i also like the scroll thing."

**How the font pairing was chosen.** Three pairings were rendered on the same mock page and compared side by side, rather than described in words. One-line reason: font choices are judged by eye, and a picture settles it in one round.

**What was built**
- `site/`: its own Vite project, plain JavaScript.
- Fonts self-hosted with `@fontsource`: Bricolage Grotesque (headings, with optical sizes), Figtree (reading and interface), DM Mono (labels and, later, prompts).
- Colour tokens in `src/style.css`. The muted text and the terracotta accent were darkened slightly from the mock so small text passes the WCAG AA contrast standard.
- A faint paper grain on the background, made from an inline SVG noise filter (no image file).
- The hero: headline, story, and a wide 16:9 stage for the live book (the book arrives in step 3). The first version had a tall, narrow stage; an open book is wide, so it moved below the text at full width.
- Chapters are plain HTML `<section data-chapter>` blocks; the contents list is built from them by `src/main.js`, so adding a chapter is one edit.
- Ticks are real checkboxes, saved in `localStorage`. Storage errors (private mode) are caught, so the page never breaks.
- The current chapter is found with an `IntersectionObserver` watching a line 30% down the screen.
- Phones: a top bar shows the current chapter; "Contents" opens a panel. Escape closes it and returns focus.

**Tests (`npm test`, Playwright).** Fonts actually loaded, 12 chapters in the contents in order, a tick survives reload, scroll-spy, the phone menu, no console errors, and **design-rule guards**: the test fails if any text has wide letter spacing or capitals styling, if a button is pill-shaped, or if a heading contains a word in another colour or in italic.

**Traps**
- A test that crashes can leave its preview server running, and the next run fails with "preview exited 1" (the port is taken). Starting Vite through `npx` made it worse: killing `npx` doesn't stop Vite. Fix: start Vite directly with `node node_modules/vite/bin/vite.js` and stop it on exit.
- Smooth scrolling (`scroll-behavior: smooth`) makes "jump to chapter" take time; the test waits for the page to arrive instead of using a fixed pause.

## Step 2: The brief, prompt cards, download and glossary

**Prompt that moved it forward:** "the prompt builder with a saved brief", and earlier: "The prompts might be generic because they might have a very specific thing in mind… This should be something that they are able to use as a resource to create on their own."

**What was built**
- `src/brief.js`: the reader's answers (subject, audience, inspiration, art style, mood, characters, 2 to 6 spreads each with a title and a moment, and which AI tools they use). Saved to `localStorage` on every keystroke; starts as the Ramayana example; one link resets it.
- `src/prompts.js`: all 17 prompts, one place. Each is a template that returns "parts": plain text and words filled from the brief. The cards tint the filled words; the download joins the same parts into text. One source, so the card and the file can never disagree.
- Every prompt has a "Why this works" note and, where we hit trouble, "If it goes wrong" follow-up prompts, each with its own Copy button. The content comes straight from the book's build log: the fake-checkerboard fix, the "I don't see an image" trap, the 100 ms flick window, the fwidth bug, the flat-shadow fix.
- `src/glossary.js`: 29 terms with one-line meanings, each linked to its step, and "Say / Not" pairs shown as a "Words that work" panel in each chapter.
- `src/cards.js`: draws the brief form (questions written as sentences), the cards, the panels, the glossary, a "Your book" summary in the contents, a live preview beside the brief, and the download (a Markdown file named after the reader's subject).
- Copy uses the Clipboard API with an old-style fallback, and announces "Prompt copied" to screen readers.
- Long prompts (the art master prompt) start folded, with "Show the whole prompt".

**Bug found by the tests: the spread list vanished from the master prompt.** The template helper checked `'fill' in value` to spot filled words. JavaScript arrays have a built-in `fill()` method, so a LIST of parts also passed that check and was dropped. Fix: check `Array.isArray` first. Beginner trap: `in` also finds built-in methods, not just your own properties.

**Tests added:** cards render with the Ramayana filled in; typing rewrites prompts live; changing the spread count changes the master prompt ("SPREAD 4", "20 images"); the brief survives a reload; Copy puts the filled text on the clipboard; Download names the file after the subject and contains every prompt; reset works; every glossary link points to a real chapter.

**Design fixes after looking at the screenshots:** full stops after the answer boxes floated far from the words (removed); the "inspired by" answer was cut off (now full width); the glossary intro promised "words to avoid" that actually live in each chapter (reworded); the brief's empty right column now shows a live preview of one prompt rewriting itself as you type.

## Step 3: The real book on the page

**Prompt that moved it forward:** "yes" to: "turning the book into shared code, the live Ramayana book at the top of the page, and a full-screen `/book/` page."

**What was built**
- The book's code moved into one reusable function, `createBook(canvas, options)`, in `experiments/book-flip/src/book.js`. The arrows and dots (`nav.js`) and the test panel (`testPanel.js`) are separate, so the recipe page can use the book without the panel. One-line reason: one copy of the book means a fix shows up in both places.
- The experiment page still works the same way: the earlier drag and flick tests pass unchanged.
- The hero now shows the live book: drag a page, click the arrows or dots, or focus the book and use the arrow keys. Arrow keys only turn it when it has focus, so reading the page with the keyboard doesn't flip pages by accident.
- `/book/` is the book full screen, with a way back. Press G there for the test panel.
- The book loads after the text (Three.js is about 650 kB), and only draws while it's on screen.
- On phones, sideways drags turn the page and up/down still scrolls (`touch-action: pan-y`).
- `vercel.json` now builds `site/`: the root address shows the recipe, and the book lives at `/book/`. Only `site/` is installed; the shared book code finds its packages there.

**Framing fixes found by looking at screenshots**
- First try: the book sat small and low with empty dark space above. Moving the camera closer made it bigger, but a page held half-turned then stuck out of the top. The empty space above the book is where a turning page stands up, so it has to stay. The fix was to move the camera a little further back on the wide hero (`minDistance` 7.2), and check with a screenshot of a page held mid-turn.
- On phones the book touched the arrows. A new `lift` option moves the picture up a few pixels. Giving the arrows a separate strip didn't work: the lit "table" is lighter than the strip, and you could see the seam.

**Tests added:** the hero book draws (and isn't a blank box), it has 3 dots, the next arrow turns it, arrow keys only work when the book has focus, the full-screen link, and `/book/` fills the screen, turns with the keys, and loads every picture with no missing files.

## Step 4: "What it's made of", the first scroll chapter

**Prompt that moved it forward:** "yes push it and do step 4". The design asked for scroll chapters where "the demo pins in the demo column and is driven by scroll while the text scrolls … Every pinned demo also has its own controls, so scroll is never the only way."

**What was built**
- The chapter's text is three short parts, one per idea: a spread is what you see, a sheet is what turns, every page is a stack of pictures. Beside them, the book changes as you scroll: the open book, then one sheet lifting (its front is page 2, its back is page 3), then each page pulled apart into its layers with their names.
- **CSS 3D, not WebGL.** The demo is the real pictures as plain HTML images, tilted and lifted by the browser. One-line reason: the real book draws all its layers into one surface, so it can't pull them apart, and browsers only allow a few 3D canvases at once. It uses the same pictures and layout numbers as the book.
- GSAP ScrollTrigger follows the scroll. All the movement comes from three numbers (`turn`, `tilt`, `explode`) written as CSS variables, so the scroll timeline, the buttons and reduced motion all drive the same thing.
- Spread / Sheet / Layers buttons scroll the page to that part, so the text and the picture never disagree.
- Reduced motion: the demo jumps between the three views with no in-between movement.
- One column (tablets and phones): the demo sticks to the top and the text scrolls up under it, with a soft fade at its lower edge.
- Prompt cards for this chapter now sit after the scrolling part (`.read-after`), so the demo isn't pinned over them on phones.

**Bugs and traps**
- `toFixed is not a function`: GSAP adds a hidden property of its own to any object it animates. Looping over "every property" picked it up. Fix: loop over our own three names.
- Two layers looked empty. The images were set to lazy-load, and the browser never decided the tilted 3D images were on screen, so it never loaded them. Fix: load them straight away (they're small, and the demo itself only loads after the text).
- The demo was 80px narrower than its column: `<figure>` comes with 40px side margins by default.
- A lifted sheet seen from almost straight above looks flat. Tipping the book back while the sheet lifts makes it read as a sheet. The angles (about 55° to show the front, 135° to show the back) were picked by screenshotting four options side by side.
- Vite refuses to start a second preview server for the same project, so a screenshot server left running makes `npm test` fail with "preview exited 1".

**Tests added:** the demo is built from the real pictures and they all load; Sheet lifts the sheet and Layers pulls the pages apart; the demo stays pinned while its text scrolls (desktop) and sticks under the top bar (phone); the prompts come after the scrolling part; reduced motion jumps straight to each view.

## Step 5: The layers, parallax and curl chapters

**Prompt that moved it forward:** "yes push it and merge and do step 5". (Steps 1 to 4 were merged to `main` as pull request 4, so the recipe page is now what the root address shows.)

**What was built**
- Three more scroll chapters, each with three short parts and a demo on the **real 3D book**:
  - **The layers:** the page builds up as you scroll (background, then midground, then characters with the title, then foreground with the text). Then a half-lifted page shows every layer bending together. Last, buttons switch each layer on and off.
  - **The parallax:** the page lifts and each layer slides its own amount. Next to it, "all the same" shows how flat it looks when every layer moves equally. Last, the layers lean toward a pretend mouse until a real one comes along. A "how far the layers slide" slider works throughout.
  - **The page curl:** a stiff card (curl 0), then the arc with the strips showing (wireframe), then the corner lead. Sliders for turn, curl and corner lead.
- `scrolly.js`: the scroll logic from step 4, made shared. A chapter lists its stages (where each starts and ends on the scroll, a caption, a "rest" point). It works out the stage and how far into it you are, and also wires the stage buttons, the caption and reduced motion. Step 4 now uses it too.
- `bookDemo.js`: a real book in a demo plate, **made only when it comes within half a screen of view and freed when it leaves**. One-line reason: browsers allow only a few 3D canvases at once. The test checks there are never more than 3 canvases, and none left by the time you reach the glossary.
- `book.js` `dispose()` now also calls `forceContextLoss()`. Without it the browser keeps the freed 3D slot until it decides to clean up, and coming back to a chapter a few times can hit the limit.
- Each chapter keeps its own small set of numbers (the "model"). Scroll and buttons change the numbers; `apply()` copies them onto the book. When a book is made again later, it looks exactly as it did.
- Within a part, sliders and switches are yours: the scroll only resets them when you move into a different part.
- Phones: the chapter's sliders fold away behind a "Controls" button and float over the book when opened, so the book keeps its room.

**Fixes after looking at screenshots**
- A line showed where the 3D view ended: the lit table is lighter than the plate under it. The bottom of the view now fades into a flat plate.
- Crossed-out text means "layer off" in the layers chapter, but it read as "disabled" on switches like "Same amount for every layer". Those get a tick instead.
- On phones the sliders took over the plate and the book shrank to a thumbnail (fixed with the "Controls" button).

**Tests added:** the page builds up layer by layer as you scroll; switching a layer off changes the picture (comparing screenshots); "All the same" sets one move factor and "Different" puts it back; each curl part sets its own curl and the scroll turns the page; at most 3 canvases at once and none left behind; on a phone, "Controls" opens and closes the sliders. 38 checks in all.

## Step 6: Turning the pages, and turning them by hand

**Prompt that moved it forward:** "push and merge and then step 6". (Step 5 was merged to `main` as pull request 5.)

**What was built**
- **Turning the pages** (step 8 on the page), three parts:
  - **Sheets:** the scroll turns the two sheets one after the other, so you see that each sheet is just one number going from 0 to 1.
  - **Timing:** buttons for four eases (`none`, `power1.inOut`, `power2.inOut`, `power4.inOut`) with a small drawing of each ease's curve, a duration slider, and "Turn the page". One-line reason for the curve: "the speed changes along the way" is hard to picture, and the curve shows it.
  - **Riffle:** "Jump to the last spread" and "Back to the first", with a slider for the gap between sheets (0.18 seconds in the real book).
  - This demo turns its own sheets (one GSAP animation per sheet, like the book), so the page's buttons can change the ease and gap without touching the book's own code.
  - Each part shows only its own controls.
- **Letting people turn it by hand** (step 9), three parts: drag, flick, hover and touch.
  - The demo book takes real drags. A meter at the top shows how far the page in your hand has turned, with a mark at halfway, and says whether letting go now would finish or fall back.
  - When you let go, a line at the bottom says what happened: how far it was turned, how fast it was moving, whether that counts as a flick (over 2.5), and whether the page finishes.
  - On phones a sideways drag turns the page and an up-and-down one still scrolls the page (`touch-action: pan-y` on this demo only).
  - "Back to the first spread" resets the book.
- `book.js` has a new `onRelease` option: it's called when a dragged page is let go, with the speed, how far it was turned, and whether it finishes. The demo uses it for the line at the bottom; the full book doesn't need it.

**Fixes after looking at screenshots**
- The meter's text sat right on top of a rising page and was hard to read. The meter and the release line now have a dark backing.
- On phones the turning controls opened taller than the book and covered it. Smaller buttons and a smaller curve make them fit.

**What went wrong in testing**
- The flick test kept reading "speed 0, not a flick". The test browser draws 3D without a graphics card, so every frame is slow, and its mouse moves (and even timers inside the page) arrived more than 100 ms apart. The book only counts the last 100 ms of movement, so it never saw a flick. The fix: a real mouse press, then the moves fired from inside the page with an exact 12 ms gap between them.
- Making up a pointer for the test caused an error: the browser refuses to "capture" a pointer that doesn't exist. Using the real mouse's press fixed that too.

**Tests added:** each turning part shows only its own controls; picking an ease redraws the curve; "Turn the page" turns it and becomes "Turn it back"; dragging past halfway fills the meter and letting go reports "not a flick: the page finishes"; a short fast flick reports "a flick" and finishes; still at most 3 canvases near the two new chapters. 40 checks in all.

## Step 7: The practical chapters, with their full text

**Prompt that moved it forward:** "Merge and step 7". (Step 6 was merged to `main` as pull request 6.)

**What was built.** The four chapters that aren't about the book's mechanics now have their full text, written from the phase 1 log (`experiments/book-flip/NOTES.md`), each next to something to look at:
- **Making the pictures (step 3):** six pictures per spread and what each one is for, the character sheet first, "one long prompt, then type next" (and the 17-prompt try that didn't work), and the checkerboard trap. The demo shows a **real layer from this book**, exactly as the image AI delivered it and after the clean-up script, on a dark background: the "pale box" test from the log, made visible. One-line reason for using real files: a mock-up of the trap wouldn't convince anyone it happens.
- **Setting up (step 4):** what to install and why, the three pieces (Vite, Three.js, GSAP) in one line each, why the "how we will work" message goes first, what you should see, and the three things that look like problems but aren't. The demo is a picture of the terminal (what you type, what Vite answers) and the project folder.
- **Light and paper (step 10):** the three lights, the curled-shadow trap (named, so readers can say it to their AI), the paper touches, and the corner bug that hid most of each page. The demo is the real book with a page half lifted (so the curled shadow shows) and a switch for each touch: spot light, fill light, paper grain, spine shadow, text glow.
- **Putting it online (step 11):** five steps from "check it builds" to "every merge updates the site", the four reasons it might not show up, and a five-box diagram from your computer to your link.
- The two before/after pictures are made small for the web (640 pixels wide, about 95 kB each) and live in `site/src/assets`.

**Fixes after looking at screenshots**
- On a phone, the terminal box stuck out past the right edge of the screen: the plate centres its content, so the box grew to its longest line. It now keeps to the card's width and long lines scroll inside it.

**Tests added:** each practical chapter has its sub-headings and the text comes before the prompts; the checkerboard demo switches between before and after; switching the paper grain off changes the book's picture; the light-and-paper book counts toward the "at most 3 canvases" check; on a phone, nothing in the four demos sticks out past the screen edge. 44 checks in all.

## Step 8: Desktop pass, accessibility and download size

**Prompt that moved it forward:** "yes push it and do step 8", then "This can be desktop first no need for mobile". So this pass is desktop only; the phone layout stays as it was.

**What I checked:** the whole page screenshotted top to bottom at 1280 x 800 (a common laptop) and the chapter demos at 1200, 1280, 1440 and 1920 wide; an automated accessibility scan (axe) on both pages; a keyboard walk with Tab; and how much the page downloads.

**What was fixed**
- **Squeezed demos on laptops.** The reading column was a fixed 620 pixels, which left the demo only 260 pixels at 1280 wide: the terminal lines were cut off and the before/after picture was thin. The text column now takes at most 56% of the width (620 pixels on big screens, as before), so the demo gets 356 pixels at 1280 and every terminal line fits. The terminal also tightens up a little between 1181 and 1320 pixels.
- **Contrast.** The orange words filled in from your brief, and the Copy buttons, were 4.2:1 against their pink highlight; the minimum for normal text is 4.5:1. The accent is now `#a33c1a` (was `#b8451f`): 5.1:1 on the highlight, 5.7:1 on the paper. Same terracotta, a shade deeper.
- **Screen readers:** every "Words that work" panel had the same name, so they couldn't be told apart: each now names its chapter. The live prompt preview scrolls, so it can now be reached with the keyboard. The full-screen book page now has a main region, a page title for screen readers, and a description on the book itself.
- **Download size.** The first visit downloaded 9.0 MB. The "What it's made of" demo was loading its full-size pictures along with the page, though it sits further down. It now loads them when it comes within a screen of view: **5.9 MB** on first visit.
- **Pictures downloaded twice.** The demo books are freed and made again as you scroll, and each new book downloaded its pictures again. `book.js` now turns on Three.js's own picture cache (`THREE.Cache.enabled`), so a new book reuses them. Scrolling the whole page now totals **9.1 MB instead of 12.3 MB**.

**Checked and fine:** no horizontal scrolling at any desktop width; the keyboard order runs skip link, contents, hero book, brief, then the chapters, and everything shows focus (the brief's fields show it with a terracotta border instead of an outline); the accessibility scan finds nothing on either page after the fixes; no console errors.

**Live site:** GitHub shows Vercel's deploy of `main` as successful. I couldn't open the live site from here: Vercel shows automated browsers a security checkpoint page. So the last look at the live link is yours.

**Tests:** all 44 checks still pass.

## One website for the whole series

**Prompt that moved it forward:** "i will be remaking several websites, see how to make them and then create instructions like how i did with the storybook flipbook", then "we need to be able to switch between different websites" and "in the home page we should tell that this is the purpose of the website and show options for websites that are recipes".

The site is now the home of every recipe: `/` explains the purpose and lists the recipes, `/book-flip/` is this recipe, `/book-flip/demo/` the full-screen book, and `/watercolor-scroll/` the next recipe (in progress). A switcher at the top of the side contents moves between recipes. The full log of this change is in `experiments/watercolor-scroll/NOTES.md`, step a, since it was the first step of that tutorial.

## A logo, header and footer, and a gallery look

**Prompt that moved it forward:** "have a good logo, header and footer for this website. if this is a website builder recipes thing and it does not have good designs then its a shame", with awwwards.com as the feel to aim for. I chose the "WR monogram + book" logo idea and the whole site in scope. Awwwards was studied for its feel only (big tight headings, a white gallery of work, black buttons, a dark footer with the name set very large); none of its code, logo or layout is used.

**The logo.** A W and an R from the free font Fraunces (Black weight, SIL Open Font License), pulled tight together, sitting on a drawn open book with a ribbon hanging from it. It's one SVG path in `src/logo.js`, so it takes the colour of the text around it: black in the header, off-white in the footer. `src/assets/favicon.svg` is the same mark for the browser tab. It is the one serif on the site, on purpose: it's a logo, not text.

**What changed**
- **Header on every page** (`src/chrome.js`, replacing the old switcher): the logo and name, a Recipes menu with a picture of each recipe, How it works, GitHub, and a black "Newest recipe" button. On phones the links go into a Menu panel. Both menus close when you click elsewhere or press Escape. It doesn't stick to the top, so the storybook page's own side contents and phone bar work as before.
- **Footer on every page:** dark, with one line about the series, links to every recipe, what it's made with, the name set as wide as the screen, and the small print that each recipe studies a website for its effect only.
- **Home page:** a very large headline; the newest recipe in a big spot with a new 1600 x 1000 picture from the watercolour demo and its facts (inspired by, made with, steps, status); all recipes as a grid of cards, with an empty "coming next" card; and "How it works" as four numbered columns.
- **Watercolour page:** now a proper cover: big title, the picture, its facts, and buttons to the demo and the paint test.
- **Colours:** from warm cream to a neutral off-white (`#f5f4f0`), white cards and near-black ink (`#121212`), with the same terracotta accent. The paper grain is gone and shadows are flatter, which is what makes it read as a gallery. The demo panels stay dark.

**Hiccup:** the footer's big name is about 8 times as wide as its font size, so the font size is worked out from the screen width to fill it edge to edge. On a phone it needed a slightly smaller share, or the last letter touched the edge.

**Tests:** the switcher check became header checks (every recipe listed, this one marked, Escape closes it), plus the footer, the featured recipe and its big picture, the phone Menu opening and closing, and the cover page picture.

## The watercolour recipe page

**Prompt that moved it forward:** "Now work on writing the instructions on how to do this… don't ask me if I should go to step A, B, C, or D. Do all of the steps. Just finish everything and give me the final result."

`/watercolor-scroll/` was a cover page; it is now the full recipe, built the same way as the storybook one: the same header, side contents with ticks, phone top bar, brief, prompt cards, download and glossary. The content comes from `experiments/watercolor-scroll/NOTES.md`, steps 0 to g, including the mistakes.

**The chapters:** 1 Your idea, 2 What it's made of, 3 Making the paintings, 4 Setting up, 5 Depth and parallax, 6 The paint-in, 7 The words, 8 The bleed, 9 Paper and life, 10 Phones, 11 Putting it online, then Words to use.

**Files:** all in `src/watercolour/`, apart from the page itself:
- `brief.js`: the reader's story in scenes (2 to 8, each with a title, a moment and its elements). Starts as the Ancient Mariner; saved in this browser.
- `prompts.js`: 16 prompts, each with "Why this works" and "If it goes wrong" follow-ups. The ones for the art list every scene's background and every element by file name (`1-sky`, `1-mariner`), built from the brief.
- `glossary.js`: 28 terms and the "Words that work" panels.
- `cards.js`, `main.js`: the same shell as the storybook page, adapted for scenes.
- `demos.js`: the live demos.

**The demos**
- **Hero:** the cover picture, with "Play it here", which swaps in the real scroll in a frame, and a link to open it full screen.
- **Step 2, the stack:** the first scene's four paintings, stood at their real distances with CSS 3D (no WebGL). "Pulled apart" turns the stack to the side so you can see the layers, each labelled with its distance.
- **Step 5, parallax:** the same stack follows the mouse (or arrow keys). "All at one depth" keeps every painting where it appears but flat against the sky, so the same move looks like a photo sliding. The CSS perspective is set so a painting 10 away grows exactly as Three.js would draw it.
- **Step 6, the paint-in:** the ice scene's sky and ship, painted in by the experiment's own shader (imported, not copied). It paints itself once when you reach it; a slider scrubs it and a button shows the hidden timing map.
- **Step 7, the words:** a small scrolling box where lines fade and sharpen by where they are, with the same curve as the scroll.
- **Step 8, the bleed:** the experiment's transition shader mixing the dusk harbour into the ice, with a slider and a Play button. The first try used the ice and the albatross skies: both grey, so you couldn't see the front. Warm into cold shows it.
- **Step 10:** a phone screenshot of the last scene, taken from the built demo.

**Hiccup:** the demo panels came out as empty strips. The dark `.plate` panel centres its contents with `place-items: center`, and new versions of Chrome now apply that to ordinary blocks too, so the demo shrank to zero width. The watercolour plates set `place-items: normal`.

**Tests:** a new section checks the 11 steps and glossary in order, all 16 prompts filled in with no broken text, the brief rewriting prompts (subject, scene count, a scene title), surviving a reload and downloading, glossary links, each demo (stack turns, near paintings move more than the sky, the paint-in finishes, lines fade in, the bleed slider and Play), the hero frame loading the real scroll, no console errors, and nothing wider than a phone screen.
