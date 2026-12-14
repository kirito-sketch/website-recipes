// Draws a page's body text onto a transparent canvas the same size as the art,
// and turns it into a texture. This becomes one more layer in the page shader,
// so it bends and slides with the page like the painted layers.
//
// Behind the words we paint a soft "glow": an oval of colour that fades to
// nothing at its edges. It calms the busy art underneath so the text reads,
// without a hard box.
import * as THREE from 'three';

const W = 1024;
const H = 1536;

export function makeTextTexture(page) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.redraw = (opts) => {
    drawText(canvas.getContext('2d'), page, opts);
    tex.needsUpdate = true;
  };
  tex.userData.redraw({ glow: 0.6 });
  return tex;
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawText(ctx, page, { glow }) {
  ctx.clearRect(0, 0, W, H);

  // The text now has the right-hand page to itself, so it can be bigger.
  const fontSize = 50;
  const lineHeight = fontSize * 1.45;
  ctx.font = `${fontSize}px Lora, Georgia, serif`; // Georgia only while Lora loads
  const lines = wrap(ctx, page.text, W * 0.78);

  // Centre the block in the spread's calm band (fractions of the page height,
  // from the top). Default: the bottom of the page.
  const [from, to] = page.textBand || [0.72, 0.95];
  const bandTop = H * from;
  const bandHeight = H * (to - from);
  const blockHeight = lines.length * lineHeight;
  const top = bandTop + (bandHeight - blockHeight) / 2;
  const centreY = top + blockHeight / 2;

  // Soft oval glow behind the text.
  if (glow > 0) {
    const rx = W * 0.5;
    const ry = blockHeight * 0.95;
    ctx.save();
    ctx.translate(W / 2, centreY);
    ctx.scale(1, ry / rx); // squash a circle into an oval
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    const c = new THREE.Color(page.glowColor);
    const rgb = `${Math.round(c.r * 255)}, ${Math.round(c.g * 255)}, ${Math.round(c.b * 255)}`;
    g.addColorStop(0, `rgba(${rgb}, ${glow})`);
    g.addColorStop(0.55, `rgba(${rgb}, ${glow * 0.85})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  }

  ctx.fillStyle = page.textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let y = top;
  for (const l of lines) {
    ctx.fillText(l, W / 2, y);
    y += lineHeight;
  }
}
