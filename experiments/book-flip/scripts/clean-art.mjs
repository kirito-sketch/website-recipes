// Prepares the ChatGPT art for the book.
//
// Reads every image in art-source/ and writes a web-ready version to public/art/.
//  - Backgrounds (layer 1) are copied as-is.
//  - Layers 2-5 that already have real transparency are copied as-is.
//  - Layers 2-5 with a FAKE painted checkerboard get it removed:
//    light, colourless pixels connected to the image edge (or in large
//    enclosed gaps) are made transparent. Small white details inside the
//    art (pearls, highlights) are kept because they are small and enclosed.
//  - Headlines that came out the wrong shape are cropped to the lettering
//    and placed on a 1024 x 1536 canvas, centred in the top band.
//
// Run with:  npm run clean-art

import sharp from 'sharp';
import { readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'art-source';
const OUT = 'public/art';
const W = 1024;
const H = 1536;

// A pixel counts as "checkerboard" when it is very light and has almost no colour.
const LIGHT_MIN = 228; // darkest channel must be at least this bright
const MAX_CHROMA = 12; // difference between strongest and weakest channel
// Enclosed light areas bigger than this (in pixels) are also treated as background
// (e.g. the gap between a character's legs). Smaller ones are kept as art.
const ENCLOSED_MIN_AREA = 300;

function isChecker(d, i) {
  const r = d[i], g = d[i + 1], b = d[i + 2];
  const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
  return mn >= LIGHT_MIN && mx - mn <= MAX_CHROMA;
}

function removeChecker(data, w, h) {
  const n = w * h;
  const cand = new Uint8Array(n);
  for (let p = 0; p < n; p++) cand[p] = isChecker(data, p * 4) ? 1 : 0;

  // Label connected groups of candidate pixels (4-neighbour flood fill).
  const remove = new Uint8Array(n);
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  for (let start = 0; start < n; start++) {
    if (!cand[start] || seen[start]) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    const members = [];
    let touchesEdge = false;
    while (top) {
      const p = stack[--top];
      members.push(p);
      const x = p % w, y = (p / w) | 0;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of nb) {
        if (q >= 0 && cand[q] && !seen[q]) { seen[q] = 1; stack[top++] = q; }
      }
    }
    if (touchesEdge || members.length >= ENCLOSED_MIN_AREA) {
      for (const p of members) remove[p] = 1;
    }
  }

  // Apply: removed pixels become fully transparent.
  // Pixels right next to a removed area that are still pale and grey are the
  // soft edge between outline and checkerboard: fade them out by brightness
  // so we don't get a white halo.
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (remove[p]) { data[i + 3] = 0; continue; }
    const x = p % w, y = (p / w) | 0;
    const nearRemoved =
      (x > 0 && remove[p - 1]) || (x < w - 1 && remove[p + 1]) ||
      (y > 0 && remove[p - w]) || (y < h - 1 && remove[p + w]);
    if (!nearRemoved) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mx - mn <= 30 && mn > 150) {
      const a = Math.max(0, Math.min(1, (LIGHT_MIN - mn) / (LIGHT_MIN - 150)));
      data[i + 3] = Math.round(a * 255);
    }
  }
}

function hasRealAlpha(data) {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

async function processFile(file) {
  const name = path.parse(file).name;
  if (!/^p\d-\d-/.test(name) || name.endsWith('-v1')) return; // skip reference + alternates
  const isBackground = /^p\d-1-/.test(name);
  const isHeadline = /headline/.test(name);

  const { data, info } = await sharp(path.join(SRC, file))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let note = 'copied';
  if (!isBackground && !hasRealAlpha(data)) {
    removeChecker(data, info.width, info.height);
    note = 'checkerboard removed';
  }

  let img = sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });

  if (isHeadline && (info.width !== W || info.height !== H)) {
    // Crop to the lettering, scale it to 80% of the page width,
    // and place it centred in the top band of a full-size canvas.
    const trimmed = await img.png().toBuffer();
    const cropped = await sharp(trimmed).trim().toBuffer({ resolveWithObject: true });
    const targetW = Math.round(W * 0.8);
    const resized = await sharp(cropped.data).resize({ width: targetW }).png().toBuffer({ resolveWithObject: true });
    img = sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: resized.data, left: Math.round((W - targetW) / 2), top: Math.round(H * 0.06) }]);
    note += ', re-framed to 1024x1536';
  }

  const out = path.join(OUT, `${name}.webp`);
  await img.webp({ quality: 90, alphaQuality: 100 }).toFile(out);
  console.log(`${name}: ${note}`);
}

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).sort();
for (const f of files) await processFile(f);

// Right-hand page backgrounds that haven't been made yet: use a MIRRORED copy
// of the left background as a placeholder. Mirroring means the two halves
// always meet seamlessly at the spine (but landmarks appear twice).
const names = files.map((f) => path.parse(f).name);
for (const left of names.filter((n) => /^p\d-1-background$/.test(n))) {
  const right = `${left}-right`;
  if (names.includes(right)) continue;
  const src = files[names.indexOf(left)];
  await sharp(path.join(SRC, src)).flop().webp({ quality: 90 }).toFile(path.join(OUT, `${right}.webp`));
  console.log(`${right}: PLACEHOLDER (mirrored ${left})`);
}
