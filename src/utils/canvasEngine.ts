import {
  BlendMode,
  BrushPresetId,
  ChannelFilter,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_LAYER_EFFECTS,
  Layer,
  LayerAdjustments,
  PsDocument,
  SelectionRegion,
  SerializedLayer,
} from '../types/photoshop';

export function createOffscreenCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c;
}

export function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const dst = createOffscreenCanvas(src.width, src.height);
  const ctx = dst.getContext('2d');
  if (ctx) {
    ctx.drawImage(src, 0, 0);
  }
  return dst;
}

export function generateLayerThumbnail(layer: Layer): string {
  const thumb = createOffscreenCanvas(44, 34);
  const ctx = thumb.getContext('2d');
  if (!ctx) return '';

  if (layer.kind === 'raster' && layer.canvas) {
    const ratio = Math.min(44 / layer.canvas.width, 34 / layer.canvas.height);
    const w = layer.canvas.width * ratio;
    const h = layer.canvas.height * ratio;
    ctx.drawImage(layer.canvas, (44 - w) / 2, (34 - h) / 2, w, h);
  } else if (layer.kind === 'text' && layer.textData) {
    ctx.fillStyle = '#2d2d2d';
    ctx.fillRect(0, 0, 44, 34);
    ctx.fillStyle = '#f0f0f0';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('T', 22, 18);
  } else if (layer.kind === 'shape' && layer.shapeData) {
    ctx.fillStyle = '#2d2d2d';
    ctx.fillRect(0, 0, 44, 34);
    ctx.fillStyle = layer.shapeData.fillColor;
    ctx.strokeStyle = layer.shapeData.strokeColor;
    ctx.lineWidth = 2;
    if (layer.shapeData.shapeType === 'circle') {
      ctx.beginPath();
      ctx.arc(22, 17, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (layer.shapeData.shapeType === 'line') {
      ctx.beginPath();
      ctx.moveTo(8, 26);
      ctx.lineTo(36, 8);
      ctx.stroke();
    } else if (layer.shapeData.shapeType === 'star') {
      drawStarPath(ctx, 22, 17, 5, 11, 5);
      ctx.fill();
    } else {
      ctx.fillRect(10, 8, 24, 18);
    }
  }
  return thumb.toDataURL('image/png');
}

export function generateMaskThumbnail(maskCanvas?: HTMLCanvasElement): string | undefined {
  if (!maskCanvas) return undefined;
  const thumb = createOffscreenCanvas(38, 30);
  const ctx = thumb.getContext('2d');
  if (!ctx) return undefined;
  ctx.drawImage(maskCanvas, 0, 0, 38, 30);
  return thumb.toDataURL('image/png');
}

export function serializeLayers(layers: Layer[]): SerializedLayer[] {
  return layers.map((layer) => ({
    id: layer.id,
    name: layer.name,
    kind: layer.kind,
    visible: layer.visible,
    locked: layer.locked,
    opacity: layer.opacity,
    fillOpacity: layer.fillOpacity,
    blendMode: layer.blendMode,
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height: layer.height,
    rotation: layer.rotation,
    adjustments: { ...layer.adjustments },
    effects: JSON.parse(JSON.stringify(layer.effects || DEFAULT_LAYER_EFFECTS)),
    imageDataUrl: layer.kind === 'raster' && layer.canvas ? layer.canvas.toDataURL('image/png') : undefined,
    maskDataUrl: layer.maskCanvas ? layer.maskCanvas.toDataURL('image/png') : undefined,
    maskEnabled: layer.maskEnabled,
    textData: layer.textData ? { ...layer.textData } : undefined,
    shapeData: layer.shapeData ? { ...layer.shapeData } : undefined,
  }));
}

export async function deserializeLayers(snapshot: SerializedLayer[]): Promise<Layer[]> {
  return Promise.all(
    snapshot.map(async (item) => {
      let canvas: HTMLCanvasElement | undefined;
      if (item.kind === 'raster') {
        canvas = createOffscreenCanvas(item.width, item.height);
        if (item.imageDataUrl) {
          const img = await loadHtmlImage(item.imageDataUrl);
          canvas.getContext('2d')?.drawImage(img, 0, 0);
        }
      }
      let maskCanvas: HTMLCanvasElement | undefined;
      if (item.maskDataUrl) {
        maskCanvas = createOffscreenCanvas(item.width, item.height);
        const mimg = await loadHtmlImage(item.maskDataUrl);
        maskCanvas.getContext('2d')?.drawImage(mimg, 0, 0);
      }

      const layer: Layer = {
        id: item.id,
        name: item.name,
        kind: item.kind,
        visible: item.visible,
        locked: item.locked,
        opacity: item.opacity ?? 100,
        fillOpacity: item.fillOpacity ?? 100,
        blendMode: item.blendMode,
        x: item.x,
        y: item.y,
        width: item.width,
        height: item.height,
        rotation: item.rotation ?? 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS, ...item.adjustments },
        effects: item.effects
          ? JSON.parse(JSON.stringify(item.effects))
          : JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        canvas,
        maskCanvas,
        maskEnabled: item.maskEnabled ?? true,
        textData: item.textData ? { ...item.textData } : undefined,
        shapeData: item.shapeData ? { ...item.shapeData } : undefined,
      };
      layer.thumbnailUrl = generateLayerThumbnail(layer);
      layer.maskThumbnailUrl = generateMaskThumbnail(layer.maskCanvas);
      return layer;
    })
  );
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function mapBlendMode(mode: BlendMode): GlobalCompositeOperation {
  switch (mode) {
    case 'multiply':
      return 'multiply';
    case 'screen':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'darken':
      return 'darken';
    case 'lighten':
      return 'lighten';
    case 'soft-light':
      return 'soft-light';
    case 'color-dodge':
      return 'color-dodge';
    case 'difference':
      return 'difference';
    default:
      return 'source-over';
  }
}

export function buildFilterString(adj: LayerAdjustments): string {
  const b = 100 + adj.brightness + adj.exposure * 0.6;
  const c = 100 + adj.contrast;
  const s = 100 + adj.saturation;
  const parts: string[] = [];
  if (Math.abs(b - 100) > 0.1) parts.push(`brightness(${Math.max(5, b)}%)`);
  if (Math.abs(c - 100) > 0.1) parts.push(`contrast(${Math.max(5, c)}%)`);
  if (Math.abs(s - 100) > 0.1) parts.push(`saturate(${Math.max(0, s)}%)`);
  if (Math.abs(adj.hue) > 0.1) parts.push(`hue-rotate(${adj.hue}deg)`);
  if (adj.blur > 0.1) parts.push(`blur(${adj.blur}px)`);
  if (adj.temperature > 0) parts.push(`sepia(${Math.min(45, adj.temperature * 0.45)}%)`);
  return parts.length > 0 ? parts.join(' ') : 'none';
}

export function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}

export function renderLayerToContext(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  applyBlendAndOpacity = true
) {
  // Render into isolated buffer if mask or effects or rotation are needed cleanly
  const hasMask = Boolean(layer.maskCanvas && layer.maskEnabled !== false);
  const effects = layer.effects || DEFAULT_LAYER_EFFECTS;

  ctx.save();
  if (applyBlendAndOpacity) {
    const combinedAlpha = Math.max(0, Math.min(1, (layer.opacity / 100) * ((layer.fillOpacity ?? 100) / 100)));
    ctx.globalAlpha = combinedAlpha;
    ctx.globalCompositeOperation = mapBlendMode(layer.blendMode);
  }

  // Rotation around layer center
  if (layer.rotation && Math.abs(layer.rotation) > 0.01) {
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  // Layer Effects: Drop Shadow / Outer Glow
  if (effects.dropShadow.enabled) {
    ctx.shadowColor = hexToRgba(effects.dropShadow.color, effects.dropShadow.opacity / 100);
    ctx.shadowBlur = effects.dropShadow.blur;
    ctx.shadowOffsetX = effects.dropShadow.offsetX;
    ctx.shadowOffsetY = effects.dropShadow.offsetY;
  } else if (effects.outerGlow.enabled) {
    ctx.shadowColor = hexToRgba(effects.outerGlow.color, effects.outerGlow.opacity / 100);
    ctx.shadowBlur = effects.outerGlow.blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  ctx.filter = buildFilterString(layer.adjustments);

  const drawContent = (targetCtx: CanvasRenderingContext2D) => {
    if (layer.kind === 'raster' && layer.canvas) {
      targetCtx.drawImage(layer.canvas, layer.x, layer.y, layer.width, layer.height);
    } else if (layer.kind === 'text' && layer.textData) {
      const td = layer.textData;
      targetCtx.font = `${td.fontWeight} ${td.fontSize}px "${td.fontFamily}", sans-serif`;
      targetCtx.fillStyle = td.color;
      targetCtx.textBaseline = 'top';
      targetCtx.textAlign = td.align;
      const lines = td.text.split('\n');
      const anchorX =
        td.align === 'center'
          ? layer.x + layer.width / 2
          : td.align === 'right'
          ? layer.x + layer.width
          : layer.x;
      lines.forEach((line, idx) => {
        targetCtx.fillText(line, anchorX, layer.y + idx * td.fontSize * 1.25);
        if (effects.stroke.enabled && effects.stroke.width > 0) {
          targetCtx.lineWidth = effects.stroke.width;
          targetCtx.strokeStyle = effects.stroke.color;
          targetCtx.strokeText(line, anchorX, layer.y + idx * td.fontSize * 1.25);
        }
      });
    } else if (layer.kind === 'shape' && layer.shapeData) {
      const sd = layer.shapeData;
      targetCtx.fillStyle = sd.fillColor;
      targetCtx.strokeStyle = effects.stroke.enabled ? effects.stroke.color : sd.strokeColor;
      targetCtx.lineWidth = effects.stroke.enabled ? effects.stroke.width : sd.strokeWidth;
      if (sd.shapeType === 'rect') {
        targetCtx.fillRect(layer.x, layer.y, layer.width, layer.height);
        if (targetCtx.lineWidth > 0) targetCtx.strokeRect(layer.x, layer.y, layer.width, layer.height);
      } else if (sd.shapeType === 'circle') {
        targetCtx.beginPath();
        targetCtx.ellipse(
          layer.x + layer.width / 2,
          layer.y + layer.height / 2,
          Math.max(1, Math.abs(layer.width / 2)),
          Math.max(1, Math.abs(layer.height / 2)),
          0,
          0,
          Math.PI * 2
        );
        targetCtx.fill();
        if (targetCtx.lineWidth > 0) targetCtx.stroke();
      } else if (sd.shapeType === 'star') {
        const cx = layer.x + layer.width / 2;
        const cy = layer.y + layer.height / 2;
        const outerR = Math.min(Math.abs(layer.width), Math.abs(layer.height)) / 2;
        drawStarPath(targetCtx, cx, cy, 5, outerR, outerR * 0.45);
        targetCtx.fill();
        if (targetCtx.lineWidth > 0) targetCtx.stroke();
      } else if (sd.shapeType === 'line') {
        targetCtx.beginPath();
        targetCtx.moveTo(layer.x, layer.y);
        targetCtx.lineTo(layer.x + layer.width, layer.y + layer.height);
        targetCtx.stroke();
      }
    }
  };

  if (hasMask && layer.maskCanvas) {
    // Composite layer through luminance mask
    const buf = createOffscreenCanvas(ctx.canvas.width, ctx.canvas.height);
    const bctx = buf.getContext('2d');
    if (bctx) {
      bctx.filter = ctx.filter;
      drawContent(bctx);
      bctx.filter = 'none';
      // Convert grayscale mask into alpha channel via ImageData
      const mCanvas = createOffscreenCanvas(ctx.canvas.width, ctx.canvas.height);
      const mctx = mCanvas.getContext('2d');
      if (mctx) {
        mctx.drawImage(layer.maskCanvas, layer.x, layer.y, layer.width, layer.height);
        const maskImg = mctx.getImageData(0, 0, buf.width, buf.height);
        const bufImg = bctx.getImageData(0, 0, buf.width, buf.height);
        const md = maskImg.data;
        const bd = bufImg.data;
        for (let i = 0; i < bd.length; i += 4) {
          const lum = (0.299 * md[i] + 0.587 * md[i + 1] + 0.114 * md[i + 2]) / 255;
          bd[i + 3] = Math.round(bd[i + 3] * lum);
        }
        bctx.putImageData(bufImg, 0, 0);
      }
      ctx.filter = 'none';
      ctx.drawImage(buf, 0, 0);
    }
  } else {
    drawContent(ctx);
  }

  // Cool temperature tint & vignette per-layer overlay
  if (layer.adjustments.temperature < -1) {
    ctx.shadowColor = 'transparent';
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = Math.min(0.35, Math.abs(layer.adjustments.temperature) / 250);
    ctx.fillStyle = '#31A8FF';
    ctx.fillRect(layer.x, layer.y, layer.width, layer.height);
  }
  if (layer.adjustments.vignette > 0) {
    ctx.shadowColor = 'transparent';
    ctx.filter = 'none';
    ctx.globalCompositeOperation = 'multiply';
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    const r = Math.hypot(layer.width, layer.height) * 0.55;
    const grad = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.88, layer.adjustments.vignette / 100)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(layer.x, layer.y, layer.width, layer.height);
  }
  ctx.restore();
}

export function compositeDocument(doc: PsDocument, targetCanvas: HTMLCanvasElement) {
  if (targetCanvas.width !== doc.width || targetCanvas.height !== doc.height) {
    targetCanvas.width = doc.width;
    targetCanvas.height = doc.height;
  }
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, doc.width, doc.height);

  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const layer = doc.layers[i];
    if (!layer.visible) continue;
    renderLayerToContext(ctx, layer, true);
  }

  if (doc.channelFilter !== 'RGB') {
    const imgData = ctx.getImageData(0, 0, doc.width, doc.height);
    const d = imgData.data;
    const ch: ChannelFilter = doc.channelFilter;
    for (let i = 0; i < d.length; i += 4) {
      const val = ch === 'R' ? d[i] : ch === 'G' ? d[i + 1] : d[i + 2];
      d[i] = ch === 'R' ? val : val * 0.85;
      d[i + 1] = ch === 'G' ? val : val * 0.85;
      d[i + 2] = ch === 'B' ? val : val * 0.85;
    }
    ctx.putImageData(imgData, 0, 0);
  }
}

