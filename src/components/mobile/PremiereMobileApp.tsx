import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { SuiteAppId } from '../LauncherView';
import { MobileHeader } from './MobileHeader';

interface PremiereMobileAppProps {
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

interface MobileClip {
  id: string;
  name: string;
  type: 'video' | 'title' | 'audio';
  src?: string;
  duration: number; // in seconds
  speed: number;
  color: string;
  filter: 'none' | 'cinematic' | 'warm' | 'noir' | 'vivid';
  titleText?: string;
  titleColor?: string;
}

const SAMPLE_VIDEOS = [
  { id: 'v-alpi', name: 'Alpi Dron', src: '/src/assets/images/sample_alpine_landscape_1797363312519.jpg', dur: 4.0 },
  { id: 'v-portret', name: 'Portret Studio', src: '/src/assets/images/sample_portrait_studio_1797363313532.jpg', dur: 3.5 },
  { id: 'v-camera', name: 'Kamera B-Roll', src: '/src/assets/images/sample_product_camera_1797363313827.jpg', dur: 3.5 },
];

export const PremiereMobileApp: React.FC<PremiereMobileAppProps> = ({
  onSwitchApp,
  onOpenDeviceSelector,
}) => {
  const [aspect, setAspect] = useState<'9:16' | '16:9'>('9:16');
  const [clips, setClips] = useState<MobileClip[]>([
    {
      id: 'mc-1',
      name: 'Alpi Dron',
      type: 'video',
      src: SAMPLE_VIDEOS[0].src,
      duration: 4.0,
      speed: 1,
      color: '#4E5CB8',
      filter: 'none',
    },
  ]);
  const [selectedClipId, setSelectedClipId] = useState<string>('mc-1');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const totalDuration = clips.reduce((sum, c) => sum + c.duration, 0);
  const selectedClip = clips.find((c) => c.id === selectedClipId) || clips[0] || null;

  // Format timecode
  const formatTime = (sec: number) => {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const rem = Math.floor(s % 60);
    const ms = Math.floor((s % 1) * 10);
    return `${m}:${rem.toString().padStart(2, '0')}.${ms}`;
  };

  // Render Monitor
  const renderFrame = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = aspect === '9:16' ? 540 : 960;
      const H = aspect === '9:16' ? 960 : 540;
      canvas.width = W;
      canvas.height = H;

      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);

      // Find clip at current time
      let accum = 0;
      let activeClip: MobileClip | null = null;
      let clipLocalTime = 0;

      for (const c of clips) {
        if (t >= accum && t <= accum + c.duration) {
          activeClip = c;
          clipLocalTime = (t - accum) * c.speed;
          break;
        }
        accum += c.duration;
      }

      if (activeClip) {
        ctx.save();
        if (activeClip.filter === 'noir') ctx.filter = 'grayscale(1) contrast(1.2)';
        else if (activeClip.filter === 'warm') ctx.filter = 'sepia(0.3) saturate(1.3)';
        else if (activeClip.filter === 'cinematic') ctx.filter = 'contrast(1.2) hue-rotate(180deg)';
        else if (activeClip.filter === 'vivid') ctx.filter = 'saturate(1.5) contrast(1.1)';

        if (activeClip.src) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
            const dw = img.naturalWidth * s;
            const dh = img.naturalHeight * s;
            ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);

