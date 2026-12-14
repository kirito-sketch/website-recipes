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
