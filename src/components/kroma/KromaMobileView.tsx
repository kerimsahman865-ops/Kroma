import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  AnimationPresetItem,
  AspectRatio,
  ColorGrading,
  DeviceMode,
  DrawingStroke,
  KromaClip,
  TextAnimation,
  TextLayer,
} from '../../types/kroma';
import {
  ANIMATION_PRESETS,
  FILM_LUTS,
  FONT_LIBRARY,
  SHAPE_PRESETS,
  TEXT_PRESETS,
} from '../../utils/kromaPresets';
import { renderKromaFrame, formatTimecode, subscribeMediaReady } from '../../utils/kromaEngine';
import {
  Play,
  Pause,
  Scissors,
  Sliders,
  Type,
  Film,
  Image as ImageIcon,
  Monitor,
  Download,
  Upload,
  Trash2,
  Copy,
  ChevronDown,
  Brush,
  Shapes,
  Wand2,
  Plus,
  Layers,
} from 'lucide-react';

interface KromaMobileViewProps {
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  clips: KromaClip[];
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  selectedClipId: string | null;
  onSelectClip: (clipId: string | null) => void;
  onUpdateColorGrade: (clipId: string, cg: Partial<ColorGrading>) => void;
  onUpdateTextConfig: (clipId: string, tc: Partial<TextLayer>) => void;
  onAddClip: (clip: Partial<KromaClip>) => void;
  onSplitClip: (clipId: string, splitTime: number) => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onApplyAnimationPreset: (preset: AnimationPresetItem) => void;
  onAddKeyframeAtPlayhead: (clipId: string) => void;
  onApplyQuickKeyframePattern: (clipId: string, pattern: 'slide' | 'zoom' | 'spin' | 'float' | 'clear') => void;
  onChangeDeviceMode: (mode: DeviceMode) => void;
  onOpenExport: () => void;
  onOpenLauncher: () => void;
  drawingStrokes: DrawingStroke[];
  isBrushActive: boolean;
  onToggleBrush: () => void;
}

