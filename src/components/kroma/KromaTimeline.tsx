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
  Sparkles,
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
}) => {
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const trackContainerRef = useRef<HTMLDivElement | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [timelineZoom, setTimelineZoom] = useState(1);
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

    const handleWinMove = (e: MouseEvent) => {
      const dx = e.clientX - dragState.originClientX;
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
        setDragState((prev) => (prev ? { ...prev, originClientX: e.clientX } : null));
        if (Math.abs(appliedDelta) >= 0.02) {
          onTrimClip(dragState.clipId, 'left', appliedDelta);
        }
      } else if (dragState.mode === 'trim-right' && onTrimClip) {
        const appliedDelta = Number(deltaSec.toFixed(2));
        setDragState((prev) => (prev ? { ...prev, originClientX: e.clientX } : null));
        if (Math.abs(appliedDelta) >= 0.02) {
          onTrimClip(dragState.clipId, 'right', appliedDelta);
        }
      }
    };

    const handleWinUp = () => {
      setDragState(null);
    };

    window.addEventListener('mousemove', handleWinMove);
    window.addEventListener('mouseup', handleWinUp);
    return () => {
      window.removeEventListener('mousemove', handleWinMove);
      window.removeEventListener('mouseup', handleWinUp);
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

  const handleRulerMouseMove = (e: React.MouseEvent) => {
    if (!isScrubbing) return;
    onSeek(getTimeFromPixel(e.clientX));
  };

  const handleRulerMouseUp = () => {
    setIsScrubbing(false);
  };

  const startClipDrag = (
    e: React.MouseEvent,
    clip: KromaClip,
    mode: 'move' | 'trim-left' | 'trim-right'
  ) => {
    e.stopPropagation();
    onSelectClip(clip.id);
    const widthPx = trackContainerRef.current?.clientWidth || 600;
    setDragState({
      mode,
      clipId: clip.id,
      originClientX: e.clientX,
      initialStart: clip.start,
      initialDuration: clip.duration,
      trackWidthPx: widthPx,
    });
  };

  const handleSplit = () => {
    if (!selectedClipId) return;
    const clip = clips.find((c) => c.id === selectedClipId);
    if (!clip) return;
    if (currentTime > clip.start && currentTime < clip.start + clip.duration) {
      onSplitClip(selectedClipId, currentTime);
    }
  };

  const tracks = [
    {
      id: 'text',
      label: isEffectsMode ? 'FX1' : 'T1',
      title: isEffectsMode ? 'Text & Motion' : 'Text',
      icon: isEffectsMode ? (
        <Sparkles className="w-3 h-3 text-violet-300" />
      ) : (
        <Type className="w-3 h-3 text-indigo-300" />
      ),
      clipClass: isEffectsMode
        ? 'bg-[#221A35] border-violet-400/40 text-violet-100'
        : 'bg-[#1F1D32] border-indigo-400/35 text-indigo-100',
    },
    {
      id: 'v2',
      label: 'V2',
      title: 'Overlay',
      icon: <Layers className="w-3 h-3 text-teal-300" />,
      clipClass: 'bg-[#172627] border-teal-400/35 text-teal-100',
    },
    {
      id: 'v1',
      label: 'V1',
      title: isEffectsMode ? 'Comp Layer' : 'Video',
      icon: <Film className="w-3 h-3 text-sky-300" />,
      clipClass: 'bg-[#172233] border-sky-400/35 text-sky-100',
    },
    {
      id: 'audio',
      label: 'A1',
      title: 'Audio',
      icon: <Music className="w-3 h-3 text-amber-300" />,
      clipClass: 'bg-[#252016] border-amber-400/35 text-amber-100',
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
      className="h-56 bg-[#0B0B0D] border-t border-white/[0.06] flex flex-col shrink-0 select-none overflow-hidden"
    >
      {/* Timeline Action Bar */}
      <div className="h-9 bg-[#111113] border-b border-white/[0.06] px-3 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-1.5">
          {isEffectsMode && onAddKeyframeAtPlayhead && (
            <>
              <button
                type="button"
                onClick={() => selectedClipId && onAddKeyframeAtPlayhead(selectedClipId)}
                disabled={!selectedClipId}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selectedClipId
                    ? 'border-violet-400/50 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
                    : 'border-transparent text-zinc-600 cursor-not-allowed'
                }`}
                title="Insert diamond keyframe at playhead"
              >
                <Diamond className="w-3 h-3 fill-violet-300 text-violet-300" />
                <span>+ Keyframe</span>
              </button>
              <div className="h-3.5 w-px bg-white/[0.08] mx-0.5" />
            </>
          )}

          <button
            onClick={handleSplit}
            disabled={!canSplit}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
              canSplit
                ? 'border-white/[0.12] bg-white/[0.08] text-white hover:bg-white/[0.14] cursor-pointer'
                : 'border-transparent text-zinc-600 cursor-not-allowed'
            }`}
            title="Split clip at playhead (C)"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          <button
            onClick={() => selectedClipId && onDuplicateClip(selectedClipId)}
            disabled={!selectedClipId}
            className={`p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors ${
              !selectedClipId ? 'opacity-25 cursor-not-allowed' : 'cursor-pointer'
            }`}
            title="Duplicate clip"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => selectedClipId && onDeleteClip(selectedClipId)}
            disabled={!selectedClipId}
            className={`p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-white/[0.06] transition-colors ${
              !selectedClipId ? 'opacity-25 cursor-not-allowed' : 'cursor-pointer'
            }`}
            title="Delete clip (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-3.5 w-px bg-white/[0.08] mx-1" />

          <button
            onClick={() => setIsSnapping(!isSnapping)}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              isSnapping ? 'bg-white/[0.1] text-white' : 'text-zinc-500 hover:text-zinc-200'
            }`}
            title="Magnetic timeline snapping"
          >
            <Magnet className="w-3.5 h-3.5" />
          </button>

          {selectedClip && !isEffectsMode && (
            <div className="hidden sm:flex items-center gap-1 ml-1 pl-2 border-l border-white/[0.08]">
              <FastForward className="w-3 h-3 text-zinc-500 mr-0.5" />
              {[0.5, 1, 1.5, 2].map((sp) => (
                <button
                  key={sp}
                  onClick={() => onSetClipSpeed(selectedClip.id, sp)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                    selectedClip.speed === sp
                      ? 'bg-white/[0.14] text-white font-semibold'
                      : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {sp}x
                </button>
              ))}
            </div>
          )}

          {isEffectsMode && selectedClip && (
            <div className="hidden sm:flex items-center gap-2 ml-2 pl-2 border-l border-white/[0.08] text-[10.5px] font-mono text-zinc-400">
              <span>{selectedClip.keyframes?.length || 0} keyframes</span>
              <span className="text-violet-300">{selectedClip.easing || 'ease-in-out'}</span>
            </div>
          )}
        </div>

        {/* Right: Stereo Level & Timeline Zoom */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded bg-[#0B0B0D] border border-white/[0.05]">
            <Volume2 className="w-3 h-3 text-zinc-500" />
            <div className="flex flex-col gap-0.5 w-14">
              <div className="h-1 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${vuLeft * 100}%` }}
                />
              </div>
              <div className="h-1 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${vuRight * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#0B0B0D] rounded-md p-0.5 border border-white/[0.05]">
            <button
              onClick={() => setTimelineZoom((z) => Math.max(0.75, z - 0.25))}
              className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              title="Zoom out timeline"
            >
              <ZoomOut className="w-3 h-3" />
            </button>
            <span className="text-[10px] font-mono text-zinc-400 px-1 tabular-nums">
              {Math.round(timelineZoom * 100)}%
            </span>
            <button
              onClick={() => setTimelineZoom((z) => Math.min(2.5, z + 0.25))}
              className="p-1 text-zinc-500 hover:text-zinc-200 cursor-pointer"
              title="Zoom in timeline"
            >
              <ZoomIn className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Tracks Area */}
      <div className="flex-1 flex overflow-hidden">
        <div className="w-20 bg-[#0D0D0F] border-r border-white/[0.06] flex flex-col shrink-0">
          <div className="h-6 border-b border-white/[0.06] flex items-center justify-center text-[9px] font-mono text-zinc-600 uppercase">
            {isEffectsMode ? 'Comp' : 'Tracks'}
          </div>
          {tracks.map((t) => (
            <div
              key={t.id}
              className="flex-1 border-b border-white/[0.04] px-2.5 flex items-center gap-1.5 text-[11px]"
              title={t.title}
            >
              {t.icon}
              <span className="font-mono text-zinc-400 font-medium">{t.label}</span>
            </div>
          ))}
        </div>

        {/* Scrollable Grid */}
        <div className="flex-1 overflow-x-auto overflow-y-hidden relative">
          <div
            ref={trackContainerRef}
            className="h-full flex flex-col relative"
            style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}
          >
            {/* Time Ruler */}
            <div
              ref={rulerRef}
              onMouseDown={handleRulerMouseDown}
              className="h-6 bg-[#0E0E11] border-b border-white/[0.06] relative cursor-pointer shrink-0"
            >
              {Array.from({ length: Math.ceil(duration) + 1 }).map((_, sec) => {
                const leftPercent = (sec / duration) * 100;
                return (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 flex flex-col items-start pointer-events-none"
                    style={{ left: `${leftPercent}%` }}
                  >
                    <div className="h-2 w-px bg-zinc-700" />
                    <span className="font-mono text-[9px] text-zinc-500 ml-1 tabular-nums">
                      {sec}s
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
                    className="flex-1 border-b border-white/[0.04] relative bg-[#0A0A0C]"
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectClip(clip.id);
                          }}
                          className={`group absolute top-1 bottom-1 rounded-md px-2.5 flex items-center justify-between cursor-grab active:cursor-grabbing border transition-colors overflow-hidden ${
                            t.clipClass
                          } ${
                            isSelected
                              ? isEffectsMode
                                ? 'ring-1 ring-violet-300 border-violet-300 z-10'
                                : 'ring-1 ring-white border-white z-10'
                              : 'hover:brightness-125'
                          }`}
                          style={{
                            left: `${leftPercent}%`,
                            width: `${widthPercent}%`,
                          }}
                          title="Drag clip to move · drag edges to trim"
                        >
                          {/* Left Trim Handle */}
                          <div
                            onMouseDown={(e) => startClipDrag(e, clip, 'trim-left')}
                            className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize z-30 bg-white/0 group-hover:bg-white/25 hover:!bg-white/60 transition-colors"
                            title="Trim clip start"
                          />

                          {/* Right Trim Handle */}
                          <div
                            onMouseDown={(e) => startClipDrag(e, clip, 'trim-right')}
                            className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize z-30 bg-white/0 group-hover:bg-white/25 hover:!bg-white/60 transition-colors"
                            title="Trim clip end"
                          />

                          {clip.kind === 'image' && clip.mediaUrl && (
                            <div className="absolute inset-0 opacity-25 pointer-events-none flex overflow-hidden">
                              {Array.from({ length: 6 }).map((_, idx) => (
                                <img
                                  key={idx}
                                  src={clip.mediaUrl}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="h-full w-14 object-cover border-r border-black/40"
                                />
                              ))}
                            </div>
                          )}

                          {clip.kind === 'audio' && (
                            <div className="absolute inset-0 flex items-center px-1 gap-0.5 pointer-events-none opacity-45">
                              {Array.from({ length: 48 }).map((_, idx) => {
                                const h = 25 + Math.abs(Math.sin(idx * 0.65) * 65);
                                return (
                                  <div
                                    key={idx}
                                    className="flex-1 bg-amber-400/70 rounded-full"
                                    style={{ height: `${h}%` }}
                                  />
                                );
                              })}
                            </div>
                          )}

                          {/* Keyframe Diamonds */}
                          {clip.keyframes && clip.keyframes.length > 0 && (
                            <div className="absolute inset-x-0 bottom-1 h-2.5 pointer-events-none z-20">
                              {clip.keyframes.map((kf) => {
                                const kfPos = Math.max(
                                  2,
                                  Math.min(98, (kf.time / Math.max(0.01, clip.duration)) * 100)
                                );
                                return (
                                  <button
                                    key={kf.id}
                                    onMouseDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSelectClip(clip.id);
                                      onSeek(clip.start + kf.time);
                                    }}
                                    className={`pointer-events-auto absolute top-0 rotate-45 -translate-x-1/2 hover:scale-125 transition-transform cursor-pointer border border-zinc-950 ${
                                      isEffectsMode
                                        ? 'w-2.5 h-2.5 bg-violet-300'
                                        : 'w-2 h-2 bg-cyan-300'
                                    }`}
                                    style={{ left: `${kfPos}%` }}
                                    title={`Keyframe at ${kf.time.toFixed(2)}s`}
                                  />
                                );
                              })}
                            </div>
                          )}

                          <div className="relative z-10 flex items-center gap-1.5 min-w-0">
                            <span className="truncate font-medium text-[11px] drop-shadow">
                              {clip.name}
                            </span>
                            {isEffectsMode && hasFx && (
                              <span className="text-[8.5px] font-mono font-bold px-1 rounded bg-violet-400/25 text-violet-200 border border-violet-400/35 shrink-0">
                                FX
                              </span>
                            )}
                          </div>
                          <span className="relative z-10 text-[9px] font-mono opacity-75 shrink-0 ml-1 tabular-nums">
                            {clip.duration.toFixed(1)}s
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}

              {/* Playhead */}
              <div
                className="absolute top-0 bottom-0 w-px bg-white z-20 pointer-events-none"
                style={{ left: `${(currentTime / duration) * 100}%` }}
              >
                <div className="w-2.5 h-2.5 bg-white -translate-x-1/2 -translate-y-1.5 rounded-[2px] shadow-sm" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
