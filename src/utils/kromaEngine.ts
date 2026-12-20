import { ColorGrading, DrawingStroke, EasingType, Keyframe, KromaClip } from '../types/kroma';
import { buildElementSvgDataUrl } from './kromaElements';

const imageElementCache = new Map<string, HTMLImageElement>();
const videoElementCache = new Map<string, HTMLVideoElement>();
const mediaReadyListeners = new Set<() => void>();

export function subscribeMediaReady(listener: () => void): () => void {
  mediaReadyListeners.add(listener);
  return () => {
    mediaReadyListeners.delete(listener);
  };
}

function notifyMediaReady() {
  mediaReadyListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Ignore listener errors
    }
  });
}

function isLikelyImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|svg|bmp|avif)(\?.*)?$/.test(lower)
  );
}

export function getCachedImage(url: string): HTMLImageElement | null {
  if (!url) return null;
  let img = imageElementCache.get(url);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => notifyMediaReady();
    img.src = url;
    imageElementCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function getMediaBaseSize(
  clip: KromaClip,
  canvasWidth: number,
  canvasHeight: number
): { w: number; h: number } {
  const useVideo = clip.kind === 'video' && !isLikelyImageUrl(clip.mediaUrl);
  let sourceW = 0;
  let sourceH = 0;
  if (useVideo) {
    const vid = videoElementCache.get(clip.mediaUrl);
    if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
      sourceW = vid.videoWidth;
      sourceH = vid.videoHeight;
    }
  } else {
    const img = imageElementCache.get(clip.mediaUrl);
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      sourceW = img.naturalWidth;
      sourceH = img.naturalHeight;
    }
  }
  if (sourceW <= 0 || sourceH <= 0) {
    return { w: canvasWidth, h: canvasHeight };
  }
  const imgAspect = sourceW / sourceH;
  const targetAspect = canvasWidth / canvasHeight;
  if (imgAspect > targetAspect) {
    return { w: canvasHeight * imgAspect, h: canvasHeight };
  }
  return { w: canvasWidth, h: canvasWidth / imgAspect };
}

export function getCachedVideo(
  url: string,
  targetTime: number,
  isPlaying = false
): HTMLVideoElement | null {
  if (!url) return null;
  let video = videoElementCache.get(url);
  if (!video) {
    video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.loop = true;
    video.onloadeddata = () => notifyMediaReady();
    video.onseeked = () => notifyMediaReady();
    video.src = url;
    videoElementCache.set(url, video);
  }

  if (video.readyState >= 2) {
    const safeDur =
      Number.isFinite(video.duration) && video.duration > 0 ? video.duration : Math.max(1, targetTime + 1);
    const wrappedTime = targetTime % safeDur;

    if (isPlaying) {
      if (video.paused) {
        video.play().catch(() => {
          // Autoplay blocked silently; fallback to seek
        });
      }
      if (Math.abs(video.currentTime - wrappedTime) > 0.35 && !video.seeking) {
        video.currentTime = wrappedTime;
      }
    } else {
      if (!video.paused) {
        video.pause();
      }
      if (Math.abs(video.currentTime - wrappedTime) > 0.06 && !video.seeking) {
        video.currentTime = wrappedTime;
      }
    }
    return video;
  }

  return null;
}

export function applyEasing(t: number, easing: EasingType = 'ease-in-out'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'spring': {
      const c4 = (2 * Math.PI) / 3;
      if (x === 0 || x === 1) return x;
      return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) {
        const y = x - 1.5 / d1;
        return n1 * y * y + 0.75;
      }
      if (x < 2.5 / d1) {
        const y = x - 2.25 / d1;
        return n1 * y * y + 0.9375;
      }
      const y = x - 2.625 / d1;
      return n1 * y * y + 0.984375;
    }
    default:
      return x;
  }
}