export const KromaMobileView: React.FC<KromaMobileViewProps> = ({
  aspectRatio,
  onChangeAspectRatio,
  clips,
  currentTime,
  duration,
  isPlaying,
  onTogglePlay,
  onSeek,
  selectedClipId,
  onUpdateColorGrade,
  onUpdateTextConfig,
  onAddClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
  onApplyAnimationPreset,
  onAddKeyframeAtPlayhead,
  onApplyQuickKeyframePattern,
  onChangeDeviceMode,
  onOpenExport,
  onOpenLauncher,
  drawingStrokes,
  isBrushActive,
  onToggleBrush,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileFileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'cut' | 'animate' | 'luts' | 'color' | 'text' | 'shapes' | 'media' | 'brush'
  >('none');

  const selectedClip = clips.find((c) => c.id === selectedClipId) || clips[0];
  const activeTextClip =
    selectedClip?.kind === 'text'
      ? selectedClip
      : clips.find((c) => c.kind === 'text');

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = aspectRatio === '9:16' ? 1080 : 1920;
    const h = aspectRatio === '9:16' ? 1920 : 1080;

    renderKromaFrame(ctx, w, h, clips, currentTime, drawingStrokes, selectedClipId, isPlaying);
  }, [aspectRatio, clips, currentTime, drawingStrokes, selectedClipId, isPlaying]);

  useEffect(() => {
    drawFrame();
  }, [drawFrame]);

  useEffect(() => {
    return subscribeMediaReady(() => {
      drawFrame();
    });
  }, [drawFrame]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const lower = file.name.toLowerCase();
      const isVideo = file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(lower);
      const isAudio = file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/.test(lower);
      const objectUrl = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').substring(0, 18) || 'Media';

      if (isVideo) {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => {
          const validDur =
            Number.isFinite(probe.duration) && probe.duration > 0.5
              ? Math.min(300, Number(probe.duration.toFixed(1)))
              : 6.0;
          onAddClip({
            name: cleanName,
            kind: 'video',
            trackId: 'v1',
            duration: validDur,
            mediaUrl: objectUrl,
          });
        };
        probe.onerror = () => {
          onAddClip({
            name: cleanName,
            kind: 'video',
            trackId: 'v1',
            duration: 6.0,
            mediaUrl: objectUrl,
          });
        };
        probe.src = objectUrl;
      } else if (isAudio) {
        const audioProbe = document.createElement('audio');
        audioProbe.preload = 'metadata';
        audioProbe.onloadedmetadata = () => {
          const validDur =
            Number.isFinite(audioProbe.duration) && audioProbe.duration > 0.5
              ? Math.min(300, Number(audioProbe.duration.toFixed(1)))
              : 10.0;
          onAddClip({
            name: cleanName,
            kind: 'audio',
            trackId: 'audio',
            duration: validDur,
            mediaUrl: objectUrl,
          });
        };
        audioProbe.onerror = () => {
          onAddClip({
            name: cleanName,
            kind: 'audio',
            trackId: 'audio',
            duration: 10.0,
            mediaUrl: objectUrl,
          });
        };
        audioProbe.src = objectUrl;
      } else {
        onAddClip({
          name: cleanName,
          kind: 'image',
          trackId: 'v1',
          duration: 4.5,
          mediaUrl: objectUrl,
        });
      }
    });
    e.target.value = '';
  };

  return (
    <div className="flex-1 flex flex-col bg-[#09090B] text-zinc-100 select-none overflow-hidden h-full">
      {/* Minimal Top Bar */}
      <header className="h-11 bg-[#0B0B0D] border-b border-white/[0.06] px-3 flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-2">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-white">
            <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.75" />
            <path d="M9 7V17M9 12L15.5 7M11.5 10.5L16 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-semibold text-xs text-white">Kroma</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onChangeAspectRatio(aspectRatio === '9:16' ? '16:9' : '9:16')}
            className="px-2 py-1 rounded-md bg-[#141417] border border-white/[0.06] text-[11px] font-mono text-zinc-300"
          >
            {aspectRatio}
          </button>

          <button
            onClick={onOpenLauncher}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#141417] border border-white/[0.08] text-zinc-200 text-[11px] font-medium hover:text-white"
            title="App Launcher & Downloads"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Apps</span>
          </button>

          <button
            onClick={() => onChangeDeviceMode('pc')}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-[#141417] border border-white/[0.06] text-zinc-300 text-[11px] font-medium hover:text-white"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>Desktop</span>
          </button>

          <button
            onClick={onOpenExport}
            className="flex items-center gap-1 px-3 py-1 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Preview */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 min-h-0 overflow-hidden bg-[#09090B]">
        <div
          className={`relative rounded-sm overflow-hidden border border-white/[0.08] flex items-center justify-center bg-black ${
            aspectRatio === '9:16' ? 'aspect-[9/16] h-full' : 'aspect-video w-full max-w-md'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={aspectRatio === '9:16' ? 1080 : 1920}
            height={aspectRatio === '9:16' ? 1920 : 1080}
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Scrubber */}
      <div className="px-4 py-2.5 bg-[#0D0D0F] border-t border-white/[0.06] shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onTogglePlay}
            className="w-9 h-9 rounded-full bg-white hover:bg-zinc-200 text-zinc-950 flex items-center justify-center active:scale-95 transition-transform shrink-0"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-zinc-950 stroke-zinc-950" />
            ) : (
              <Play className="w-4 h-4 fill-zinc-950 stroke-zinc-950 ml-0.5" />
            )}
          </button>

          <div className="flex-1 space-y-1">
            <div className="flex justify-between text-[10px] font-mono text-zinc-400 tabular-nums">
              <span className="text-zinc-200">{formatTimecode(currentTime)}</span>
              <span>{formatTimecode(duration)}</span>
            </div>
            <input
              type="range"
              min="0"
              max={duration}
              step="0.05"
              value={currentTime}
              onChange={(e) => onSeek(Number(e.target.value))}
              className="kroma-slider w-full"
            />
          </div>
        </div>
      </div>

      {/* Bottom Tool Sheet */}
      {activeDrawer !== 'none' && (
        <div className="h-64 bg-[#111113] border-t border-white/[0.08] p-3.5 flex flex-col shrink-0">
          <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-white/[0.06]">
            <span className="text-xs font-semibold text-zinc-200">
              {activeDrawer === 'cut' && 'Edit Clip'}
              {activeDrawer === 'animate' && 'Animations & Custom Keyframes'}
              {activeDrawer === 'luts' && 'Color Looks (LUTs)'}
              {activeDrawer === 'color' && 'Color & Optics'}
              {activeDrawer === 'text' && `Text & ${FONT_LIBRARY.length} Fonts`}
              {activeDrawer === 'shapes' && 'Shapes & Elements'}
              {activeDrawer === 'media' && 'Import Media'}
              {activeDrawer === 'brush' && 'Freehand Draw'}
            </span>
            <button
              onClick={() => setActiveDrawer('none')}
              className="p-1 rounded text-zinc-400 hover:text-white"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3">
            {activeDrawer === 'cut' && (
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => selectedClip && onSplitClip(selectedClip.id, currentTime)}
                  className="p-3 rounded-lg bg-[#18181B] border border-white/[0.06] flex flex-col items-center gap-1.5 text-xs font-medium text-white"
                >
                  <Scissors className="w-4 h-4" />
                  <span>Split</span>
                </button>
                <button
                  onClick={() => selectedClip && onDuplicateClip(selectedClip.id)}
                  className="p-3 rounded-lg bg-[#18181B] border border-white/[0.06] flex flex-col items-center gap-1.5 text-xs font-medium text-zinc-200"
                >
                  <Copy className="w-4 h-4" />
                  <span>Duplicate</span>
                </button>
                <button
                  onClick={() => selectedClip && onDeleteClip(selectedClip.id)}
                  className="p-3 rounded-lg bg-[#18181B] border border-red-500/20 flex flex-col items-center gap-1.5 text-xs font-medium text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            )}

            {activeDrawer === 'animate' && selectedClip && (
              <div className="space-y-3">
                <div className="flex gap-2">
                  <button
                    onClick={() => onAddKeyframeAtPlayhead(selectedClip.id)}
                    className="flex-1 py-2 px-3 rounded-lg bg-white text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Keyframe</span>
                  </button>
                  <button
                    onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'slide')}
                    className="px-3 py-2 rounded-lg bg-[#18181B] border border-white/[0.08] text-xs text-zinc-200"
                  >
                    2-Pt Slide
                  </button>
                  <button
                    onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'spin')}
                    className="px-3 py-2 rounded-lg bg-[#18181B] border border-white/[0.08] text-xs text-zinc-200"
                  >
                    Spin
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {ANIMATION_PRESETS.slice(0, 12).map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => onApplyAnimationPreset(preset)}
                      className="p-2 rounded-lg bg-[#161619] border border-white/[0.06] text-left"
                    >
                      <p className="text-xs font-medium text-zinc-200 truncate">{preset.name}</p>
                      <p className="text-[10px] text-zinc-500 truncate">{preset.category}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeDrawer === 'luts' && (
              <div className="grid grid-cols-2 gap-2">
                {FILM_LUTS.map((lut) => (
                  <button
                    key={lut.id}
                    onClick={() => selectedClip && onUpdateColorGrade(selectedClip.id, lut.settings)}
                    className="flex items-center gap-2 p-2 rounded-lg bg-[#161619] border border-white/[0.06] text-left"
                  >
                    <div className="w-6 h-6 rounded shrink-0" style={{ background: lut.previewGradient }} />
                    <span className="text-xs font-medium text-zinc-200 truncate">{lut.name}</span>
                  </button>
                ))}
              </div>
            )}

            {activeDrawer === 'color' && selectedClip && (
              <div className="space-y-3">
                {[
                  { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
                  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
                  { key: 'temperature', label: 'Temperature', min: -100, max: 100 },
                  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                  { key: 'hueRotate', label: 'Hue Rotate', min: -180, max: 180 },
                  { key: 'bloom', label: 'Pro-Mist Diffusion', min: 0, max: 100 },
                  { key: 'halation', label: '35mm Halation', min: 0, max: 100 },
                  { key: 'blur', label: 'Gaussian Blur', min: 0, max: 30 },
                  { key: 'grain', label: 'Film Grain', min: 0, max: 100 },
                  { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
                ].map((s) => (
                  <div key={s.key} className="space-y-1">
                    <div className="flex justify-between text-xs text-zinc-300">
                      <span>{s.label}</span>
                      <span className="font-mono text-zinc-200 tabular-nums">
                        {(selectedClip.colorGrade as unknown as Record<string, number>)[s.key] || 0}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      value={(selectedClip.colorGrade as unknown as Record<string, number>)[s.key] || 0}
                      onChange={(e) =>
                        onUpdateColorGrade(selectedClip.id, { [s.key]: Number(e.target.value) })
                      }
                      className="kroma-slider w-full"
                    />
                  </div>
                ))}
              </div>
            )}

            {activeDrawer === 'text' && (
              <div className="space-y-3">
                {activeTextClip && activeTextClip.textConfig && (
                  <div className="space-y-2 pb-2 border-b border-white/[0.06]">
                    <input
                      type="text"
                      value={activeTextClip.textConfig.text}
                      onChange={(e) => onUpdateTextConfig(activeTextClip.id, { text: e.target.value })}
                      className="w-full bg-[#0B0B0D] border border-white/[0.08] rounded-md px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={activeTextClip.textConfig.fontFamily}
                        onChange={(e) => onUpdateTextConfig(activeTextClip.id, { fontFamily: e.target.value })}
                        className="bg-[#0B0B0D] border border-white/[0.08] rounded-md px-2 py-1.5 text-xs text-zinc-200 outline-none"
                      >
                        {FONT_LIBRARY.map((f) => (
                          <option key={f.family} value={f.family}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={activeTextClip.textConfig.animation}
                        onChange={(e) =>
                          onUpdateTextConfig(activeTextClip.id, { animation: e.target.value as TextAnimation })
                        }
                        className="bg-[#0B0B0D] border border-white/[0.08] rounded-md px-2 py-1.5 text-xs text-zinc-200 outline-none"
                      >
                        <option value="none">Static</option>
                        <option value="fade">Fade In</option>
                        <option value="slide_up">Slide Up</option>
                        <option value="slide_down">Drop Down</option>
                        <option value="zoom_in">Zoom In</option>
                        <option value="zoom_out">Zoom Out</option>
                        <option value="spin_in">Spin In</option>
                        <option value="pop">Pop</option>
                        <option value="bounce">Bounce</option>
                        <option value="typewriter">Typewriter</option>
                        <option value="glitch">Glitch</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {TEXT_PRESETS.map((t, i) => (
                    <button
                      key={i}
                      onClick={() =>
                        onAddClip({
                          name: t.label,
                          kind: 'text',
                          trackId: 'text',
                          duration: 3.5,
                          textConfig: t.textLayer as TextLayer,
                        })
                      }
                      className="p-2.5 rounded-lg bg-[#161619] border border-white/[0.06] text-center text-xs font-medium text-zinc-200 truncate"
                      style={{ fontFamily: `"${t.textLayer.fontFamily}", sans-serif` }}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeDrawer === 'shapes' && (
              <div className="grid grid-cols-2 gap-2">
                {SHAPE_PRESETS.map((el) => (
                  <button
                    key={el.id}
                    onClick={() =>
                      onAddClip({
                        name: el.name,
                        kind: 'shape',
                        trackId: 'v2',
                        duration: 4.5,
                        shapeConfig: { ...el.config },
                      })
                    }
                    className="p-2.5 rounded-lg bg-[#161619] border border-white/[0.06] text-left"
                  >
                    <p className="text-xs font-medium text-zinc-200 truncate">{el.name}</p>
                    <p className="text-[10px] text-zinc-500 truncate">{el.subtitle}</p>
                  </button>
                ))}
              </div>
            )}

            {activeDrawer === 'media' && (
              <div>
                <button
                  type="button"
                  onClick={() => mobileFileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-1.5 w-full py-4 px-3 rounded-lg border border-dashed border-white/[0.15] bg-white/[0.02] hover:bg-white/[0.05] text-zinc-200 text-xs font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import from Device</span>
                  <span className="text-[10px] text-zinc-500 font-normal">
                    Photos, Videos & Audio
                  </span>
                </button>
                <input
                  ref={mobileFileInputRef}
                  type="file"
                  multiple
                  accept="image/*,video/*,audio/*"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </div>
            )}

            {activeDrawer === 'brush' && (
              <button
                onClick={onToggleBrush}
                className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 ${
                  isBrushActive ? 'bg-white text-zinc-950' : 'bg-[#18181B] border border-white/[0.06] text-zinc-300'
                }`}
              >
                <Brush className="w-4 h-4" />
                <span>{isBrushActive ? 'Brush Active' : 'Enable Brush'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar */}
      <nav className="h-14 bg-[#0B0B0D] border-t border-white/[0.06] flex items-center overflow-x-auto px-1 shrink-0 z-20">
        {[
          { id: 'cut', label: 'Edit', icon: <Scissors className="w-4 h-4" /> },
          { id: 'animate', label: 'Animate', icon: <Wand2 className="w-4 h-4" /> },
          { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
          { id: 'shapes', label: 'Shapes', icon: <Shapes className="w-4 h-4" /> },
          { id: 'luts', label: 'Filters', icon: <Film className="w-4 h-4" /> },
          { id: 'color', label: 'Color', icon: <Sliders className="w-4 h-4" /> },
          { id: 'media', label: 'Media', icon: <ImageIcon className="w-4 h-4" /> },
          { id: 'brush', label: 'Draw', icon: <Brush className="w-4 h-4" /> },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveDrawer(activeDrawer === item.id ? 'none' : (item.id as typeof activeDrawer))}
            className={`flex-1 min-w-[54px] flex flex-col items-center justify-center py-1 gap-1 text-[10px] font-medium transition-colors ${
              activeDrawer === item.id ? 'text-white' : 'text-zinc-500'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};
