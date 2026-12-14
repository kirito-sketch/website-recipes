// Prepares the ChatGPT watercolours for the web.
//
// Reads the originals in art-source/ and writes small web versions to public/art/,
// with short, predictable names (scene number + what it is).
//  - Backgrounds are converted as they are.
//  - Elements (pictures with see-through areas) are cropped to the painted part,
//    because many came on a full 1536 x 1024 canvas with the boat in one corner.
//    Cropping makes them easy to place: their size is the size of the painting.
//
// Run with:  npm run clean-art

import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const SRC = 'art-source';
const OUT = 'public/art';

// [original file, web name]. Background names end in "-sky" so the code can tell.
const ART = [
  ['1-dawn-harbour/dawn_haze_over_a_quiet_harbour.webp', '1-sky'],
  ['1-dawn-harbour/watercolor_village_church_wedding_vignette.webp', '1-church'],
  ['1-dawn-harbour/weathered_dock_pilings_with_coiled_rope.webp', '1-pilings'],
  ['1-dawn-harbour/watercolor_portrait_of_an_ancient_mariner.webp', '1-mariner'],

  ['2-polar-sea/bleak_polar_sea_in_watercolor.webp', '2-sky'],
  ['2-polar-sea/misty_watercolor_iceberg_horizon.webp', '2-iceberg-horizon'],
  ['2-polar-sea/towering_watercolor_ice_cliff.webp', '2-ice-cliff'],
  ['2-polar-sea/three_masted_watercolor_sailing_ship.webp', '2-ship'],
  ['2-polar-sea/watercolor_arctic_ice_floes.webp', '2-ice-floes'],

  ['3-albatross/01-background-fog-bound-sea.webp', '3-sky'],
  ['3-albatross/03-element-misty-ship.webp', '3-misty-ship'],
  ['3-albatross/04-element-fog-wisps.webp', '3-fog'],
  ['3-albatross/02-element-albatross.webp', '3-albatross'],

  ['4-painted-ocean/01-background-painted-ocean.webp', '4-sky'],
  ['4-painted-ocean/02-element-ship-and-reflection.webp', '4-ship'],
  ['4-painted-ocean/03-element-glassy-water.webp', '4-glassy-water'],

  ['5-water-water/01-background-sun-bleached-sea.webp', '5-sky'],
  ['5-water-water/03-element-heat-haze.webp', '5-heat-haze'],
  ['5-water-water/02-element-deck-and-barrel.webp', '5-deck'],

  ['6-moon-and-return/01-background-moonlit-sea.webp', '6-sky'],
  ['6-moon-and-return/02-element-moon-and-stars.webp', '6-moon'],
  ['6-moon-and-return/03-element-moonlit-ship.webp', '6-ship'],
  ['6-moon-and-return/04-element-moonlit-ripples.webp', '6-ripples'],
];

const PAD = 6; // keep a few see-through pixels around the crop so soft edges aren't cut

async function cropToPainting(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD);
  x1 = Math.min(w - 1, x1 + PAD); y1 = Math.min(h - 1, y1 + PAD);
  return { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
}

await mkdir(OUT, { recursive: true });
for (const [src, name] of ART) {
  const file = `${SRC}/${src}`;
  const out = `${OUT}/${name}.webp`;
  let img = sharp(file);
  if (!name.endsWith('-sky')) img = sharp(file).extract(await cropToPainting(file));
  const info = await img.webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(out);
  console.log(`${out.padEnd(32)} ${info.width} x ${info.height}  ${Math.round(info.size / 1024)} kB`);
}
