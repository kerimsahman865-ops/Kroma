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
} from 'lucide-react';

interface KromaCanvasProps {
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
  const lastMousePos = useRef<{ x: number; y: number } | null>(null);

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
      isPlaying
    );
  }, [logicalWidth, logicalHeight, clips, currentTime, drawingStrokes, selectedClipId, isPlaying]);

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

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    setIsDragging(true);
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    if (activeTool === 'brush') {
      onAddDrawingPoint(coords.x, coords.y, true);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || isResizing) return;
    const coords = getCanvasCoords(e);

    if (activeTool === 'brush') {
      onAddDrawingPoint(coords.x, coords.y, false);
    } else if (
      selectedClipId &&
      (activeTool === 'transform' || activeTool === 'select') &&
      lastMousePos.current
    ) {
      const deltaX =
        (e.clientX - lastMousePos.current.x) * (logicalWidth / (canvasRef.current?.clientWidth || 1));
      const deltaY =
        (e.clientY - lastMousePos.current.y) * (logicalHeight / (canvasRef.current?.clientHeight || 1));
      onUpdateClipTransform(selectedClipId, deltaX, deltaY);
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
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
    { id: 'select' as ActiveTool, label: 'Select (V)', icon: <MousePointer className="w-3.5 h-3.5" /> },
    { id: 'transform' as ActiveTool, label: 'Move & Resize (T)', icon: <Move className="w-3.5 h-3.5" /> },
    { id: 'brush' as ActiveTool, label: 'Brush (B)', icon: <Brush className="w-3.5 h-3.5" /> },
  ];

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;
  const isClipActiveAtPlayhead =
    selectedClip &&
    selectedClip.kind !== 'audio' &&
    selectedClip.kind !== 'backdrop' &&
    currentTime >= selectedClip.start &&
    currentTime <= selectedClip.start + selectedClip.duration;

  let overlayBox: {
    leftPct: number;
    topPct: number;
    widthPct: number;
    heightPct: number;
    rotation: number;
    scale: number;
    centerNormX: number;
    centerNormY: number;
  } | null = null;

  if (selectedClip && isClipActiveAtPlayhead && !isPlaying && activeTool !== 'brush') {
    const localTime = Math.max(0, currentTime - selectedClip.start);
    const kfValues = evaluateKeyframes(
      selectedClip.keyframes,
      localTime,
      selectedClip.duration,
      selectedClip.easing || 'ease-in-out',
      Boolean(selectedClip.animationLoop)
    );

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
      baseW = Math.min(logicalWidth * 0.9, Math.max(260, selectedClip.textConfig.fontSize * maxLen * 0.62));
      baseH = Math.max(90, selectedClip.textConfig.fontSize * (selectedClip.textConfig.lineHeight || 1.2) * lines.length + 36);
    }

    const scaledW = baseW * effScale;
    const scaledH = baseH * effScale;
    const centerX = logicalWidth / 2 + effX;
    const centerY = logicalHeight / 2 + effY;

    overlayBox = {
      leftPct: ((centerX - scaledW / 2) / logicalWidth) * 100,
      topPct: ((centerY - scaledH / 2) / logicalHeight) * 100,
      widthPct: (scaledW / logicalWidth) * 100,
      heightPct: (scaledH / logicalHeight) * 100,
      rotation: effRotation,
      scale: effScale,
      centerNormX: centerX / logicalWidth,
      centerNormY: centerY / logicalHeight,
    };
  }

  const startCornerResize = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!selectedClip || !overlayBox || !stageRef.current) return;

    const rect = stageRef.current.getBoundingClientRect();
    const centerClientX = rect.left + overlayBox.centerNormX * rect.width;
    const centerClientY = rect.top + overlayBox.centerNormY * rect.height;
    const startDist = Math.max(12, Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY));
    const startScale = selectedClip.transform.scale || 1;
    const targetClipId = selectedClip.id;

    setIsResizing(true);

    const onWinMouseMove = (moveEvt: MouseEvent) => {
      const distNow = Math.max(8, Math.hypot(moveEvt.clientX - centerClientX, moveEvt.clientY - centerClientY));
      const nextScale = Math.max(0.15, Math.min(3.5, Number((startScale * (distNow / startDist)).toFixed(2))));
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

  return (
    <div className="flex-1 flex flex-col bg-[#09090B] min-w-0 min-h-0 select-none">
      {/* Unobstructed Video Preview Stage */}
      <div className="flex-1 flex items-center justify-center p-5 min-h-0 overflow-hidden">
        <div
          ref={stageRef}
          className={`relative rounded-sm border border-white/[0.08] shadow-2xl flex items-center justify-center bg-black transition-transform duration-150 ${aspectClass()}`}
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: 'center center',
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

          {/* Interactive Transform Box & Circular Corner Resize Handles */}
          {overlayBox && (
            <div
              className="absolute pointer-events-none border border-cyan-400/75"
              style={{
                left: `${overlayBox.leftPct}%`,
                top: `${overlayBox.topPct}%`,
                width: `${overlayBox.widthPct}%`,
                height: `${overlayBox.heightPct}%`,
                transform: `rotate(${overlayBox.rotation}deg)`,
                transformOrigin: 'center center',
              }}
            >
              {isResizing && (
                <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-cyan-500 text-zinc-950 font-mono text-[10px] font-bold shadow">
                  {Math.round(overlayBox.scale * 100)}%
                </div>
              )}

              {/* 4 Circular Corner Handles */}
              <button
                type="button"
                onMouseDown={startCornerResize}
                className="pointer-events-auto absolute -top-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-cyan-500 shadow-md cursor-nwse-resize hover:scale-125 transition-transform"
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className="pointer-events-auto absolute -top-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-cyan-500 shadow-md cursor-nesw-resize hover:scale-125 transition-transform"
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className="pointer-events-auto absolute -bottom-2 -left-2 w-4 h-4 rounded-full bg-white border-2 border-cyan-500 shadow-md cursor-nesw-resize hover:scale-125 transition-transform"
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className="pointer-events-auto absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-white border-2 border-cyan-500 shadow-md cursor-nwse-resize hover:scale-125 transition-transform"
                title="Drag corner to resize"
              />
            </div>
          )}

          {/* Composition Guides */}
          {guideMode !== 'none' && (
            <div className="absolute inset-0 pointer-events-none">
              {guideMode === 'thirds' && (
                <>
                  <div className="absolute top-1/3 left-0 right-0 h-px bg-white/20" />
                  <div className="absolute top-2/3 left-0 right-0 h-px bg-white/20" />
                  <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/20" />
                  <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/20" />
                </>
              )}
              {guideMode === 'safe' && (
                <>
                  <div className="absolute inset-[5%] border border-white/20 border-dashed" />
                  <div className="absolute inset-[10%] border border-white/15 border-dashed" />
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Docked Transport & Viewport Control Strip */}
      <div className="h-10 bg-[#0D0D0F] border-t border-white/[0.06] px-4 flex items-center justify-between gap-4 shrink-0">
        {/* Left: Tools & Guides */}
        <div className="flex items-center gap-1">
          {tools.map((t) => {
            const isActive = activeTool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onChangeTool(t.id)}
                className={`p-1.5 rounded-md transition-colors ${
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
            className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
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

        {/* Center: Playback Transport & SMPTE Timecode */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => stepFrame(-1)}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
            title="Previous frame"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onTogglePlay}
            className="w-7 h-7 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center transition-transform active:scale-95"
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
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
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

        {/* Right: Loop & Canvas Zoom */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsLooping(!isLooping)}
            className={`p-1.5 rounded-md transition-colors ${
              isLooping
                ? 'text-white bg-white/[0.08]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
            title="Loop playback"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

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
