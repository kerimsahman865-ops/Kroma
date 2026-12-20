import { BackgroundRemovalSettings } from '../types/kroma';

export const DEFAULT_BG_REMOVAL_SETTINGS: BackgroundRemovalSettings = {
  mode: 'smart',
  aiQuality: 'hd',
  targetColor: '#ffffff',
  tolerance: 30,
  feather: 0,
  edgeCleanup: 1,
  edgeShift: 0,
  globalMatch: false,
  fillHoles: true,
};

export interface BgRemovalProgress {
  label: string;
  percent: number;
}

export interface RemoveBackgroundResult {
  dataUrl: string;
  rawCutoutUrl?: string;
  detectedColor: string;
  width: number;
  height: number;
  usedStrategy: 'logo' | 'ai' | 'color';
}

export interface CutoutPolishOptions {
  originalUrl?: string;
  fillHoles?: boolean;
  preserveSharpEdges?: boolean;
}

const IMGLY_PUBLIC_PATH =
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';

interface RgbCluster {
  r: number;
  g: number;
  b: number;
  count: number;
}

interface BorderAnalysis {
  isSolidOrGraphicBg: boolean;
  isAlreadyTransparent: boolean;
  isGradientBg: boolean;
  isCheckerboardBg: boolean;
  palette: RgbCluster[];
  detectedColor: string;
  cornerColors: Array<[number, number, number]>;
  noiseStdDev: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [isNaN(r) ? 255 : r, isNaN(g) ? 255 : g, isNaN(b) ? 255 : b];
  }
  const num = parseInt(clean, 16);
  if (isNaN(num)) return [255, 255, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Perceptual redmean RGB distance (range 0 .. 765)
function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const rmean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  const wR = (512 + rmean) / 256;
  const wB = (767 - rmean) / 256;
  return Math.sqrt(wR * dr * dr + 4 * dg * dg + wB * db * db);
}

function rgbSaturation(r: number, g: number, b: number): number {
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  return mx === 0 ? 0 : ((mx - mn) / mx) * 100;
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const isLocal = url.startsWith('data:') || url.startsWith('blob:');
    if (!isLocal) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Failed to load image for background removal.'));
    img.src = url;
  });
}

async function prepareSourceBlob(
  sourceUrl: string,
  maxDimension = 2048
): Promise<{ blob: Blob; width: number; height: number }> {
  const img = await loadImage(sourceUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    throw new Error('Image has invalid dimensions.');
  }
  const scale = Math.min(1, maxDimension / Math.max(origW, origH));
  const width = Math.max(1, Math.round(origW * scale));
  const height = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context is not available.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Cannot read image pixels due to browser security.'));
    }, 'image/png');
  });

  return { blob, width, height };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to encode cutout image.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Restores any completely enclosed transparent holes inside the subject/logo
 * back to full opacity using the original RGB pixels from `origData`.
 *
 * A pixel is considered "exterior background" only if it can reach one of the
 * 4 image edges by walking through transparent pixels (alpha < threshold).
 * Any transparent pocket trapped INSIDE a solid outer outline (e.g. half of a
 * football crest, shield, badge, or white stripe accidentally erased by AI)
 * is NOT reachable from the image edges and gets cleanly restored!
 */
