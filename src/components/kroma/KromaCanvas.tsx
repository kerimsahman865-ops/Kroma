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
  onSelectClip,
  onOpenContextMenu,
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
  const dragClipIdRef = useRef<string | null>(null);

  const isPhotoMode = activeApp === 'photo';
  const accentRing = 'border-[#1473E6]';
  const accentBoxBorder = 'border-[#1473E6]';
  const accentBadgeBg = 'bg-[#1473E6] text-white';
  const accentStemBg = 'bg-[#1473E6]';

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

  const getClipBounds = useCallback(
    (clip: KromaClip) => {
      if (clip.kind === 'shape' && clip.shapeConfig) {
        return { w: clip.shapeConfig.width, h: clip.shapeConfig.height };
      }
      if (clip.kind === 'text' && clip.textConfig) {
        const lines = (clip.textConfig.text || 'TEXT').split('\n');
        const maxLen = Math.max(4, ...lines.map((l) => l.length));
        return {
          w: Math.min(logicalWidth * 0.9, Math.max(260, clip.textConfig.fontSize * maxLen * 0.62)),
          h: Math.max(
            90,
            clip.textConfig.fontSize * (clip.textConfig.lineHeight || 1.2) * lines.length + 36
          ),
        };
      }
      return { w: logicalWidth, h: logicalHeight };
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

        const { w, h } = getClipBounds(c);
        const pad = c.kind === 'shape' || c.kind === 'text' ? 12 : 0;
        if (Math.abs(lx) <= w / 2 + pad && Math.abs(ly) <= h / 2 + pad) {
          return c;
        }
      }
      return null;
    },
    [clips, isPhotoMode, currentTime, logicalWidth, logicalHeight, getClipBounds]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const coords = getCanvasCoords(e);
    setIsDragging(true);
    lastMousePos.current = { x: e.clientX, y: e.clientY };

    if (activeTool === 'brush') {
      dragClipIdRef.current = null;
      onAddDrawingPoint(coords.x, coords.y, true);
      return;
    }

    const hit = hitTestClip(coords.x, coords.y);
    onSelectClip(hit ? hit.id : null);
    dragClipIdRef.current = hit ? hit.id : null;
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
    if (!isDragging || isResizing || isRotating) return;
    const coords = getCanvasCoords(e);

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
        (e.clientX - lastMousePos.current.x) *
        (logicalWidth / (canvasRef.current?.clientWidth || 1));
      const deltaY =
        (e.clientY - lastMousePos.current.y) *
        (logicalHeight / (canvasRef.current?.clientHeight || 1));
      const nextX = targetClip.transform.x + deltaX;
      const nextY = targetClip.transform.y + deltaY;
      setSnapGuideX(Math.abs(nextX) < 16);
      setSnapGuideY(Math.abs(nextY) < 16);
      onUpdateClipTransform(targetClip.id, deltaX, deltaY);
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    }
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
    <div className="flex-1 flex flex-col bg-[#232323] border border-[#353535] min-w-0 min-h-0 select-none overflow-hidden">
      {/* Docked Premiere Pro Program Monitor Tab Bar */}
      <div className="h-[28px] bg-[#1C1C1C] border-b border-[#353535] px-2 flex items-center justify-between shrink-0">
        <div className="h-full px-2.5 flex items-center gap-1.5 border-b-2 border-[#1473E6] text-[11.5px] font-medium text-[#EBEBEB] bg-[#232323]">
          <span>{isPhotoMode ? 'Canvas' : 'Program: Sequence 01'}</span>
          <Menu className="w-3 h-3 text-[#7E7E7E] ml-1" />
        </div>
        <span className="text-[10.5px] font-mono text-[#8A8A8A] tabular-nums pr-1">
          {logicalWidth} × {logicalHeight}
        </span>
      </div>

      {/* Preview Stage */}
      <div className="flex-1 flex items-center justify-center p-7 min-h-0 overflow-hidden bg-[#161616]">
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
            onContextMenu={handleContextMenu}
            className={`w-full h-full object-contain ${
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

          {/* Center Snap Guides (shown while dragging near canvas center) */}
          {snapGuideX && (
            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-[#1473E6] pointer-events-none z-20" />
          )}
          {snapGuideY && (
            <div className="absolute left-0 right-0 top-1/2 -translate-y-1/2 h-px bg-[#1473E6] pointer-events-none z-20" />
          )}

          {/* Interactive Transform Box with Corner Resize Handles + Rotation Handle */}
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
                  className={`absolute -top-9 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-[2px] font-mono text-[10px] font-semibold whitespace-nowrap ${accentBadgeBg}`}
                >
                  {isRotating ? `${overlayBox.rotation}°` : `${Math.round(overlayBox.scale * 100)}%`}
                </div>
              )}

              {/* Top Rotation Handle */}
              <div
                className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center ${
                  overlayBox.isNearFullFrame ? 'top-2' : '-top-7'
                }`}
              >
                <button
                  type="button"
                  onMouseDown={startRotate}
                  className={`pointer-events-auto w-4 h-4 rounded-full bg-[#EBEBEB] border-2 ${accentRing} flex items-center justify-center text-[#141414] cursor-grab active:cursor-grabbing hover:scale-125 transition-transform`}
                  title="Drag to rotate"
                >
                  <RotateCw className="w-2.5 h-2.5" />
                </button>
                {!overlayBox.isNearFullFrame && <div className={`w-px h-2.5 ${accentStemBg}`} />}
              </div>

              {/* 4 Corner Resize Handles */}
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-4 h-4 rounded-full bg-[#EBEBEB] border-2 ${accentRing} cursor-nwse-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-top-1.5 -left-1.5' : '-top-2 -left-2'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-4 h-4 rounded-full bg-[#EBEBEB] border-2 ${accentRing} cursor-nesw-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-top-1.5 -right-1.5' : '-top-2 -right-2'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-4 h-4 rounded-full bg-[#EBEBEB] border-2 ${accentRing} cursor-nesw-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-bottom-1.5 -left-1.5' : '-bottom-2 -left-2'
                }`}
                title="Drag corner to resize"
              />
              <button
                type="button"
                onMouseDown={startCornerResize}
                className={`pointer-events-auto absolute w-4 h-4 rounded-full bg-[#EBEBEB] border-2 ${accentRing} cursor-nwse-resize hover:scale-125 transition-transform ${
                  overlayBox.isNearFullFrame ? '-bottom-1.5 -right-1.5' : '-bottom-2 -right-2'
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

      {/* Premiere Pro Transport & Monitor Controls Strip */}
      <div className="h-[36px] bg-[#232323] border-t border-[#353535] px-3 flex items-center justify-between gap-3 shrink-0">
        {/* Left: Blue Timecode Readout (classic Premiere) + Tools */}
        <div className="flex items-center gap-2">
          {!isPhotoMode && (
            <div className="font-mono text-[12px] font-medium tabular-nums text-[#378EF0] pr-2 border-r border-[#353535] hidden sm:block">
              {formatTimecode(currentTime)}
            </div>
          )}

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
        </div>
      </div>
    </div>
  );
};
