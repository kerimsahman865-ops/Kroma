import { BackgroundRemovalSettings } from '../types/kroma';

export const DEFAULT_BG_REMOVAL_SETTINGS: BackgroundRemovalSettings = {
  mode: 'smart',
  aiQuality: 'hd',
  targetColor: '#ffffff',
  tolerance: 20,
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

interface CornerStats {
  r: number;
  g: number;
  b: number;
  stdDev: number;
  opaqueRatio: number;
}

interface BorderAnalysis {
  isSolidOrGraphicBg: boolean;
  isAlreadyTransparent: boolean;
  isGradientBg: boolean;
  isCheckerboardBg: boolean;
  palette: RgbCluster[];
  detectedColor: string;
  corners: CornerStats[];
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

// HSV-style saturation (0..100) using chroma / 255 so dark colors don't spike falsely
function colorChroma(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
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
 * Uses strict 4-connectivity from the 4 outer image borders so thin outlines
 * always keep the interior sealed.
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

  for (let x = 0; x < width; x++) {
    tryPush(x);
    tryPush((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    tryPush(y * width);
    tryPush(y * width + (width - 1));
  }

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

  // Heal the 1px seam touching a restored hole with exact original RGB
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
 * Restores interior logo/crest/shield regions that leaked out to the background
 * through either:
 *   1) a small gap in a thin outer border (e.g. diagonal stripe meeting a thin outline), OR
 *   2) a cropped edge where the bottom/top tip of a shield touches the image border.
 *
 * A background pixel is restored only when it lies strictly INSIDE the logo's
 * horizontal silhouette span (foreground on both left AND right) AND strictly
 * inside the vertical span (foreground both above AND below, OR against an edge
 * that clearly crops straight through the logo).
 * Concave notches (like crown spikes on top of a crest) stay cleanly transparent!
 */
function protectInteriorBySilhouetteRays(
  bgMask: Uint8Array,
  alphaMask: Uint8ClampedArray,
  origData: Uint8ClampedArray,
  width: number,
  height: number
): number {
  const totalPixels = width * height;

  // Build a clean foreground mask ignoring tiny stray dust specks (<= 10px)
  const cleanAlpha = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    cleanAlpha[i] = bgMask[i] ? 0 : Math.max(128, alphaMask[i]);
  }
  removeTinySpeckles(cleanAlpha, width, height, 10);

  const rowMin = new Int32Array(height).fill(width);
  const rowMax = new Int32Array(height).fill(-1);
  const colMin = new Int32Array(width).fill(height);
  const colMax = new Int32Array(width).fill(-1);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (cleanAlpha[row + x] > 0) {
        if (x < rowMin[y]) rowMin[y] = x;
        if (x > rowMax[y]) rowMax[y] = x;
        if (y < colMin[x]) colMin[x] = y;
        if (y > colMax[x]) colMax[x] = y;
      }
    }
  }

  // Detect if the image frame crops directly through an edge of the logo/shield
  const bottomCropped = rowMax[height - 1] - rowMin[height - 1] > width * 0.08;
  const topCropped = rowMax[0] - rowMin[0] > width * 0.08;
  const leftCropped = colMax[0] - colMin[0] > height * 0.08;
  const rightCropped = colMax[width - 1] - colMin[width - 1] > height * 0.08;

  const yBottomBand = Math.floor(height * 0.52);
  const yTopBand = Math.ceil(height * 0.48);
  const xLeftBand = Math.ceil(width * 0.48);
  const xRightBand = Math.floor(width * 0.52);

  let restored = 0;
  for (let y = 0; y < height; y++) {
    const rMin = rowMin[y];
    const rMax = rowMax[y];
    const inRow = rMax >= rMin && rMin < rMax;
    const row = y * width;

    for (let x = 0; x < width; x++) {
      const idx = row + x;
      if (!bgMask[idx]) continue;

      const cMin = colMin[x];
      const cMax = colMax[x];
      const hasLeft = inRow && rMin < x;
      const hasRight = inRow && x < rMax;
      const hasAbove = cMax >= 0 && cMin < y;
      const hasBelow = cMax >= 0 && y < cMax;

      const inside4Way = hasLeft && hasRight && hasAbove && hasBelow;
      const insideCroppedBottom =
        bottomCropped && hasLeft && hasRight && hasAbove && y >= yBottomBand;
      const insideCroppedTop =
        topCropped && hasLeft && hasRight && hasBelow && y <= yTopBand;
      const insideCroppedLeft =
        leftCropped && hasAbove && hasBelow && hasRight && x <= xLeftBand;
      const insideCroppedRight =
        rightCropped && hasAbove && hasBelow && hasLeft && x >= xRightBand;

      if (
        inside4Way ||
        insideCroppedBottom ||
        insideCroppedTop ||
        insideCroppedLeft ||
        insideCroppedRight
      ) {
        bgMask[idx] = 0;
        const origA = origData[idx * 4 + 3];
        alphaMask[idx] = origA > 0 ? origA : 255;
        restored++;
      }
    }
  }

  return restored;
}

