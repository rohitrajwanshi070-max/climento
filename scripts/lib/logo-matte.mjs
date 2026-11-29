/**
 * Removes a checkerboard that was baked into a "transparent" PNG (common with AI-generated logos).
 * Pure functions over raw pixel buffers, so they can be tested without any image library.
 *
 * Idea: the checkerboard is made of light, neutral (grey/white) pixels. Any such region that touches the
 * image border, or is big enough to be a background gap (letter counters, gaps between film strips),
 * becomes transparent. Small light specks inside the artwork are kept. Edges are eroded by one pixel and
 * softened so no grey halo remains.
 */

function labelComponents(mask, width, height) {
  const total = width * height;
  const labels = new Int32Array(total);
  const stack = new Int32Array(total);
  const sizes = [0];
  const touchesBorder = [false];
  let count = 0;

  for (let start = 0; start < total; start++) {
    if (!mask[start] || labels[start]) continue;
    count += 1;
    let size = 0;
    let border = false;
    let top = 0;
    stack[top++] = start;
    labels[start] = count;

    while (top > 0) {
      const p = stack[--top];
      size += 1;
      const x = p % width;
      const y = (p - x) / width;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) border = true;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const q = ny * width + nx;
          if (mask[q] && !labels[q]) {
            labels[q] = count;
            stack[top++] = q;
          }
        }
      }
    }
    sizes.push(size);
    touchesBorder.push(border);
  }
  return { labels, sizes, touchesBorder };
}

/** @param rgb Uint8Array/Buffer of width*height*3 bytes. @returns Uint8Array alpha (0-255), width*height. */
export function computeAlpha(rgb, width, height, options = {}) {
  const { satMax = 8, minValue = 198, minBackgroundRegion = 12, minLogoPiece = 40 } = options;
  const total = width * height;

  // 1. light, neutral pixels = checkerboard candidates
  const light = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const r = rgb[i * 3];
    const g = rgb[i * 3 + 1];
    const b = rgb[i * 3 + 2];
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    if (spread <= satMax && (r + g + b) / 3 >= minValue) light[i] = 1;
  }

  // 2. background = candidates that touch the border or form a sizeable region
  const bg = labelComponents(light, width, height);
  const fg = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    const label = bg.labels[i];
    fg[i] = label === 0 || !(bg.touchesBorder[label] || bg.sizes[label] >= minBackgroundRegion) ? 1 : 0;
  }

  // 3. drop tiny leftover specks
  const pieces = labelComponents(fg, width, height);
  for (let i = 0; i < total; i++) {
    const label = pieces.labels[i];
    if (label !== 0 && pieces.sizes[label] < minLogoPiece) fg[i] = 0;
  }

  // 4. erode by one pixel (removes the blended halo), then soften with a 3x3 average
  const eroded = new Uint8Array(total);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      let all = 1;
      for (let dy = -1; dy <= 1 && all; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!fg[(y + dy) * width + (x + dx)]) {
            all = 0;
            break;
          }
        }
      }
      eroded[y * width + x] = all;
    }
  }

  const alpha = new Uint8Array(total);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = Math.min(height - 1, Math.max(0, y + dy));
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.min(width - 1, Math.max(0, x + dx));
          sum += eroded[yy * width + xx];
        }
      }
      alpha[y * width + x] = Math.round((sum / 9) * 255);
    }
  }
  return alpha;
}

/** Bounding box of pixels whose alpha exceeds the threshold, or null when the image is empty. */
export function findBounds(alpha, width, height, threshold = 8) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] > threshold) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  return right < 0 ? null : { left, top, right, bottom };
}

/**
 * Where the icon ends and the wordmark begins: the first run of at least `minGap` empty columns
 * after the artwork starts. Returns the x of the first empty column of that run, or -1.
 */
export function findSplitColumn(alpha, width, height, threshold = 8, minGap = 6) {
  let seenArt = false;
  let run = 0;
  for (let x = 0; x < width; x++) {
    let filled = false;
    for (let y = 0; y < height; y++) {
      if (alpha[y * width + x] > threshold) {
        filled = true;
        break;
      }
    }
    if (filled) {
      seenArt = true;
      run = 0;
    } else if (seenArt) {
      run += 1;
      if (run >= minGap) return x - run + 1;
    }
  }
  return -1;
}
