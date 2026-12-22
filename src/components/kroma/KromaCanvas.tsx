import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  ActiveTool,
  AspectRatio,
  DrawingStroke,
  KromaClip,
  ShapeConfig,
  Transform,
} from '../../types/kroma';
import {
  evaluateKeyframes,
  getMediaBaseSize,
  renderKromaFrame,
  formatTimecode,
  subscribeMediaReady,
} from '../../utils/kromaEngine';
import { StudioAppId } from './KromaLauncherModal';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Grid,
  MousePointer,
  Move,
  Brush,
  RotateCw,
  Menu,
} from 'lucide-react';

interface KromaCanvasProps {
  activeApp?: StudioAppId;
  aspectRatio: AspectRatio;
  zoomLevel: number;
  onChangeZoom: (zoom: number) => void;
  clips: KromaClip[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  selectedClipId: string | null;
  onSelectClip: (clipId: string | null) => void;
  onOpenContextMenu?: (x: number, y: number, clipId: string | null) => void;
  onUpdateClipTransform: (clipId: string, deltaX: number, deltaY: number) => void;
  onUpdateTransform: (clipId: string, transform: Partial<Transform>) => void;
  onUpdateShapeConfig?: (clipId: string, sc: Partial<ShapeConfig>) => void;
  drawingStrokes: DrawingStroke[];
  onAddDrawingPoint: (x: number, y: number, isNewStroke: boolean) => void;
  activeTool: ActiveTool;
  onChangeTool: (tool: ActiveTool) => void;
  mobile?: boolean;
}

export const KromaCanvas: React.FC<KromaCanvasProps> = ({
  activeApp = 'video',
  aspectRatio,
  zoomLevel,
  onChangeZoom,
  clips,
  currentTime,
  duration,
  isPlaying,
  onTogglePlay,
  onSeek,
  selectedClipId,
  onSelectClip,
  onOpenContextMenu,
  onUpdateClipTransform,
  onUpdateTransform,
  onUpdateShapeConfig,
  drawingStrokes,
  onAddDrawingPoint,
  activeTool,
  onChangeTool,
  mobile = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [guideMode, setGuideMode] = useState<'none' | 'safe' | 'thirds'>('none');
  const [isLooping, setIsLooping] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [snapGuideX, setSnapGuideX] = useState(false);
  const [snapGuideY, setSnapGuideY] = useState(false);
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);
  const dragClipIdRef = useRef<string | null>(null);

  const isPhotoMode = activeApp === 'photo';

  const getLogicalResolution = (ratio: AspectRatio) => {
    switch (ratio) {
      case '9:16':
        return { w: 1080, h: 1920 };
      case '1:1':
        return { w: 1080, h: 1080 };
      case '4:5':
        return { w: 1080, h: 1350 };
      case '2.39:1':
        return { w: 1920, h: 803 };
      case '16:9':
      default:
        return { w: 1920, h: 1080 };
    }
  };

  const { w: logicalWidth, h: logicalHeight } = getLogicalResolution(aspectRatio);

  const hasTransparentClip = clips.some((c) => c.backgroundRemoved && !c.hidden);

  const drawCurrentFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderKromaFrame(
      ctx,
      logicalWidth,
      logicalHeight,
      clips,
      currentTime,
      drawingStrokes,
      selectedClipId,
      isPlaying,
      hasTransparentClip
    );
  }, [logicalWidth, logicalHeight, clips, currentTime, drawingStrokes, selectedClipId, isPlaying, hasTransparentClip]);

  useEffect(() => {
    drawCurrentFrame();
  }, [drawCurrentFrame]);

  useEffect(() => {
    return subscribeMediaReady(() => {
      drawCurrentFrame();
    });
  }, [drawCurrentFrame]);

  const getCanvasCoordsFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = logicalWidth / rect.width;
    const scaleY = logicalHeight / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) =>
    getCanvasCoordsFromClient(e.clientX, e.clientY);

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;

  const getClipBounds = useCallback(
    (clip: KromaClip) => {
      if (clip.kind === 'shape' && clip.shapeConfig) {
        return {
          w: clip.shapeConfig.width,
          h: clip.shapeConfig.height,
          baseW: clip.shapeConfig.width,
          baseH: clip.shapeConfig.height,
          offsetX: 0,
          offsetY: 0,
        };
      }
      if (clip.kind === 'text' && clip.textConfig) {
        const cfg = clip.textConfig;
        const rawText =
          cfg.textTransform === 'uppercase'
            ? (cfg.text || 'TEXT').toUpperCase()
            : cfg.textTransform === 'lowercase'
            ? (cfg.text || 'TEXT').toLowerCase()
            : cfg.text || 'TEXT';
        const lines = rawText.split('\n');
        const lineSpacing = cfg.fontSize * (cfg.lineHeight || 1.2);

        let maxW = 0;
        const ctx = canvasRef.current?.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.font = `${cfg.fontStyle || 'normal'} ${cfg.fontWeight} ${cfg.fontSize}px "${cfg.fontFamily}", sans-serif`;
          if ('letterSpacing' in ctx) {
            (ctx as unknown as { letterSpacing: string }).letterSpacing = `${cfg.letterSpacing || 0}px`;
          }
          for (const line of lines) {
            const lw = ctx.measureText(line).width;
            if (lw > maxW) maxW = lw;
          }
          ctx.restore();
        } else {
          const maxLen = Math.max(3, ...lines.map((l) => l.length));
          maxW = cfg.fontSize * maxLen * 0.58;
        }

        const padX = cfg.backgroundOpacity && cfg.backgroundOpacity > 0 ? (cfg.backgroundPadding ?? 12) * 2.4 : 24;
        const padY = cfg.backgroundOpacity && cfg.backgroundOpacity > 0 ? (cfg.backgroundPadding ?? 12) * 1.4 : 18;
        const w = Math.max(80, maxW + padX);
        const h = Math.max(54, lines.length * lineSpacing + padY);
        return { w, h, baseW: w, baseH: h, offsetX: 0, offsetY: 0 };
      }

      const { w: drawW, h: drawH } = getMediaBaseSize(clip, logicalWidth, logicalHeight);
      const cT = Math.max(0, Math.min(0.9, clip.transform.cropTop || 0));
      const cR = Math.max(0, Math.min(0.9, clip.transform.cropRight || 0));
      const cB = Math.max(0, Math.min(0.9, clip.transform.cropBottom || 0));
      const cL = Math.max(0, Math.min(0.9, clip.transform.cropLeft || 0));
      const flipSignX = clip.transform.flipX ? -1 : 1;
      const flipSignY = clip.transform.flipY ? -1 : 1;

      return {
        w: Math.max(20, drawW * (1 - cL - cR)),
        h: Math.max(20, drawH * (1 - cT - cB)),
        baseW: drawW,
        baseH: drawH,
        offsetX: ((cL - cR) / 2) * drawW * flipSignX,
        offsetY: ((cT - cB) / 2) * drawH * flipSignY,
      };
    },
    [logicalWidth, logicalHeight]
  );

  const hitTestClip = useCallback(
    (canvasX: number, canvasY: number): KromaClip | null => {
      const trackWeights: Record<string, number> = { v1: 100, v2: 200, text: 300, audio: 0 };
      const candidates = clips
        .filter((c) => {
          if (c.hidden || c.kind === 'audio' || c.kind === 'backdrop') return false;
          if (!isPhotoMode && (currentTime < c.start || currentTime > c.start + c.duration)) {
            return false;
          }
          return true;
        })
        .sort((a, b) => {
          const wa = typeof a.zIndex === 'number' ? a.zIndex : trackWeights[a.trackId] ?? 100;
          const wb = typeof b.zIndex === 'number' ? b.zIndex : trackWeights[b.trackId] ?? 100;
          return wa - wb;
        });

      for (let i = candidates.length - 1; i >= 0; i--) {
        const c = candidates[i];
        const localTime = Math.max(0, currentTime - c.start);
        const kf = !isPhotoMode
          ? evaluateKeyframes(
              c.keyframes,
              localTime,
              c.duration,
              c.easing || 'ease-in-out',
              Boolean(c.animationLoop)
            )
          : null;
        const effX = kf ? kf.x : c.transform.x;
        const effY = kf ? kf.y : c.transform.y;
        const effScale = Math.max(0.05, kf ? kf.scale : c.transform.scale || 1);
        const effRot = ((kf ? kf.rotation : c.transform.rotation || 0) * Math.PI) / 180;

        const dx = canvasX - (logicalWidth / 2 + effX);
        const dy = canvasY - (logicalHeight / 2 + effY);
        const cos = Math.cos(-effRot);
        const sin = Math.sin(-effRot);
        const lx = (dx * cos - dy * sin) / effScale;
        const ly = (dx * sin + dy * cos) / effScale;

        const { w, h, offsetX, offsetY } = getClipBounds(c);
        const pad = c.kind === 'shape' || c.kind === 'text' ? 12 : 0;
        if (Math.abs(lx - offsetX) <= w / 2 + pad && Math.abs(ly - offsetY) <= h / 2 + pad) {
          return c;
        }
      }
      return null;
    },
    [clips, isPhotoMode, currentTime, logicalWidth, logicalHeight, getClipBounds]
  );

  const beginCanvasPointer = (clientX: number, clientY: number) => {
    const coords = getCanvasCoordsFromClient(clientX, clientY);
    setIsDragging(true);
    lastMousePos.current = { x: clientX, y: clientY };

    if (activeTool === 'brush') {
      dragClipIdRef.current = null;
      onAddDrawingPoint(coords.x, coords.y, true);
      return;
    }

    const hit = hitTestClip(coords.x, coords.y);
    onSelectClip(hit ? hit.id : null);
    dragClipIdRef.current = hit ? hit.id : null;
  };

  const moveCanvasPointer = (clientX: number, clientY: number) => {
    if (!isDragging || isResizing || isRotating) return;
    const coords = getCanvasCoordsFromClient(clientX, clientY);

    if (activeTool === 'brush') {
      onAddDrawingPoint(coords.x, coords.y, false);
    } else if (
      (activeTool === 'transform' || activeTool === 'select') &&
      lastMousePos.current
    ) {
      const targetId = dragClipIdRef.current || selectedClip?.id;
      const targetClip = targetId ? clips.find((c) => c.id === targetId) : null;
      if (!targetClip) return;
      const deltaX =
        (clientX - lastMousePos.current.x) *
        (logicalWidth / (canvasRef.current?.clientWidth || 1));
      const deltaY =
        (clientY - lastMousePos.current.y) *
        (logicalHeight / (canvasRef.current?.clientHeight || 1));
      const nextX = targetClip.transform.x + deltaX;
      const nextY = targetClip.transform.y + deltaY;
      setSnapGuideX(Math.abs(nextX) < 16);
      setSnapGuideY(Math.abs(nextY) < 16);
      onUpdateClipTransform(targetClip.id, deltaX, deltaY);
      lastMousePos.current = { x: clientX, y: clientY };
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    beginCanvasPointer(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    beginCanvasPointer(touch.clientX, touch.clientY);
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCanvasCoords(e);
    const hit = hitTestClip(coords.x, coords.y);
    if (hit) {
      onSelectClip(hit.id);
    }
    onOpenContextMenu?.(e.clientX, e.clientY, hit ? hit.id : null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    moveCanvasPointer(e.clientX, e.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length !== 1) return;
    if (isDragging && (activeTool === 'brush' || dragClipIdRef.current)) {
      e.preventDefault();
    }
    const touch = e.touches[0];
    moveCanvasPointer(touch.clientX, touch.clientY);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setSnapGuideX(false);
    setSnapGuideY(false);
    lastMousePos.current = null;
    dragClipIdRef.current = null;
  };

  const stepFrame = (direction: number) => {
    const newTime = Math.max(0, Math.min(duration, currentTime + direction * (1 / 30)));
    onSeek(newTime);
  };

  const aspectClass = () => {
    switch (aspectRatio) {
      case '9:16':
        return 'aspect-[9/16] h-full max-h-full';
      case '1:1':
        return 'aspect-square h-full max-h-full';
      case '4:5':
        return 'aspect-[4/5] h-full max-h-full';
      case '2.39:1':
        return 'aspect-[2.39/1] w-full max-w-4xl';
      case '16:9':
      default:
        return 'aspect-[16/9] max-h-full max-w-full';
    }
  };

  const tools = [
    {
      id: 'select' as ActiveTool,
      label: 'Select & Move (V)',
      icon: <MousePointer className="w-3.5 h-3.5" />,
    },
    {
      id: 'transform' as ActiveTool,
      label: 'Transform / Resize (T)',
      icon: <Move className="w-3.5 h-3.5" />,
    },
    {
      id: 'brush' as ActiveTool,
      label: 'Brush (B)',
      icon: <Brush className="w-3.5 h-3.5" />,
    },
  ];

  const isClipActiveAtPlayhead =
    selectedClip &&
    !selectedClip.hidden &&
    selectedClip.kind !== 'audio' &&
    selectedClip.kind !== 'backdrop' &&
    (isPhotoMode ||
      (currentTime >= selectedClip.start &&
        currentTime <= selectedClip.start + selectedClip.duration));

  let overlayBox: {
    leftPct: number;
    topPct: number;
    widthPct: number;
    heightPct: number;
    scaledW: number;
    scaledH: number;
    rotation: number;
    scale: number;
    centerNormX: number;
    centerNormY: number;
    isNearFullFrame: boolean;
    isNearBottom: boolean;
  } | null = null;

  if (selectedClip && isClipActiveAtPlayhead && !isPlaying && activeTool !== 'brush') {
    const localTime = Math.max(0, currentTime - selectedClip.start);
    const kfValues = !isPhotoMode
      ? evaluateKeyframes(
          selectedClip.keyframes,
          localTime,
          selectedClip.duration,
          selectedClip.easing || 'ease-in-out',
          Boolean(selectedClip.animationLoop)
        )
      : null;

    const effX = kfValues ? kfValues.x : selectedClip.transform.x;
    const effY = kfValues ? kfValues.y : selectedClip.transform.y;
    const effScale = kfValues ? kfValues.scale : selectedClip.transform.scale;
    const effRotation = kfValues ? kfValues.rotation : selectedClip.transform.rotation;

    const { w: visW, h: visH, offsetX, offsetY } = getClipBounds(selectedClip);

    const rotRad = (effRotation * Math.PI) / 180;
    const rotOffX = (offsetX * Math.cos(rotRad) - offsetY * Math.sin(rotRad)) * effScale;
    const rotOffY = (offsetX * Math.sin(rotRad) + offsetY * Math.cos(rotRad)) * effScale;

    const scaledW = visW * effScale;
    const scaledH = visH * effScale;
    const centerX = logicalWidth / 2 + effX + rotOffX;
    const centerY = logicalHeight / 2 + effY + rotOffY;
    const widthPct = (scaledW / logicalWidth) * 100;
    const heightPct = (scaledH / logicalHeight) * 100;
    const topPct = ((centerY - scaledH / 2) / logicalHeight) * 100;

    overlayBox = {
      leftPct: ((centerX - scaledW / 2) / logicalWidth) * 100,
      topPct,
      widthPct,
      heightPct,
      scaledW: Math.round(scaledW),
      scaledH: Math.round(scaledH),
      rotation: effRotation,
      scale: effScale,
      centerNormX: centerX / logicalWidth,
      centerNormY: centerY / logicalHeight,
      isNearFullFrame: widthPct >= 94 && heightPct >= 94,
      isNearBottom: topPct + heightPct >= 90,
    };
  }

  const getEventClientPoint = (
    e: React.MouseEvent | React.TouchEvent
  ): { x: number; y: number } | null => {
    if ('touches' in e) {
      const t = e.touches[0] || e.changedTouches[0];
      return t ? { x: t.clientX, y: t.clientY } : null;
    }
    return { x: e.clientX, y: e.clientY };
  };

  const attachDragListeners = (
    onMove: (clientX: number, clientY: number, shiftKey: boolean) => void,
    onEnd: () => void
  ) => {
    const onWinMouseMove = (moveEvt: MouseEvent) =>
      onMove(moveEvt.clientX, moveEvt.clientY, moveEvt.shiftKey);
    const onWinTouchMove = (touchEvt: TouchEvent) => {
      if (touchEvt.touches.length === 0) return;
      touchEvt.preventDefault();
      onMove(touchEvt.touches[0].clientX, touchEvt.touches[0].clientY, false);
    };
    const cleanup = () => {
      onEnd();
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', onWinTouchMove);
      window.removeEventListener('touchend', cleanup);
      window.removeEventListener('touchcancel', cleanup);
    };
    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', onWinTouchMove, { passive: false });
    window.addEventListener('touchend', cleanup);
    window.addEventListener('touchcancel', cleanup);
  };

  const startCornerResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (!('touches' in e)) e.preventDefault();
    const pt = getEventClientPoint(e);
    if (!pt || !selectedClip || !overlayBox || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startDist = Math.max(
      12,
      Math.hypot(pt.x - centerClientX, pt.y - centerClientY)
    );
    const startScale = selectedClip.transform.scale || 1;
    const targetClipId = selectedClip.id;

    setIsResizing(true);

    attachDragListeners(
      (clientX, clientY) => {
        const distNow = Math.max(
          8,
          Math.hypot(clientX - centerClientX, clientY - centerClientY)
        );
        const nextScale = Math.max(
          0.1,
          Math.min(4.0, Number((startScale * (distNow / startDist)).toFixed(2)))
        );
        onUpdateTransform(targetClipId, { scale: nextScale });
      },
      () => setIsResizing(false)
    );
  };

  const startSideResize = (
    e: React.MouseEvent | React.TouchEvent,
    edge: 'left' | 'right' | 'top' | 'bottom'
  ) => {
    e.stopPropagation();
    if (!('touches' in e)) e.preventDefault();
    const pt = getEventClientPoint(e);
    if (!pt || !selectedClip || !overlayBox || !stageRef.current) return;

    const targetClipId = selectedClip.id;
    const rect = stageRef.current.getBoundingClientRect();
    const pxToLogicalX = logicalWidth / Math.max(1, rect.width);
    const pxToLogicalY = logicalHeight / Math.max(1, rect.height);
    const startX = pt.x;
    const startY = pt.y;
    const rotRad = ((selectedClip.transform.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(-rotRad);
    const sin = Math.sin(-rotRad);
    const scale = Math.max(0.05, selectedClip.transform.scale || 1);

    setIsResizing(true);

    if (selectedClip.kind === 'shape' && selectedClip.shapeConfig && onUpdateShapeConfig) {
      const startW = selectedClip.shapeConfig.width;
      const startH = selectedClip.shapeConfig.height;

      attachDragListeners(
        (clientX, clientY) => {
          const dx = (clientX - startX) * pxToLogicalX;
          const dy = (clientY - startY) * pxToLogicalY;
          const localDx = (dx * cos - dy * sin) / scale;
          const localDy = (dx * sin + dy * cos) / scale;

          if (edge === 'right') {
            onUpdateShapeConfig(targetClipId, {
              width: Math.max(40, Math.min(2400, Math.round(startW + localDx * 2))),
            });
          } else if (edge === 'left') {
            onUpdateShapeConfig(targetClipId, {
              width: Math.max(40, Math.min(2400, Math.round(startW - localDx * 2))),
            });
          } else if (edge === 'bottom') {
            onUpdateShapeConfig(targetClipId, {
              height: Math.max(20, Math.min(2400, Math.round(startH + localDy * 2))),
            });
          } else if (edge === 'top') {
            onUpdateShapeConfig(targetClipId, {
              height: Math.max(20, Math.min(2400, Math.round(startH - localDy * 2))),
            });
          }
        },
        () => setIsResizing(false)
      );
      return;
    }

    // For images & videos: Canva-style non-destructive edge cropping (keeps image pixels locked!)
    if (selectedClip.kind === 'image' || selectedClip.kind === 'video') {
      const { baseW, baseH } = getClipBounds(selectedClip);
      const startTop = selectedClip.transform.cropTop || 0;
      const startRight = selectedClip.transform.cropRight || 0;
      const startBottom = selectedClip.transform.cropBottom || 0;
      const startLeft = selectedClip.transform.cropLeft || 0;
      const flipSignX = selectedClip.transform.flipX ? -1 : 1;
      const flipSignY = selectedClip.transform.flipY ? -1 : 1;
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

      attachDragListeners(
        (clientX, clientY) => {
          const dx = (clientX - startX) * pxToLogicalX;
          const dy = (clientY - startY) * pxToLogicalY;
          const localDx = ((dx * cos - dy * sin) / scale) * flipSignX;
          const localDy = ((dx * sin + dy * cos) / scale) * flipSignY;

          if (edge === 'bottom') {
            const nextB = clamp(startBottom - localDy / Math.max(1, baseH), 0, 0.9 - startTop);
            onUpdateTransform(targetClipId, { cropBottom: Number(nextB.toFixed(4)) });
          } else if (edge === 'top') {
            const nextT = clamp(startTop + localDy / Math.max(1, baseH), 0, 0.9 - startBottom);
            onUpdateTransform(targetClipId, { cropTop: Number(nextT.toFixed(4)) });
          } else if (edge === 'right') {
            const nextR = clamp(startRight - localDx / Math.max(1, baseW), 0, 0.9 - startLeft);
            onUpdateTransform(targetClipId, { cropRight: Number(nextR.toFixed(4)) });
          } else if (edge === 'left') {
            const nextL = clamp(startLeft + localDx / Math.max(1, baseW), 0, 0.9 - startRight);
            onUpdateTransform(targetClipId, { cropLeft: Number(nextL.toFixed(4)) });
          }
        },
        () => setIsResizing(false)
      );
      return;
    }

    // For text layers: smoothly scale proportionally
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startDist = Math.max(12, Math.hypot(pt.x - centerClientX, pt.y - centerClientY));
    const startScale = selectedClip.transform.scale || 1;

    attachDragListeners(
      (clientX, clientY) => {
        const distNow = Math.max(8, Math.hypot(clientX - centerClientX, clientY - centerClientY));
        const nextScale = Math.max(0.1, Math.min(4.0, Number((startScale * (distNow / startDist)).toFixed(2))));
        onUpdateTransform(targetClipId, { scale: nextScale });
      },
      () => setIsResizing(false)
    );
  };

  const startMoveFromHandle = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (!('touches' in e)) e.preventDefault();
    const pt = getEventClientPoint(e);
    if (!pt || !selectedClip || !stageRef.current) return;

    const targetClipId = selectedClip.id;
    let prevX = pt.x;
    let prevY = pt.y;
    let curX = selectedClip.transform.x;
    let curY = selectedClip.transform.y;
    setIsDragging(true);

    attachDragListeners(
      (clientX, clientY) => {
        const rect = stageRef.current?.getBoundingClientRect();
        const dx = (clientX - prevX) * (logicalWidth / Math.max(1, rect?.width || 1));
        const dy = (clientY - prevY) * (logicalHeight / Math.max(1, rect?.height || 1));
        prevX = clientX;
        prevY = clientY;
        curX += dx;
        curY += dy;
        setSnapGuideX(Math.abs(curX) < 16);
        setSnapGuideY(Math.abs(curY) < 16);
        onUpdateClipTransform(targetClipId, dx, dy);
      },
      () => {
        setIsDragging(false);
        setSnapGuideX(false);
        setSnapGuideY(false);
      }
    );
  };

  const startRotate = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    if (!('touches' in e)) e.preventDefault();
    const pt = getEventClientPoint(e);
    if (!pt || !selectedClip || !overlayBox || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startAngle = Math.atan2(pt.y - centerClientY, pt.x - centerClientX);
    const startRotation = selectedClip.transform.rotation || 0;
    const targetClipId = selectedClip.id;

    setIsRotating(true);

    attachDragListeners(
      (clientX, clientY, shiftKey) => {
        const curAngle = Math.atan2(clientY - centerClientY, clientX - centerClientX);
        const deltaDeg = ((curAngle - startAngle) * 180) / Math.PI;
        let nextRot = Math.round(startRotation + deltaDeg);
        if (shiftKey) {
          nextRot = Math.round(nextRot / 15) * 15;
        } else {
          for (const snap of [-180, -90, 0, 90, 180]) {
            if (Math.abs(nextRot - snap) <= 3) {
              nextRot = snap;
              break;
            }
          }
        }
        while (nextRot > 180) nextRot -= 360;
        while (nextRot < -180) nextRot += 360;
        onUpdateTransform(targetClipId, { rotation: nextRot });
      },
      () => setIsRotating(false)
    );
  };

  return (
    <div
      className={`flex-1 flex flex-col min-w-0 min-h-0 select-none overflow-hidden ${
        mobile ? 'bg-[#111111]' : 'bg-[#232323] border border-[#353535]'
      }`}
    >
      {/* Docked Premiere Pro Program Monitor Tab Bar (Desktop) */}
      {!mobile && (
        <div className="h-[28px] bg-[#1C1C1C] border-b border-[#353535] px-2 flex items-center justify-between shrink-0">
          <div className="h-full px-2.5 flex items-center gap-1.5 border-b-2 border-[#1473E6] text-[11.5px] font-medium text-[#EBEBEB] bg-[#232323]">
            <span>{isPhotoMode ? 'Canvas' : 'Program: Sequence 01'}</span>
            <Menu className="w-3 h-3 text-[#7E7E7E] ml-1" />
          </div>
          <span className="text-[10.5px] font-mono text-[#8A8A8A] tabular-nums pr-1">
            {logicalWidth} × {logicalHeight}
          </span>
        </div>
      )}

      {/* Preview Stage */}
      <div
        className={`flex-1 flex items-center justify-center min-h-0 overflow-hidden ${
          mobile ? 'p-3 bg-[#111111]' : 'p-7 bg-[#161616]'
        }`}
      >
        <div
          ref={stageRef}
          className={`relative border border-[#2E2E2E] flex items-center justify-center transition-transform duration-150 overflow-visible ${
            hasTransparentClip ? 'bg-[#1b1b1e]' : 'bg-black'
          } ${aspectClass()}`}
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'center center',
            ...(hasTransparentClip
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, #262626 25%, transparent 25%), linear-gradient(-45deg, #262626 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #262626 75%), linear-gradient(-45deg, transparent 75%, #262626 75%)',
                  backgroundSize: '20px 20px',
                  backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                }
              : {}),
          }}
        >
          <canvas
            ref={canvasRef}
            width={logicalWidth}
            height={logicalHeight}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleMouseUp}
            onTouchCancel={handleMouseUp}
            onContextMenu={handleContextMenu}
            className={`w-full h-full object-contain touch-none ${
              activeTool === 'brush'
                ? 'cursor-crosshair'
                : activeTool === 'transform'
                ? 'cursor-move'
                : 'cursor-default'
            }`}
          />

          {/* Subtle empty-canvas prompt when no media has been added yet */}
          {clips.filter((c) => c.kind !== 'audio' && !c.hidden).length === 0 && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10">
              <div className="text-center px-6">
                <p className="text-[12.5px] font-medium text-[#8E8E8E]">
                  {isPhotoMode ? 'Import an image to start editing' : 'Import media to start editing'}
                </p>
                <p className="text-[11px] text-[#5C5C5C] mt-1">
                  {isPhotoMode
                    ? 'Use the Images panel or Layers panel below'
                    : 'Use the Media panel on the left to add files'}
                </p>
              </div>
            </div>
          )}

          {/* Canva-style Magenta Center Snap Guides */}
          {snapGuideX && (
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-[#E83E8C] pointer-events-none z-20" />
          )}
          {snapGuideY && (
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-[#E83E8C] pointer-events-none z-20" />
          )}

          {/* Canva-Style Selection Box: Purple Border, White Circular Corner Handles, Pill Edge Handles, Bottom Rotate & Move Circles */}
          {overlayBox && (
            <div
              className="absolute pointer-events-none z-30 border-[1.5px] border-[#8B3DFF]"
              style={{
                left: `${overlayBox.leftPct}%`,
                top: `${overlayBox.topPct}%`,
                width: `${overlayBox.widthPct}%`,
                height: `${overlayBox.heightPct}%`,
                transform: `rotate(${overlayBox.rotation}deg)`,
                transformOrigin: 'center center',
              }}
            >
              {/* Live Size / Scale / Angle Tooltip */}
              {(isResizing || isRotating || isDragging) && (
                <div className="absolute -top-9 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-[4px] bg-[#18181B]/95 border border-white/15 shadow-lg font-mono text-[10.5px] font-semibold text-white whitespace-nowrap">
                  {isRotating
                    ? `${overlayBox.rotation}°`
                    : isResizing
                    ? `${overlayBox.scaledW} × ${overlayBox.scaledH}`
                    : `${Math.round(selectedClip?.transform.x ?? 0)}, ${Math.round(selectedClip?.transform.y ?? 0)}`}
                </div>
              )}

              {/* 4 Corner White Circular Handles (Canva proportional scale) */}
              <button
                type="button"
                onMouseDown={startCornerResize}
                onTouchStart={startCornerResize}
                className={`pointer-events-auto touch-none absolute rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] hover:ring-2 hover:ring-[#8B3DFF] hover:border-[#8B3DFF] cursor-nwse-resize transition-transform hover:scale-110 ${
                  mobile ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]'
                } ${
                  overlayBox.isNearFullFrame
                    ? mobile ? '-top-[6px] -left-[6px]' : '-top-[5px] -left-[5px]'
                    : mobile ? '-top-[9px] -left-[9px]' : '-top-[6.5px] -left-[6.5px]'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                onTouchStart={startCornerResize}
                className={`pointer-events-auto touch-none absolute rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] hover:ring-2 hover:ring-[#8B3DFF] hover:border-[#8B3DFF] cursor-nesw-resize transition-transform hover:scale-110 ${
                  mobile ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]'
                } ${
                  overlayBox.isNearFullFrame
                    ? mobile ? '-top-[6px] -right-[6px]' : '-top-[5px] -right-[5px]'
                    : mobile ? '-top-[9px] -right-[9px]' : '-top-[6.5px] -right-[6.5px]'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                onTouchStart={startCornerResize}
                className={`pointer-events-auto touch-none absolute rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] hover:ring-2 hover:ring-[#8B3DFF] hover:border-[#8B3DFF] cursor-nesw-resize transition-transform hover:scale-110 ${
                  mobile ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]'
                } ${
                  overlayBox.isNearFullFrame
                    ? mobile ? '-bottom-[6px] -left-[6px]' : '-bottom-[5px] -left-[5px]'
                    : mobile ? '-bottom-[9px] -left-[9px]' : '-bottom-[6.5px] -left-[6.5px]'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                onTouchStart={startCornerResize}
                className={`pointer-events-auto touch-none absolute rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] hover:ring-2 hover:ring-[#8B3DFF] hover:border-[#8B3DFF] cursor-nwse-resize transition-transform hover:scale-110 ${
                  mobile ? 'w-[18px] h-[18px]' : 'w-[13px] h-[13px]'
                } ${
                  overlayBox.isNearFullFrame
                    ? mobile ? '-bottom-[6px] -right-[6px]' : '-bottom-[5px] -right-[5px]'
                    : mobile ? '-bottom-[9px] -right-[9px]' : '-bottom-[6.5px] -right-[6.5px]'
                }`}
                title="Drag corner to resize"
              />

              {/* 4 Side White Pill Handles (Canva crop pills for images/videos, resize pills for shapes) */}
              <>
                <button
                  type="button"
                  onMouseDown={(e) => startSideResize(e, 'top')}
                  onTouchStart={(e) => startSideResize(e, 'top')}
                  className={`pointer-events-auto touch-none absolute left-1/2 -translate-x-1/2 rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_3px_rgba(0,0,0,0.4)] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] cursor-ns-resize transition-colors ${
                    mobile ? 'w-[28px] h-[10px]' : 'w-[22px] h-[7px]'
                  } ${
                    overlayBox.isNearFullFrame ? 'top-[2px]' : mobile ? '-top-[5px]' : '-top-[4px]'
                  }`}
                  title={selectedClip?.kind === 'image' || selectedClip?.kind === 'video' ? 'Drag to crop top edge' : 'Resize height'}
                />
                <button
                  type="button"
                  onMouseDown={(e) => startSideResize(e, 'bottom')}
                  onTouchStart={(e) => startSideResize(e, 'bottom')}
                  className={`pointer-events-auto touch-none absolute left-1/2 -translate-x-1/2 rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_3px_rgba(0,0,0,0.4)] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] cursor-ns-resize transition-colors ${
                    mobile ? 'w-[28px] h-[10px]' : 'w-[22px] h-[7px]'
                  } ${
                    overlayBox.isNearFullFrame ? 'bottom-[2px]' : mobile ? '-bottom-[5px]' : '-bottom-[4px]'
                  }`}
                  title={selectedClip?.kind === 'image' || selectedClip?.kind === 'video' ? 'Drag to crop bottom edge' : 'Resize height'}
                />
                <button
                  type="button"
                  onMouseDown={(e) => startSideResize(e, 'left')}
                  onTouchStart={(e) => startSideResize(e, 'left')}
                  className={`pointer-events-auto touch-none absolute top-1/2 -translate-y-1/2 rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_3px_rgba(0,0,0,0.4)] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] cursor-ew-resize transition-colors ${
                    mobile ? 'w-[10px] h-[28px]' : 'w-[7px] h-[22px]'
                  } ${
                    overlayBox.isNearFullFrame ? 'left-[2px]' : mobile ? '-left-[5px]' : '-left-[4px]'
                  }`}
                  title={selectedClip?.kind === 'image' || selectedClip?.kind === 'video' ? 'Drag to crop left edge' : 'Resize width'}
                />
                <button
                  type="button"
                  onMouseDown={(e) => startSideResize(e, 'right')}
                  onTouchStart={(e) => startSideResize(e, 'right')}
                  className={`pointer-events-auto touch-none absolute top-1/2 -translate-y-1/2 rounded-full bg-white border border-[#9CA3AF]/70 shadow-[0_1px_3px_rgba(0,0,0,0.4)] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] cursor-ew-resize transition-colors ${
                    mobile ? 'w-[10px] h-[28px]' : 'w-[7px] h-[22px]'
                  } ${
                    overlayBox.isNearFullFrame ? 'right-[2px]' : mobile ? '-right-[5px]' : '-right-[4px]'
                  }`}
                  title={selectedClip?.kind === 'image' || selectedClip?.kind === 'video' ? 'Drag to crop right edge' : 'Resize width'}
                />
              </>

              {/* Bottom Floating Rotate & Move Circle Buttons (signature Canva layout) */}
              <div
                className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-2.5 ${
                  overlayBox.isNearFullFrame || overlayBox.isNearBottom
                    ? 'bottom-3'
                    : mobile ? '-bottom-[44px]' : '-bottom-[38px]'
                }`}
              >
                <button
                  type="button"
                  onMouseDown={startRotate}
                  onTouchStart={startRotate}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (selectedClip) onUpdateTransform(selectedClip.id, { rotation: 0 });
                  }}
                  className={`pointer-events-auto touch-none rounded-full bg-white border border-[#D1D5DB] shadow-[0_2px_6px_rgba(0,0,0,0.35)] flex items-center justify-center text-[#1F2937] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] hover:text-white cursor-grab active:cursor-grabbing transition-colors ${
                    mobile ? 'w-[32px] h-[32px]' : 'w-[26px] h-[26px]'
                  }`}
                  title="Drag to rotate (Shift: 15° snap · Double-click: reset)"
                >
                  <RotateCw className={mobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
                </button>
                <button
                  type="button"
                  onMouseDown={startMoveFromHandle}
                  onTouchStart={startMoveFromHandle}
                  className={`pointer-events-auto touch-none rounded-full bg-white border border-[#D1D5DB] shadow-[0_2px_6px_rgba(0,0,0,0.35)] flex items-center justify-center text-[#1F2937] hover:bg-[#8B3DFF] hover:border-[#8B3DFF] hover:text-white cursor-move transition-colors ${
                    mobile ? 'w-[32px] h-[32px]' : 'w-[26px] h-[26px]'
                  }`}
                  title="Drag to move"
                >
                  <Move className={mobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} />
                </button>
              </div>
            </div>
          )}

          {/* Composition Guides */}
          {guideMode !== 'none' && (
            <div className="absolute inset-0 pointer-events-none z-10">
              {guideMode === 'thirds' && (
                <>
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/25" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/25" />
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/25" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/25" />
                </>
              )}
              {guideMode === 'safe' && (
                <>
                  <div className="absolute inset-[5%] border border-white/25 border-dashed" />
                  <div className="absolute inset-[10%] border border-white/20 border-dashed" />
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Premiere Pro Transport & Monitor Controls Strip */}
      <div
        className={`${
          mobile
            ? 'h-[42px] bg-[#171717] border-t border-[#2A2A2A] px-2.5'
            : 'h-[36px] bg-[#232323] border-t border-[#353535] px-3'
        } flex items-center justify-between gap-2 shrink-0`}
      >
        {/* Left: Blue Timecode Readout + Tools */}
        <div className="flex items-center gap-1.5 min-w-0">
          {!isPhotoMode && (
            <div
              className={`font-mono font-medium tabular-nums text-[#378EF0] ${
                mobile
                  ? 'text-[11px] whitespace-nowrap'
                  : 'text-[12px] pr-2 border-r border-[#353535] hidden sm:block'
              }`}
            >
              {formatTimecode(currentTime)}
              {mobile && <span className="text-[#6E6E6E]"> / {formatTimecode(duration)}</span>}
            </div>
          )}

          {!mobile && (
            <div className="flex items-center gap-0.5">
            {tools.map((t) => {
              const isActive = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onChangeTool(t.id)}
                  className={`p-1 rounded-[2px] border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#1473E6]/25 border-[#1473E6] text-[#EBEBEB]'
                      : 'border-transparent text-[#9E9E9E] hover:text-white hover:bg-[#323232]'
                  }`}
                  title={t.label}
                >
                  {t.icon}
                </button>
              );
            })}
            </div>
          )}

          <button
            onClick={() => {
              if (guideMode === 'none') setGuideMode('thirds');
              else if (guideMode === 'thirds') setGuideMode('safe');
              else setGuideMode('none');
            }}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] border text-[10.5px] transition-colors cursor-pointer ${
              guideMode !== 'none'
                ? 'bg-[#353535] border-[#4A4A4A] text-white'
                : 'border-transparent text-[#9E9E9E] hover:text-white hover:bg-[#323232]'
            }`}
            title="Grid & safe area guides"
          >
            <Grid className="w-3 h-3" />
            <span className="hidden md:inline">
              {guideMode === 'none' ? 'Guides' : guideMode === 'thirds' ? 'Thirds' : 'Safe'}
            </span>
          </button>
        </div>

        {/* Center: Flat NLE Transport Controls */}
        {isPhotoMode ? (
          <div className="font-mono text-[11px] text-[#A8A8A8] tabular-nums">
            {selectedClip ? `${Math.round((selectedClip.transform.scale || 1) * 100)}% scale` : 'No layer selected'}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <button
              onClick={() => stepFrame(-1)}
              className="p-1 rounded-[2px] text-[#B8B8B8] hover:text-white hover:bg-[#323232] transition-colors cursor-pointer"
              title="Step back 1 frame"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onTogglePlay}
              className="w-7 h-6 rounded-[2px] bg-[#323232] hover:bg-[#1473E6] border border-[#454545] hover:border-[#1473E6] text-[#EBEBEB] flex items-center justify-center transition-colors cursor-pointer"
              title="Play / Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => stepFrame(1)}
              className="p-1 rounded-[2px] text-[#B8B8B8] hover:text-white hover:bg-[#323232] transition-colors cursor-pointer"
              title="Step forward 1 frame"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <span className="font-mono text-[11px] tabular-nums pl-2 text-[#8C8C8C] hidden md:inline">
              {formatTimecode(duration)}
            </span>
          </div>
        )}

        {/* Right: Loop & Zoom */}
        <div className="flex items-center gap-1.5">
          {!isPhotoMode && (
            <button
              onClick={() => setIsLooping(!isLooping)}
              className={`p-1 rounded-[2px] border transition-colors cursor-pointer ${
                isLooping
                  ? 'text-[#378EF0] bg-[#1473E6]/15 border-[#1473E6]/60'
                  : 'border-transparent text-[#8C8C8C] hover:text-white hover:bg-[#323232]'
              }`}
              title="Loop playback"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}

          {!mobile && (
            <select
              value={zoomLevel}
              onChange={(e) => onChangeZoom(Number(e.target.value))}
              className="bg-[#181818] border border-[#3E3E3E] text-[#D4D4D4] text-[10.5px] font-mono rounded-[2px] px-1.5 py-0.5 outline-none cursor-pointer"
              title="Monitor zoom"
            >
              <option value={0.5}>50%</option>
              <option value={0.75}>75%</option>
              <option value={1}>Fit</option>
              <option value={1.25}>125%</option>
            </select>
          )}
        </div>
      </div>
    </div>
  );
};
