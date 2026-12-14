// Paper grain over the whole page: a small, seamless picture of paper texture,
// made in the browser when the page opens (no file to download), and laid over
// everything with "multiply", so it darkens the paper's dips and leaves the
// rest alone. It sits over the paintings too, which is what makes them look
// painted ON the paper rather than shown on a screen.

const SIZE = 512;

// Random grey dots, enlarged smoothly: soft blotches. Drawn 3 x 3 times and
// cut from the middle, so the edges match and the tile repeats without seams.
function blotches(cells, strength) {
  const small = document.createElement('canvas');
  small.width = small.height = cells;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(cells, cells);
  for (let i = 0; i < cells * cells; i++) {
    const v = 255 - Math.random() * strength;
    img.data.set([v, v, v, 255], i * 4);
  }
  sctx.putImageData(img, 0, 0);

  const big = document.createElement('canvas');
  big.width = big.height = SIZE * 3;
  const bctx = big.getContext('2d');
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) bctx.drawImage(small, x * SIZE, y * SIZE, SIZE, SIZE);
  return big;
}

export function addPaperGrain(element) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.globalCompositeOperation = 'multiply';
  // Big soft unevenness, then smaller, then the fine "tooth" of cold-press paper.
  for (const [cells, strength] of [[8, 5], [32, 7], [128, 10]]) {
    ctx.drawImage(blotches(cells, strength), SIZE, SIZE, SIZE, SIZE, 0, 0, SIZE, SIZE);
  }
  const fine = ctx.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < fine.data.length; i += 4) {
    const k = 1 - Math.random() * 0.05;
    fine.data[i] *= k; fine.data[i + 1] *= k; fine.data[i + 2] *= k;
  }
  ctx.putImageData(fine, 0, 0);
  element.style.backgroundImage = `url(${canvas.toDataURL('image/png')})`;
}