export function bakeLayerToRaster(layer: Layer, docWidth: number, docHeight: number): Layer {
  const c = createOffscreenCanvas(docWidth, docHeight);
  const ctx = c.getContext('2d');
  if (ctx) {
    renderLayerToContext(ctx, layer, false);
  }
  const baked: Layer = {
    id: layer.id,
    name: layer.name,
    kind: 'raster',
    visible: layer.visible,
    locked: layer.locked,
    opacity: layer.opacity,
    fillOpacity: layer.fillOpacity,
    blendMode: layer.blendMode,
    x: 0,
    y: 0,
    width: docWidth,
    height: docHeight,
    rotation: 0,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
    canvas: c,
  };
  baked.thumbnailUrl = generateLayerThumbnail(baked);
  return baked;
}

export function applySelectionClip(ctx: CanvasRenderingContext2D, selection: SelectionRegion | null, offsetX = 0, offsetY = 0) {
  if (!selection) return;
  ctx.beginPath();
  if (selection.type === 'rect') {
    ctx.rect(selection.x - offsetX, selection.y - offsetY, selection.width, selection.height);
  } else if (selection.type === 'ellipse') {
    ctx.ellipse(
      selection.x - offsetX + selection.width / 2,
      selection.y - offsetY + selection.height / 2,
      Math.max(1, selection.width / 2),
      Math.max(1, selection.height / 2),
      0,
      0,
      Math.PI * 2
    );
  } else if (selection.type === 'lasso' && selection.points && selection.points.length > 2) {
    ctx.moveTo(selection.points[0].x - offsetX, selection.points[0].y - offsetY);
    for (let i = 1; i < selection.points.length; i++) {
      ctx.lineTo(selection.points[i].x - offsetX, selection.points[i].y - offsetY);
    }
    ctx.closePath();
  } else {
    ctx.rect(selection.x - offsetX, selection.y - offsetY, selection.width, selection.height);
  }
  ctx.clip();
}