function fillEnclosedHolesInImageData(
  data: Uint8ClampedArray,
  origData: Uint8ClampedArray | null,
  width: number,
  height: number,
  alphaThreshold = 135
): number {
  const totalPixels = width * height;
  const outside = new Uint8Array(totalPixels);
  const queue = new Int32Array(totalPixels);
  let head = 0;
  let tail = 0;

  const tryPush = (idx: number) => {
    if (outside[idx]) return;
    if (data[idx * 4 + 3] < alphaThreshold) {
      outside[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed from all 4 outer borders
  for (let x = 0; x < width; x++) {
    tryPush(x);
    tryPush((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryPush(y * width);
    tryPush(y * width + (width - 1));
  }

  // BFS across all border-connected transparent pixels (4-connectivity keeps thin outlines sealed!)
  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) tryPush(idx - 1);
    if (x < width - 1) tryPush(idx + 1);
    if (y > 0) tryPush(idx - width);
    if (y < height - 1) tryPush(idx + width);
  }

  let restored = 0;
  const isHole = new Uint8Array(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    if (!outside[i] && data[i * 4 + 3] < 252) {
      isHole[i] = 1;
    }
  }

  // Restore interior holes from original image (including soft inner edge transition)
  for (let i = 0; i < totalPixels; i++) {
    if (!isHole[i]) continue;
    const p = i * 4;
    if (origData) {
      data[p] = origData[p];
      data[p + 1] = origData[p + 1];
      data[p + 2] = origData[p + 2];
      data[p + 3] = origData[p + 3] > 0 ? Math.max(data[p + 3], origData[p + 3]) : 255;
    } else {
      data[p + 3] = 255;
    }
    restored++;
  }

  // Softly heal 1px seam touching a restored hole so AI didn't leave a dark fringe inside
  if (origData && restored > 0) {
    for (let y = 1; y < height - 1; y++) {
      const row = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = row + x;
        if (outside[idx] || isHole[idx]) continue;
        if (
          isHole[idx - 1] ||
          isHole[idx + 1] ||
          isHole[idx - width] ||
          isHole[idx + width]
        ) {
          const p = idx * 4;
          if (data[p + 3] < 255) {
            data[p] = origData[p];
            data[p + 1] = origData[p + 1];
            data[p + 2] = origData[p + 2];
            data[p + 3] = origData[p + 3] > 0 ? Math.max(data[p + 3], origData[p + 3]) : 255;
          }
        }
      }
    }
  }

  return restored;
}

/**
 * Removes tiny floating dust speckles (<= maxSpeckleArea connected pixels)
 * without touching legitimate small shapes like crest stars or letter dots.
 */
function removeTinySpeckles(alpha: Uint8ClampedArray, width: number, height: number, maxSpeckleArea = 10): void {
  const totalPixels = width * height;
  const visited = new Uint8Array(totalPixels);
  const stack = new Int32Array(totalPixels);
  const component: number[] = [];

  for (let i = 0; i < totalPixels; i++) {
    if (visited[i] || alpha[i] < 24) continue;
    let sp = 0;
    stack[sp++] = i;
    visited[i] = 1;
    component.length = 0;
    let aborted = false;

    while (sp > 0) {
      const idx = stack[--sp];
      if (!aborted) {
        component.push(idx);
        if (component.length > maxSpeckleArea) {
          aborted = true;
        }
      }
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0) {
        const n = idx - 1;
        if (!visited[n] && alpha[n] >= 24) {
          visited[n] = 1;
          stack[sp++] = n;
        }
      }
      if (x < width - 1) {
        const n = idx + 1;
        if (!visited[n] && alpha[n] >= 24) {
          visited[n] = 1;
          stack[sp++] = n;
        }
      }
      if (y > 0) {
        const n = idx - width;
        if (!visited[n] && alpha[n] >= 24) {
          visited[n] = 1;
          stack[sp++] = n;
        }
      }
      if (y < height - 1) {
        const n = idx + width;
        if (!visited[n] && alpha[n] >= 24) {
          visited[n] = 1;
          stack[sp++] = n;
        }
      }
    }

    if (!aborted && component.length <= maxSpeckleArea) {
      for (let k = 0; k < component.length; k++) {
        alpha[component[k]] = 0;
      }
    }
  }
}

/**
 * Computes a robust average color inside a small corner square.
 */
function sampleCornerAverage(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  size: number
): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const x0 = Math.max(0, cx);
  const x1 = Math.min(width, cx + size);
  const y0 = Math.max(0, cy);
  const y1 = Math.min(height, cy + size);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = (y * width + x) * 4;
      if (data[p + 3] >= 128) {
        r += data[p];
        g += data[p + 1];
        b += data[p + 2];
        count++;
      }
    }
  }
  if (count === 0) return [255, 255, 255];
  return [r / count, g / count, b / count];
}

function bilinearCornerColor(
  u: number,
  v: number,
  corners: Array<[number, number, number]>
): [number, number, number] {
  const [tl, tr, bl, br] = corners;
  const topR = tl[0] * (1 - u) + tr[0] * u;
  const topG = tl[1] * (1 - u) + tr[1] * u;
  const topB = tl[2] * (1 - u) + tr[2] * u;
  const botR = bl[0] * (1 - u) + br[0] * u;
  const botG = bl[1] * (1 - u) + br[1] * u;
  const botB = bl[2] * (1 - u) + br[2] * u;
  return [
    topR * (1 - v) + botR * v,
    topG * (1 - v) + botG * v,
    topB * (1 - v) + botB * v,
  ];
}

/**
 * Dense analysis of all 4 image borders and corners to distinguish:
 * - Already transparent PNG cutouts
 * - Solid white / black / colored backgrounds behind logos, crests, icons, stickers, studio shots
 * - Smooth studio gradients behind logos/products
 * - Fake white/gray transparency checkerboards behind downloaded logos
 * - Busy natural photo scenes (routed to AI neural segmentation)
 */
function analyzeImageBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): BorderAnalysis {
  const stepX = Math.max(1, Math.floor(width / 96));
  const stepY = Math.max(1, Math.floor(height / 96));
  const bandX = Math.max(2, Math.min(8, Math.floor(width * 0.015)));
  const bandY = Math.max(2, Math.min(8, Math.floor(height * 0.015)));
  const cornerSize = Math.max(3, Math.min(12, Math.floor(Math.min(width, height) * 0.025)));

  const cornerColors: Array<[number, number, number]> = [
    sampleCornerAverage(data, width, height, 0, 0, cornerSize),
    sampleCornerAverage(data, width, height, width - cornerSize, 0, cornerSize),
    sampleCornerAverage(data, width, height, 0, height - cornerSize, cornerSize),
    sampleCornerAverage(data, width, height, width - cornerSize, height - cornerSize, cornerSize),
  ];

  const clusters: RgbCluster[] = [];
  const samples: Array<{ r: number; g: number; b: number; u: number; v: number }> = [];
  let transparentCount = 0;
  let totalChecked = 0;

  const addSample = (x: number, y: number) => {
    totalChecked++;
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 128) {
      transparentCount++;
      return;
    }
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    samples.push({
      r,
      g,
      b,
      u: width > 1 ? x / (width - 1) : 0,
      v: height > 1 ? y / (height - 1) : 0,
    });

    let bestIdx = -1;
    let bestDist = 24;
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i];
      const d = colorDistance(r, g, b, c.r, c.g, c.b);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const c = clusters[bestIdx];
      const n = c.count + 1;
      c.r = (c.r * c.count + r) / n;
      c.g = (c.g * c.count + g) / n;
      c.b = (c.b * c.count + b) / n;
      c.count = n;
    } else if (clusters.length < 32) {
      clusters.push({ r, g, b, count: 1 });
    }
  };

  for (let y = 0; y < bandY; y += Math.max(1, Math.floor(bandY / 2))) {
    for (let x = 0; x < width; x += stepX) {
      addSample(x, y);
      addSample(x, height - 1 - y);
    }
  }
  for (let x = 0; x < bandX; x += Math.max(1, Math.floor(bandX / 2))) {
    for (let y = bandY; y < height - bandY; y += stepY) {
      addSample(x, y);
      addSample(width - 1 - x, y);
    }
  }

  const isAlreadyTransparent = totalChecked > 0 && transparentCount / totalChecked >= 0.7;

  clusters.sort((a, b) => b.count - a.count);
  const opaqueCount = samples.length || 1;
  const top1Ratio = clusters.length > 0 ? clusters[0].count / opaqueCount : 0;
  const top2Ratio =
    clusters.length > 1
      ? (clusters[0].count + clusters[1].count) / opaqueCount
      : top1Ratio;

  // Measure noise/variance around dominant color
  let sqSum = 0;
  if (clusters.length > 0) {
    const dom = clusters[0];
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const d = colorDistance(s.r, s.g, s.b, dom.r, dom.g, dom.b);
      sqSum += d * d;
    }
  }
  const noiseStdDev = Math.sqrt(sqSum / opaqueCount);

  // Check if border follows a smooth bilinear corner gradient
  let gradMatches = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const [br, bg, bb] = bilinearCornerColor(s.u, s.v, cornerColors);
    if (colorDistance(s.r, s.g, s.b, br, bg, bb) <= 32) {
      gradMatches++;
    }
  }
  const gradRatio = gradMatches / opaqueCount;

  // Check how well the 4 corners agree with each other
  const c01 = colorDistance(...cornerColors[0], ...cornerColors[1]);
  const c02 = colorDistance(...cornerColors[0], ...cornerColors[2]);
  const c23 = colorDistance(...cornerColors[2], ...cornerColors[3]);
  const c13 = colorDistance(...cornerColors[1], ...cornerColors[3]);
  const cornersUniform = Math.max(c01, c02, c23, c13) <= 45;
  const cornersLinearGrad = (c01 <= 55 && c23 <= 55) || (c02 <= 55 && c13 <= 55);

  // Detect fake white + light-gray transparency checkerboard from Google Images logos
  let isCheckerboardBg = false;
  if (clusters.length >= 2 && top2Ratio >= 0.86) {
    const cA = clusters[0];
    const cB = clusters[1];
    const satA = rgbSaturation(cA.r, cA.g, cA.b);
    const satB = rgbSaturation(cB.r, cB.g, cB.b);
    const lumA = luminance(cA.r, cA.g, cA.b);
    const lumB = luminance(cB.r, cB.g, cB.b);
    const lumDiff = Math.abs(lumA - lumB);
    const minShare = Math.min(cA.count, cB.count) / opaqueCount;
    if (
      satA < 14 &&
      satB < 14 &&
      lumA > 130 &&
      lumB > 130 &&
      lumDiff >= 8 &&
      lumDiff <= 95 &&
      minShare >= 0.18
    ) {
      isCheckerboardBg = true;
    }
  }

  // Border neighbor smoothness (natural scenes have high border pixel-to-pixel chaos; graphics/solid BGs are calm)
  let borderJumpSum = 0;
  let borderJumpCount = 0;
  for (let x = 1; x < width - 1; x += stepX) {
    const p1 = (Math.min(1, height - 1) * width + x) * 4;
    const p2 = (Math.min(1, height - 1) * width + Math.min(width - 1, x + stepX)) * 4;
    borderJumpSum += colorDistance(data[p1], data[p1 + 1], data[p1 + 2], data[p2], data[p2 + 1], data[p2 + 2]);
    borderJumpCount++;

    const q1 = ((height - 1) * width + x) * 4;
    const q2 = ((height - 1) * width + Math.min(width - 1, x + stepX)) * 4;
    borderJumpSum += colorDistance(data[q1], data[q1 + 1], data[q1 + 2], data[q2], data[q2 + 1], data[q2 + 2]);
    borderJumpCount++;
  }
  const avgBorderJump = borderJumpCount > 0 ? borderJumpSum / borderJumpCount : 0;

  // Decide solid/graphic background vs. complex natural photo
  const isSolidBg =
    (top1Ratio >= 0.72 && cornersUniform && avgBorderJump <= 26) ||
    (top1Ratio >= 0.85 && avgBorderJump <= 22);
  const isGradientBg = !isSolidBg && gradRatio >= 0.86 && cornersLinearGrad && avgBorderJump <= 22;
  const isTwoToneSolid = !isSolidBg && !isGradientBg && top2Ratio >= 0.89 && (isCheckerboardBg || (cornersLinearGrad && avgBorderJump <= 32));

  const isSolidOrGraphicBg = isAlreadyTransparent || isSolidBg || isGradientBg || isTwoToneSolid;

  const significant = clusters.filter((c, i) => {
    if (i === 0) return true;
    const share = c.count / opaqueCount;
    if (isCheckerboardBg && i === 1) return true;
    return share >= 0.08 && c.count >= 6;
  });

  const palette = significant.slice(0, isCheckerboardBg ? 2 : 5);
  const detectedColor =
    palette.length > 0 ? rgbToHex(palette[0].r, palette[0].g, palette[0].b) : '#ffffff';

  return {
    isSolidOrGraphicBg,
    isAlreadyTransparent,
    isGradientBg,
    isCheckerboardBg,
    palette,
    detectedColor,
    cornerColors,
    noiseStdDev,
  };
}

