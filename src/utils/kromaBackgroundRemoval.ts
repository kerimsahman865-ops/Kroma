import { BackgroundRemovalSettings } from '../types/kroma';

export const DEFAULT_BG_REMOVAL_SETTINGS: BackgroundRemovalSettings = {
  mode: 'ai',
  aiQuality: 'hd',
  targetColor: '#ffffff',
  tolerance: 32,
  feather: 0,
  edgeCleanup: 2,
  edgeShift: 0,
  globalMatch: false,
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
}

const IMGLY_PUBLIC_PATH =
  'https://staticimgly.com/@imgly/background-removal-data/1.7.0/dist/';

interface RgbCluster {
  r: number;
  g: number;
  b: number;
  count: number;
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
 * Refines an already-segmented transparent PNG cutout:
 * - Edge Shift (shrink/contract or expand alpha mask)
 * - Halo Cleanup (kills stray haze + foreground RGB color decontamination to remove color halos!)
 * - Edge Softness (smooth boundary-only alpha feather)
 */
export async function applyCutoutEdgePolish(
  cutoutDataUrl: string,
  feather = 0,
  edgeCleanup = 2,
  edgeShift = 0
): Promise<string> {
  const cleanFeather = Math.max(0, Math.min(40, feather));
  const cleanPasses = Math.max(0, Math.min(3, Math.round(edgeCleanup)));
  const shiftSteps = Math.max(-5, Math.min(5, Math.round(edgeShift)));
  if (cleanFeather === 0 && cleanPasses === 0 && shiftSteps === 0) {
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
          const n1 = prev[idx - 1];
          const n2 = prev[idx + 1];
          const n3 = prev[idx - width];
          const n4 = prev[idx + width];
          if (isShrink) {
            const minN = Math.min(a, n1, n2, n3, n4);
            // Smooth 70/30 erosion so curves stay anti-aliased
            alpha[idx] = Math.round(a * 0.3 + minN * 0.7);
          } else {
            const maxN = Math.max(a, n1, n2, n3, n4);
            alpha[idx] = Math.round(a * 0.3 + maxN * 0.7);
          }
        }
      }
    }
  }

  // 2) Smart Alpha Cleanup: tighten semi-transparent fringe & strip faint haze
  if (cleanPasses > 0) {
    const prev = new Uint8ClampedArray(totalPixels);
    const lowCut = 12 + cleanPasses * 6; // 18, 24, 30
    const highCut = 250 - cleanPasses * 3;
    for (let pass = 0; pass < cleanPasses; pass++) {
      prev.set(alpha);
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          const a = prev[idx];
          if (a === 0 || a === 255) continue;
          // Gentle S-curve contrast boost keeps hair wisps while dropping gray haze
          const n = a / 255;
          const contrasted = n < 0.5
            ? Math.pow(n * 2, 1.18) * 0.5
            : 1 - Math.pow((1 - n) * 2, 1.18) * 0.5;
          const minN = Math.min(
            prev[idx - width],
            prev[idx + width],
            prev[idx - 1],
            prev[idx + 1]
          );
          const nextA = minN < 80
            ? Math.round(contrasted * 255 * 0.78 + minN * 0.22)
            : Math.round(contrasted * 255);
          alpha[idx] = nextA < lowCut ? 0 : nextA > highCut ? 255 : nextA;
        }
      }
    }
  }

  // 3) True Foreground Color Decontamination:
  // Replace background-tinted RGB on semi-transparent edge pixels using nearby solid foreground pixels!
  if (cleanPasses > 0) {
    const decontamRadius = cleanPasses >= 3 ? 5 : cleanPasses === 2 ? 4 : 3;
    const origRgb = new Uint8ClampedArray(totalPixels * 3);
    for (let i = 0; i < totalPixels; i++) {
      origRgb[i * 3] = data[i * 4];
      origRgb[i * 3 + 1] = data[i * 4 + 1];
      origRgb[i * 3 + 2] = data[i * 4 + 2];
    }
    const strength = cleanPasses >= 3 ? 0.92 : cleanPasses === 2 ? 0.75 : 0.55;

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

  onProgress?.({ label: 'Removing edge halos...', percent: 98 });
  const rawCutoutUrl = await blobToDataUrl(resultBlob);
  const polishedUrl = await applyCutoutEdgePolish(
    rawCutoutUrl,
    settings.feather,
    settings.edgeCleanup,
    settings.edgeShift || 0
  );

  onProgress?.({ label: 'Done', percent: 100 });

  return {
    dataUrl: polishedUrl,
    rawCutoutUrl,
    detectedColor: settings.targetColor || '#000000',
    width,
    height,
  };
}

function sampleBorderPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RgbCluster[] {
  const clusters: RgbCluster[] = [];
  const stepX = Math.max(1, Math.floor(width / 64));
  const stepY = Math.max(1, Math.floor(height / 64));
  const bandX = Math.max(2, Math.floor(width * 0.025));
  const bandY = Math.max(2, Math.floor(height * 0.025));

  const addSample = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 128) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    let bestIdx = -1;
    let bestDist = 34;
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
    } else if (clusters.length < 18) {
      clusters.push({ r, g, b, count: 1 });
    }
  };

  for (let y = 0; y < bandY; y += Math.max(1, Math.floor(bandY / 3))) {
    for (let x = 0; x < width; x += stepX) {
      addSample(x, y);
      addSample(x, height - 1 - y);
    }
  }
  for (let x = 0; x < bandX; x += Math.max(1, Math.floor(bandX / 3))) {
    for (let y = bandY; y < height - bandY; y += stepY) {
      addSample(x, y);
      addSample(width - 1 - x, y);
    }
  }

  clusters.sort((a, b) => b.count - a.count);
  const totalSamples = clusters.reduce((sum, c) => sum + c.count, 0) || 1;
  const significant = clusters.filter(
    (c, i) => i === 0 || c.count / totalSamples >= 0.06
  );
  return significant.slice(0, 6);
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
 * Fast offline background removal — dispatches to real AI segmentation in 'ai' mode,
 * or instant edge-flood-fill / color-key for logos, stickers, and green screens.
 */