export function evaluateKeyframes(
  keyframes: Keyframe[] | undefined,
  clipLocalTime: number,
  clipDuration: number,
  easing: EasingType = 'ease-in-out',
  loop = false
): { x: number; y: number; scale: number; rotation: number; opacity: number; blur: number } | null {
  if (!keyframes || keyframes.length === 0) return null;

  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (sorted.length === 1) {
    const k = sorted[0];
    return {
      x: k.x,
      y: k.y,
      scale: k.scale,
      rotation: k.rotation,
      opacity: k.opacity,
      blur: k.blur || 0,
    };
  }

  let evalTime = clipLocalTime;
  const firstTime = sorted[0].time;
  const lastTime = sorted[sorted.length - 1].time;
  const span = lastTime - firstTime;

  if (loop && span > 0.05) {
    const mod = (clipLocalTime - firstTime) % (span * 2);
    const wrapped = mod < 0 ? mod + span * 2 : mod;
    evalTime = wrapped <= span ? firstTime + wrapped : lastTime - (wrapped - span);
  } else {
    if (evalTime <= firstTime) {
      const k = sorted[0];
      return {
        x: k.x,
        y: k.y,
        scale: k.scale,
        rotation: k.rotation,
        opacity: k.opacity,
        blur: k.blur || 0,
      };
    }
    if (evalTime >= lastTime) {
      const k = sorted[sorted.length - 1];
      return {
        x: k.x,
        y: k.y,
        scale: k.scale,
        rotation: k.rotation,
        opacity: k.opacity,
        blur: k.blur || 0,
      };
    }
  }

  let prev = sorted[0];
  let next = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (evalTime >= sorted[i].time && evalTime <= sorted[i + 1].time) {
      prev = sorted[i];
      next = sorted[i + 1];
      break;
    }
  }

  const segSpan = Math.max(0.0001, next.time - prev.time);
  const rawT = Math.max(0, Math.min(1, (evalTime - prev.time) / segSpan));
  const easedT = applyEasing(rawT, easing);

  const lerp = (a: number, b: number) => a + (b - a) * easedT;
  const safeDuration = Math.max(0.01, clipDuration);
  void safeDuration;

  return {
    x: lerp(prev.x, next.x),
    y: lerp(prev.y, next.y),
    scale: lerp(prev.scale, next.scale),
    rotation: lerp(prev.rotation, next.rotation),
    opacity: lerp(prev.opacity, next.opacity),
    blur: lerp(prev.blur || 0, next.blur || 0),
  };
}

export function buildCssFilterString(cg: ColorGrading, extraBlur = 0): string {
  const brightness = Math.max(0.1, 1 + cg.exposure / 100);
  const contrast = Math.max(0.1, 1 + cg.contrast / 100);
  const saturate = Math.max(0, 1 + cg.saturation / 100);

  let filter = `brightness(${brightness.toFixed(2)}) contrast(${contrast.toFixed(2)}) saturate(${saturate.toFixed(2)})`;

  if (cg.temperature !== 0) {
    if (cg.temperature > 0) {
      const warmFactor = (cg.temperature / 100) * 0.35;
      filter += ` sepia(${warmFactor.toFixed(2)})`;
    } else {
      const coolAngle = (cg.temperature / 100) * 20;
      filter += ` hue-rotate(${coolAngle.toFixed(1)}deg)`;
    }
  }

  let totalHue = cg.hueRotate || 0;
  if (cg.tint !== 0) {
    totalHue += (cg.tint / 100) * 30;
  }

  if (cg.lut === 'noir') {
    filter += ' grayscale(100%)';
  } else if (cg.lut === 'teal_orange') {
    totalHue -= 8;
  } else if (cg.lut === 'cyberpunk') {
    totalHue += 18;
    filter += ' contrast(1.15)';
  } else if (cg.lut === 'bleach_bypass') {
    filter += ' contrast(1.2) saturate(0.65)';
  } else if (cg.lut === 'kodachrome') {
    filter += ' contrast(1.12) saturate(1.18)';
  } else if (cg.lut === 'nordic_cool') {
    totalHue -= 10;
    filter += ' saturate(0.85)';
  }

  if (totalHue !== 0) {
    filter += ` hue-rotate(${totalHue.toFixed(1)}deg)`;
  }

  if (cg.sepia && cg.sepia > 0) {
    filter += ` sepia(${(cg.sepia / 100).toFixed(2)})`;
  }

  if (cg.invert && cg.invert > 0) {
    filter += ` invert(${(cg.invert / 100).toFixed(2)})`;
  }

  const totalBlur = (cg.blur || 0) + extraBlur;
  if (totalBlur > 0.05) {
    filter += ` blur(${totalBlur.toFixed(1)}px)`;
  }

  return filter;
}

