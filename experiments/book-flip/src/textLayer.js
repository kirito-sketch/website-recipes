// Draws a page's body text onto a transparent canvas the same size as the art,
// and turns it into a texture. This becomes one more layer in the page shader,
// so it bends and slides with the page like the painted layers.
import * as THREE from 'three';

const W = 1024;
const H = 1536;

export function makeTextTexture(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const fontSize = 40;
  const lineHeight = fontSize * 1.45;
  const maxWidth = W * 0.74;
  ctx.font = `${fontSize}px Georgia, 'Times New Roman', serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // Simple word wrap.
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

  // Centre the block in the calm bottom band of the background (78% to 96%).
  const bandTop = H * 0.78;
  const bandHeight = H * 0.18;
  const blockHeight = lines.length * lineHeight;
  let y = bandTop + (bandHeight - blockHeight) / 2;
  for (const l of lines) {
    ctx.fillText(l, W / 2, y);
    y += lineHeight;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