/**
 * Removes only tiny isolated JPEG dust speckles (<= maxSpeckleArea pixels)
 * without touching crest stars, letter dots, or real logo elements.
 */
function removeTinySpeckles(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  maxSpeckleArea = 6
): void {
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

function sampleCornerStats(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  size: number
): CornerStats {
  const x0 = Math.max(0, cx);
  const x1 = Math.min(width, cx + size);
  const y0 = Math.max(0, cy);
  const y1 = Math.min(height, cy + size);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let opaque = 0;
  let total = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      total++;
      const p = (y * width + x) * 4;
      if (data[p + 3] >= 128) {
        rSum += data[p];
        gSum += data[p + 1];
        bSum += data[p + 2];
        opaque++;
      }
    }
  }

  if (opaque === 0) {
    return { r: 255, g: 255, b: 255, stdDev: 0, opaqueRatio: 0 };
  }

  const r = rSum / opaque;
  const g = gSum / opaque;
  const b = bSum / opaque;

  let sq = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const p = (y * width + x) * 4;
      if (data[p + 3] >= 128) {
        const d = colorDistance(data[p], data[p + 1], data[p + 2], r, g, b);
        sq += d * d;
      }
    }
  }

  return {
    r,
    g,
    b,
    stdDev: Math.sqrt(sq / opaque),
    opaqueRatio: opaque / Math.max(1, total),
  };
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
 * Analyzes all 4 corners and outer borders to reliably detect:
 * - Already transparent PNG logos/cutouts
 * - Logos / football crests / badges on solid backgrounds (even when the crest
 *   touches the top/bottom/side edges so only the 4 corners are pure background!)
 * - Fake white/gray transparency checkerboards from image search
 * - Smooth studio gradients behind graphics/products
 * - Complex natural photo scenes (routed to AI neural segmentation)
 */
function analyzeImageBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): BorderAnalysis {
  const cornerSize = Math.max(3, Math.min(10, Math.floor(Math.min(width, height) * 0.025)));
  const corners: CornerStats[] = [
    sampleCornerStats(data, width, height, 0, 0, cornerSize),
    sampleCornerStats(data, width, height, width - cornerSize, 0, cornerSize),
    sampleCornerStats(data, width, height, 0, height - cornerSize, cornerSize),
    sampleCornerStats(data, width, height, width - cornerSize, height - cornerSize, cornerSize),
  ];
  const cornerColors: Array<[number, number, number]> = corners.map((c) => [c.r, c.g, c.b]);

  const stepX = Math.max(1, Math.floor(width / 100));
  const stepY = Math.max(1, Math.floor(height / 100));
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
    let bestDist = 18;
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
    } else if (clusters.length < 36) {
      clusters.push({ r, g, b, count: 1 });
    }
  };

  for (let x = 0; x < width; x += stepX) {
    addSample(x, 0);
    addSample(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += stepY) {
    addSample(0, y);
    addSample(width - 1, y);
  }

  const isAlreadyTransparent =
    totalChecked > 0 && transparentCount / totalChecked >= 0.65;

  clusters.sort((a, b) => b.count - a.count);
  const opaqueCount = samples.length || 1;
  const top1Ratio = clusters.length > 0 ? clusters[0].count / opaqueCount : 0;
  const top2Ratio =
    clusters.length > 1
      ? (clusters[0].count + clusters[1].count) / opaqueCount
      : top1Ratio;

  // How many of the 4 corners agree with each other?
  let maxAgreeingCorners = 1;
  let agreedCornerColor: [number, number, number] = cornerColors[0];
  let agreedCornerStdDev = corners[0].stdDev;
  for (let i = 0; i < 4; i++) {
    if (corners[i].opaqueRatio < 0.5) continue;
    let count = 0;
    let r = 0;
    let g = 0;
    let b = 0;
    let sd = 0;
    for (let j = 0; j < 4; j++) {
      if (corners[j].opaqueRatio < 0.5) continue;
      if (colorDistance(...cornerColors[i], ...cornerColors[j]) <= 34) {
        count++;
        r += corners[j].r;
        g += corners[j].g;
        b += corners[j].b;
        sd += corners[j].stdDev;
      }
    }
    if (count > maxAgreeingCorners) {
      maxAgreeingCorners = count;
      agreedCornerColor = [r / count, g / count, b / count];
      agreedCornerStdDev = sd / count;
    }
  }

  // Noise strictly among samples matching the dominant background cluster
  let domSq = 0;
  let domCount = 0;
  const domCluster = clusters[0];
  if (domCluster) {
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const d = colorDistance(s.r, s.g, s.b, domCluster.r, domCluster.g, domCluster.b);
      if (d <= 30) {
        domSq += d * d;
        domCount++;
      }
    }
  }
  const noiseStdDev = domCount > 0 ? Math.sqrt(domSq / domCount) : agreedCornerStdDev;

  // Smooth corner-to-corner gradient check
  let gradMatches = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const [br, bg, bb] = bilinearCornerColor(s.u, s.v, cornerColors);
    if (colorDistance(s.r, s.g, s.b, br, bg, bb) <= 28) {
      gradMatches++;
    }
  }
  const gradRatio = gradMatches / opaqueCount;

  // Check if border has calm graphic transitions vs chaotic photo noise
  let borderJumpSum = 0;
  let borderJumpCount = 0;
  for (let x = 0; x < width - stepX; x += stepX) {
    const p1 = x * 4;
    const p2 = (x + stepX) * 4;
    borderJumpSum += colorDistance(
      data[p1],
      data[p1 + 1],
      data[p1 + 2],
      data[p2],
      data[p2 + 1],
      data[p2 + 2]
    );
    borderJumpCount++;

    const q1 = ((height - 1) * width + x) * 4;
    const q2 = ((height - 1) * width + x + stepX) * 4;
    borderJumpSum += colorDistance(
      data[q1],
      data[q1 + 1],
      data[q1 + 2],
      data[q2],
      data[q2 + 1],
      data[q2 + 2]
    );
    borderJumpCount++;
  }
  const avgBorderJump = borderJumpCount > 0 ? borderJumpSum / borderJumpCount : 0;

  // Detect fake white/gray OR dark/gray transparency checkerboard from web logo downloads
  let isCheckerboardBg = false;
  if (clusters.length >= 2 && top2Ratio >= 0.72) {
    const cA = clusters[0];
    const cB = clusters[1];
    const chromaA = colorChroma(cA.r, cA.g, cA.b);
    const chromaB = colorChroma(cB.r, cB.g, cB.b);
    const lumA = luminance(cA.r, cA.g, cA.b);
    const lumB = luminance(cB.r, cB.g, cB.b);
    const lumDiff = Math.abs(lumA - lumB);
    const minShare = Math.min(cA.count, cB.count) / opaqueCount;
    if (
      chromaA <= 24 &&
      chromaB <= 24 &&
      lumDiff >= 5 &&
      lumDiff <= 130 &&
      minShare >= 0.12
    ) {
      isCheckerboardBg = true;
    }
  }

  // Interior graphic flatness check: logos/crests/badges have many flat uniform color runs
  let flatPairs = 0;
  let totalPairs = 0;
  const gStepX = Math.max(2, Math.floor(width / 28));
  const gStepY = Math.max(2, Math.floor(height / 28));
  for (let y = gStepY; y < height - gStepY; y += gStepY) {
    for (let x = gStepX; x < width - gStepX; x += gStepX) {
      const p1 = (y * width + x) * 4;
      const p2 = (y * width + Math.min(width - 1, x + 2)) * 4;
      totalPairs++;
      if (
        colorDistance(
          data[p1],
          data[p1 + 1],
          data[p1 + 2],
          data[p2],
          data[p2 + 1],
          data[p2 + 2]
        ) <= 4.5
      ) {
        flatPairs++;
      }
    }
  }
  const flatRatio = totalPairs > 0 ? flatPairs / totalPairs : 0;
  const looksLikeGraphic = flatRatio >= 0.42;

  // Solid-background detection:
  // Catches clean solid logos, tight-cropped football crests touching all 4 edges,
  // slightly JPEG-noisy or softly vignetted logo backdrops, and graphic emblems.
  const allCornersFlatSolid =
    maxAgreeingCorners === 4 && agreedCornerStdDev <= 24;
  const threeCornersFlatSolid =
    maxAgreeingCorners >= 3 && agreedCornerStdDev <= 18;
  const twoCornersGraphic =
    maxAgreeingCorners >= 2 && agreedCornerStdDev <= 10 && looksLikeGraphic;

  const isSolidBg =
    (top1Ratio >= 0.6 && noiseStdDev <= 24) ||
    (allCornersFlatSolid && top1Ratio >= 0.34) ||
    (threeCornersFlatSolid && top1Ratio >= 0.48) ||
    (twoCornersGraphic && top1Ratio >= 0.45);

  const isGradientBg =
    !isSolidBg &&
    !isCheckerboardBg &&
    gradRatio >= 0.8 &&
    avgBorderJump <= (looksLikeGraphic ? 26 : 18);

  const isSolidOrGraphicBg =
    isAlreadyTransparent || isSolidBg || isGradientBg || isCheckerboardBg;

  // CRITICAL: For solid backgrounds, use ONLY the SINGLE modal background color!
  // Never average shadow outliers or add logo edge colors touching the border.
  let palette: RgbCluster[];
  if (isCheckerboardBg) {
    palette = [clusters[0], clusters[1]];
  } else if (
    clusters.length > 0 &&
    allCornersFlatSolid &&
    colorDistance(
      clusters[0].r,
      clusters[0].g,
      clusters[0].b,
      agreedCornerColor[0],
      agreedCornerColor[1],
      agreedCornerColor[2]
    ) <= 28
  ) {
    palette = [clusters[0]];
  } else if (allCornersFlatSolid) {
    palette = [
      {
        r: agreedCornerColor[0],
        g: agreedCornerColor[1],
        b: agreedCornerColor[2],
        count: 100,
      },
    ];
  } else if (clusters.length > 0) {
    palette = [clusters[0]];
  } else {
    palette = [
      {
        r: agreedCornerColor[0],
        g: agreedCornerColor[1],
        b: agreedCornerColor[2],
        count: 1,
      },
    ];
  }

  const detectedColor = rgbToHex(palette[0].r, palette[0].g, palette[0].b);

  return {
    isSolidOrGraphicBg,
    isAlreadyTransparent,
    isGradientBg,
    isCheckerboardBg,
    palette,
    detectedColor,
    corners,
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
 * - Fill Enclosed Holes (restores trapped interior crest/logo areas from originalUrl)
 * - Edge Shift (shrink/contract or expand alpha mask)
 * - Halo Cleanup (on sharp logos, ONLY gently decontaminates the 1px semi-transparent edge
 *   without ever eroding thin borders or touching interior pixels!)
 * - Edge Softness (boundary-only alpha feather)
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

  // On already-clean logo cutouts, skip unnecessary re-processing at default settings
  if (
    !shouldFillHoles &&
    cleanFeather === 0 &&
    shiftSteps === 0 &&
    (cleanPasses === 0 || (preserveSharpEdges && cleanPasses <= 1))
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
    fillEnclosedHolesInImageData(data, origData, width, height, 85);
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

  // 2) Smart Alpha Cleanup (ONLY on AI cutouts; sharp logos are already pixel-clean!)
  if (cleanPasses > 0 && !preserveSharpEdges) {
    const prev = new Uint8ClampedArray(totalPixels);
    const lowCut = 10 + cleanPasses * 6;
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

  // 3) Foreground Color Decontamination on semi-transparent outer edge pixels only
  const doDecontam = preserveSharpEdges ? cleanPasses >= 2 : cleanPasses > 0;
  if (doDecontam) {
    const decontamRadius = preserveSharpEdges
      ? Math.min(3, cleanPasses)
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
        ? 0.8
        : 0.55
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
 * When `settings.fillHoles` is enabled (default true), any enclosed interior hole
 * mistakenly deleted by ISNet is cleanly restored from the original image.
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
 * STRICT EXTERIOR-ONLY LOGO / SOLID-BG CUTOUT:
 *
 * Designed specifically so NOTHING inside a logo, football crest, shield,
 * emblem, badge, text, or sticker is EVER removed — ONLY the outer background!
 *
 * Protections:
 * 1. Tight perceptual distance tuned by the Tolerance slider (default 20 -> ~28 dist,
 *    never eats light silver, cream, pale gold, or pastel details!).
 * 2. Neutral-vs-Colored Chroma Barrier: if the outer background is white/black/gray,
 *    colored pixels (light blue, yellow, red, pink, green) act as an impassable wall!
 * 3. Strict 4-way border-connected BFS from the image edges ONLY (cannot jump
 *    diagonally across thin 1px outlines!).
 * 4. NO runaway local gradient flood-fill that could leak into open crests or letters.
 * 5. Anti-aliased unmixing strictly on the 1px outer seam touching the background,
 *    leaving 100% of the logo's interior RGB & alpha completely untouched!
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
  } else {
    palette = analysis.palette;
  }

  const detectedColor = rgbToHex(palette[0].r, palette[0].g, palette[0].b);

  // Tight, predictable perceptual threshold:
  // tolerance 5  -> ~10  (razor exact)
  // tolerance 20 -> ~28  (kills pure white/black + JPEG artifacts, NEVER eats light gray/silver/cream!)
  // tolerance 50 -> ~68  (strong shadows / gradients)
  // tolerance 100 -> ~135 (heavy color variation)
  const rawTol = Math.max(4, settings.tolerance * 1.32);
  const tolDist = isColorMode
    ? rawTol
    : Math.max(rawTol, Math.min(42, analysis.noiseStdDev * 1.65 + 10));

  const useGradBg = !isColorMode && analysis.isGradientBg;

  // Chroma barrier: when cutting a neutral background (white/black/gray),
  // refuse to flood into colored pixels unless user pushes Tolerance very high (> 65).
  const isNeutralPalette = palette.every((c) => colorChroma(c.r, c.g, c.b) <= 18);
  const enforceChromaWall = !isColorMode && isNeutralPalette && settings.tolerance <= 65;
  const maxAllowedChroma = enforceChromaWall
    ? Math.max(20, Math.min(55, 16 + settings.tolerance * 0.5))
    : 255;

  const matchesBackground = (idx: number): boolean => {
    const p = idx * 4;
    const origA = data[p + 3];
    if (origA < 20) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];

    if (enforceChromaWall && colorChroma(r, g, b) > maxAllowedChroma) {
      return false;
    }

    const { dist: pDist } = minPaletteDistance(r, g, b, palette);
    if (pDist <= tolDist) return true;

    if (useGradBg) {
      const x = idx % width;
      const y = (idx - x) / width;
      const u = width > 1 ? x / (width - 1) : 0;
      const v = height > 1 ? y / (height - 1) : 0;
      const [gr, gg, gb] = bilinearCornerColor(u, v, analysis.cornerColors);
      if (colorDistance(r, g, b, gr, gg, gb) <= tolDist) {
        return true;
      }
    }

    return false;
  };

  const bgMask = new Uint8Array(totalPixels); // 1 = exterior background ONLY
  const alphaMask = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    alphaMask[i] = data[i * 4 + 3];
  }

  if (settings.globalMatch) {
    // Only when user explicitly checks "Remove Inner Gaps"
    for (let i = 0; i < totalPixels; i++) {
      if (matchesBackground(i)) {
        bgMask[i] = 1;
        alphaMask[i] = 0;
      }
    }
  } else {
    // Strict 4-way border-connected BFS: ONLY removes background connected to outside edges!
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const tryPush = (idx: number) => {
      if (visited[idx]) return;
      if (matchesBackground(idx)) {
        visited[idx] = 1;
        bgMask[idx] = 1;
        alphaMask[idx] = 0;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < width; x++) {
      tryPush(x);
      tryPush((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      tryPush(y * width);
      tryPush(y * width + (width - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) tryPush(idx - 1);
      if (x < width - 1) tryPush(idx + 1);
      if (y > 0) tryPush(idx - width);
      if (y < height - 1) tryPush(idx + width);
    }

    // Peel sticking-out JPEG ringing / torn-paper teeth along the outer border
    // (runs strictly on pixels adjacent to exterior background with low bg distance
    // so solid outlines & colored borders stay 100% untouched!)
    const ringingLimit = Math.max(tolDist * 2.4, 68);
    const hardRingingDist = tolDist * 1.45;
    const toPeel: number[] = [];
    for (let pass = 0; pass < 3; pass++) {
      toPeel.length = 0;
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          if (bgMask[idx]) continue;

          // Only examine pixels touching the exterior background
          const n4 =
            bgMask[idx - 1] +
            bgMask[idx + 1] +
            bgMask[idx - width] +
            bgMask[idx + width];
          if (n4 === 0) continue;

          const p = idx * 4;
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          if (enforceChromaWall && colorChroma(r, g, b) > maxAllowedChroma + 10) {
            continue;
          }

          const { dist: d } = minPaletteDistance(r, g, b, palette);
          if (d > ringingLimit) continue;

          const n8 =
            n4 +
            bgMask[idx - width - 1] +
            bgMask[idx - width + 1] +
            bgMask[idx + width - 1] +
            bgMask[idx + width + 1];
          if (n8 >= 4 || d <= hardRingingDist) {
            toPeel.push(idx);
          }
        }
      }
      if (toPeel.length === 0) break;
      for (let k = 0; k < toPeel.length; k++) {
        const pIdx = toPeel[k];
        bgMask[pIdx] = 1;
        alphaMask[pIdx] = 0;
      }
    }

    // Seal broken crest borders & cropped shield tips (e.g. diagonal white stripes
    // leaking through a thin outline or touching the cropped bottom edge of the image).
    // Runs on the CLEAN peeled outer border strictly when Protect Inside is enabled!
    if (settings.fillHoles !== false) {
      protectInteriorBySilhouetteRays(bgMask, alphaMask, data, width, height);
    }
  }

  // Copy original RGB verbatim so interior pixels NEVER change by even 1 value!
  const outRgb = new Uint8ClampedArray(totalPixels * 3);
  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    outRgb[i * 3] = data[p];
    outRgb[i * 3 + 1] = data[p + 1];
    outRgb[i * 3 + 2] = data[p + 2];
  }

  // Clean anti-aliased edge unmixing STRICTLY on the 1px outer seam touching bgMask!
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      if (bgMask[idx]) continue;

      // Must directly touch an exterior background pixel (4-way neighbor)
      const touchesBg =
        bgMask[idx - 1] ||
        bgMask[idx + 1] ||
        bgMask[idx - width] ||
        bgMask[idx + width];
      if (!touchesBg) continue;

      const p = idx * 4;
      const origA = data[p + 3];
      if (origA === 0) continue;

      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];

      // Average color of the directly adjacent exterior background pixel(s)
      let bgR = 0;
      let bgG = 0;
      let bgB = 0;
      let bgCount = 0;
      const n4 = [idx - 1, idx + 1, idx - width, idx + width];
      for (let k = 0; k < 4; k++) {
        const nIdx = n4[k];
        if (bgMask[nIdx] && data[nIdx * 4 + 3] >= 20) {
          bgR += data[nIdx * 4];
          bgG += data[nIdx * 4 + 1];
          bgB += data[nIdx * 4 + 2];
          bgCount++;
        }
      }
      if (bgCount === 0) continue;
      bgR /= bgCount;
      bgG /= bgCount;
      bgB /= bgCount;

      const dToBg = colorDistance(r, g, b, bgR, bgG, bgB);
      // Only smooth pixels that are genuinely close to the background (thin anti-alias fringe)
      if (dToBg > tolDist * 2.2 + 32) continue;

      // Sample nearest solid non-edge foreground pixel (distance 1-2px) to avoid stealing deep interior colors
      let fgR = 0;
      let fgG = 0;
      let fgB = 0;
      let fgWeight = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        const rr = ny * width;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width || (dx === 0 && dy === 0)) continue;
          const nIdx = rr + nx;
          if (bgMask[nIdx] || data[nIdx * 4 + 3] < 240) continue;
          // Prefer pixels clearly farther from background than current pixel
          const nD = colorDistance(
            data[nIdx * 4],
            data[nIdx * 4 + 1],
            data[nIdx * 4 + 2],
            bgR,
            bgG,
            bgB
          );
          if (nD <= dToBg * 1.15) continue;
          const w = 1 / (dx * dx + dy * dy);
          fgR += data[nIdx * 4] * w;
          fgG += data[nIdx * 4 + 1] * w;
          fgB += data[nIdx * 4 + 2] * w;
          fgWeight += w;
        }
      }

      if (fgWeight <= 0) continue;
      fgR /= fgWeight;
      fgG /= fgWeight;
      fgB /= fgWeight;

      const vx = fgR - bgR;
      const vy = fgG - bgG;
      const vz = fgB - bgB;
      const lenSq = vx * vx + vy * vy + vz * vz;
      if (lenSq < 600) continue;

      const proj = ((r - bgR) * vx + (g - bgG) * vy + (b - bgB) * vz) / lenSq;
      // Only treat as anti-aliased fringe when clearly blended between bg and fg
      if (proj > 0 && proj < 0.92) {
        // Slightly tighter floor so faint pale JPEG edge pixels drop cleanly to 0
        const cleanAlpha = proj < 0.18 ? 0 : proj > 0.9 ? 1 : proj;
        const nextA = Math.min(origA, Math.round(origA * cleanAlpha));
        alphaMask[idx] = nextA;
        if (nextA > 0 && nextA < 245) {
          // Pull semi-transparent outer edge RGB strongly to solid foreground color (zero white halo!)
          const blend = Math.max(0.55, 1 - cleanAlpha * 0.45);
          outRgb[idx * 3] = Math.round(r * (1 - blend) + fgR * blend);
          outRgb[idx * 3 + 1] = Math.round(g * (1 - blend) + fgG * blend);
          outRgb[idx * 3 + 2] = Math.round(b * (1 - blend) + fgB * blend);
        }
      }
    }
  }

  // Only remove tiny isolated JPEG dust dots (<= 10px)
  removeTinySpeckles(alphaMask, width, height, 10);

  // Contour-preserving straight-edge anti-aliasing (eliminates jagged stair-steps / torn paper!)
  // Touches ONLY outer contour pixels next to transparency — interior pixels stay 100% untouched.
  const srcAlpha = new Uint8ClampedArray(alphaMask);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const a = srcAlpha[idx];
      const touchesTransparent =
        srcAlpha[idx - 1] < 24 ||
        srcAlpha[idx + 1] < 24 ||
        srcAlpha[idx - width] < 24 ||
        srcAlpha[idx + width] < 24;
      if (!touchesTransparent) continue;
      if (a === 0 && !bgMask[idx]) continue;

      const avg =
        (srcAlpha[idx] * 4 +
          srcAlpha[idx - 1] * 2 +
          srcAlpha[idx + 1] * 2 +
          srcAlpha[idx - width] * 2 +
          srcAlpha[idx + width] * 2 +
          srcAlpha[idx - width - 1] +
          srcAlpha[idx - width + 1] +
          srcAlpha[idx + width - 1] +
          srcAlpha[idx + width + 1]) /
        16;

      // Crisp S-curve keeps lines vector-sharp while removing stair-step notches
      if (a > 0) {
        const n = avg / 255;
        const crisp =
          n < 0.5
            ? Math.pow(n * 2, 1.45) * 0.5
            : 1 - Math.pow((1 - n) * 2, 1.45) * 0.5;
        const nextA = Math.round(crisp * 255);
        alphaMask[idx] = nextA < 36 ? 0 : nextA > 235 ? 255 : nextA;
      }
    }
  }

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
 * - 'smart' (default): Detects solid/checkerboard/gradient backgrounds (including
 *   tightly-cropped football logos whose crests touch all 4 edges!).
 *     • Solid / graphic / logo BG -> Strict exterior-only flood-fill. Nothing inside
 *       the logo is EVER deleted!
 *     • Complex natural photo -> Real on-device ISNet AI + enclosed-hole protection.
 * - 'ai': Forces ISNet AI segmentation (with enclosed-hole protection).
 * - 'auto': Forces strict exterior-only Logo cutout.
 * - 'color': Cuts a user-picked color.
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

  // Already a transparent cutout? Keep it intact!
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

  // Complex photo background -> AI + enclosed-hole protection
  if (settings.mode === 'smart' && !analysis.isSolidOrGraphicBg) {
    onProgress?.({ label: 'Complex scene detected, starting AI...', percent: 12 });
    return removeBackgroundWithAI(sourceUrl, settings, onProgress);
  }

  // Solid / checkerboard / gradient / logo / color-key path (STRICT exterior only!)
  onProgress?.({ label: 'Cutting outer background only...', percent: 55 });
  const isColorMode = settings.mode === 'color';
  const { rawCutoutUrl, detectedColor } = runPrecisionExteriorCutout(
    imageData,
    width,
    height,
    analysis,
    settings,
    isColorMode
  );

  onProgress?.({ label: 'Finalizing edges...', percent: 88 });
  const polishedUrl = await applyCutoutEdgePolish(
    rawCutoutUrl,
    settings.feather,
    settings.edgeCleanup,
    settings.edgeShift || 0,
    {
      originalUrl: sourceUrl,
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