let grainCanvas: HTMLCanvasElement | null = null;
function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grainCanvas) {
    grainCanvas = document.createElement('canvas');
    grainCanvas.width = 128;
    grainCanvas.height = 128;
    const gCtx = grainCanvas.getContext('2d');
    if (gCtx) {
      const imgData = gCtx.createImageData(128, 128);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const val = Math.floor(Math.random() * 255);
        data[i] = val;
        data[i + 1] = val;
        data[i + 2] = val;
        data[i + 3] = 40;
      }
      gCtx.putImageData(imgData, 0, 0);
    }
  }
  return ctx.createPattern(grainCanvas, 'repeat');
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function renderKromaFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clips: KromaClip[],
  currentTime: number,
  drawingStrokes: DrawingStroke[] = [],
  selectedClipId: string | null = null,
  isPlaying = false,
  transparentBg = false
): void {
  ctx.save();
  if (transparentBg) {
    ctx.clearRect(0, 0, width, height);
  } else {
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, width, height);
  }

  const trackWeights: Record<string, number> = {
    v1: 1,
    v2: 2,
    text: 3,
    audio: 0,
  };

  const activeClips = clips
    .filter((clip) => {
      if (clip.trackId === 'audio' || clip.hidden) return false;
      const end = clip.start + clip.duration;
      return currentTime >= clip.start && currentTime <= end;
    })
    .sort((a, b) => {
      const wa = typeof a.zIndex === 'number' ? a.zIndex : (trackWeights[a.trackId] || 1) * 100;
      const wb = typeof b.zIndex === 'number' ? b.zIndex : (trackWeights[b.trackId] || 1) * 100;
      return wa - wb;
    });

  for (const clip of activeClips) {
    const clipLocalTime = Math.max(0, currentTime - clip.start);
    const clipProgress = Math.min(1, Math.max(0, clipLocalTime / Math.max(0.01, clip.duration)));

    // Fade In / Fade Out transition opacity
    let transitionOpacity = 1;
    const fadeIn = clip.transform.fadeIn || 0;
    const fadeOut = clip.transform.fadeOut || 0;
    if (fadeIn > 0 && clipLocalTime < fadeIn) {
      transitionOpacity *= clipLocalTime / fadeIn;
    }
    const timeRemaining = clip.duration - clipLocalTime;
    if (fadeOut > 0 && timeRemaining < fadeOut) {
      transitionOpacity *= Math.max(0, timeRemaining / fadeOut);
    }

    // Camera Motion Effect (Ken Burns, Pan, Float, Pulse, Handheld)
    let motionScale = 1;
    let motionOffsetX = 0;
    let motionOffsetY = 0;
    const motion = clip.transform.motionEffect || 'none';
    if (motion === 'ken_burns_in') {
      motionScale = 1 + clipProgress * 0.14;
    } else if (motion === 'ken_burns_out') {
      motionScale = 1.14 - clipProgress * 0.14;
    } else if (motion === 'pan_left') {
      motionScale = 1.12;
      motionOffsetX = (0.5 - clipProgress) * 90;
    } else if (motion === 'pan_right') {
      motionScale = 1.12;
      motionOffsetX = (clipProgress - 0.5) * 90;
    } else if (motion === 'float') {
      motionOffsetY = Math.sin(currentTime * 2.1) * 14;
      motionOffsetX = Math.cos(currentTime * 1.4) * 8;
    } else if (motion === 'pulse') {
      motionScale = 1 + Math.sin(currentTime * 3.5) * 0.04;
    } else if (motion === 'handheld') {
      motionScale = 1.05;
      motionOffsetX = Math.sin(currentTime * 4.5) * 8 + Math.cos(currentTime * 9.2) * 3;
      motionOffsetY = Math.cos(currentTime * 3.8) * 6 + Math.sin(currentTime * 7.5) * 3;
    }

    // Custom Keyframe Animation Evaluation
    const kfState = evaluateKeyframes(
      clip.keyframes,
      clipLocalTime,
      clip.duration,
      clip.easing || 'ease-in-out',
      Boolean(clip.animationLoop)
    );

    const effectiveX = kfState ? kfState.x : clip.transform.x;
    const effectiveY = kfState ? kfState.y : clip.transform.y;
    const effectiveScale = kfState ? kfState.scale : clip.transform.scale;
    const effectiveRotation = kfState ? kfState.rotation : clip.transform.rotation;
    const effectiveOpacity = kfState ? kfState.opacity : clip.transform.opacity;
    const keyframeBlur = kfState ? kfState.blur : 0;

    ctx.save();

    if (clip.transform.blendMode) {
      ctx.globalCompositeOperation = clip.transform.blendMode;
    }

    const centerX = width / 2 + effectiveX + motionOffsetX;
    const centerY = height / 2 + effectiveY + motionOffsetY;

    ctx.translate(centerX, centerY);
    ctx.rotate((effectiveRotation * Math.PI) / 180);
    ctx.scale(
      effectiveScale * motionScale * (clip.transform.flipX ? -1 : 1),
      effectiveScale * motionScale * (clip.transform.flipY ? -1 : 1)
    );
    ctx.globalAlpha = Math.max(0, Math.min(1, effectiveOpacity * transitionOpacity));

    if (clip.kind === 'backdrop' && clip.backdropConfig) {
      const bc = clip.backdropConfig;
      ctx.save();
      if (keyframeBlur > 0) {
        ctx.filter = `blur(${keyframeBlur.toFixed(1)}px)`;
      }
      if (bc.radial) {
        const grad = ctx.createRadialGradient(0, 0, 20, 0, 0, Math.max(width, height) * 0.75);
        grad.addColorStop(0, bc.color2);
        grad.addColorStop(1, bc.color1);
        ctx.fillStyle = grad;
      } else {
        const rad = ((bc.angle || 135) * Math.PI) / 180;
        const dx = Math.cos(rad) * (width / 2);
        const dy = Math.sin(rad) * (height / 2);
        const grad = ctx.createLinearGradient(-dx, -dy, dx, dy);
        grad.addColorStop(0, bc.color1);
        grad.addColorStop(1, bc.color2);
        ctx.fillStyle = grad;
      }
      ctx.fillRect(-width / 2, -height / 2, width, height);
      ctx.restore();
    }

    if (clip.kind === 'shape' && clip.shapeConfig) {
      const sc = clip.shapeConfig;
      ctx.save();
      if (keyframeBlur > 0) {
        ctx.filter = `blur(${keyframeBlur.toFixed(1)}px)`;
      }
      if (sc.glow && sc.glow > 0) {
        ctx.shadowColor = sc.glowColor || sc.fillColor;
        ctx.shadowBlur = sc.glow;
      }

      let shapeFill: string | CanvasGradient = sc.fillColor;
      if (sc.gradientEnabled && sc.fillColor2) {
        const grad = ctx.createLinearGradient(-sc.width / 2, -sc.height / 2, sc.width / 2, sc.height / 2);
        grad.addColorStop(0, sc.fillColor);
        grad.addColorStop(1, sc.fillColor2);
        shapeFill = grad;
      }

      if (sc.shape === 'rect' || sc.shape === 'rounded_card' || sc.shape === 'lower_third' || sc.shape === 'line') {
        drawRoundedRectPath(ctx, -sc.width / 2, -sc.height / 2, sc.width, sc.height, sc.cornerRadius || 0);
        if (sc.fillOpacity > 0) {
          ctx.save();
          ctx.globalAlpha *= sc.fillOpacity;
          ctx.fillStyle = shapeFill;
          ctx.fill();
          ctx.restore();
        }
        if (sc.strokeWidth > 0) {
          ctx.strokeStyle = sc.strokeColor;
          ctx.lineWidth = sc.strokeWidth;
          ctx.stroke();
        }
      } else if (sc.shape === 'circle' || sc.shape === 'ring') {
        const r = Math.min(sc.width, sc.height) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        if (sc.fillOpacity > 0) {
          ctx.save();
          ctx.globalAlpha *= sc.fillOpacity;
          ctx.fillStyle = shapeFill;
          ctx.fill();
          ctx.restore();
        }
        if (sc.strokeWidth > 0) {
          ctx.strokeStyle = sc.strokeColor;
          ctx.lineWidth = sc.strokeWidth;
          ctx.stroke();
        }
      } else if (sc.shape === 'triangle') {
        ctx.beginPath();
        ctx.moveTo(0, -sc.height / 2);
        ctx.lineTo(sc.width / 2, sc.height / 2);
        ctx.lineTo(-sc.width / 2, sc.height / 2);
        ctx.closePath();
        if (sc.fillOpacity > 0) {
          ctx.save();
          ctx.globalAlpha *= sc.fillOpacity;
          ctx.fillStyle = shapeFill;
          ctx.fill();
          ctx.restore();
        }
        if (sc.strokeWidth > 0) {
          ctx.strokeStyle = sc.strokeColor;
          ctx.lineWidth = sc.strokeWidth;
          ctx.stroke();
        }
      } else if (sc.shape === 'star') {
        const outerR = Math.min(sc.width, sc.height) / 2;
        const innerR = outerR * 0.44;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (Math.PI / 5) * i - Math.PI / 2;
          const px = Math.cos(angle) * r;
          const py = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (sc.fillOpacity > 0) {
          ctx.save();
          ctx.globalAlpha *= sc.fillOpacity;
          ctx.fillStyle = shapeFill;
          ctx.fill();
          ctx.restore();
        }
      } else if (sc.shape === 'corner_frame') {
        const hw = sc.width / 2;
        const hh = sc.height / 2;
        const len = Math.min(sc.width, sc.height) * 0.12;
        ctx.strokeStyle = sc.strokeColor || '#FFFFFF';
        ctx.lineWidth = Math.max(2, sc.strokeWidth || 6);
        ctx.beginPath();
        // Top-left
        ctx.moveTo(-hw, -hh + len);
        ctx.lineTo(-hw, -hh);
        ctx.lineTo(-hw + len, -hh);
        // Top-right
        ctx.moveTo(hw - len, -hh);
        ctx.lineTo(hw, -hh);
        ctx.lineTo(hw, -hh + len);
        // Bottom-right
        ctx.moveTo(hw, hh - len);
        ctx.lineTo(hw, hh);
        ctx.lineTo(hw - len, hh);
        // Bottom-left
        ctx.moveTo(-hw + len, hh);
        ctx.lineTo(-hw, hh);
        ctx.lineTo(-hw, hh - len);
        ctx.stroke();
      } else if (sc.shape === 'letterbox') {
        const barH = height * 0.115;
        ctx.fillStyle = sc.fillColor || '#000000';
        ctx.fillRect(-width / 2, -height / 2, width, barH);
        ctx.fillRect(-width / 2, height / 2 - barH, width, barH);
      } else if (sc.shape === 'custom_svg' && sc.svgMarkup) {
        const svgUrl = buildElementSvgDataUrl(sc);
        const svgImg = getCachedImage(svgUrl);
        if (svgImg && svgImg.naturalWidth > 0) {
          ctx.save();
          if (sc.svgPreserveColors) {
            ctx.globalAlpha *= sc.fillOpacity ?? 1;
          }
          ctx.drawImage(svgImg, -sc.width / 2, -sc.height / 2, sc.width, sc.height);
          ctx.restore();
        }
      }

      ctx.restore();
    }

    if (clip.kind === 'image' || clip.kind === 'video') {
      const useVideoElement = clip.kind === 'video' && !isLikelyImageUrl(clip.mediaUrl);
      const videoEl = useVideoElement
        ? getCachedVideo(clip.mediaUrl, clipLocalTime * (clip.speed || 1) + (clip.trimStart || 0), isPlaying)
        : null;
      const img = !useVideoElement ? getCachedImage(clip.mediaUrl) : null;
      const mediaSource = videoEl || img;
      const sourceW = videoEl ? videoEl.videoWidth : img ? img.naturalWidth : 0;
      const sourceH = videoEl ? videoEl.videoHeight : img ? img.naturalHeight : 0;

      if (mediaSource && sourceW > 0 && sourceH > 0) {
        const imgAspect = sourceW / sourceH;
        const targetAspect = width / height;

        let drawW = width;
        let drawH = height;
        if (imgAspect > targetAspect) {
          drawW = height * imgAspect;
          drawH = height;
        } else {
          drawW = width;
          drawH = width / imgAspect;
        }

        const cT = Math.max(0, Math.min(0.9, clip.transform.cropTop || 0));
        const cR = Math.max(0, Math.min(0.9, clip.transform.cropRight || 0));
        const cB = Math.max(0, Math.min(0.9, clip.transform.cropBottom || 0));
        const cL = Math.max(0, Math.min(0.9, clip.transform.cropLeft || 0));
        const cropX = -drawW / 2 + drawW * cL;
        const cropY = -drawH / 2 + drawH * cT;
        const cropW = Math.max(4, drawW * (1 - cL - cR));
        const cropH = Math.max(4, drawH * (1 - cT - cB));
        const hasCrop = cT > 0 || cR > 0 || cB > 0 || cL > 0;

        const radius = clip.transform.cornerRadius || 0;
        if (radius > 0) {
          drawRoundedRectPath(ctx, cropX, cropY, cropW, cropH, radius);
          ctx.clip();
        } else if (hasCrop) {
          ctx.beginPath();
          ctx.rect(cropX, cropY, cropW, cropH);
          ctx.clip();
        }

        ctx.filter = buildCssFilterString(clip.colorGrade, keyframeBlur);
        ctx.drawImage(mediaSource, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.filter = 'none';

        if (clip.colorGrade.vignette > 0) {
          const vigRadius = Math.max(drawW, drawH) * 0.75;
          const vigGradient = ctx.createRadialGradient(0, 0, vigRadius * 0.35, 0, 0, vigRadius);
          const vigOpacity = (clip.colorGrade.vignette / 100) * 0.85;
          vigGradient.addColorStop(0, 'rgba(0,0,0,0)');
          vigGradient.addColorStop(1, `rgba(0,0,0,${vigOpacity.toFixed(2)})`);
          ctx.fillStyle = vigGradient;
          ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
        }

        if (clip.colorGrade.grain > 0) {
          const pattern = getGrainPattern(ctx);
          if (pattern) {
            ctx.save();
            ctx.globalCompositeOperation = 'overlay';
            ctx.globalAlpha = (clip.colorGrade.grain / 100) * 0.55;
            ctx.fillStyle = pattern;
            ctx.fillRect(-drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          }
        }

        if (clip.colorGrade.bloom && clip.colorGrade.bloom > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = (clip.colorGrade.bloom / 100) * 0.45;
          ctx.filter = `blur(${Math.max(6, clip.colorGrade.bloom * 0.25)}px) brightness(1.3) contrast(1.1)`;
          ctx.drawImage(mediaSource, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }

        if (clip.colorGrade.halation && clip.colorGrade.halation > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighten';
          ctx.globalAlpha = (clip.colorGrade.halation / 100) * 0.38;
          ctx.filter = `blur(8px) sepia(1) saturate(6) hue-rotate(-35deg)`;
          ctx.drawImage(mediaSource, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }

        if (clip.colorGrade.chromaticAberration && clip.colorGrade.chromaticAberration > 0) {
          ctx.save();
          const offset = (clip.colorGrade.chromaticAberration / 100) * 6;
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.4;
          ctx.filter = `drop-shadow(${offset.toFixed(1)}px 0 0 rgba(244, 63, 94, 0.45)) drop-shadow(-${offset.toFixed(1)}px 0 0 rgba(6, 182, 212, 0.45))`;
          ctx.drawImage(mediaSource, -drawW / 2, -drawH / 2, drawW, drawH);
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#141417';
        ctx.fillRect(-width / 4, -height / 4, width / 2, height / 2);
        ctx.fillStyle = '#71717A';
        ctx.font = '16px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(clip.name || 'Loading media...', 0, 0);
      }
    }

    if (clip.kind === 'text' && clip.textConfig) {
      const cfg = clip.textConfig;
      let alpha = 1;
      let offsetX = 0;
      let offsetY = 0;
      let animScale = 1;
      let animRotate = 0;
      let rawText = cfg.text;

      if (cfg.textTransform === 'uppercase') {
        rawText = rawText.toUpperCase();
      } else if (cfg.textTransform === 'lowercase') {
        rawText = rawText.toLowerCase();
      }

      if (cfg.animation === 'fade') {
        const inDuration = 0.5;
        if (clipLocalTime < inDuration) {
          alpha = clipLocalTime / inDuration;
        }
      } else if (cfg.animation === 'slide_up') {
        const inDuration = 0.6;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          offsetY = (1 - easeOut) * 60;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'slide_down') {
        const inDuration = 0.6;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          offsetY = -(1 - easeOut) * 60;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'slide_left') {
        const inDuration = 0.55;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          offsetX = (1 - easeOut) * 90;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'slide_right') {
        const inDuration = 0.55;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          offsetX = -(1 - easeOut) * 90;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'zoom_in') {
        const inDuration = 0.6;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          animScale = 0.65 + 0.35 * easeOut;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'zoom_out') {
        const inDuration = 0.45;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          animScale = 1.45 - 0.45 * easeOut;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'spin_in') {
        const inDuration = 0.55;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          const easeOut = 1 - Math.pow(1 - t, 3);
          animScale = 0.5 + 0.5 * easeOut;
          animRotate = (1 - easeOut) * -28;
          alpha = easeOut;
        }
      } else if (cfg.animation === 'typewriter') {
        const chars = rawText.length;
        const typeDuration = Math.min(2.0, Math.max(0.4, chars * 0.07));
        const charsToShow = Math.floor((clipLocalTime / typeDuration) * chars);
        rawText = rawText.substring(0, Math.min(chars, Math.max(1, charsToShow)));
      } else if (cfg.animation === 'pop') {
        const inDuration = 0.4;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          animScale = Math.sin(t * Math.PI * 0.5) * 1.15;
          if (animScale > 1) animScale = 1 + (animScale - 1) * (1 - t);
        }
      } else if (cfg.animation === 'bounce') {
        const inDuration = 0.7;
        if (clipLocalTime < inDuration) {
          const t = clipLocalTime / inDuration;
          offsetY = -Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 55;
        }
      } else if (cfg.animation === 'glitch') {
        if (Math.random() > 0.82) {
          offsetY = (Math.random() - 0.5) * 12;
          offsetX = (Math.random() - 0.5) * 10;
        }
      } else if (cfg.animation === 'neon') {
        const flicker = Math.sin(clipLocalTime * 14) * 0.25 + 0.75;
        alpha = Math.max(0.4, flicker);
      }

      ctx.save();
      ctx.globalAlpha *= alpha;
      if (keyframeBlur > 0) {
        ctx.filter = `blur(${keyframeBlur.toFixed(1)}px)`;
      }
      if (animRotate !== 0) {
        ctx.rotate((animRotate * Math.PI) / 180);
      }
      ctx.scale(animScale, animScale);
      ctx.translate(offsetX, offsetY);

      const fontStyle = cfg.fontStyle || 'normal';
      ctx.font = `${fontStyle} ${cfg.fontWeight} ${cfg.fontSize}px "${cfg.fontFamily}", sans-serif`;
      ctx.textAlign = cfg.textAlign;
      ctx.textBaseline = 'middle';

      if ('letterSpacing' in ctx) {
        (ctx as unknown as { letterSpacing: string }).letterSpacing = `${cfg.letterSpacing || 0}px`;
      }

      const lines = rawText.split('\n');
      const lineSpacing = cfg.fontSize * (cfg.lineHeight || 1.2);
      const totalBlockHeight = lines.length * lineSpacing;

      let maxLineWidth = 0;
      for (const line of lines) {
        const w = ctx.measureText(line).width;
        if (w > maxLineWidth) maxLineWidth = w;
      }

      if (cfg.backgroundOpacity && cfg.backgroundOpacity > 0 && cfg.backgroundColor) {
        const pad = cfg.backgroundPadding ?? 12;
        const rad = cfg.backgroundRadius ?? 6;
        const boxW = maxLineWidth + pad * 2.4;
        const boxH = totalBlockHeight + pad * 1.4;
        let boxX = -boxW / 2;
        if (cfg.textAlign === 'left') boxX = -pad * 1.2;
        if (cfg.textAlign === 'right') boxX = -boxW + pad * 1.2;
        const boxY = -boxH / 2;

        ctx.save();
        ctx.globalAlpha *= cfg.backgroundOpacity;
        ctx.fillStyle = cfg.backgroundColor;
        drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, rad);
        ctx.fill();
        ctx.restore();
      }

      if (cfg.glow > 0) {
        ctx.shadowColor = cfg.glowColor || cfg.color;
        ctx.shadowBlur = cfg.glow;
      } else if (cfg.shadowBlur && cfg.shadowBlur > 0) {
        ctx.shadowColor = cfg.shadowColor || 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = cfg.shadowBlur;
        ctx.shadowOffsetX = cfg.shadowOffsetX || 0;
        ctx.shadowOffsetY = cfg.shadowOffsetY || 4;
      }

      let fillStyle: string | CanvasGradient = cfg.color || '#FFFFFF';
      if (cfg.gradientEnabled && cfg.gradientColor2) {
        const grad = ctx.createLinearGradient(-maxLineWidth / 2, -totalBlockHeight / 2, maxLineWidth / 2, totalBlockHeight / 2);
        grad.addColorStop(0, cfg.color || '#FFFFFF');
        grad.addColorStop(1, cfg.gradientColor2);
        fillStyle = grad;
      }

      lines.forEach((line, idx) => {
        const yPos = (idx - (lines.length - 1) / 2) * lineSpacing;

        if (cfg.strokeWidth > 0) {
          ctx.strokeStyle = cfg.strokeColor || '#000000';
          ctx.lineWidth = cfg.strokeWidth;
          ctx.lineJoin = 'round';
          ctx.strokeText(line, 0, yPos);
        }

        ctx.fillStyle = fillStyle;
        ctx.fillText(line, 0, yPos);
      });

      ctx.restore();
    }

    void selectedClipId;
    ctx.restore();
  }

  if (drawingStrokes.length > 0) {
    ctx.save();
    for (const stroke of drawingStrokes) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
      }
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = stroke.opacity;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function drawRgbParade(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement
): void {
  const tCtx = targetCanvas.getContext('2d');
  const sCtx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!tCtx || !sCtx) return;

  const tw = targetCanvas.width;
  const th = targetCanvas.height;

  tCtx.fillStyle = '#070709';
  tCtx.fillRect(0, 0, tw, th);

  tCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  tCtx.lineWidth = 1;
  for (let y = 0; y <= th; y += th / 4) {
    tCtx.beginPath();
    tCtx.moveTo(0, y);
    tCtx.lineTo(tw, y);
    tCtx.stroke();
  }

  const sampleW = 80;
  const sampleH = 45;
  let imgData: ImageData;
  try {
    imgData = sCtx.getImageData(0, 0, Math.min(sampleW, sourceCanvas.width), Math.min(sampleH, sourceCanvas.height));
  } catch {
    return;
  }

  const data = imgData.data;
  const colWidth = tw / 3;

  tCtx.globalCompositeOperation = 'lighter';

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const pixelIndex = i / 4;
    const pxX = pixelIndex % sampleW;
    const normX = pxX / sampleW;

    const ry = th - (r / 255) * (th - 6) - 3;
    tCtx.fillStyle = 'rgba(239, 68, 68, 0.25)';
    tCtx.fillRect(normX * (colWidth - 4) + 2, ry, 2, 2);

    const gy = th - (g / 255) * (th - 6) - 3;
    tCtx.fillStyle = 'rgba(34, 197, 94, 0.25)';
    tCtx.fillRect(colWidth + normX * (colWidth - 4) + 2, gy, 2, 2);

    const by = th - (b / 255) * (th - 6) - 3;
    tCtx.fillStyle = 'rgba(59, 130, 246, 0.25)';
    tCtx.fillRect(colWidth * 2 + normX * (colWidth - 4) + 2, by, 2, 2);
  }

  tCtx.globalCompositeOperation = 'source-over';
  tCtx.font = '10px JetBrains Mono, monospace';
  tCtx.fillStyle = '#EF4444';
  tCtx.fillText('R', 6, 13);
  tCtx.fillStyle = '#22C55E';
  tCtx.fillText('G', colWidth + 6, 13);
  tCtx.fillStyle = '#3B82F6';
  tCtx.fillText('B', colWidth * 2 + 6, 13);
}

