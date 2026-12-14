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
