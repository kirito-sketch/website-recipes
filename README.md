# Website Recipes

**Rebuild the websites you love, one step at a time, with AI.**

I'm a UX and product designer, not a front-end developer. When I see a website with an effect I love, I rebuild it from scratch by working with AI, keep an honest log of what worked and what didn't, and then turn that log into a **recipe**: a step-by-step page that teaches other non-developers to make their own version.

**Live site:** [website-recipes-ruddy.vercel.app](https://website-recipes-ruddy.vercel.app/)

![The first scene of the watercolour scroll: an old mariner standing in the shallows at dusk, a chapel on an island behind him, and the opening lines of the poem](site/src/assets/cover-watercolor-scroll.webp)

## The recipes

| | Recipe | What you make | Inspired by |
|---|---|---|---|
| 01 | [Storybook flip](https://website-recipes-ruddy.vercel.app/book-flip/) | A 3D picture book of the Ramayana. Pages curl as they turn, the pictures are layers that slide apart, and you can drag a page with your hand. [Try the book](https://website-recipes-ruddy.vercel.app/book-flip/demo/). | [How to Talk to White Kids About Racism](https://howtotalktowhitekidsaboutracism.com/) |
| 02 | [Watercolour scroll](https://website-recipes-ruddy.vercel.app/watercolor-scroll/) | *The Rime of the Ancient Mariner* in six painted scenes. The verses scroll past while the scenes behind them paint themselves in and bleed into each other like wet watercolour, with mouse parallax. [Try the scroll](https://website-recipes-ruddy.vercel.app/watercolor-scroll/demo/). | [David Whyte: The Experience](https://davidwhyte.com/experience/) |

Each reference site was studied **for its effect only**. No code, artwork or text was copied from it. All artwork here was made for this project with ChatGPT's image generation, and every effect was written from scratch. There's no Blender and there are no 3D models: everything is flat pictures and code.

## What a recipe page gives you

- **The idea, in plain words.** What the effect is made of and why it works, with no assumed coding knowledge.
- **Live demos you can play with.** For example: pull a scene apart to see its layers, scrub a paint-in effect with a slider, or switch parallax off to see what it was doing.
- **Prompts that rewrite themselves for your project.** Fill in a short brief (your story, audience, style, scenes) and every prompt on the page fills in your details. Each prompt comes with "Why this works" and "If it goes wrong" follow-ups. You can copy them one by one or download them all as one file.
- **The real mistakes.** Fake checkerboard "transparent" backgrounds, a wet edge that looked like smoke, a faint line that only showed up on phones. Each is written down with how it was found and fixed.
- **Words to use.** A glossary of the terms that get AI to build the right thing.
- **A checklist** that remembers your progress in your browser.

## How each recipe is made

1. **Study.** Pick a website with an effect worth learning. Note what makes it feel special, not how its code works.
2. **Rebuild.** Remake the effect in `experiments/<name>`, in small steps, with AI writing the code and me directing, checking and deciding. Each step is tested in the browser before the next one.
3. **Log.** Write everything down in `experiments/<name>/NOTES.md`: the prompts that moved it forward, what failed, and why.
4. **Teach.** Turn the log into the recipe page on the site, with demos built from the experiment's own code.

## What's in this repository

```
experiments/
  book-flip/            Recipe 01: the 3D storybook
  watercolor-scroll/    Recipe 02: the watercolour scroll
    src/                the code
    public/art/         the paintings, ready for the web
    art-source/         the original images
    scripts/            picture clean-up (see-through backgrounds, cropping, WebP)
    NOTES.md            the build log: every step, including dead ends
    ART-PROMPTS.md      the image prompts used for the art
site/                   the website: home page and one recipe page per experiment
  tests/                automated browser checks
  NOTES.md              the site's own build log
docs/plans/             design and planning documents
vercel.json             how Vercel builds and publishes the site
```

## Built with

- [Vite](https://vite.dev/) for the dev server and builds
- [Three.js](https://threejs.org/) with hand-written shaders for the page curl, layered parallax, the paint-in and the scene bleed
- [GSAP](https://gsap.com/) for animation and timing, and [Lenis](https://lenis.darkroom.engineering/) for smooth scrolling
- [Playwright](https://playwright.dev/) for the automated checks: 63 of them, covering every demo, the phone layout and the site's own design rules (for example, no pill-shaped buttons)
- Plain JavaScript, HTML and CSS, with no framework
- Fonts: Bricolage Grotesque, Figtree and DM Mono on the site
- Hosted on [Vercel](https://vercel.com/)
- Code written with Claude Code, art made with ChatGPT

## Run it on your computer

You need [Node.js](https://nodejs.org/) 20.19 or newer.

The whole site:

```bash
cd site
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173/. Note: the watercolour demo and its paintings only appear in the built site. To see everything, build and preview:

```bash
npm run build && npx vite preview
```

One experiment on its own, for example the watercolour scroll:

```bash
cd experiments/watercolor-scroll
npm install
npm run dev
```

Run the site's checks (they take a few minutes):

```bash
cd site
npm run build && npm test
```

## Licence

The code is under the [MIT licence](LICENSE). *The Rime of the Ancient Mariner* (Samuel Taylor Coleridge, 1798) is in the public domain. The reference websites belong to their makers and are linked only as inspiration.