export function formatTimecode(seconds: number, fps = 30): string {
  const safeSec = Math.max(0, seconds);
  const totalFrames = Math.floor(safeSec * fps);
  const frames = totalFrames % fps;
  const totalSeconds = Math.floor(safeSec);
  const secs = totalSeconds % 60;
  const totalMins = Math.floor(totalSeconds / 60);
  const mins = totalMins % 60;
  const hours = Math.floor(totalMins / 60);

  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

export function exportSnapshot(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpeg' = 'png',
  quality = 0.95
): void {
  const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const link = document.createElement('a');
  link.download = `kroma_export_${Date.now()}.${format === 'jpeg' ? 'jpg' : 'png'}`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

class KromaAudioEngine {
  private ctx: AudioContext | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isSynthPlaying = false;
  private mediaPool = new Map<string, { el: HTMLVideoElement; url: string }>();

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
  }

  public prime() {
    try {
      this.initCtx();
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.mediaPool.forEach(({ el }) => {
        if (el.paused && el.readyState >= 1) {
          el.muted = true;
          el.play()
            .then(() => {
              el.pause();
            })
            .catch(() => {});
        }
      });
    } catch {
      // Ignore autoplay priming issues
    }
  }

  private getOrCreateMediaEl(clipId: string, url: string): HTMLVideoElement {
    const existing = this.mediaPool.get(clipId);
    if (existing) {
      if (existing.url !== url) {
        existing.el.pause();
        existing.el.src = url;
        existing.el.load();
        existing.url = url;
      }
      return existing.el;
    }

    const el = document.createElement('video');
    el.crossOrigin = 'anonymous';
    el.playsInline = true;
    el.preload = 'auto';
    el.loop = true;
    el.src = url;
    this.mediaPool.set(clipId, { el, url });
    return el;
  }

  private startSynth(volume: number) {
    try {
      this.initCtx();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.isSynthPlaying) {
        if (this.gainNode) {
          this.gainNode.gain.setValueAtTime(Math.max(0, volume * 0.12), this.ctx.currentTime);
        }
        return;
      }

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(Math.max(0, volume * 0.12), this.ctx.currentTime);

      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sine';
      this.osc1.frequency.setValueAtTime(110, this.ctx.currentTime);

      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.setValueAtTime(164.81, this.ctx.currentTime);

      this.osc1.connect(this.gainNode);
      this.osc2.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);

      this.osc1.start();
      this.osc2.start();
      this.isSynthPlaying = true;
    } catch {
      // Autoplay handled silently
    }
  }

  private stopSynth() {
    try {
      if (this.osc1) {
        this.osc1.stop();
        this.osc1.disconnect();
        this.osc1 = null;
      }
      if (this.osc2) {
        this.osc2.stop();
        this.osc2.disconnect();
        this.osc2 = null;
      }
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
      this.isSynthPlaying = false;
    } catch {
      this.isSynthPlaying = false;
    }
  }

  public syncTimeline(
    clips: KromaClip[],
    currentTime: number,
    isPlaying: boolean,
    masterVolume: number
  ) {
    const audioClips = clips.filter((c) => c.trackId === 'audio' || c.kind === 'audio');
    const existingIds = new Set(audioClips.map((c) => c.id));

    // Clean up deleted audio clips
    this.mediaPool.forEach((entry, id) => {
      if (!existingIds.has(id)) {
        entry.el.pause();
        entry.el.removeAttribute('src');
        entry.el.load();
        this.mediaPool.delete(id);
      }
    });

    const activeAudioClips = audioClips.filter(
      (c) => currentTime >= c.start && currentTime < c.start + c.duration
    );

    const activeMediaIds = new Set<string>();
    let hasActiveMediaAudio = false;
    let synthMaxVol = 0;

    for (const clip of activeAudioClips) {
      const clipLocalTime = Math.max(0, currentTime - clip.start);
      const fadeIn = clip.transform?.fadeIn || 0;
      const fadeOut = clip.transform?.fadeOut || 0;
      let fadeMult = 1;
      if (fadeIn > 0 && clipLocalTime < fadeIn) {
        fadeMult *= Math.max(0, clipLocalTime / fadeIn);
      }
      if (fadeOut > 0 && clip.duration - clipLocalTime < fadeOut) {
        fadeMult *= Math.max(0, (clip.duration - clipLocalTime) / fadeOut);
      }

      const clipVol = clip.muted
        ? 0
        : Math.max(0, Math.min(1, (clip.volume ?? 1) * masterVolume * fadeMult));

      if (clip.mediaUrl && !isLikelyImageUrl(clip.mediaUrl)) {
        hasActiveMediaAudio = true;
        activeMediaIds.add(clip.id);

        const el = this.getOrCreateMediaEl(clip.id, clip.mediaUrl);
        const speed = Math.max(0.25, Math.min(4, clip.speed || 1));
        const rawTime = clipLocalTime * speed + (clip.trimStart || 0);
        const safeDur =
          Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Math.max(1, rawTime + 1);
        const targetTime = rawTime % safeDur;

        el.muted = clipVol <= 0.001;
        el.volume = clipVol;
        if (Math.abs(el.playbackRate - speed) > 0.01) {
          el.playbackRate = speed;
        }

        if (isPlaying) {
          if (el.readyState >= 1 && Math.abs(el.currentTime - targetTime) > 0.28 && !el.seeking) {
            el.currentTime = targetTime;
          }
          if (el.paused) {
            el.play().catch(() => {
              // Autoplay blocked silently
            });
          }
        } else {
          if (!el.paused) {
            el.pause();
          }
          if (el.readyState >= 1 && Math.abs(el.currentTime - targetTime) > 0.08 && !el.seeking) {
            el.currentTime = targetTime;
          }
        }
      } else {
        synthMaxVol = Math.max(synthMaxVol, clipVol);
      }
    }

    // Pause inactive media pool elements
    this.mediaPool.forEach((entry, id) => {
      if (!activeMediaIds.has(id) || !isPlaying) {
        if (!entry.el.paused) {
          entry.el.pause();
        }
      }
    });

    // Only play preset synth drone when playing a synth-only clip (and not playing real video audio)
    if (isPlaying && !hasActiveMediaAudio && synthMaxVol > 0.001) {
      this.startSynth(synthMaxVol);
    } else {
      this.stopSynth();
    }
  }

  public play(volume = 0.6) {
    this.startSynth(volume);
  }

  public setVolume(volume: number) {
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(Math.max(0, volume * 0.12), this.ctx.currentTime);
    }
  }

  public stop() {
    this.stopSynth();
    this.mediaPool.forEach(({ el }) => {
      if (!el.paused) {
        el.pause();
      }
    });
  }
}

export const kromaAudio = new KromaAudioEngine();