export function paintBrushSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  options: {
    color: string;
    size: number;
    hardness: number;
    opacity: number;
    preset: BrushPresetId;
    eraser?: boolean;
    pencil?: boolean;
  }
) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1, options.size * (options.preset === 'chalk' ? 0.25 : 0.15));
  const steps = Math.max(1, Math.ceil(dist / step));

  ctx.save();
  ctx.globalCompositeOperation = options.eraser ? 'destination-out' : 'source-over';

  const r = Math.max(1, options.size / 2);
  const effectiveOpacity =
    options.preset === 'airbrush' ? (options.opacity / 100) * 0.25 : options.opacity / 100;

  if (options.pencil) {
    ctx.strokeStyle = options.color;
    ctx.lineWidth = Math.max(1, options.size);
    ctx.lineCap = 'square';
    ctx.globalAlpha = effectiveOpacity;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
    return;
  }

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;

    if (options.preset === 'chalk') {
      ctx.fillStyle = options.color;
      ctx.globalAlpha = effectiveOpacity * 0.45;
      for (let k = 0; k < 12; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * r;
        ctx.fillRect(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad, 2, 2);
      }
      continue;
    }

    const hardnessRatio =
      options.preset === 'ink' || options.preset === 'hard-round'
        ? 0.92
        : options.preset === 'airbrush'
        ? 0.05
        : Math.max(0.05, Math.min(0.95, options.hardness / 100));

    const grad = ctx.createRadialGradient(cx, cy, r * hardnessRatio, cx, cy, r);
    const col = options.eraser ? 'rgba(0,0,0,1)' : hexToRgba(options.color, 1);
    const colTransparent = options.eraser ? 'rgba(0,0,0,0)' : hexToRgba(options.color, 0);
    grad.addColorStop(0, col);
    grad.addColorStop(1, colTransparent);

    ctx.globalAlpha = effectiveOpacity;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function applyPaintBucketFill(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 32
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const baseIdx = (sy * w + sx) * 4;
  const tr = d[baseIdx],
    tg = d[baseIdx + 1],
    tb = d[baseIdx + 2],
    ta = d[baseIdx + 3];

  const { r: fr, g: fg, b: fb } = hexToRgb(fillHex);
  if (Math.abs(tr - fr) < 3 && Math.abs(tg - fg) < 3 && Math.abs(tb - fb) < 3 && ta > 250) {
    return;
  }

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0,
    tail = 0;
  queue[tail++] = sy * w + sx;
  visited[sy * w + sx] = 1;

  while (head < tail) {
    const curr = queue[head++];
    const ci = curr * 4;
    d[ci] = fr;
    d[ci + 1] = fg;
    d[ci + 2] = fb;
    d[ci + 3] = 255;

    const cx = curr % w;
    const cy = Math.floor(curr / w);
    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < w - 1 ? curr + 1 : -1,
      cy > 0 ? curr - w : -1,
      cy < h - 1 ? curr + w : -1,
    ];

    for (const nb of neighbors) {
      if (nb < 0 || visited[nb]) continue;
      const ni = nb * 4;
      const diff =
        Math.abs(d[ni] - tr) +
        Math.abs(d[ni + 1] - tg) +
        Math.abs(d[ni + 2] - tb) +
        Math.abs(d[ni + 3] - ta);
      if (diff <= tolerance * 3) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;
  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), v: Math.round(v * 100) };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  h = ((h % 360) + 360) % 360 / 360;
  s = Math.max(0, Math.min(100, s)) / 100;
  v = Math.max(0, Math.min(100, v)) / 100;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  let r = 0,
    g = 0,
    b = 0;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

