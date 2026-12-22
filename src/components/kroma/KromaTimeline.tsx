import React, { useRef, useState, useEffect } from 'react';
import { KromaClip } from '../../types/kroma';
import { StudioAppId } from './KromaLauncherModal';
import {
  Scissors,
  Copy,
  Trash2,
  FastForward,
  Volume2,
  ZoomIn,
  ZoomOut,
  Magnet,
  Type,
  Layers,
  Film,
  Music,
  Diamond,
  Wand2,
  Menu,
} from 'lucide-react';

interface KromaTimelineProps {
  activeApp?: StudioAppId;
  clips: KromaClip[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onSeek: (time: number) => void;
  selectedClipId: string | null;
  onSelectClip: (clipId: string | null) => void;
  onSplitClip: (clipId: string, splitTime: number) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onSetClipSpeed: (clipId: string, speed: number) => void;
  onMoveClip?: (clipId: string, newStart: number) => void;
  onTrimClip?: (clipId: string, edge: 'left' | 'right', deltaSec: number) => void;
  onAddKeyframeAtPlayhead?: (clipId: string) => void;
  mobile?: boolean;
}

interface DragState {
  mode: 'move' | 'trim-left' | 'trim-right';
  clipId: string;
  originClientX: number;
  initialStart: number;
  initialDuration: number;
  trackWidthPx: number;
}

export const KromaTimeline: React.FC<KromaTimelineProps> = ({
  activeApp = 'video',
  clips,
  currentTime,
  duration,
  isPlaying,
  onSeek,
  selectedClipId,
  onSelectClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onSetClipSpeed,
  onMoveClip,
  onTrimClip,
  onAddKeyframeAtPlayhead,
  mobile = false,
}) => {
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(mobile ? 1.5 : 1);
  const [isSnapping, setIsSnapping] = useState(true);
  const [dragState, setDragState] = useState<DragState | null>(null);

  const isEffectsMode = activeApp === 'effect';

  const [vuLeft, setVuLeft] = useState(0);
  const [vuRight, setVuRight] = useState(0);
  const audioStateRef = useRef({ clips, currentTime });
  audioStateRef.current = { clips, currentTime };

  useEffect(() => {
    let animId: number;
    if (isPlaying) {
      const updateVu = () => {
        const { clips: curClips, currentTime: t } = audioStateRef.current;
        const activeAudio = curClips.filter(
          (c) =>
            (c.trackId === 'audio' || c.kind === 'audio') &&
            !c.muted &&
            (c.volume ?? 1) > 0.01 &&
            t >= c.start &&
            t < c.start + c.duration
        );
        if (activeAudio.length === 0) {
          setVuLeft(0);
          setVuRight(0);
        } else {
          const maxVol = Math.max(...activeAudio.map((c) => c.volume ?? 1));
          const base = (0.5 + Math.sin(Date.now() / 110) * 0.24) * maxVol;
          setVuLeft(Math.min(0.95, Math.max(0.08, base + (Math.random() - 0.5) * 0.16)));
          setVuRight(Math.min(0.95, Math.max(0.08, base + (Math.random() - 0.5) * 0.18)));
        }
        animId = requestAnimationFrame(updateVu);
      };
      animId = requestAnimationFrame(updateVu);
    } else {
      setVuLeft(0);
      setVuRight(0);
    }
    return () => cancelAnimationFrame(animId);
  }, [isPlaying]);

  useEffect(() => {
    if (!dragState) return;

    const applyMove = (clientX: number) => {
      const dx = clientX - dragState.originClientX;
      const deltaSec = (dx / Math.max(1, dragState.trackWidthPx)) * duration;

      if (dragState.mode === 'move' && onMoveClip) {
        let nextStart = Math.max(0, dragState.initialStart + deltaSec);
        if (isSnapping) {
          const snapThreshold = 0.2;
          if (Math.abs(nextStart) < snapThreshold) nextStart = 0;
          else if (Math.abs(nextStart - currentTime) < snapThreshold) nextStart = currentTime;
          else {
            for (const other of clips) {
              if (other.id === dragState.clipId) continue;
              if (Math.abs(nextStart - (other.start + other.duration)) < snapThreshold) {
                nextStart = other.start + other.duration;
                break;
              }
              if (Math.abs(nextStart - other.start) < snapThreshold) {
                nextStart = other.start;
                break;
              }
            }
          }
        }
        onMoveClip(dragState.clipId, Number(nextStart.toFixed(2)));
      } else if (dragState.mode === 'trim-left' && onTrimClip) {
        const appliedDelta = Number(deltaSec.toFixed(2));
        setDragState((prev) => (prev ? { ...prev, originClientX: clientX } : null));
        if (Math.abs(appliedDelta) >= 0.02) {
          onTrimClip(dragState.clipId, 'left', appliedDelta);
        }
      } else if (dragState.mode === 'trim-right' && onTrimClip) {
        const appliedDelta = Number(deltaSec.toFixed(2));
        setDragState((prev) => (prev ? { ...prev, originClientX: clientX } : null));
        if (Math.abs(appliedDelta) >= 0.02) {
          onTrimClip(dragState.clipId, 'right', appliedDelta);
        }
      }
    };

    const handleWinMove = (e: MouseEvent) => applyMove(e.clientX);
    const handleWinTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        e.preventDefault();
        applyMove(e.touches[0].clientX);
      }
    };
    const handleWinUp = () => setDragState(null);

    window.addEventListener('mousemove', handleWinMove);
    window.addEventListener('mouseup', handleWinUp);
    window.addEventListener('touchmove', handleWinTouchMove, { passive: false });
    window.addEventListener('touchend', handleWinUp);
    window.addEventListener('touchcancel', handleWinUp);
    return () => {
      window.removeEventListener('mousemove', handleWinMove);
      window.removeEventListener('mouseup', handleWinUp);
      window.removeEventListener('touchmove', handleWinTouchMove);
      window.removeEventListener('touchend', handleWinUp);
      window.removeEventListener('touchcancel', handleWinUp);
    };
  }, [dragState, duration, isSnapping, currentTime, clips, onMoveClip, onTrimClip]);

  const getTimeFromPixel = (clientX: number) => {
    if (!rulerRef.current) return 0;
    const rect = rulerRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    let targetTime = ratio * duration;

    if (isSnapping) {
      const snapThreshold = 0.22;
      for (const clip of clips) {
        if (Math.abs(targetTime - clip.start) < snapThreshold) {
          targetTime = clip.start;
          break;
        }
        if (Math.abs(targetTime - (clip.start + clip.duration)) < snapThreshold) {
          targetTime = clip.start + clip.duration;
          break;
        }
      }
    }

    return targetTime;
  };

  const handleRulerMouseDown = (e: React.MouseEvent) => {
    setIsScrubbing(true);
    onSeek(getTimeFromPixel(e.clientX));
  };

  const handleRulerTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    setIsScrubbing(true);
    onSeek(getTimeFromPixel(e.touches[0].clientX));
  };

  const handleRulerMouseMove = (e: React.MouseEvent) => {
    if (!isScrubbing) return;
    onSeek(getTimeFromPixel(e.clientX));
  };

  const handleRulerTouchMove = (e: React.TouchEvent) => {
    if (!isScrubbing || e.touches.length === 0) return;
    onSeek(getTimeFromPixel(e.touches[0].clientX));
  };

  const handleRulerMouseUp = () => {
    setIsScrubbing(false);
  };

  const beginClipDrag = (
    clientX: number,
    clip: KromaClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    onSelectClip(clip.id);
    const widthPx = trackContainerRef.current?.clientWidth || 600;
    setDragState({
      mode,
      clipId: clip.id,
      originClientX: clientX,
      initialStart: clip.start,
      initialDuration: clip.duration,
      trackWidthPx: widthPx,
    });
  };

  const startClipDrag = (
    e: React.MouseEvent,
    clip: KromaClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    beginClipDrag(e.clientX, clip, mode);
  };

  const startClipTouchDrag = (
    e: React.TouchEvent,
    clip: KromaClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    if (e.touches.length === 0) return;
    e.stopPropagation();
    beginClipDrag(e.touches[0].clientX, clip, mode);
  };

  const handleSplit = () => {
    if (!selectedClipId) return;
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    if (currentTime > clip.start && currentTime < clip.start + clip.duration) {
      onSplitClip(selectedClipId, currentTime);
    }
  };

  // Authentic matte Adobe Premiere Pro track colors
  const tracks = [
    {
      id: 'text',
      label: isEffectsMode ? 'FX1' : 'T1',
      title: isEffectsMode ? 'Text & Motion' : 'Graphics / Text',
      icon: isEffectsMode ? (
        <Wand2 className="w-3 h-3 text-[#C2B3E0]" />
      ) : (
        <Type className="w-3 h-3 text-[#D4A5CC]" />
      ),
      clipClass: isEffectsMode
        ? 'bg-[#4E3E7A] border-[#6E58AD] text-[#F1ECFA]'
        : 'bg-[#6A3D61] border-[#8E5682] text-[#F7EAF4]',
    },
    {
      id: 'v2',
      label: 'V2',
      title: 'Overlay Video',
      icon: <Layers className="w-3 h-3 text-[#8FC5C2]" />,
      clipClass: 'bg-[#2B5B59] border-[#3F7F7C] text-[#E6F4F3]',
    },
    {
      id: 'v1',
      label: 'V1',
      title: isEffectsMode ? 'Comp Layer' : 'Video 1',
      icon: <Film className="w-3 h-3 text-[#8CB8DE]" />,
      clipClass: 'bg-[#2A4D6E] border-[#41729F] text-[#E8F1F8]',
    },
    {
      id: 'audio',
      label: 'A1',
      title: 'Audio 1',
      icon: <Music className="w-3 h-3 text-[#8EC9B1]" />,
      clipClass: 'bg-[#2A5847] border-[#3E7D65] text-[#E4F4EE]',
    },
  ];

  const selectedClip = clips.find((c) => c.id === selectedClipId);
  const canSplit =
    Boolean(selectedClip) &&
    currentTime > (selectedClip?.start ?? 0) &&
    currentTime < (selectedClip?.start ?? 0) + (selectedClip?.duration ?? 0);

  return (
    <div
      onMouseMove={handleRulerMouseMove}
      onMouseUp={handleRulerMouseUp}
      onMouseLeave={handleRulerMouseUp}
      onTouchMove={handleRulerTouchMove}
      onTouchEnd={handleRulerMouseUp}
      onTouchCancel={handleRulerMouseUp}
      className={`${
        mobile
          ? 'h-[192px] bg-[#141414] border-t border-[#2E2E2E]'
          : 'h-[224px] bg-[#232323] border border-[#353535]'
      } flex flex-col shrink-0 select-none overflow-hidden`}
    >
      {/* Docked Premiere Pro Panel Tab Bar (Desktop) */}
      {!mobile && (
        <div className="h-[28px] bg-[#1C1C1C] border-b border-[#353535] px-2 flex items-center justify-between shrink-0">
          <div className="flex items-center h-full gap-1">
            <div className="h-full px-2.5 flex items-center gap-1.5 border-b-2 border-[#1473E6] text-[11.5px] font-medium text-[#EBEBEB] bg-[#232323]">
              <span>{isEffectsMode ? 'Composition Timeline' : 'Timeline: Sequence 01'}</span>
              <Menu className="w-3 h-3 text-[#7E7E7E] ml-1" />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Stereo Audio Meter */}
            <div className="hidden sm:flex items-center gap-1.5">
              <Volume2 className="w-3 h-3 text-[#8C8C8C]" />
              <div className="flex flex-col gap-[2px] w-16">
                <div className="h-[3px] bg-[#121212] overflow-hidden">
                  <div
                    className="h-full bg-[#4CA86B] transition-all duration-75"
                    style={{ width: `${vuLeft * 100}%` }}
                  />
                </div>
                <div className="h-[3px] bg-[#121212] overflow-hidden">
                  <div
                    className="h-full bg-[#4CA86B] transition-all duration-75"
                    style={{ width: `${vuRight * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-0.5 bg-[#161616] rounded-[2px] border border-[#353535]">
              <button
                onClick={() => setTimelineZoom((z) => Math.max(0.75, z - 0.25))}
                className="p-0.5 px-1 text-[#9E9E9E] hover:text-white cursor-pointer"
                title="Zoom out timeline"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <span className="text-[10px] font-mono text-[#CCCCCC] px-1 tabular-nums">
                {Math.round(timelineZoom * 100)}%
              </span>
              <button
                onClick={() => setTimelineZoom((z) => Math.min(2.5, z + 0.25))}
                className="p-0.5 px-1 text-[#9E9E9E] hover:text-white cursor-pointer"
                title="Zoom in timeline"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Action Toolbar */}
      <div
        className={`${
          mobile
            ? 'h-[34px] bg-[#181818] border-b border-[#2A2A2A] px-2 overflow-x-auto'
            : 'h-[30px] bg-[#202020] border-b border-[#323232] px-2.5'
        } flex items-center gap-1 shrink-0`}
      >
        {isEffectsMode && onAddKeyframeAtPlayhead && (
          <>
            <button
              type="button"
              onClick={() => selectedClipId && onAddKeyframeAtPlayhead(selectedClipId)}
              disabled={!selectedClipId}
              className={`flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-medium border transition-colors ${
                selectedClipId
                  ? 'border-[#1473E6] bg-[#1473E6]/20 text-white hover:bg-[#1473E6]/35 cursor-pointer'
                  : 'border-transparent text-[#666666] cursor-not-allowed'
              }`}
              title="Insert diamond keyframe at playhead"
            >
              <Diamond className="w-2.5 h-2.5 fill-current" />
              <span>Add Keyframe</span>
            </button>
            <div className="h-3.5 w-px bg-[#383838] mx-1" />
          </>
        )}

        <button
          onClick={handleSplit}
          disabled={!canSplit}
          className={`flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[11px] font-medium border transition-colors ${
            canSplit
              ? 'border-[#454545] bg-[#2E2E2E] text-[#EBEBEB] hover:bg-[#3A3A3A] cursor-pointer'
              : 'border-transparent text-[#666666] cursor-not-allowed'
          }`}
          title="Razor split clip at playhead (C)"
        >
          <Scissors className="w-3 h-3" />
          <span>Split</span>
        </button>

        <button
          onClick={() => selectedClipId && onDuplicateClip(selectedClipId)}
          disabled={!selectedClipId}
          className={`p-1 rounded-[2px] text-[#A8A8A8] hover:text-white hover:bg-[#323232] transition-colors ${
            !selectedClipId ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
          }`}
          title="Duplicate clip"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => selectedClipId && onDeleteClip(selectedClipId)}
          disabled={!selectedClipId}
          className={`p-1 rounded-[2px] text-[#A8A8A8] hover:text-[#F05A5A] hover:bg-[#323232] transition-colors ${
            !selectedClipId ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'
          }`}
          title="Delete clip (Del)"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>

        <div className="h-3.5 w-px bg-[#383838] mx-1" />

        <button
          onClick={() => setIsSnapping(!isSnapping)}
          className={`p-1 rounded-[2px] border transition-colors cursor-pointer ${
            isSnapping
              ? 'bg-[#1473E6]/25 border-[#1473E6] text-[#66ADFF]'
              : 'border-transparent text-[#8C8C8C] hover:text-white hover:bg-[#323232]'
          }`}
          title="Snap in Timeline (S)"
        >
          <Magnet className="w-3.5 h-3.5" />
        </button>

        {selectedClip && !isEffectsMode && (
          <div className={`${mobile ? 'flex' : 'hidden sm:flex'} items-center gap-0.5 ml-1.5 pl-1.5 border-l border-[#383838] shrink-0`}>
            <FastForward className="w-3 h-3 text-[#8C8C8C] mr-0.5 shrink-0" />
            {[0.5, 1, 1.5, 2].map((sp) => (
              <button
                key={sp}
                onClick={() => onSetClipSpeed(selectedClip.id, sp)}
                className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono transition-colors cursor-pointer shrink-0 ${
                  selectedClip.speed === sp
                    ? 'bg-[#1473E6] text-white font-medium'
                    : 'text-[#9E9E9E] hover:text-white hover:bg-[#323232]'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        )}

        {isEffectsMode && selectedClip && (
          <div className={`${mobile ? 'flex' : 'hidden sm:flex'} items-center gap-2 ml-1.5 pl-1.5 border-l border-[#383838] text-[10.5px] font-mono text-[#A8A8A8] shrink-0`}>
            <span>{selectedClip.keyframes?.length || 0} KF</span>
            <span className="text-[#66ADFF]">{selectedClip.easing || 'ease-in-out'}</span>
          </div>
        )}

        {mobile && (
          <div className="flex items-center gap-0.5 ml-auto bg-[#121212] rounded-[3px] border border-[#2F2F2F] shrink-0">
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.max(1, Number((z - 0.5).toFixed(2))))}
              className="p-1 text-[#9E9E9E] hover:text-white"
              aria-label="Zoom out timeline"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="text-[9.5px] font-mono text-[#CCCCCC] px-0.5 tabular-nums">
              {Math.round(timelineZoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setTimelineZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))))}
              className="p-1 text-[#9E9E9E] hover:text-white"
              aria-label="Zoom in timeline"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Tracks Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Track Headers */}
        <div
          className={`${
            mobile ? 'w-[44px] bg-[#161616] border-[#2A2A2A]' : 'w-[82px] bg-[#1C1C1C] border-[#353535]'
          } border-r flex flex-col shrink-0`}
        >
          <div
            className={`${
              mobile ? 'h-[20px] border-[#2A2A2A]' : 'h-[22px] border-[#353535]'
            } border-b flex items-center justify-center text-[9px] font-mono text-[#7E7E7E] uppercase`}
          >
            {mobile ? '' : isEffectsMode ? 'Comp' : 'Tracks'}
          </div>
          {tracks.map((t) => (
            <div
              key={t.id}
              className={`flex-1 border-b border-[#252525] flex items-center ${
                mobile ? 'justify-center px-1 gap-0.5 bg-[#161616]' : 'px-2.5 gap-2 bg-[#1F1F1F]'
              } text-[10px]`}
              title={t.title}
            >
              {t.icon}
              {!mobile && <span className="font-mono text-[#CCCCCC] font-medium">{t.label}</span>}
            </div>
          ))}
        </div>

        {/* Scrollable Ruler + Lanes */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#121212]">
          <div
            ref={trackContainerRef}
            className="h-full flex flex-col relative"
            style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}
          >
            {/* Time Ruler */}
            <div
              ref={rulerRef}
              onMouseDown={handleRulerMouseDown}
              onTouchStart={handleRulerTouchStart}
              className={`${
                mobile ? 'h-[20px] touch-none' : 'h-[22px]'
              } bg-[#1A1A1A] border-b border-[#2E2E2E] relative cursor-pointer shrink-0`}
            >
              {Array.from({ length: Math.ceil(duration) + 1 }).map((_, sec) => {
                const leftPercent = (sec / duration) * 100;
                return (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 flex flex-col items-start pointer-events-none"
                    style={{ left: `${leftPercent}%` }}
                  >
                    <div className="h-2 w-px bg-[#5C5C5C]" />
                    <span className="font-mono text-[9px] text-[#8E8E8E] ml-1 tabular-nums leading-none mt-0.5">
                      00:{String(sec).padStart(2, '0')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Track Lanes */}
            <div className="flex-1 flex flex-col relative">
              {tracks.map((t) => {
                const trackClips = clips.filter((c) => c.trackId === t.id);
                return (
                  <div
                    key={t.id}
                    className="flex-1 border-b border-[#292929] relative bg-[#181818]"
                  >
                    {trackClips.map((clip) => {
                      const isSelected = selectedClipId === clip.id;
                      const leftPercent = (clip.start / duration) * 100;
                      const widthPercent = (clip.duration / duration) * 100;
                      const hasFx =
                        (clip.colorGrade.halation || 0) > 0 ||
                        (clip.colorGrade.bloom || 0) > 0 ||
                        (clip.colorGrade.chromaticAberration || 0) > 0 ||
                        (clip.colorGrade.lut && clip.colorGrade.lut !== 'none');

                      return (
                        <div
                          key={clip.id}
                          onMouseDown={(e) => startClipDrag(e, clip, 'move')}
                          onTouchStart={(e) =>
                            isSelected ? startClipTouchDrag(e, clip, 'move') : undefined
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                          }}
                          className={`group absolute top-[2px] bottom-[2px] ${
                            mobile ? 'rounded-[5px] px-2.5' : 'rounded-[2px] px-2'
                          } flex items-center justify-between cursor-grab active:cursor-grabbing border transition-colors overflow-hidden ${
                            t.clipClass
                          } ${
                            isSelected
                              ? 'ring-1.5 ring-white border-white z-10 shadow-md'
                              : 'hover:brightness-110'
                          }`}
                          style={{
                            left: `${leftPercent}%`,
                            width: `${widthPercent}%`,
                          }}
                          title="Drag to move · drag edges to trim"
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => startClipDrag(e, clip, 'trim-left')}
                            onTouchStart={(e) => startClipTouchDrag(e, clip, 'trim-left')}
                            className={`absolute left-0 top-0 bottom-0 cursor-ew-resize z-30 transition-colors flex items-center justify-center ${
                              mobile
                                ? isSelected
                                  ? 'w-3.5 bg-white/90 text-[#111] touch-none'
                                  : 'w-2 bg-white/0'
                                : 'w-1.5 bg-white/0 group-hover:bg-white/30 hover:!bg-[#1473E6]'
                            }`}
                            title="Trim clip start"
                          >
                            {mobile && isSelected && <span className="w-[2px] h-3 rounded-full bg-[#111]" />}
                          </div>

                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => startClipDrag(e, clip, 'trim-right')}
                            onTouchStart={(e) => startClipTouchDrag(e, clip, 'trim-right')}
                            className={`absolute right-0 top-0 bottom-0 cursor-ew-resize z-30 transition-colors flex items-center justify-center ${
                              mobile
                                ? isSelected
                                  ? 'w-3.5 bg-white/90 text-[#111] touch-none'
                                  : 'w-2 bg-white/0'
                                : 'w-1.5 bg-white/0 group-hover:bg-white/30 hover:!bg-[#1473E6]'
                            }`}
                            title="Trim clip end"
                          >
                            {mobile && isSelected && <span className="w-[2px] h-3 rounded-full bg-[#111]" />}
                          </div>

                          {clip.kind === 'image' && clip.mediaUrl && (
                            <div className="absolute inset-0 opacity-20 pointer-events-none flex overflow-hidden">
                              {Array.from({ length: 6 }).map((_, idx) => (
                                <img
                                  key={idx}
                                  src={clip.mediaUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="h-full w-14 object-cover border-r border-black/30"
                                />
                              ))}
                            </div>
                          )}

                          {clip.kind === 'audio' && (
                            <div className="absolute inset-0 flex items-center px-1 gap-[1px] pointer-events-none opacity-45">
                              {Array.from({ length: 56 }).map((_, idx) => {
                                const h = 20 + Math.abs(Math.sin(idx * 0.65) * 65);
                                return (
                                  <div
                                    key={idx}
                                    className="flex-1 bg-[#9BE0C4]"
                                    style={{ height: `${h}%` }}
                                  />
                                );
                              })}
                            </div>
                          )}

                          {/* Keyframe Diamonds */}
                          {clip.keyframes && clip.keyframes.length > 0 && (
                            <div className="absolute inset-x-0 bottom-0.5 h-2.5 pointer-events-none z-20">
                              {clip.keyframes.map((kf) => {
                                const kfPos = Math.max(
                                  2,
                                  Math.min(98, (kf.time / Math.max(0.01, clip.duration)) * 100)
                                );
                                return (
                                  <button
                                    key={kf.id}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onTouchStart={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      onSeek(clip.start + kf.time);
                                    }}
                                    className="pointer-events-auto absolute top-0 rotate-45 -translate-x-1/2 hover:scale-125 transition-transform cursor-pointer border border-[#141414] w-2 h-2 bg-[#EBEBEB]"
                                    style={{ left: `${kfPos}%` }}
                                    title={`Keyframe at ${kf.time.toFixed(2)}s`}
                                  />
                                );
                              })}
                            </div>
                          )}

                          <div className="relative z-10 flex items-center gap-1.5 min-w-0">
                            <span className="truncate font-medium text-[11px]">{clip.name}</span>
                            {isEffectsMode && hasFx && (
                              <span className="text-[8.5px] font-mono font-bold px-1 rounded-[1px] bg-black/35 text-[#EBEBEB] shrink-0">
                                fx
                              </span>
                            )}
                          </div>
                          <span className="relative z-10 text-[9px] font-mono opacity-80 shrink-0 ml-1 tabular-nums">
                            {clip.duration.toFixed(1)}s
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Classic Premiere Pro Blue Playhead */}
              <div
                className="absolute top-0 bottom-0 w-[1.5px] bg-[#1473E6] z-20 pointer-events-none"
                style={{ left: `${(currentTime / duration) * 100}%` }}
              >
                <div className="w-[10px] h-[10px] bg-[#1473E6] -translate-x-[4px] -translate-y-[8px] [clip-path:polygon(0_0,100%_0,100%_55%,50%_100%,0_55%)]" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
