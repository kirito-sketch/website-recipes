# Art prompts (ChatGPT image generation)

The story: three moments from the Ramayana, one per page.

| Page | Headline | Moment |
|---|---|---|
| 1 | The Forest Path | Rama, Sita and Lakshmana leave Ayodhya for the forest |
| 2 | The Great Leap | Hanuman leaps across the ocean to Lanka |
| 3 | Coming Home | Rama and Sita return; Ayodhya lights its lamps |

Each page has 5 image layers (stacked back to front) plus body text drawn in code:

1. `background`: solid, fills the page, calm bottom 25% for text
2. `midground`: transparent, frames the sides
3. `characters`: transparent, centred
4. `foreground`: transparent, hugs the bottom corners
5. `headline`: transparent, lettering only, top 20%

## Step 1: character reference sheet

Made first, then attached to the master prompt so faces and costumes stay consistent.
Saved as `art-source/character-reference.webp` (not used in the book).

```text
Create a character reference sheet in the book style: Rama (blue-skinned, calm, bow and quiver, simple saffron forest clothing), Sita (gentle, simple red and cream sari, flowers in her hair), Lakshmana (fair-skinned, alert, bow, green forest clothing), and Hanuman (strong, joyful, golden-orange fur, mace, long curling tail, red and gold garments). Each figure full-body, front view, side by side on a plain cream background. No text.
```

## Step 2: master prompt (attach the reference sheet, then type "next" after each image)

```text
Use the attached character sheet as the exact reference for the style, colours and the look of Rama, Sita, Lakshmana and Hanuman.

I'm building a 3-page Ramayana storybook for a website. Each page is made of 5 separate image layers stacked on top of each other, so all layers of a page must line up exactly. You will generate 15 images in total, ONE image per reply, in the order listed below. After each image, tell me its file name and wait for me to type "next".

RULES FOR EVERY IMAGE
- Portrait 2:3, 1024 x 1536.
- Same folk-art style as the reference: flat shapes, bold dark outlines, decorative patterns, hand-printed texture, palette of indigo, saffron, vermilion, leaf green, turmeric and cream.
- Keep important elements inside the central 80% of the frame.
- Layer 1 of each page (BACKGROUND) is solid and fills the whole canvas. Its bottom 25% must be calm and low-detail, because text will sit there.
- Layers 2, 3, 4 and 5 must have a REAL TRANSPARENT BACKGROUND (true alpha, not a painted checkerboard, no cream paper, no ground, no shadows). They contain ONLY the elements described, nothing else.
- Layer 2 (MIDGROUND) frames the sides and leaves the center open.
- Layer 3 (CHARACTERS) is centered, filling about the middle 50% of the height, feet about 72% down from the top.
- Layer 4 (FOREGROUND) hugs the bottom corners and bottom edge, bleeding off the edges, with the center and upper two thirds empty.
- Layer 5 (HEADLINE) is hand-lettered text only, centered in the top 20%, spelled exactly as given.
- No other text anywhere.

PAGE 1: THE FOREST PATH (dawn)
p1-1-background: dawn sky from saffron to cream with patterned clouds; small golden domes of Ayodhya and the Sarayu river on the horizon about 55% down; calm cream and pale green riverbank at the bottom. Solid.
p1-2-midground: tall banyan and sal trees framing the left and right sides. TRANSPARENT background.
p1-3-characters: Rama, Sita and Lakshmana in forest clothing walking together toward the right, Rama in front with his bow. Calm, determined. TRANSPARENT background.
p1-4-foreground: large patterned leaves, ferns and pink lotus flowers in the bottom corners. TRANSPARENT background.
p1-5-headline: "The Forest Path" in deep indigo with saffron details. TRANSPARENT background.

PAGE 2: THE GREAT LEAP (night)
p2-1-background: deep indigo starry sky, huge cream full moon, patterned ocean waves, small golden island city of Lanka on the far right horizon; calm dark water at the bottom. Solid.
p2-2-midground: bands of patterned clouds across the upper middle and a rocky cliff on the far left edge. TRANSPARENT background.
p2-3-characters: Hanuman in a mighty leap from lower left to upper right, one arm forward, mace in the other hand, tail curling behind. Joyful and heroic. TRANSPARENT background.
p2-4-foreground: big curling wave crests with patterned foam along the bottom edge and corners. TRANSPARENT background.
p2-5-headline: "The Great Leap" in cream with saffron details. TRANSPARENT background.

PAGE 3: COMING HOME (festive night)
p3-1-background: deep blue starry sky over the palaces and rooftops of Ayodhya, about 50% down, with glowing windows and tiny lamps on every roof; calm cream stone courtyard at the bottom. Solid.
p3-2-midground: festive gateway decorations: marigold garlands, mango-leaf strings and brass lanterns hanging from the top corners and down both sides. TRANSPARENT background.
p3-3-characters: Rama and Sita in royal festive clothing with gold jewellery walking toward the viewer, smiling; Lakshmana just behind; Hanuman beside them with palms joined in greeting. TRANSPARENT background.
p3-4-foreground: a row of glowing clay oil lamps (diyas) along the bottom edge, with marigold petals and rangoli in the corners. TRANSPARENT background.
p3-5-headline: "Coming Home" in cream and turmeric yellow with a soft glow. TRANSPARENT background.

Start now with p1-1-background.
```

## Body text (drawn in code, not generated as images)

AI image tools misspell paragraphs, and code-drawn text stays sharp and editable.

- **Page 1:** Prince Rama gave up his crown to keep his father's promise. With Sita and his brother Lakshmana, he walked away from Ayodhya and into fourteen years of forest.
- **Page 2:** Ravana had carried Sita away to his island kingdom of Lanka. To find her, Hanuman crouched on the shore, took one great breath, and leapt across the whole ocean.
- **Page 3:** After the battle was won, Rama and Sita came home at last. The people of Ayodhya lit lamps on every roof and doorstep, so the whole city glowed to welcome them.

## Fix-up replies that help

- Fake checkerboard: "Not transparent. Regenerate with a real transparent background."
- Style drift: "Match the attached reference sheet more closely."
- Layers not lining up: attach that page's background and say "Match this composition."