export function applyHealingDab(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const r = Math.max(3, Math.round(radius));
  const x0 = Math.max(0, Math.round(cx - r - 4));
  const y0 = Math.max(0, Math.round(cy - r - 4));
  const x1 = Math.min(w, Math.round(cx + r + 4));
  const y1 = Math.min(h, Math.round(cy + r + 4));
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 2 || bh <= 2) return;

  const img = ctx.getImageData(x0, y0, bw, bh);
  const d = img.data;

  let sumR = 0, sumG = 0, sumB = 0, count = 0;
  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const dist = Math.hypot(x0 + px - cx, y0 + py - cy);
      if (dist >= r * 0.85 && dist <= r + 3) {
        const idx = (py * bw + px) * 4;
        if (d[idx + 3] > 20) {
          sumR += d[idx];
          sumG += d[idx + 1];
          sumB += d[idx + 2];
          count++;
        }
      }
    }
  }
  if (count === 0) return;
  const avgR = sumR / count;
  const avgG = sumG / count;
  const avgB = sumB / count;

  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const dist = Math.hypot(x0 + px - cx, y0 + py - cy);
      if (dist < r) {
        const blend = Math.pow(1 - dist / r, 1.3) * 0.72;
        const idx = (py * bw + px) * 4;
        const grain = (Math.random() - 0.5) * 6;
        d[idx] = Math.max(0, Math.min(255, d[idx] * (1 - blend) + (avgR + grain) * blend));
        d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] * (1 - blend) + (avgG + grain) * blend));
        d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] * (1 - blend) + (avgB + grain) * blend));
      }
    }
  }
  ctx.putImageData(img, x0, y0);
}

