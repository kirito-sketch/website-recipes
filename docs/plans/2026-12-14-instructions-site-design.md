# Instructions site: design

Phase 2 of website recipes. A single, interactive page that teaches people who don't code how to build a 3D storybook with page turns and layered parallax, using AI. It works as a reference they come back to, not a read-once article.

Agreed with the project owner on 2026-12-14.

## Story and purpose

- Opens with the owner's story: they saw *How to Talk to White Kids About Racism* (howtotalktowhitekidsaboutracism.com), wanted to make something similar, and made a Ramayana storybook with AI.
- Teaches how to make **something similar, not a copy**. Readers have their own idea, so every prompt adapts to it.
- Covers the layers, the book flip, the mouse interactions and the parallax, plus the art, setup, polish and deploy.
- Teaches the **right words** to use with AI, next to the vague words that fail.

## Content

1. Hero: the live Ramayana book (turnable) and the story.
2. Your brief (the prompt builder).
3. What it's made of (spreads, sheets, layers).
4. Making the art (image prompts, the fake-transparency trap and fix).
5. Setting up (tools and why).
6. The layers.
7. The parallax.
8. The page curl.
9. The book flip (spreads, sheets, timing).
10. Mouse interactions (drag, flick, hover).
11. Light and paper (polish).
12. Putting it online.
13. Glossary.

Each step: a short explanation, a hands-on demo where useful, prompts filled from the brief, fix-up prompts, "what you should see" and "if it goes wrong" (from `experiments/book-flip/NOTES.md`).

Extras: "Words that work" panels (Say / Not), a step checklist saved in the browser, and a "download all my prompts" button (one text file filled from the brief).

## Layout

- One long page. A side table of contents (about 220px) with a tick per chapter, the current chapter highlighted, and a small "Your book: …" summary that links to the brief.
- Reading column about 640px; demo column takes the rest.
- **Scroll chapters** (what it's made of, layers, parallax, curl): the demo pins in the demo column and is driven by scroll while the text scrolls, then releases at the chapter's end. Every pinned demo also has its own controls, so scroll is never the only way.
- Phones: the table of contents collapses into a top bar; pinned demos sit at the top of their chapter at reduced height.
- `prefers-reduced-motion`: scroll animation is replaced by a stepped view.

## Visual design

- Printed-recipe-book feel, warm and soft.
- Fonts (sans serif only): **Bricolage Grotesque** for headings, **Figtree** for reading and the interface, **DM Mono** for prompts and anything typed. All self-hosted via `@fontsource`.
- Colours: warm cream paper `#f7eee2`, card `#fffaf3`, warm brown ink `#2b211b`, muted `#7a6a5d`, rule `#e6d8c6`, one accent terracotta `#c8522d` (with tint `#f8dfd0`), used only for links, the copy button and text filled from the brief.
- Rounded corners: cards 20px, buttons 10 to 12px. Soft warm shadows. Demos sit on dark warm panels.
- **Banned (they make a site look AI-made):** pill shapes, wide letter spacing, headings where one word is a different colour or italic, gradient text, emoji bullets, "eyebrow" labels in spaced capitals.

## The brief

Fields, written as sentences: subject, audience, art style, mood, number of spreads (2 to 6), a line per spread, and which AI they use (Claude, ChatGPT, other). Pre-filled with the Ramayana example. Saved to `localStorage` on every change; a reset link restores the example.

## Technical

- `site/` at the repo root: Vite + Three.js + GSAP, plain JavaScript.
- The book becomes a shared module used by `experiments/book-flip` and the site (hero, demos, full-screen `/book/` page). The site reads art from the book's `public/art`.
- Vercel: `vercel.json` builds `site/`; the root URL becomes the instructions; the full-screen book lives at `/book/`.
- GSAP ScrollTrigger for pinning and scrubbing.
- Demos mount when near the viewport and dispose when they leave (at most about two WebGL contexts at once); textures cached and shared.
- Prompts are template functions in one file, used by the cards and the download.
- Accessibility: keyboard and visible focus, `aria-live` "Copied", WCAG AA contrast, reduced motion.

## Testing (every step)

Desktop and phone screenshots, no console errors, copy and download checked, the brief survives a reload, production build passes.

## Build order

1. Fonts, colours, layout, table of contents, empty chapters.
2. The brief, prompt cards, download, glossary.
3. Book as a shared module, live hero, `/book/` page.
4. "What it's made of" scroll chapter.
5. Layers, parallax and curl chapters.
6. Book flip and mouse chapters.
7. Practical chapters (art, setup, polish, deploy) with full text.
8. Phone pass, polish, deploy (ask before pushing).