function minPaletteDistance(
  r: number,
  g: number,
  b: number,
  palette: RgbCluster[]
): { dist: number; cluster: RgbCluster } {
  let best = palette[0];
  let bestDist = colorDistance(r, g, b, best.r, best.g, best.b);
  for (let i = 1; i < palette.length; i++) {
    const c = palette[i];
    const d = colorDistance(r, g, b, c.r, c.g, c.b);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return { dist: bestDist, cluster: best };
}

/**
 * Refines an already-segmented transparent PNG cutout:
 * - Fill Enclosed Holes (restores trapped interior crest/logo areas from originalUrl!)
 * - Edge Shift (shrink/contract or expand alpha mask)
 * - Halo Cleanup (kills stray haze + foreground RGB color decontamination)
 * - Edge Softness (smooth boundary-only alpha feather)
 */
export async function applyCutoutEdgePolish(
  cutoutDataUrl: string,
  feather = 0,
  edgeCleanup = 1,
  edgeShift = 0,
  options: CutoutPolishOptions = {}
): Promise<string> {
  const cleanFeather = Math.max(0, Math.min(40, feather));
  const cleanPasses = Math.max(0, Math.min(3, Math.round(edgeCleanup)));
  const shiftSteps = Math.max(-5, Math.min(5, Math.round(edgeShift)));
  const shouldFillHoles = Boolean(options.fillHoles);
  const preserveSharpEdges = Boolean(options.preserveSharpEdges);

  if (
    !shouldFillHoles &&
    cleanFeather === 0 &&
    cleanPasses === 0 &&
    shiftSteps === 0
  ) {
    return cutoutDataUrl;
  }

  const img = await loadImage(cutoutDataUrl);
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return cutoutDataUrl;

  ctx.drawImage(img, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  // 0) Restore completely enclosed interior holes from the original image
  if (shouldFillHoles) {
    let origData: Uint8ClampedArray | null = null;
    if (options.originalUrl) {
      try {
        const origImg = await loadImage(options.originalUrl);
        const origCanvas = document.createElement('canvas');
        origCanvas.width = width;
        origCanvas.height = height;
        const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
        if (origCtx) {
          origCtx.imageSmoothingEnabled = true;
          origCtx.imageSmoothingQuality = 'high';
          origCtx.drawImage(origImg, 0, 0, width, height);
          origData = origCtx.getImageData(0, 0, width, height).data;
        }
      } catch {
        origData = null;
      }
    }
    fillEnclosedHolesInImageData(data, origData, width, height, 135);
  }

  const alpha = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    alpha[i] = data[i * 4 + 3];
  }

  // 1) Morphological Edge Shift (negative shrinks to cut halos, positive expands slightly)
  if (shiftSteps !== 0) {
    const isShrink = shiftSteps < 0;
    const iters = Math.abs(shiftSteps);
    const prev = new Uint8ClampedArray(totalPixels);
    for (let step = 0; step < iters; step++) {
      prev.set(alpha);
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          const a = prev[idx];
          const minN = Math.min(a, prev[idx - 1], prev[idx + 1], prev[idx - width], prev[idx + width]);
          const maxN = Math.max(a, prev[idx - 1], prev[idx + 1], prev[idx - width], prev[idx + width]);
          alpha[idx] = isShrink
            ? Math.round(a * 0.3 + minN * 0.7)
            : Math.round(a * 0.3 + maxN * 0.7);
        }
      }
    }
  }

  // 2) Smart Alpha Cleanup (gentle on sharp logos so thin outlines/text never erode!)
  if (cleanPasses > 0 && !preserveSharpEdges) {
    const prev = new Uint8ClampedArray(totalPixels);
    const lowCut = 10 + cleanPasses * 6; // 16, 22, 28
    const highCut = 250 - cleanPasses * 3;
    for (let pass = 0; pass < cleanPasses; pass++) {
      prev.set(alpha);
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          const a = prev[idx];
          if (a === 0 || a === 255) continue;
          const n = a / 255;
          const contrasted =
            n < 0.5
              ? Math.pow(n * 2, 1.15) * 0.5
              : 1 - Math.pow((1 - n) * 2, 1.15) * 0.5;
          const minN = Math.min(
            prev[idx - width],
            prev[idx + width],
            prev[idx - 1],
            prev[idx + 1]
          );
          const nextA =
            minN < 75
              ? Math.round(contrasted * 255 * 0.8 + minN * 0.2)
              : Math.round(contrasted * 255);
          alpha[idx] = nextA < lowCut ? 0 : nextA > highCut ? 255 : nextA;
        }
      }
    }
  }

  // 3) True Foreground Color Decontamination on semi-transparent edge pixels
  if (cleanPasses > 0) {
    const decontamRadius = preserveSharpEdges
      ? Math.min(3, cleanPasses + 1)
      : cleanPasses >= 3
      ? 5
      : cleanPasses === 2
      ? 4
      : 3;
    const origRgb = new Uint8ClampedArray(totalPixels * 3);
    for (let i = 0; i < totalPixels; i++) {
      origRgb[i * 3] = data[i * 4];
      origRgb[i * 3 + 1] = data[i * 4 + 1];
      origRgb[i * 3 + 2] = data[i * 4 + 2];
    }
    const strength = preserveSharpEdges
      ? cleanPasses >= 3
        ? 0.85
        : cleanPasses === 2
        ? 0.65
        : 0.45
      : cleanPasses >= 3
      ? 0.92
      : cleanPasses === 2
      ? 0.75
      : 0.55;

    for (let y = decontamRadius; y < height - decontamRadius; y++) {
      const row = y * width;
      for (let x = decontamRadius; x < width - decontamRadius; x++) {
        const idx = row + x;
        const a = alpha[idx];
        if (a <= 0 || a >= 242) continue;

        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let weightSum = 0;

        for (let dy = -decontamRadius; dy <= decontamRadius; dy++) {
          const r = (y + dy) * width;
          for (let dx = -decontamRadius; dx <= decontamRadius; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nIdx = r + x + dx;
            const nA = alpha[nIdx];
            if (nA >= 235) {
              const distSq = dx * dx + dy * dy;
              const w = nA / (distSq * 255);
              const np = nIdx * 3;
              sumR += origRgb[np] * w;
              sumG += origRgb[np + 1] * w;
              sumB += origRgb[np + 2] * w;
              weightSum += w;
            }
          }
        }

        if (weightSum > 0) {
          const fgR = sumR / weightSum;
          const fgG = sumG / weightSum;
          const fgB = sumB / weightSum;
          const edgeBlend = strength * (1 - a / 255);
          const p = idx * 4;
          data[p] = Math.round(data[p] * (1 - edgeBlend) + fgR * edgeBlend);
          data[p + 1] = Math.round(data[p + 1] * (1 - edgeBlend) + fgG * edgeBlend);
          data[p + 2] = Math.round(data[p + 2] * (1 - edgeBlend) + fgB * edgeBlend);
        }
      }
    }
  }

  // 4) Soft boundary-only alpha feather
  if (cleanFeather > 0) {
    const radius = Math.max(1, Math.min(7, Math.round(cleanFeather / 5.5)));
    const temp = new Uint8ClampedArray(alpha);
    for (let y = radius; y < height - radius; y++) {
      const row = y * width;
      for (let x = radius; x < width - radius; x++) {
        const idx = row + x;
        const a = temp[idx];
        if (
          (a > 0 && a < 255) ||
          temp[idx - 1] !== a ||
          temp[idx + 1] !== a ||
          temp[idx - width] !== a ||
          temp[idx + width] !== a
        ) {
          let sum = 0;
          let count = 0;
          for (let dy = -radius; dy <= radius; dy++) {
            const r = (y + dy) * width;
            for (let dx = -radius; dx <= radius; dx++) {
              sum += temp[r + x + dx];
              count++;
            }
          }
          alpha[idx] = Math.round(sum / count);
        }
      }
    }
  }

  for (let i = 0; i < totalPixels; i++) {
    data[i * 4 + 3] = alpha[i];
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Real neural-network AI background removal using @imgly/background-removal (ISNet).
 * Supports Fast (isnet_quint8), HD (isnet_fp16), and Ultra (isnet fp32) quality levels.
 * When `settings.fillHoles` is enabled (default true), any enclosed interior hole
 * mistakenly deleted by ISNet (e.g. white/dark inside of a football crest) is
 * cleanly restored from the original image!
 */
export async function removeBackgroundWithAI(
  sourceUrl: string,
  settings: BackgroundRemovalSettings,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<RemoveBackgroundResult> {
  const quality = settings.aiQuality || 'hd';
  const maxDim = quality === 'ultra' ? 2048 : quality === 'hd' ? 1800 : 1400;
  const model =
    quality === 'ultra'
      ? 'isnet'
      : quality === 'hd'
      ? 'isnet_fp16'
      : 'isnet_quint8';

  onProgress?.({ label: 'Preparing image...', percent: 4 });
  const { blob: inputBlob, width, height } = await prepareSourceBlob(sourceUrl, maxDim);

  onProgress?.({ label: 'Loading AI engine...', percent: 8 });
  const { removeBackground } = await import('@imgly/background-removal');

  const formatProgress = (key: string, current: number, total: number) => {
    const safeTotal = Math.max(1, total);
    const ratio = Math.max(0, Math.min(1, current / safeTotal));
    if (key.startsWith('fetch:')) {
      const pct = Math.round(10 + ratio * 65);
      onProgress?.({
        label: `Downloading AI model... ${Math.round(ratio * 100)}%`,
        percent: pct,
      });
    } else if (key === 'compute:decode') {
      onProgress?.({ label: 'Reading image...', percent: 78 });
    } else if (key === 'compute:inference') {
      onProgress?.({ label: 'Cutting out subject...', percent: 86 });
    } else if (key === 'compute:mask') {
      onProgress?.({ label: 'Refining edges...', percent: 93 });
    } else if (key === 'compute:encode') {
      onProgress?.({ label: 'Finalizing PNG...', percent: 96 });
    }
  };

  const runWithDevice = async (device: 'gpu' | 'cpu'): Promise<Blob> => {
    return removeBackground(inputBlob, {
      publicPath: IMGLY_PUBLIC_PATH,
      model,
      device,
      proxyToWorker: false,
      output: {
        format: 'image/png',
        quality: 1,
      },
      progress: formatProgress,
    });
  };

  let resultBlob: Blob;
  const hasWebGpu =
    typeof navigator !== 'undefined' &&
    'gpu' in navigator &&
    Boolean((navigator as Navigator & { gpu?: unknown }).gpu);

  if (hasWebGpu) {
    try {
      resultBlob = await runWithDevice('gpu');
    } catch {
      onProgress?.({ label: 'Switching to CPU mode...', percent: 15 });
      resultBlob = await runWithDevice('cpu');
    }
  } else {
    resultBlob = await runWithDevice('cpu');
  }

  onProgress?.({ label: 'Protecting interior & cleaning edges...', percent: 98 });
  const rawCutoutUrl = await blobToDataUrl(resultBlob);
  const polishedUrl = await applyCutoutEdgePolish(
    rawCutoutUrl,
    settings.feather,
    settings.edgeCleanup,
    settings.edgeShift || 0,
    {
      originalUrl: sourceUrl,
      fillHoles: settings.fillHoles !== false,
      preserveSharpEdges: false,
    }
  );

  onProgress?.({ label: 'Done', percent: 100 });

  return {
    dataUrl: polishedUrl,
    rawCutoutUrl,
    detectedColor: settings.targetColor || '#000000',
    width,
    height,
    usedStrategy: 'ai',
  };
}

/**
 * Precision border-connected exterior cutout for logos, football crests, badges,
 * icons, stickers, fake checkerboards, and solid/gradient studio backgrounds.
 *
 * Guarantees:
 * - In default mode (globalMatch = false), ONLY pixels connected to the outside
 *   image border are removed — 100% of the inside of a football logo/crest/badge
 *   (stripes, balls, white shields, stars, text) stays untouched!
 * - Smooth linear color-unmixing on the 2px transition boundary removes white/black
 *   halo fringes and jagged edges without eroding thin outlines.
 */
function runPrecisionExteriorCutout(
  imageData: ImageData,
  width: number,
  height: number,
  analysis: BorderAnalysis,
  settings: BackgroundRemovalSettings,
  isColorMode: boolean
): { rawCutoutUrl: string; detectedColor: string } {
  const data = imageData.data;
  const totalPixels = width * height;

  let palette: RgbCluster[];
  if (isColorMode) {
    const [r, g, b] = hexToRgb(settings.targetColor);
    palette = [{ r, g, b, count: 1 }];
  } else if (analysis.palette.length > 0) {
    palette = analysis.palette;
  } else {
    const [r, g, b] = hexToRgb(settings.targetColor);
    palette = [{ r, g, b, count: 1 }];
  }

  const detectedColor = rgbToHex(palette[0].r, palette[0].g, palette[0].b);

  // Adaptive perceptual tolerance tuned for JPEG compression & subtle gradients
  const baseTol = Math.max(8, settings.tolerance * 2.15);
  const tolDist = isColorMode
    ? baseTol
    : Math.max(baseTol, Math.min(95, analysis.noiseStdDev * 1.45 + baseTol * 0.85));
  const useGradBg = !isColorMode && analysis.isGradientBg;
  const localStepTol = Math.max(10, Math.min(28, tolDist * 0.34));

  const bgMask = new Uint8Array(totalPixels); // 1 = exterior background
  const alphaMask = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    alphaMask[i] = data[i * 4 + 3];
  }

  const pixelBgDist = (idx: number): { dist: number; bgR: number; bgG: number; bgB: number } => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const { dist: pDist, cluster } = minPaletteDistance(r, g, b, palette);

    if (useGradBg) {
      const x = idx % width;
      const y = (idx - x) / width;
      const u = width > 1 ? x / (width - 1) : 0;
      const v = height > 1 ? y / (height - 1) : 0;
      const [gr, gg, gb] = bilinearCornerColor(u, v, analysis.cornerColors);
      const gDist = colorDistance(r, g, b, gr, gg, gb);
      if (gDist < pDist) {
        return { dist: gDist, bgR: gr, bgG: gg, bgB: gb };
      }
    }

    return { dist: pDist, bgR: cluster.r, bgG: cluster.g, bgB: cluster.b };
  };

  if (settings.globalMatch) {
    // Explicit user override: cut matching colors everywhere (e.g., letter holes 'O', 'A')
    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      if (data[p + 3] === 0) {
        bgMask[i] = 1;
        alphaMask[i] = 0;
        continue;
      }
      const { dist } = pixelBgDist(i);
      if (dist <= tolDist) {
        bgMask[i] = 1;
        alphaMask[i] = 0;
      }
    }
  } else {
    // Strict border-connected BFS flood-fill (keeps 100% of enclosed interiors intact!)
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const trySeedBorder = (idx: number) => {
      if (visited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] < 20) {
        visited[idx] = 1;
        bgMask[idx] = 1;
        alphaMask[idx] = 0;
        queue[tail++] = idx;
        return;
      }
      const { dist } = pixelBgDist(idx);
      if (dist <= tolDist * 1.15) {
        visited[idx] = 1;
        bgMask[idx] = 1;
        alphaMask[idx] = 0;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < width; x++) {
      trySeedBorder(x);
      trySeedBorder((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeedBorder(y * width);
      trySeedBorder(y * width + (width - 1));
    }

    const tryExpand = (nIdx: number, parentIdx: number) => {
      if (visited[nIdx]) return;
      const np = nIdx * 4;
      if (data[np + 3] < 20) {
        visited[nIdx] = 1;
        bgMask[nIdx] = 1;
        alphaMask[nIdx] = 0;
        queue[tail++] = nIdx;
        return;
      }
      const { dist } = pixelBgDist(nIdx);
      if (dist <= tolDist) {
        visited[nIdx] = 1;
        bgMask[nIdx] = 1;
        alphaMask[nIdx] = 0;
        queue[tail++] = nIdx;
        return;
      }
      // Subtle local gradient continuation (handles soft studio shadows/vignettes without crossing hard outlines!)
      if (!isColorMode && dist <= tolDist * 1.45) {
        const pp = parentIdx * 4;
        const stepDist = colorDistance(
          data[np],
          data[np + 1],
          data[np + 2],
          data[pp],
          data[pp + 1],
          data[pp + 2]
        );
        if (stepDist <= localStepTol) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 1;
          alphaMask[nIdx] = 0;
          queue[tail++] = nIdx;
        }
      }
    };

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) tryExpand(idx - 1, idx);
      if (x < width - 1) tryExpand(idx + 1, idx);
      if (y > 0) tryExpand(idx - width, idx);
      if (y < height - 1) tryExpand(idx + width, idx);
    }
  }

  // Smart Anti-Aliased Edge Unmixing on the 2px foreground transition band
  // Eliminates jagged stair-steps AND white/black halos around logos & badges!
  const outRgb = new Uint8ClampedArray(totalPixels * 3);
  for (let i = 0; i < totalPixels; i++) {
    outRgb[i * 3] = data[i * 4];
    outRgb[i * 3 + 1] = data[i * 4 + 1];
    outRgb[i * 3 + 2] = data[i * 4 + 2];
  }

  // Mark pixels within 2px of background
  const distToBg = new Uint8Array(totalPixels);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      if (bgMask[idx]) continue;
      if (
        bgMask[idx - 1] ||
        bgMask[idx + 1] ||
        bgMask[idx - width] ||
        bgMask[idx + width] ||
        bgMask[idx - width - 1] ||
        bgMask[idx - width + 1] ||
        bgMask[idx + width - 1] ||
        bgMask[idx + width + 1]
      ) {
        distToBg[idx] = 1;
      }
    }
  }
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const idx = row + x;
      if (bgMask[idx] || distToBg[idx] === 1) continue;
      if (
        distToBg[idx - 1] === 1 ||
        distToBg[idx + 1] === 1 ||
        distToBg[idx - width] === 1 ||
        distToBg[idx + width] === 1
      ) {
        distToBg[idx] = 2;
      }
    }
  }

  const bandMaxDist = Math.max(tolDist * 1.9, tolDist + 55);
  for (let y = 2; y < height - 2; y++) {
    const row = y * width;
    for (let x = 2; x < width - 2; x++) {
      const idx = row + x;
      const ring = distToBg[idx];
      if (ring === 0) continue;

      const p = idx * 4;
      const origA = data[p + 3];
      if (origA === 0) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      // Local background color from adjacent bgMask pixels
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      let bgCount = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const rr = (y + dy) * width;
        for (let dx = -2; dx <= 2; dx++) {
          const nIdx = rr + x + dx;
          if (bgMask[nIdx]) {
            bgR += data[nIdx * 4];
            bgG += data[nIdx * 4 + 1];
            bgB += data[nIdx * 4 + 2];
            bgCount++;
          }
        }
      }
      if (bgCount > 0) {
        bgR /= bgCount;
        bgG /= bgCount;
        bgB /= bgCount;
      } else {
        const info = pixelBgDist(idx);
        bgR = info.bgR;
        bgG = info.bgG;
        bgB = info.bgB;
      }

      const dToLocalBg = colorDistance(r, g, b, bgR, bgG, bgB);
      if (dToLocalBg >= bandMaxDist) continue;

      // Nearest solid interior foreground pixel (not in bgMask and not on the outer 1px edge)
      let fgR = 0;
      let fgG = 0;
      let fgB = 0;
      let fgWeight = 0;
      for (let dy = -3; dy <= 3; dy++) {
        const rr = (y + dy) * width;
        for (let dx = -3; dx <= 3; dx++) {
          if (dx === 0 && dy === 0) continue;
          const ny = y + dy;
          const nx = x + dx;
          if (ny < 0 || ny >= height || nx < 0 || nx >= width) continue;
          const nIdx = rr + nx;
          if (!bgMask[nIdx] && distToBg[nIdx] === 0 && data[nIdx * 4 + 3] >= 240) {
            const w = 1 / (dx * dx + dy * dy);
            fgR += data[nIdx * 4] * w;
            fgG += data[nIdx * 4 + 1] * w;
            fgB += data[nIdx * 4 + 2] * w;
            fgWeight += w;
          }
        }
      }

      if (fgWeight > 0) {
        fgR /= fgWeight;
        fgG /= fgWeight;
        fgB /= fgWeight;

        const vx = fgR - bgR;
        const vy = fgG - bgG;
        const vz = fgB - bgB;
        const lenSq = vx * vx + vy * vy + vz * vz;

        if (lenSq > 400) {
          // Project current pixel onto line segment [bg -> fg] to solve exact anti-aliased alpha!
          const proj = ((r - bgR) * vx + (g - bgG) * vy + (b - bgB) * vz) / lenSq;
          // Only soften ring-1 strongly, ring-2 very gently if clearly blended with background
          const isClearlyBlended = proj < (ring === 1 ? 0.92 : 0.72) && proj > -0.15;
          if (isClearlyBlended) {
            const rawAlpha = Math.max(0, Math.min(1, proj));
            // Smooth curve so faint JPEG fringe drops cleanly to 0 while crisp border stays sharp
            const cleanAlpha =
              rawAlpha < 0.08
                ? 0
                : rawAlpha > 0.94
                ? 1
                : rawAlpha;
            const nextA = Math.min(origA, Math.round(origA * cleanAlpha));
            alphaMask[idx] = nextA;

            if (nextA > 0 && nextA < 245) {
              // True color unmixing toward solid interior foreground
              const blend = Math.max(0.25, 1 - cleanAlpha * 0.6);
              outRgb[idx * 3] = Math.round(r * (1 - blend) + fgR * blend);
              outRgb[idx * 3 + 1] = Math.round(g * (1 - blend) + fgG * blend);
              outRgb[idx * 3 + 2] = Math.round(b * (1 - blend) + fgB * blend);
            }
          }
        }
      } else if (ring === 1 && dToLocalBg <= tolDist * 1.35) {
        const ratio = Math.max(0, (dToLocalBg - tolDist * 0.7) / Math.max(12, tolDist * 0.65));
        const smooth = ratio * ratio * (3 - 2 * ratio);
        alphaMask[idx] = Math.min(origA, Math.round(origA * smooth));
      }
    }
  }

  // Remove only tiny isolated JPEG dust dots (<= 8 pixels)
  removeTinySpeckles(alphaMask, width, height, 8);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    throw new Error('Canvas context is not available.');
  }
  const outData = outCtx.createImageData(width, height);
  const dst = outData.data;
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    dst[p] = outRgb[i * 3];
    dst[p + 1] = outRgb[i * 3 + 1];
    dst[p + 2] = outRgb[i * 3 + 2];
    dst[p + 3] = alphaMask[i];
  }
  outCtx.putImageData(outData, 0, 0);

  return {
    rawCutoutUrl: outCanvas.toDataURL('image/png'),
    detectedColor,
  };
}