export function applyCloneDab(
  ctx: CanvasRenderingContext2D,
  dstX: number,
  dstY: number,
  srcX: number,
  srcY: number,
  radius: number,
  opacity: number
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const r = Math.max(2, Math.round(radius));
  const sx = Math.round(srcX - r);
  const sy = Math.round(srcY - r);
  const dx = Math.round(dstX - r);
  const dy = Math.round(dstY - r);
  const size = r * 2;
  if (sx < 0 || sy < 0 || sx + size > w || sy + size > h) return;

  const stamp = createOffscreenCanvas(size, size);
  const sctx = stamp.getContext('2d');
  if (!sctx) return;

  sctx.drawImage(ctx.canvas, sx, sy, size, size, 0, 0, size, size);
  sctx.globalCompositeOperation = 'destination-in';
  const grad = sctx.createRadialGradient(r, r, r * 0.25, r, r, r);
  grad.addColorStop(0, `rgba(0,0,0,${opacity / 100})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);

  ctx.drawImage(stamp, dx, dy);
}

export function applyLocalBlurDab(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const r = Math.max(4, Math.round(radius));
  const x0 = Math.max(1, Math.round(cx - r));
  const y0 = Math.max(1, Math.round(cy - r));
  const x1 = Math.min(w - 1, Math.round(cx + r));
  const y1 = Math.min(h - 1, Math.round(cy + r));
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 2 || bh <= 2) return;

  const img = ctx.getImageData(x0, y0, bw, bh);
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;

  for (let py = 1; py < bh - 1; py++) {
    for (let px = 1; px < bw - 1; px++) {
      const dist = Math.hypot(x0 + px - cx, y0 + py - cy);
      if (dist >= r) continue;
      const weight = 1 - dist / r;
      const idx = (py * bw + px) * 4;
      for (let c = 0; c < 3; c++) {
        const avg =
          (src[((py - 1) * bw + px) * 4 + c] +
            src[((py + 1) * bw + px) * 4 + c] +
            src[(py * bw + (px - 1)) * 4 + c] +
            src[(py * bw + (px + 1)) * 4 + c] +
            src[idx + c]) /
          5;
        d[idx + c] = d[idx + c] * (1 - weight * 0.7) + avg * (weight * 0.7);
      }
    }
  }
  ctx.putImageData(img, x0, y0);
}

export function applyDodgeBurnSpongeDab(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  mode: 'dodge' | 'burn' | 'sponge',
  strength: number
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const r = Math.max(3, Math.round(radius));
  const x0 = Math.max(0, Math.round(cx - r));
  const y0 = Math.max(0, Math.round(cy - r));
  const x1 = Math.min(w, Math.round(cx + r));
  const y1 = Math.min(h, Math.round(cy + r));
  const bw = x1 - x0;
  const bh = y1 - y0;
  if (bw <= 1 || bh <= 1) return;

  const img = ctx.getImageData(x0, y0, bw, bh);
  const d = img.data;
  const factor = (strength / 100) * 0.32;

  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const dist = Math.hypot(x0 + px - cx, y0 + py - cy);
      if (dist >= r) continue;
      const falloff = (1 - dist / r) * factor;
      const idx = (py * bw + px) * 4;
      if (mode === 'dodge') {
        d[idx] = Math.min(255, d[idx] + (255 - d[idx]) * falloff);
        d[idx + 1] = Math.min(255, d[idx + 1] + (255 - d[idx + 1]) * falloff);
        d[idx + 2] = Math.min(255, d[idx + 2] + (255 - d[idx + 2]) * falloff);
      } else if (mode === 'burn') {
        d[idx] = Math.max(0, d[idx] * (1 - falloff));
        d[idx + 1] = Math.max(0, d[idx + 1] * (1 - falloff));
        d[idx + 2] = Math.max(0, d[idx + 2] * (1 - falloff));
      } else {
        const lum = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
        const satBoost = 1 + falloff * 1.4;
        d[idx] = Math.max(0, Math.min(255, lum + (d[idx] - lum) * satBoost));
        d[idx + 1] = Math.max(0, Math.min(255, lum + (d[idx + 1] - lum) * satBoost));
        d[idx + 2] = Math.max(0, Math.min(255, lum + (d[idx + 2] - lum) * satBoost));
      }
    }
  }
  ctx.putImageData(img, x0, y0);
}

export function applyConvolutionFilter(
  canvas: HTMLCanvasElement,
  kernel: number[],
  divisor = 1,
  bias = 0
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const srcImg = ctx.getImageData(0, 0, w, h);
  const dstImg = ctx.createImageData(w, h);
  const src = srcImg.data;
  const dst = dstImg.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const sx = Math.max(0, Math.min(w - 1, x + kx));
          const sy = Math.max(0, Math.min(h - 1, y + ky));
          const idx = (sy * w + sx) * 4;
          const wt = kernel[(ky + 1) * 3 + (kx + 1)];
          r += src[idx] * wt;
          g += src[idx + 1] * wt;
          b += src[idx + 2] * wt;
        }
      }
      const di = (y * w + x) * 4;
      dst[di] = Math.max(0, Math.min(255, r / divisor + bias));
      dst[di + 1] = Math.max(0, Math.min(255, g / divisor + bias));
      dst[di + 2] = Math.max(0, Math.min(255, b / divisor + bias));
      dst[di + 3] = src[di + 3];
    }
  }
  ctx.putImageData(dstImg, 0, 0);
}

export function applyPixelFilter(
  canvas: HTMLCanvasElement,
  filterType:
    | 'blur'
    | 'sharpen'
    | 'noise'
    | 'distort'
    | 'oil-paint'
    | 'posterize'
    | 'emboss'
    | 'sepia'
    | 'grayscale'
    | 'invert'
    | 'auto-contrast'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;

  if (filterType === 'blur') {
    const tmp = cloneCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.filter = 'blur(4px)';
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
    return;
  }

  if (filterType === 'sharpen') {
    applyConvolutionFilter(canvas, [0, -1, 0, -1, 5, -1, 0, -1, 0], 1, 0);
    return;
  }

  if (filterType === 'emboss') {
    applyConvolutionFilter(canvas, [-2, -1, 0, -1, 1, 1, 0, 1, 2], 1, 128);
    return;
  }

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  if (filterType === 'noise') {
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 44;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'grayscale') {
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = d[i + 1] = d[i + 2] = g;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'invert') {
    for (let i = 0; i < d.length; i += 4) {
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'sepia') {
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      d[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189);
      d[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168);
      d[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131);
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'posterize') {
    const step = 255 / 4;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.round(d[i] / step) * step;
      d[i + 1] = Math.round(d[i + 1] / step) * step;
      d[i + 2] = Math.round(d[i + 2] / step) * step;
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'auto-contrast') {
    let min = 255, max = 0;
    for (let i = 0; i < d.length; i += 4) {
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum < min) min = lum;
      if (lum > max) max = lum;
    }
    const range = Math.max(1, max - min);
    for (let i = 0; i < d.length; i += 4) {
      d[i] = Math.max(0, Math.min(255, ((d[i] - min) / range) * 255));
      d[i + 1] = Math.max(0, Math.min(255, ((d[i + 1] - min) / range) * 255));
      d[i + 2] = Math.max(0, Math.min(255, ((d[i + 2] - min) / range) * 255));
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'oil-paint') {
    const src = new Uint8ClampedArray(d);
    const radius = 3;
    const levels = 12;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const count = new Int32Array(levels);
        const sumR = new Int32Array(levels);
        const sumG = new Int32Array(levels);
        const sumB = new Int32Array(levels);
        for (let ky = -radius; ky <= radius; ky += 2) {
          const sy = Math.max(0, Math.min(h - 1, y + ky));
          for (let kx = -radius; kx <= radius; kx += 2) {
            const sx = Math.max(0, Math.min(w - 1, x + kx));
            const si = (sy * w + sx) * 4;
            const lum = ((src[si] + src[si + 1] + src[si + 2]) / 3 / 255) * (levels - 1);
            const bucket = Math.round(lum);
            count[bucket]++;
            sumR[bucket] += src[si];
            sumG[bucket] += src[si + 1];
            sumB[bucket] += src[si + 2];
          }
        }
        let maxBucket = 0;
        for (let b = 1; b < levels; b++) {
          if (count[b] > count[maxBucket]) maxBucket = b;
        }
        const di = (y * w + x) * 4;
        const c = Math.max(1, count[maxBucket]);
        d[di] = sumR[maxBucket] / c;
        d[di + 1] = sumG[maxBucket] / c;
        d[di + 2] = sumB[maxBucket] / c;
      }
    }
    ctx.putImageData(img, 0, 0);
    return;
  }

  if (filterType === 'distort') {
    const src = new Uint8ClampedArray(d);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.min(w, h) * 0.45;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist < maxR) {
          const pct = (maxR - dist) / maxR;
          const theta = pct * pct * 2.4;
          const sin = Math.sin(theta);
          const cos = Math.cos(theta);
          const sx = Math.max(0, Math.min(w - 1, Math.round(cx + dx * cos - dy * sin)));
          const sy = Math.max(0, Math.min(h - 1, Math.round(cy + dx * sin + dy * cos)));
          const si = (sy * w + sx) * 4;
          const di = (y * w + x) * 4;
          d[di] = src[si];
          d[di + 1] = src[si + 1];
          d[di + 2] = src[si + 2];
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }
}

export function applyLiquifyBrush(
  canvas: HTMLCanvasElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const r = Math.max(12, Math.round(radius));
  const minX = Math.max(0, Math.round(x1 - r));
  const minY = Math.max(0, Math.round(y1 - r));
  const maxX = Math.min(w, Math.round(x1 + r));
  const maxY = Math.min(h, Math.round(y1 + r));
  const bw = maxX - minX;
  const bh = maxY - minY;
  if (bw <= 4 || bh <= 4) return;

  const img = ctx.getImageData(minX, minY, bw, bh);
  const src = new Uint8ClampedArray(img.data);
  const d = img.data;
  const dx = x1 - x0;
  const dy = y1 - y0;

  for (let py = 0; py < bh; py++) {
    for (let px = 0; px < bw; px++) {
      const dist = Math.hypot(minX + px - x1, minY + py - y1);
      if (dist >= r) continue;
      const strength = Math.pow(1 - dist / r, 2) * 0.65;
      const sx = Math.max(0, Math.min(bw - 1, Math.round(px - dx * strength)));
      const sy = Math.max(0, Math.min(bh - 1, Math.round(py - dy * strength)));
      const si = (sy * bw + sx) * 4;
      const di = (py * bw + px) * 4;
      d[di] = src[si];
      d[di + 1] = src[si + 1];
      d[di + 2] = src[si + 2];
      d[di + 3] = src[si + 3];
    }
  }
  ctx.putImageData(img, minX, minY);
}

export function computeQuickSelectionBox(
  canvas: HTMLCanvasElement,
  startX: number,
  startY: number,
  tolerance: number
): SelectionRegion | null {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const w = canvas.width;
  const h = canvas.height;
  const sx = Math.max(0, Math.min(w - 1, Math.round(startX)));
  const sy = Math.max(0, Math.min(h - 1, Math.round(startY)));

  const img = ctx.getImageData(0, 0, w, h).data;
  const baseIdx = (sy * w + sx) * 4;
  const tr = img[baseIdx], tg = img[baseIdx + 1], tb = img[baseIdx + 2];

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0, tail = 0;
  queue[tail++] = sy * w + sx;
  visited[sy * w + sx] = 1;

  let minX = sx, maxX = sx, minY = sy, maxY = sy;
  const maxStep = Math.min(w * h, 180000);
  let count = 0;

  while (head < tail && count < maxStep) {
    const curr = queue[head++];
    count++;
    const cx = curr % w;
    const cy = Math.floor(curr / w);

    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    const neighbors = [
      cx > 0 ? curr - 1 : -1,
      cx < w - 1 ? curr + 1 : -1,
      cy > 0 ? curr - w : -1,
      cy < h - 1 ? curr + w : -1,
    ];

    for (const nb of neighbors) {
      if (nb < 0 || visited[nb]) continue;
      const ni = nb * 4;
      const diff =
        Math.abs(img[ni] - tr) + Math.abs(img[ni + 1] - tg) + Math.abs(img[ni + 2] - tb);
      if (diff <= tolerance * 2.5) {
        visited[nb] = 1;
        queue[tail++] = nb;
      }
    }
  }

  return {
    type: 'rect',
    x: minX,
    y: minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
  };
}

export function removeBackgroundFromCanvas(
  canvas: HTMLCanvasElement,
  subjectBox?: { x: number; y: number; width: number; height: number },
  tolerance = 52
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const samples = [
    [4, 4],
    [w - 5, 4],
    [4, h - 5],
    [w - 5, h - 5],
    [Math.floor(w / 2), 4],
  ];
  let sr = 0, sg = 0, sb = 0;
  samples.forEach(([px, py]) => {
    const idx = (Math.max(0, py) * w + Math.max(0, px)) * 4;
    sr += d[idx];
    sg += d[idx + 1];
    sb += d[idx + 2];
  });
  sr /= samples.length;
  sg /= samples.length;
  sb /= samples.length;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (subjectBox) {
        const insideCore =
          x > subjectBox.x + subjectBox.width * 0.14 &&
          x < subjectBox.x + subjectBox.width * 0.86 &&
          y > subjectBox.y + subjectBox.height * 0.12 &&
          y < subjectBox.y + subjectBox.height * 0.88;
        if (insideCore) continue;
      }
      const idx = (y * w + x) * 4;
      const dist = Math.hypot(d[idx] - sr, d[idx + 1] - sg, d[idx + 2] - sb);
      if (dist < tolerance) {
        d[idx + 3] = 0;
      } else if (dist < tolerance * 1.45) {
        const alpha = ((dist - tolerance) / (tolerance * 0.45)) * 255;
        d[idx + 3] = Math.min(d[idx + 3], Math.round(alpha));
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function inpaintRegion(canvas: HTMLCanvasElement, selection: SelectionRegion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const x0 = Math.max(0, Math.round(selection.x));
  const y0 = Math.max(0, Math.round(selection.y));
  const x1 = Math.min(w, Math.round(selection.x + selection.width));
  const y1 = Math.min(h, Math.round(selection.y + selection.height));
  const rw = x1 - x0;
  const rh = y1 - y0;
  if (rw <= 2 || rh <= 2) return;

  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const leftIdx = (y * w + Math.max(0, x0 - 2)) * 4;
      const rightIdx = (y * w + Math.min(w - 1, x1 + 1)) * 4;
      const topIdx = (Math.max(0, y0 - 2) * w + x) * 4;
      const botIdx = (Math.min(h - 1, y1 + 1) * w + x) * 4;

      const u = (x - x0) / rw;
      const v = (y - y0) / rh;

      const di = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const horiz = d[leftIdx + c] * (1 - u) + d[rightIdx + c] * u;
        const vert = d[topIdx + c] * (1 - v) + d[botIdx + c] * v;
        const jitter = (Math.random() - 0.5) * 8;
        d[di + c] = Math.max(0, Math.min(255, horiz * 0.5 + vert * 0.5 + jitter));
      }
      d[di + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function applyGenerativeFillCanvas(
  canvas: HTMLCanvasElement,
  selection: SelectionRegion,
  primaryHex: string,
  secondaryHex: string,
  textureMode: string,
  opacity = 0.85
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  applySelectionClip(ctx, selection);
  ctx.globalAlpha = opacity;

  const grad =
    textureMode === 'radial'
      ? ctx.createRadialGradient(
          selection.x + selection.width / 2,
          selection.y + selection.height / 2,
          4,
          selection.x + selection.width / 2,
          selection.y + selection.height / 2,
          Math.max(selection.width, selection.height) * 0.7
        )
      : ctx.createLinearGradient(
          selection.x,
          selection.y,
          selection.x + selection.width,
          selection.y + selection.height
        );

  grad.addColorStop(0, primaryHex);
  grad.addColorStop(1, secondaryHex);
  ctx.fillStyle = grad;
  ctx.fillRect(selection.x, selection.y, selection.width, selection.height);

  if (textureMode === 'cloud' || textureMode === 'grain') {
    for (let i = 0; i < 65; i++) {
      const rx = selection.x + Math.random() * selection.width;
      const ry = selection.y + Math.random() * selection.height;
      const rad = 12 + Math.random() * Math.min(selection.width, selection.height) * 0.35;
      const cg = ctx.createRadialGradient(rx, ry, 0, rx, ry, rad);
      cg.addColorStop(0, hexToRgba(i % 2 === 0 ? primaryHex : secondaryHex, 0.22));
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function computeRgbHistogram(doc: PsDocument): { r: number[]; g: number[]; b: number[] } {
  const tmp = createOffscreenCanvas(160, 120);
  const ctx = tmp.getContext('2d');
  const r = new Array(24).fill(0);
  const g = new Array(24).fill(0);
  const b = new Array(24).fill(0);
  if (!ctx) return { r, g, b };

  const full = createOffscreenCanvas(doc.width, doc.height);
  compositeDocument(doc, full);
  ctx.drawImage(full, 0, 0, 160, 120);
  const data = ctx.getImageData(0, 0, 160, 120).data;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 10) continue;
    r[Math.min(23, Math.floor((data[i] / 256) * 24))]++;
    g[Math.min(23, Math.floor((data[i + 1] / 256) * 24))]++;
    b[Math.min(23, Math.floor((data[i + 2] / 256) * 24))]++;
  }
  return { r, g, b };
}
