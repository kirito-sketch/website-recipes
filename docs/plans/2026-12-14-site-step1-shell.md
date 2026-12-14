# Instructions site, step 1: the shell. Implementation plan

**Goal:** a styled, empty instructions page: fonts, colours, three-column layout, a side table of contents with a saved checklist and scroll-spy, every chapter present with its heading and a one-line summary, and a phone top bar.

**Architecture:** a new Vite project in `site/`. Static HTML holds the chapters (`<section data-chapter>`); one small script builds the table of contents from those sections, tracks the current chapter with an `IntersectionObserver`, and stores ticks in `localStorage`. CSS tokens hold the colour, type and radius decisions from the design doc.

**Tech stack:** Vite 8, plain JavaScript, `@fontsource-variable/bricolage-grotesque`, `@fontsource-variable/figtree`, `@fontsource/dm-mono`. Tests are Playwright scripts (Chromium is pre-installed), run against `vite preview`.

Design doc: `docs/plans/2026-12-14-instructions-site-design.md`.

---

### Task 1: Scaffold `site/`

**Files:** create `site/package.json`, `site/index.html`, `site/src/main.js`, `site/src/style.css`.

1. `package.json` with scripts `dev`, `build`, `preview`, `test` (`node tests/shell.test.mjs`); deps: the three font packages; devDeps: `vite`.
2. `npm install`.
3. `npm run build` → expect `✓ built`.
4. Commit.

### Task 2: Test first, for the shell

**Files:** create `site/tests/shell.test.mjs`.

The script starts `vite preview` on port 4180, opens the page at 1440×900 and at 390×844 (iPhone), and asserts:

- no console errors or page errors;
- `h1` uses Bricolage Grotesque, body uses Figtree; all three fonts report `loaded`;
- 13 chapters exist, and the table of contents has 13 links in the same order;
- clicking a chapter's tick, then reloading, keeps it ticked; the progress text reads "1 of 13 done";
- scrolling to `#parallax` marks that link `aria-current="true"`;
- design-rule guards: no element with `letter-spacing` above 0.01em on text larger than 12px, no `border-radius` ≥ half its height on buttons (no pills), each `h1`/`h2` has a single colour (no child elements with another colour or italic);
- phone: the side column is hidden, the top bar is visible, the "Contents" button opens the list, and choosing a chapter closes it and scrolls there.

Run `npm test` → expect FAIL (page empty).

### Task 3: Tokens and fonts

`style.css`: `:root` tokens (`--paper #f7eee2`, `--card #fffaf3`, `--ink #2b211b`, `--muted #7a6a5d`, `--rule #e6d8c6`, `--accent #c8522d`, `--tint #f8dfd0`, `--plate #1f1814` for demo panels, radii 20/12/10, a warm shadow), font imports in `main.js`, the type scale (h1 clamp 44–76px, h2 34px, body 19px / 1.6).

### Task 4: Layout and chapters

`index.html`: skip link, phone top bar, `aside.toc`, `main` with the hero and 13 `<section data-chapter id=… data-title=…>`. Each has: a small label "Step N", an `h2`, a one-line summary, and (for the chapters with demos) an empty `.plate` in the demo column with a quiet "Demo arrives in step X" note. Grid: `220px | minmax(0, 640px) | 1fr` on wide screens; one column under 900px.

### Task 5: Table of contents, checklist, scroll-spy, phone drawer

`main.js`: build the list from the sections; a real `<input type="checkbox">` per chapter with a visible label; `localStorage` key `recipes.bookflip.done`; progress text; `IntersectionObserver` sets `aria-current`; on phones the "Contents" button toggles a drawer (`aria-expanded`, Escape closes it, focus moves into it and back).

Run `npm test` → expect PASS. Screenshots at desktop and phone, checked by eye.

### Task 6: Hook up the build, commit

Leave `vercel.json` unchanged in this step (the root still deploys the book until step 3). Commit: "Instructions site step 1: layout, fonts, contents and checklist".