            // Title text overlay if present
            if (activeClip?.titleText) {
              ctx.save();
              ctx.font = `bold ${aspect === '9:16' ? 44 : 38}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.fillStyle = activeClip.titleColor || '#FFFFFF';
              ctx.shadowColor = 'rgba(0,0,0,0.9)';
              ctx.shadowBlur = 12;
              ctx.fillText(activeClip.titleText, W / 2, H * 0.75);
              ctx.restore();
            }
          };
          img.src = activeClip.src;
        } else if (activeClip.titleText) {
          ctx.font = `bold ${aspect === '9:16' ? 48 : 42}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = activeClip.titleColor || '#FFFFFF';
          ctx.fillText(activeClip.titleText, W / 2, H / 2);
        }
        ctx.restore();
      } else {
        ctx.fillStyle = '#222222';
        ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#777777';
        ctx.fillText('Nema aktivnog klipa', W / 2, H / 2);
      }
    },
    [clips, aspect]
  );

  useEffect(() => {
    renderFrame(currentTime);
  }, [currentTime, renderFrame]);

  // Playback Loop
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, totalDuration]);

  // Split (Razor)
  const handleSplitClip = () => {
    if (!selectedClip || clips.length === 0) return;
    let accum = 0;
    let clipIdx = -1;
    for (let i = 0; i < clips.length; i++) {
      if (currentTime > accum + 0.3 && currentTime < accum + clips[i].duration - 0.3) {
        clipIdx = i;
        break;
      }
      accum += clips[i].duration;
    }
    if (clipIdx === -1) return;

    const target = clips[clipIdx];
    const leftDur = Number((currentTime - accum).toFixed(2));
    const rightDur = Number((target.duration - leftDur).toFixed(2));

    const left: MobileClip = { ...target, duration: leftDur };
    const right: MobileClip = { ...target, id: `mc-${Date.now()}`, duration: rightDur };

    const next = [...clips];
    next.splice(clipIdx, 1, left, right);
    setClips(next);
    setSelectedClipId(right.id);
  };

  // Add Sample Media
  const handleAddSample = (sample: typeof SAMPLE_VIDEOS[0]) => {
    const newClip: MobileClip = {
      id: `mc-${Date.now()}`,
      name: sample.name,
      type: 'video',
      src: sample.src,
      duration: sample.dur,
      speed: 1,
      color: '#4E5CB8',
      filter: 'none',
    };
    setClips((prev) => [...prev, newClip]);
    setSelectedClipId(newClip.id);
  };

  // Add Title
  const handleAddTitle = () => {
    const titleClip: MobileClip = {
      id: `mc-title-${Date.now()}`,
      name: 'Naslov Reels',
      type: 'title',
      duration: 3.0,
      speed: 1,
      color: '#B8548C',
      filter: 'none',
      titleText: 'MOJ NOVI VIDEO',
      titleColor: '#FFFFFF',
    };
    setClips((prev) => [...prev, titleClip]);
    setSelectedClipId(titleClip.id);
  };

  // Delete Selected
  const handleDeleteSelected = () => {
    if (clips.length <= 1) return;
    const next = clips.filter((c) => c.id !== selectedClipId);
    setClips(next);
    setSelectedClipId(next[0]?.id || '');
  };

  // Export video
  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    setIsPlaying(false);
    setIsExporting(true);

    const stream = canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Premiere_Mobile_${aspect === '9:16' ? 'Reels' : 'Landscape'}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
    };

    rec.start();
    let t = 0;
    const timer = window.setInterval(() => {
      renderFrame(t);
      setCurrentTime(t);
      t += 1 / 30;
      if (t >= totalDuration) {
        window.clearInterval(timer);
        rec.stop();
      }
    }, 33);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#121212] text-[#EAEAEA] overflow-hidden select-none">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            const url = URL.createObjectURL(file);
            const clip: MobileClip = {
              id: `mc-${Date.now()}`,
              name: file.name,
              type: 'video',
              src: url,
              duration: 4.0,
              speed: 1,
              color: '#31A8FF',
              filter: 'none',
            };
            setClips((prev) => [...prev, clip]);
            setSelectedClipId(clip.id);
          }
        }}
      />

      {/* Top Mobile Header */}
      <MobileHeader
        currentApp="premiere"
        title="Premiere Rush Mobile"
        badge={aspect === '9:16' ? '9:16 Reels Format' : '16:9 Video Format'}
        badgeColor="#9999FF"
        onSwitchApp={onSwitchApp}
        onOpenDeviceSelector={onOpenDeviceSelector}
        rightAction={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAspect((a) => (a === '9:16' ? '16:9' : '9:16'))}
              className="px-2 py-1 rounded-md bg-[#252525] border border-[#3C3C3C] text-[10.5px] font-semibold text-[#D0D0D0]"
              title="Promeni format ekrana"
            >
              {aspect}
            </button>
            <button
              type="button"
              disabled={isExporting}
              onClick={handleExport}
              className="px-2.5 py-1 rounded-lg bg-[#5252C7] hover:bg-[#4343B4] disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 shadow-md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Render...' : 'Export'}</span>
            </button>
          </div>
        }
      />

      {/* Video Monitor */}
      <div className="flex-1 bg-[#070707] flex flex-col items-center justify-center p-2 min-h-0 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onClick={() => setIsPlaying((p) => !p)}
          className={`max-w-full max-h-full object-contain shadow-2xl rounded-sm cursor-pointer ${
            aspect === '9:16' ? 'aspect-[9/16]' : 'aspect-video'
          }`}
        />

        {/* Timecode overlay badge */}
        <div className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-black/70 backdrop-blur-md border border-white/10 font-mono text-[10.5px] text-[#9999FF] tabular-nums">
          {formatTime(currentTime)} / {formatTime(totalDuration)}
        </div>
      </div>

      {/* Touch Timeline Area */}
      <div className="bg-[#181818] border-t border-[#2A2A2A] p-2.5 flex flex-col gap-2 shrink-0">
        {/* Playhead scrub track */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setCurrentTime(0);
            }}
            className="p-1 rounded text-[#999999] hover:text-white"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="w-8 h-8 rounded-full bg-[#1473E6] text-white flex items-center justify-center shadow-md shrink-0"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(1, totalDuration)}
            step={0.05}
            value={currentTime}
            onChange={(e) => setCurrentTime(Number(e.target.value))}
            className="flex-1 accent-[#31A8FF] h-2"
          />
          <button
            type="button"
            onClick={() => setIsMuted((m) => !m)}
            className={`p-1 rounded ${isMuted ? 'text-red-400' : 'text-emerald-400'}`}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Scrollable Clips Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1 min-h-[50px]">
          {clips.map((clip) => {
            const isSel = clip.id === selectedClipId;
            return (
              <div
                key={clip.id}
                onClick={() => setSelectedClipId(clip.id)}
                style={{
                  minWidth: `${Math.max(65, clip.duration * 24)}px`,
                  backgroundColor: clip.color,
                }}
                className={`h-11 rounded-lg p-1.5 flex flex-col justify-between cursor-pointer border transition-all ${
                  isSel ? 'border-white scale-[1.02] shadow-md ring-2 ring-[#31A8FF]/40' : 'border-black/30 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-white font-bold truncate">
                  <span className="truncate">{clip.name}</span>
                  <span className="font-mono text-[9px] opacity-80">{clip.duration.toFixed(1)}s</span>
                </div>
                <div className="flex items-center gap-1 text-[9px] text-white/80">
                  {clip.type === 'title' ? <Type className="w-2.5 h-2.5" /> : <Film className="w-2.5 h-2.5" />}
                  <span>{clip.speed !== 1 ? `${clip.speed}x` : clip.filter !== 'none' ? clip.filter : 'Video'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Touch Quick Actions Bar */}
      <div className="h-14 bg-[#141414] border-t border-[#262626] px-3 flex items-center justify-between gap-1 shrink-0 overflow-x-auto">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[#31A8FF] hover:bg-[#202020] shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span className="text-[9.5px] font-semibold">Dodaj medij</span>
        </button>

        <button
          type="button"
          onClick={handleSplitClip}
          className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[#E0E0E0] hover:bg-[#202020] shrink-0"
          title="Podeli klip na playhead poziciji"
        >
          <Scissors className="w-4 h-4 text-[#9999FF]" />
          <span className="text-[9.5px] font-semibold">Podeli (Cut)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!selectedClip) return;
            const speeds = [0.5, 1, 2];
            const nextSpeed = speeds[(speeds.indexOf(selectedClip.speed) + 1) % speeds.length];
            setClips((prev) =>
              prev.map((c) => (c.id === selectedClip.id ? { ...c, speed: nextSpeed } : c))
            );
          }}
          className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[#E0E0E0] hover:bg-[#202020] shrink-0"
        >
          <Zap className="w-4 h-4 text-amber-400" />
          <span className="text-[9.5px] font-semibold">{selectedClip ? `${selectedClip.speed}x Brzina` : 'Brzina'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!selectedClip) return;
            const filters: MobileClip['filter'][] = ['none', 'cinematic', 'warm', 'noir', 'vivid'];
            const nextFilter = filters[(filters.indexOf(selectedClip.filter) + 1) % filters.length];
            setClips((prev) =>
              prev.map((c) => (c.id === selectedClip.id ? { ...c, filter: nextFilter } : c))
            );
          }}
          className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[#E0E0E0] hover:bg-[#202020] shrink-0"
        >
          <Sparkles className="w-4 h-4 text-[#CF96FD]" />
          <span className="text-[9.5px] font-semibold">{selectedClip?.filter || 'Filter'}</span>
        </button>

        <button
          type="button"
          onClick={handleAddTitle}
          className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-[#E0E0E0] hover:bg-[#202020] shrink-0"
        >
          <Type className="w-4 h-4 text-[#31A8FF]" />
          <span className="text-[9.5px] font-semibold">+ Naslov</span>
        </button>

        {clips.length > 1 && (
          <button
            type="button"
            onClick={handleDeleteSelected}
            className="flex flex-col items-center gap-1 py-1 px-2 rounded-lg text-red-400 hover:bg-[#202020] shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span className="text-[9.5px] font-semibold">Obriši</span>
          </button>
        )}
      </div>
    </div>
  );
};