export async function removeImageBackground(
  sourceUrl: string,
  settings: BackgroundRemovalSettings,
  maxDimension = 1600,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<RemoveBackgroundResult> {
  if (settings.mode === 'ai') {
    return removeBackgroundWithAI(sourceUrl, settings, onProgress);
  }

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

  ctx.drawImage(img, 0, 0, width, height);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, width, height);
  } catch {
    throw new Error(
      'Cannot edit this image due to browser security. Import it from your device.'
    );
  }

  const data = imageData.data;
  const totalPixels = width * height;

  let palette: RgbCluster[];
  if (settings.mode === 'color') {
    const [r, g, b] = hexToRgb(settings.targetColor);
    palette = [{ r, g, b, count: 1 }];
  } else {
    const sampled = sampleBorderPalette(data, width, height);
    if (sampled.length === 0) {
      const [r, g, b] = hexToRgb(settings.targetColor);
      palette = [{ r, g, b, count: 1 }];
    } else {
      palette = sampled;
    }
  }

  const detectedColor = rgbToHex(palette[0].r, palette[0].g, palette[0].b);
  const tolDist = Math.max(4, settings.tolerance * 2.2);
  const featherDist = Math.max(0, settings.feather * 2.2);
  const softLimit = tolDist + featherDist;
  const expandLimit = tolDist + featherDist * 0.4;

  const alphaMask = new Uint8ClampedArray(totalPixels);
  for (let i = 0; i < totalPixels; i++) {
    alphaMask[i] = data[i * 4 + 3];
  }

  if (settings.globalMatch) {
    for (let i = 0; i < totalPixels; i++) {
      const p = i * 4;
      const origA = data[p + 3];
      if (origA === 0) continue;
      const { dist } = minPaletteDistance(
        data[p],
        data[p + 1],
        data[p + 2],
        palette
      );
      if (dist <= tolDist) {
        alphaMask[i] = 0;
      } else if (dist < softLimit && featherDist > 0) {
        const ratio = (dist - tolDist) / featherDist;
        const smooth = ratio * ratio * (3 - 2 * ratio);
        alphaMask[i] = Math.min(origA, Math.round(origA * smooth));
      }
    }
  } else {
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;

    const trySeed = (idx: number) => {
      if (visited[idx]) return;
      const p = idx * 4;
      const origA = data[p + 3];
      if (origA === 0) {
        visited[idx] = 1;
        alphaMask[idx] = 0;
        queue[tail++] = idx;
        return;
      }
      const { dist } = minPaletteDistance(
        data[p],
        data[p + 1],
        data[p + 2],
        palette
      );
      if (dist <= softLimit) {
        visited[idx] = 1;
        if (dist <= tolDist) {
          alphaMask[idx] = 0;
        } else if (featherDist > 0) {
          const ratio = (dist - tolDist) / featherDist;
          const smooth = ratio * ratio * (3 - 2 * ratio);
          alphaMask[idx] = Math.min(origA, Math.round(origA * smooth));
        }
        if (dist <= expandLimit) {
          queue[tail++] = idx;
        }
      }
    };

    for (let x = 0; x < width; x++) {
      trySeed(x);
      trySeed((height - 1) * width + x);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeed(y * width);
      trySeed(y * width + (width - 1));
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;

      if (x > 0) trySeed(idx - 1);
      if (x < width - 1) trySeed(idx + 1);
      if (y > 0) trySeed(idx - width);
      if (y < height - 1) trySeed(idx + width);
    }
  }

  const cleanupPasses = Math.max(0, Math.min(3, Math.round(settings.edgeCleanup)));
  if (cleanupPasses > 0) {
    const tempAlpha = new Uint8ClampedArray(alphaMask);
    for (let pass = 0; pass < cleanupPasses; pass++) {
      tempAlpha.set(alphaMask);
      for (let y = 1; y < height - 1; y++) {
        const row = y * width;
        for (let x = 1; x < width - 1; x++) {
          const idx = row + x;
          const a = tempAlpha[idx];
          if (a === 0) continue;
          const minN = Math.min(
            tempAlpha[idx - width],
            tempAlpha[idx + width],
            tempAlpha[idx - 1],
            tempAlpha[idx + 1]
          );
          if (minN < 180) {
            const blended = Math.round(a * 0.62 + minN * 0.38);
            alphaMask[idx] = blended < 24 ? 0 : blended;
          }
        }
      }
    }
  }

  for (let i = 0; i < totalPixels; i++) {
    const p = i * 4;
    const newA = alphaMask[i];
    data[p + 3] = newA;

    if (newA > 0 && newA < 235) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const { cluster } = minPaletteDistance(r, g, b, palette);
      const aNorm = Math.max(0.28, newA / 255);
      data[p] = Math.max(0, Math.min(255, Math.round((r - cluster.r * (1 - aNorm)) / aNorm)));
      data[p + 1] = Math.max(0, Math.min(255, Math.round((g - cluster.g * (1 - aNorm)) / aNorm)));
      data[p + 2] = Math.max(0, Math.min(255, Math.round((b - cluster.b * (1 - aNorm)) / aNorm)));
    }
  }

  ctx.putImageData(imageData, 0, 0);

  return {
    dataUrl: canvas.toDataURL('image/png'),
    detectedColor,
    width,
    height,
  };
}
