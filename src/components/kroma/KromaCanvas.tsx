import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  ActiveTool,
  AspectRatio,
  DrawingStroke,
  KromaClip,
  Transform,
} from '../../types/kroma';
import {
  evaluateKeyframes,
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
  onUpdateClipTransform: (clipId: string, deltaX: number, deltaY: number) => void;
  onUpdateTransform: (clipId: string, transform: Partial<Transform>) => void;
  drawingStrokes: DrawingStroke[];
  onAddDrawingPoint: (x: number, y: number, isNewStroke: boolean) => void;
  activeTool: ActiveTool;
  onChangeTool: (tool: ActiveTool) => void;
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
  onUpdateClipTransform,
  onUpdateTransform,
  drawingStrokes,
  onAddDrawingPoint,
  activeTool,
  onChangeTool,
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

  const isPhotoMode = activeApp === 'photo';
  const accentRing =
    activeApp === 'effect'
      ? 'border-violet-400'
      : activeApp === 'photo'
      ? 'border-amber-400'
      : 'border-sky-400';
  const accentBoxBorder =
    activeApp === 'effect'
      ? 'border-violet-400/85'
      : activeApp === 'photo'
      ? 'border-amber-400/85'
      : 'border-sky-400/85';
  const accentBadgeBg =
    activeApp === 'effect'
      ? 'bg-violet-400 text-zinc-950'
      : activeApp === 'photo'
      ? 'bg-amber-400 text-zinc-950'
      : 'bg-sky-400 text-zinc-950';
  const accentStemBg =
    activeApp === 'effect'
      ? 'bg-violet-400/80'
      : activeApp === 'photo'
      ? 'bg-amber-400/80'
      : 'bg-sky-400/80';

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

  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = logicalWidth / rect.width;
    const scaleY = logicalHeight / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    setIsDragging(true);
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    if (activeTool === 'brush') {
      onAddDrawingPoint(coords.x, coords.y, true);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || isResizing || isRotating) return;
    const coords = getCanvasCoords(e);

    if (activeTool === 'brush') {
      onAddDrawingPoint(coords.x, coords.y, false);
    } else if (
      selectedClip &&
      (activeTool === 'transform' || activeTool === 'select') &&
      lastMousePos.current
    ) {
      const deltaX =
        (e.clientX - lastMousePos.current.x) *
        (logicalWidth / (canvasRef.current?.clientWidth || 1));
      const deltaY =
        (e.clientY - lastMousePos.current.y) *
        (logicalHeight / (canvasRef.current?.clientHeight || 1));
      const nextX = selectedClip.transform.x + deltaX;
      const nextY = selectedClip.transform.y + deltaY;
      setSnapGuideX(Math.abs(nextX) < 16);
      setSnapGuideY(Math.abs(nextY) < 16);
      onUpdateClipTransform(selectedClip.id, deltaX, deltaY);
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setSnapGuideX(false);
    setSnapGuideY(false);
    lastMousePos.current = null;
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
    rotation: number;
    scale: number;
    centerNormX: number;
    centerNormY: number;
    isNearFullFrame: boolean;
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

    let baseW = logicalWidth;
    let baseH = logicalHeight;

    if (selectedClip.kind === 'shape' && selectedClip.shapeConfig) {
      baseW = selectedClip.shapeConfig.width;
      baseH = selectedClip.shapeConfig.height;
    } else if (selectedClip.kind === 'text' && selectedClip.textConfig) {
      const lines = (selectedClip.textConfig.text || 'TEXT').split('\n');
      const maxLen = Math.max(4, ...lines.map((l) => l.length));
      baseW = Math.min(
        logicalWidth * 0.9,
        Math.max(260, selectedClip.textConfig.fontSize * maxLen * 0.62)
      );
      baseH = Math.max(
        90,
        selectedClip.textConfig.fontSize *
          (selectedClip.textConfig.lineHeight || 1.2) *
          lines.length +
          36
      );
    }

    const scaledW = baseW * effScale;
    const scaledH = baseH * effScale;
    const centerX = logicalWidth / 2 + effX;
    const centerY = logicalHeight / 2 + effY;
    const widthPct = (scaledW / logicalWidth) * 100;
    const heightPct = (scaledH / logicalHeight) * 100;

    overlayBox = {
      leftPct: ((centerX - scaledW / 2) / logicalWidth) * 100,
      topPct: ((centerY - scaledH / 2) / logicalHeight) * 100,
      widthPct,
      heightPct,
      rotation: effRotation,
      scale: effScale,
      centerNormX: centerX / logicalWidth,
      centerNormY: centerY / logicalHeight,
      isNearFullFrame: widthPct >= 94 && heightPct >= 94,
    };
  }

  const startCornerResize = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!selectedClip || !overlayBox || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startDist = Math.max(
      12,
      Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY)
    );
    const startScale = selectedClip.transform.scale || 1;
    const targetClipId = selectedClip.id;

    setIsResizing(true);

    const onWinMouseMove = (moveEvt: MouseEvent) => {
      const distNow = Math.max(
        8,
        Math.hypot(moveEvt.clientX - centerClientX, moveEvt.clientY - centerClientY)
      );
      const nextScale = Math.max(
        0.1,
        Math.min(4.0, Number((startScale * (distNow / startDist)).toFixed(2)))
      );
      onUpdateTransform(targetClipId, { scale: nextScale });
    };

    const onWinMouseUp = () => {
      setIsResizing(false);
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
    };

    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
  };

  const startRotate = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!selectedClip || !overlayBox || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startAngle = Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX);
    const startRotation = selectedClip.transform.rotation || 0;
    const targetClipId = selectedClip.id;

    setIsRotating(true);

    const onWinMouseMove = (moveEvt: MouseEvent) => {
      const curAngle = Math.atan2(moveEvt.clientY - centerClientY, moveEvt.clientX - centerClientX);
      const deltaDeg = ((curAngle - startAngle) * 180) / Math.PI;
      let nextRot = Math.round(startRotation + deltaDeg);
      // Gentle snap to 90° cardinal angles
      for (const snap of [-180, -90, 0, 90, 180]) {
        if (Math.abs(nextRot - snap) <= 3) {
          nextRot = snap;
          break;
        }
      }
      onUpdateTransform(targetClipId, { rotation: nextRot });
    };

    const onWinMouseUp = () => {
      setIsRotating(false);
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
    };

    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090B] min-w-0 min-h-0 select-none">
      {/* Unobstructed Preview Stage with extra margin so corner resize circles are always clearly visible */}
      <div className="flex-1 flex items-center justify-center p-8 min-h-0 overflow-hidden">
        <div
          ref={stageRef}
          className={`relative rounded-sm border border-white/[0.1] shadow-2xl flex items-center justify-center transition-transform duration-150 overflow-visible ${
            hasTransparentClip ? 'bg-[#17171b]' : 'bg-black'
          } ${aspectClass()}`}
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'center center',
            ...(hasTransparentClip
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, #242429 25%, transparent 25%), linear-gradient(-45deg, #242429 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #242429 75%), linear-gradient(-45deg, transparent 75%, #242429 75%)',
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
            className={`w-full h-full object-contain rounded-sm ${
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
                <p className="text-sm font-medium text-zinc-400">
                  {isPhotoMode ? 'Import an image to start editing' : 'Import media to start editing'}
                </p>
                <p className="text-[11px] text-zinc-600 mt-1">
                  {isPhotoMode
                    ? 'Use the Images panel or Layers panel below'
                    : 'Use the Media panel on the left to add your files'}
                </p>
              </div>
            </div>
          )}

          {/* Center Snap Guides (shown while dragging near canvas center) */}
          {snapGuideX && (
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-cyan-400/80 pointer-events-none z-20" />
          )}
          {snapGuideY && (
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-px bg-cyan-400/80 pointer-events-none z-20" />
          )}

          {/* Interactive Transform Box with Clearly Visible Circular Corner Resize Handles + Rotation Handle */}
          {overlayBox && (
            <div
              className={`absolute pointer-events-none border-[1.5px] z-30 ${accentBoxBorder}`}
              style={{
                left: `${overlayBox.leftPct}%`,
                top: `${overlayBox.topPct}%`,
                width: `${overlayBox.widthPct}%`,
                height: `${overlayBox.heightPct}%`,
                transform: `rotate(${overlayBox.rotation}deg)`,
                transformOrigin: 'center center',
              }}
            >
              {/* Live Size / Angle Feedback Badge */}
              {(isResizing || isRotating) && (
                <div
                  className={`absolute -top-11 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded font-mono text-[10px] font-bold shadow-lg whitespace-nowrap ${accentBadgeBg}`}
                >
                  {isRotating ? `${overlayBox.rotation}°` : `${Math.round(overlayBox.scale * 100)}%`}
                </div>
              )}

              {/* Top Circular Rotation Handle */}
              <div
                className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center ${
                  overlayBox.isNearFullFrame ? 'top-2' : '-top-7'
                }`}
              >
                <button
                  type="button"
                  onMouseDown={startRotate}
                  className={`pointer-events-auto w-5 h-5 rounded-full bg-white border-2 ${accentRing} shadow-lg flex items-center justify-center text-zinc-900 cursor-grab active:cursor-grabbing hover:scale-125 transition-transform`}
                  title="Drag to rotate"
                >
                  <RotateCw className="w-2.5 h-2.5" />
                </button>
                {!overlayBox.isNearFullFrame && <div className={`w-px h-2 ${accentStemBg}`} />}
              </div>

              {/* 4 Circular Corner Resize Handles (clearly visible at every scale including 100%) */}
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-5 h-5 rounded-full bg-white border-[2.5px] ${accentRing} shadow-[0_0_10px_rgba(0,0,0,0.8)] cursor-nwse-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-top-1.5 -left-1.5' : '-top-2.5 -left-2.5'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-5 h-5 rounded-full bg-white border-[2.5px] ${accentRing} shadow-[0_0_10px_rgba(0,0,0,0.8)] cursor-nesw-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-top-1.5 -right-1.5' : '-top-2.5 -right-2.5'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-5 h-5 rounded-full bg-white border-[2.5px] ${accentRing} shadow-[0_0_10px_rgba(0,0,0,0.8)] cursor-nesw-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-bottom-1.5 -left-1.5' : '-bottom-2.5 -left-2.5'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-5 h-5 rounded-full bg-white border-[2.5px] ${accentRing} shadow-[0_0_10px_rgba(0,0,0,0.8)] cursor-nwse-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-bottom-1.5 -right-1.5' : '-bottom-2.5 -right-2.5'
                }`}
                title="Drag corner to resize"
              />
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

      {/* Docked Viewport & Transport Strip */}
      <div className="h-10 bg-[#0D0D0F] border-t border-white/[0.06] px-4 flex items-center justify-between gap-4 shrink-0">
        {/* Left: Tools & Guides */}
        <div className="flex items-center gap-1">
          {tools.map((t) => {
            const isActive = activeTool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onChangeTool(t.id)}
                className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
                title={t.label}
              >
                {t.icon}
              </button>
            );
          })}

          <div className="h-3.5 w-px bg-white/[0.08] mx-1.5" />

          <button
            onClick={() => {
              if (guideMode === 'none') setGuideMode('thirds');
              else if (guideMode === 'thirds') setGuideMode('safe');
              else setGuideMode('none');
            }}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
              guideMode !== 'none'
                ? 'bg-white/[0.1] text-zinc-100'
                : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.04]'
            }`}
            title="Grid & safe area guides"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {guideMode === 'none' ? 'Grid' : guideMode === 'thirds' ? 'Thirds' : 'Safe'}
            </span>
          </button>
        </div>

        {/* Center: Playback Transport (hidden in Photo mode) or Canvas Dimensions */}
        {isPhotoMode ? (
          <div className="font-mono text-[11px] text-zinc-400 tabular-nums">
            {logicalWidth} × {logicalHeight} px
            {selectedClip && (
              <span className="text-amber-400/90 ml-2.5">
                {Math.round((selectedClip.transform.scale || 1) * 100)}%
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => stepFrame(-1)}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
              title="Previous frame"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onTogglePlay}
              className="w-7 h-7 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
              title="Play / Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-zinc-950 stroke-zinc-950" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-zinc-950 stroke-zinc-950 ml-0.5" />
              )}
            </button>

            <button
              onClick={() => stepFrame(1)}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
              title="Next frame"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <div className="font-mono text-[11px] tabular-nums pl-2 text-zinc-200">
              <span>{formatTimecode(currentTime)}</span>
              <span className="text-zinc-600 mx-1">/</span>
              <span className="text-zinc-500">{formatTimecode(duration)}</span>
            </div>
          </div>
        )}

        {/* Right: Loop & Canvas Zoom */}
        <div className="flex items-center gap-2">
          {!isPhotoMode && (
            <button
              onClick={() => setIsLooping(!isLooping)}
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                isLooping ? 'text-white bg-white/[0.08]' : 'text-zinc-500 hover:text-zinc-200'
              }`}
              title="Loop playback"
            >
              <Repeat className="w-3.5 h-3.5" />
            </button>
          )}

          <select
            value={zoomLevel}
            onChange={(e) => onChangeZoom(Number(e.target.value))}
            className="bg-[#141417] border border-white/[0.06] text-zinc-300 text-[11px] font-mono rounded-md px-2 py-1 outline-none cursor-pointer"
            title="Canvas zoom"
          >
            <option value={0.5} className="bg-[#141417]">50%</option>
            <option value={0.75} className="bg-[#141417]">75%</option>
            <option value={1} className="bg-[#141417]">Fit</option>
            <option value={1.25} className="bg-[#141417]">125%</option>
          </select>
        </div>
      </div>
    </div>
  );
};