/**
 * Smart Hybrid Background Removal:
 * - 'smart' (default): Automatically inspects borders & corners.
 *     • Solid / gradient / checkerboard / logo / football crest background ->
 *       Instant precision exterior flood-fill with anti-aliased edge unmixing.
 *       100% of the inside of the logo/crest is protected!
 *     • Complex natural photo background ->
 *       Real on-device ISNet AI segmentation + enclosed-hole interior protection.
 * - 'ai': Forces ISNet AI segmentation (with optional enclosed-hole protection).
 * - 'auto': Forces precision exterior logo/solid-BG flood-fill.
 * - 'color': Cuts a user-picked chroma/solid color.
 */
export async function removeImageBackground(
  sourceUrl: string,
  settings: BackgroundRemovalSettings,
  maxDimension = 1800,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<RemoveBackgroundResult> {
  if (settings.mode === 'ai') {
    return removeBackgroundWithAI(sourceUrl, settings, onProgress);
  }

  onProgress?.({ label: 'Analyzing image edges...', percent: 15 });

  const img = await loadImage(sourceUrl);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    throw new Error('Image has invalid dimensions.');
  }

  const scale = Math.min(1, maxDimension / Math.max(origW, origH));
  const width = Math.max(1, Math.round(origW * scale));
  const height = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas context is not available.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    throw new Error(
      'Cannot edit this image due to browser security. Import it from your device.'
    );
  }

  const analysis = analyzeImageBackground(imageData.data, width, height);

  // Already a transparent cutout? Keep it clean without damaging edges!
  if (settings.mode === 'smart' && analysis.isAlreadyTransparent) {
    const rawCutoutUrl = canvas.toDataURL('image/png');
    const polishedUrl = await applyCutoutEdgePolish(
      rawCutoutUrl,
      settings.feather,
      settings.edgeCleanup,
      settings.edgeShift || 0,
      {
        originalUrl: sourceUrl,
        fillHoles: settings.fillHoles !== false,
        preserveSharpEdges: true,
      }
    );
    onProgress?.({ label: 'Done', percent: 100 });
    return {
      dataUrl: polishedUrl,
      rawCutoutUrl,
      detectedColor: analysis.detectedColor,
      width,
      height,
      usedStrategy: 'logo',
    };
  }

  // Smart hybrid dispatch: busy photo scenes -> AI + hole protection
  if (settings.mode === 'smart' && !analysis.isSolidOrGraphicBg) {
    onProgress?.({ label: 'Complex scene detected, starting AI...', percent: 12 });
    return removeBackgroundWithAI(sourceUrl, settings, onProgress);
  }

  // Solid / gradient / checkerboard / logo / crest / color-key path
  onProgress?.({ label: 'Cutting background cleanly...', percent: 55 });
  const isColorMode = settings.mode === 'color';
  const { rawCutoutUrl, detectedColor } = runPrecisionExteriorCutout(
    imageData,
    width,
    height,
    analysis,
    settings,
    isColorMode
  );

  onProgress?.({ label: 'Cleaning edge halos...', percent: 88 });
  const polishedUrl = await applyCutoutEdgePolish(
    rawCutoutUrl,
    settings.feather,
    settings.edgeCleanup,
    settings.edgeShift || 0,
    {
      originalUrl: sourceUrl,
      // Never re-fill holes when user explicitly enabled "Remove Inner Gaps"
      fillHoles: !settings.globalMatch && settings.fillHoles !== false,
      preserveSharpEdges: true,
    }
  );

  onProgress?.({ label: 'Done', percent: 100 });

  return {
    dataUrl: polishedUrl,
    rawCutoutUrl,
    detectedColor,
    width,
    height,
    usedStrategy: isColorMode ? 'color' : 'logo',
  };
}
