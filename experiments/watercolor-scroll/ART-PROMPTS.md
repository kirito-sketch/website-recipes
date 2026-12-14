# Art prompts (ChatGPT image generation)

The story: *The Rime of the Ancient Mariner* (Samuel Taylor Coleridge, 1798,
public domain), told in six scenes.

| Scene | Moment | Web files (`public/art/`) |
|---|---|---|
| 1 | The Mariner: an old sailor at the harbour, a wedding in the distance | `1-sky`, `1-church`, `1-pilings`, `1-mariner` |
| 2 | The ice: towering ice, cold blues and whites, fog | `2-sky`, `2-iceberg-horizon`, `2-ice-cliff`, `2-ship`, `2-ice-floes` |
| 3 | The Albatross: a great white bird out of the fog, the ship below | `3-sky`, `3-misty-ship`, `3-fog`, `3-albatross` |
| 4 | The painted ocean: dead calm, the ship stuck, hot still air | `4-sky`, `4-ship`, `4-glassy-water` |
| 5 | Water, water: thirst, cracked deck, harsh sun | `5-sky`, `5-heat-haze`, `5-deck` |
| 6 | The moon and the return: night sea, moonlight, calm | `6-sky`, `6-moon`, `6-stars`, `6-ship`, `6-ripples` |

Each scene is one background ("sky", solid, 3:2) plus a few elements with see-through
backgrounds. Unlike the book, the elements **don't** need to line up with the
background on the same canvas: each one is cropped to its painting by
`npm run clean-art` and placed by hand in `src/scenes.js`. So an element can be
any shape, and only needs a real see-through background.

## What we have now

The first set was made by the designer in ChatGPT before step a, in two packs
(scenes 1 and 2, then scenes 3 to 6). The exact prompts for that set weren't
kept. The pack's own README says the scenes 3 to 6 images were mostly made on
**contact sheets** (many small pictures on one image) and cut apart, which is
why they're small. Originals are in `art-source/`.

What works and what doesn't, after building with them:

| Picture | Size | Verdict |
|---|---|---|
| Scenes 1 and 2, all | 1536 x 1024 or 1024 x 1536 | Good. Real transparency, sharp. |
| `3-sky`, `3-misty-ship` | 1536 x 1024 | Good. |
| `4-sky`, `5-sky`, `6-sky` | enlarged from about 400 x 280 | **Soft.** Regenerate. |
| `3-albatross` (344 x 249), `4-ship`, `5-deck`, `6-ship` | about 300 x 250 | **Soft** when they're big on screen. Regenerate. |
| `3-fog`, `4-glassy-water`, `5-heat-haze`, `6-ripples` | thin strips, 80 to 130 px tall | Hard rectangular cut-out edges; we fade them in code. Regenerate if they bother you. |
| `6-moon`, `6-stars` | one small picture | Moon had a dark grey ring; stars sat on a **painted checkerboard**. Fixed in `clean-art`, but a fresh moon would be sharper. |
| `4-ship` reflection | | Jagged cut-out edge under the ship. |

## Prompts for regenerating the weak pictures

One picture per reply, never a contact sheet: that's what made the first set small.
Paste the style block first, then the pictures one at a time, typing "next" after each.

### Style block (paste once, at the start)

```text
I'm making a watercolour scroll story of The Rime of the Ancient Mariner for a website. I'll ask for one image per reply. Every image:
- Traditional watercolour on cold-press paper: soft wet-in-wet washes, visible paper grain, gentle granulation, pigment pooling at the edges of washes, a few hard edges. Not digital, not glossy, not 3D.
- Muted, slightly desaturated palette, like a 19th-century illustrated edition.
- One image per reply, at full size. Never a sheet of several images.
- No text, no signature, no frame, no border.
When I say "TRANSPARENT", the background must be REAL transparency (alpha), not a painted checkerboard, not white, not paper. Only the object itself, with soft painted edges.
```

### Backgrounds (3:2 landscape, 1536 x 1024, solid)

```text
4-sky: the painted ocean. A dead-calm sea under a hot, hazy, golden sky; the horizon about 55% down; the water glassy and still, with a faint sun reflection in the centre. Empty: no ship (the ship is a separate layer). Solid, fills the canvas. Landscape 1536 x 1024.
```

```text
5-sky: water, water. A harsh, sun-bleached sea at midday; a pale white-gold sun high on the right; heat-whitened sky; small choppy waves glinting. Empty: no ship, no deck. Solid, fills the canvas. Landscape 1536 x 1024.
```

```text
6-sky: the night sea. A deep indigo night sky with soft cloud, a calm dark sea with a long silver path of moonlight in the centre; horizon about 55% down. No moon (the moon is a separate layer) and no ship. Solid, fills the canvas. Landscape 1536 x 1024.
```

### Elements (TRANSPARENT, square 1024 x 1024 unless said)

```text
3-albatross: a great white albatross gliding with wings fully spread, seen slightly from below, soft grey-brown wing tips, out of a misty sky. TRANSPARENT background. Square 1024 x 1024, bird filling about 80% of the width.
```

```text
4-ship: the same three-masted sailing ship as before, sails slack and hanging, sitting motionless, with a soft, still reflection directly below it that fades out downwards. Seen side-on, small and lonely. TRANSPARENT background. Landscape 1536 x 1024.
```

```text
5-deck: a close view of a sun-cracked, dry wooden ship's deck in the lower part of the frame, an empty barrel on its side, coiled rope, the bottom of the mast at one side. The deck's top edge fades softly into nothing (no sea, no sky). TRANSPARENT background. Landscape 1536 x 1024.
```

```text
6-moon: a full moon in watercolour, pale cream with soft grey markings, with a very faint warm glow fading out around it. TRANSPARENT background (no dark ring, no sky). Square 1024 x 1024.
```

```text
6-ship: the same three-masted sailing ship gliding gently under full sail at night, lit by moonlight, a warm glow from one cabin window, a little white water at the bow. TRANSPARENT background. Landscape 1536 x 1024.
```

```text
6-ripples: a long, thin band of moonlit ripples on dark water, silver highlights breaking across it, fading softly to nothing at the left, right, top and bottom edges. TRANSPARENT background. Wide landscape 1536 x 512.
```

### After regenerating

1. Save each image into its scene folder in `art-source/` (as WebP or PNG),
   replacing the old one, or with a new name.
2. If the file name changed, update the list at the top of `scripts/clean-art.mjs`.
3. Run `npm run clean-art`.
4. Check the size and position in `src/scenes.js`: a sharper picture with
   more empty space around it may need a new width.
