import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  FastForward,
  Film,
  FolderOpen,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Lock,
  Magnet,
  Maximize2,
  MousePointer,
  MoveRight,
  Music,
  Pause,
  PenTool,
  Play,
  Plus,
  Repeat,
  Rewind,
  RotateCcw,
  Scissors,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SuiteAppId } from './LauncherView';
import { SuiteSwitcherMenu } from './SuiteSwitcherMenu';

type PrWorkspace = 'Editing' | 'Color' | 'Effects' | 'Audio' | 'Graphics';
type PrTool = 'select' | 'track-select' | 'ripple' | 'razor' | 'slip' | 'pen' | 'hand' | 'type';
type TopLeftTab = 'source' | 'effects' | 'lumetri' | 'scopes' | 'graphics';
type BottomLeftTab = 'project' | 'effects-bin' | 'markers';

interface MediaAsset {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'audio';
  src: string;
  labelColor: string;
  fps: string;
  defaultDuration: number;
  inPoint: number;
  outPoint: number;
  imgEl?: HTMLImageElement;
  videoEl?: HTMLVideoElement;
}

interface TimelineClip {
  id: string;
  mediaId?: string;
  name: string;
  track: 'V3' | 'V2' | 'V1' | 'A1' | 'A2';
  kind: 'image' | 'video' | 'title' | 'audio';
  start: number;
  duration: number;
  sourceOffset: number;
  speed: number; // 0.5 .. 2.0
  enabled: boolean;
  color: string;
  posX: number;
  posY: number;
  scale: number;
  rotation: number;
  opacity: number;
  blendMode: GlobalCompositeOperation;
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  temperature: number;
  tint: number;
  vignette: number;
  shadowTint: string;
  midtoneTint: string;
  highlightTint: string;
  lookPreset: 'None' | 'Cinematic Teal' | 'Kodak Warm' | 'Noir B&W' | 'Vivid';
  crossDissolveIn: number;
  crossDissolveOut: number;
  blur: number;
  grayscale: boolean;
  audioGainDb: number;
  titleText?: string;
  titleSubtext?: string;
  titleColor?: string;
  titleSize?: number;
  titleStyle?: 'center' | 'lower-third' | 'cinematic-bars';
}

const BUILTIN_MEDIA: { id: string; name: string; src: string; duration: number; labelColor: string }[] = [
  {
    id: 'm-alpine',
    name: '01_Alpi_Dron.mp4',
    src: '/src/assets/images/sample_alpine_landscape_1797363312519.jpg',
    duration: 4.0,
    labelColor: '#8B7AE6',
  },
  {
    id: 'm-portrait',
    name: '02_Portret_Studio.mov',
    src: '/src/assets/images/sample_portrait_studio_1797363313532.jpg',
    duration: 3.5,
    labelColor: '#31A8FF',
  },
  {
    id: 'm-camera',
    name: '03_Kamera_B-Roll.mp4',
    src: '/src/assets/images/sample_product_camera_1797363313827.jpg',
    duration: 3.5,
    labelColor: '#31A8FF',
  },
  {
    id: 'm-street',
    name: '04_Arhitektura_Grad.mp4',
    src: '/src/assets/images/sample_architecture_street_1797363315599.jpg',
    duration: 4.0,
    labelColor: '#8B7AE6',
  },
];

const VIDEO_EFFECTS_CATALOG = [
  { group: 'Video Transitions', items: ['Cross Dissolve', 'Dip to Black', 'Film Dissolve'] },
  { group: 'Color Correction', items: ['Lumetri Color', 'Cinematic Teal', 'Kodak Warm', 'Noir B&W'] },
  { group: 'Blur & Sharpen', items: ['Gaussian Blur', 'Reset Blur'] },
];

const GRAPHICS_TEMPLATES: {
  name: string;
  style: 'center' | 'lower-third' | 'cinematic-bars';
  title: string;
  sub: string;
}[] = [
  { name: 'Modern Lower Third', style: 'lower-third', title: 'KERIM STUDIO', sub: 'PRODUKCIJA · BEOGRAD' },
  { name: 'Big Cinematic Title', style: 'center', title: 'NOVA SEZONA', sub: '4K HDR MONTAŽA' },
  { name: 'Anamorphic Cinema Bars', style: 'cinematic-bars', title: 'CINEMA 2.39:1', sub: '' },
];

const WAVEFORM_BARS = [
  24, 48, 62, 38, 76, 84, 52, 68, 90, 44, 58, 72, 34, 66, 82, 54, 40, 74, 88, 60, 46, 70, 50, 32,
  64, 78, 56, 42, 69, 85, 58, 36,
];

function formatTimecode(sec: number, fps = 30): string {
  const safe = Math.max(0, sec);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe % 1) * fps);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hrs)};${pad(mins)};${pad(secs)};${pad(frames)}`;
}

function makeClip(
  partial: Partial<TimelineClip> &
    Pick<TimelineClip, 'id' | 'name' | 'track' | 'kind' | 'start' | 'duration' | 'color'>
): TimelineClip {
  return {
    sourceOffset: 0,
    speed: 1,
    enabled: true,
    posX: 0,
    posY: 0,
    scale: 100,
    rotation: 0,
    opacity: 100,
    blendMode: 'source-over',
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    saturation: 100,
    temperature: 0,
    tint: 0,
    vignette: 0,
    shadowTint: '#000000',
    midtoneTint: '#808080',
    highlightTint: '#ffffff',
    lookPreset: 'None',
    crossDissolveIn: 0,
    crossDissolveOut: 0,
    blur: 0,
    grayscale: false,
    audioGainDb: 0,
    ...partial,
  };
}

export const PremiereProApp: React.FC<{
  onSwitchApp?: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}> = ({ onSwitchApp, onOpenDeviceSelector }) => {
  const [workspace, setWorkspace] = useState<PrWorkspace>('Editing');
  const [activePanel, setActivePanel] = useState<'source' | 'program' | 'project' | 'timeline'>('timeline');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [topLeftTab, setTopLeftTab] = useState<TopLeftTab>('effects');
  const [bottomLeftTab, setBottomLeftTab] = useState<BottomLeftTab>('project');
  const [binViewMode, setBinViewMode] = useState<'list' | 'icon'>('list');
  const [binSearch, setBinSearch] = useState<string>('');
  const [effectsSearch, setEffectsSearch] = useState<string>('');
  const [seqModalOpen, setSeqModalOpen] = useState<boolean>(false);
  const [seqResolution, setSeqResolution] = useState<{ w: number; h: number; fps: number }>({
    w: 1920,
    h: 1080,
    fps: 30,
  });

  const [mediaBin, setMediaBin] = useState<MediaAsset[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string>('m-alpine');
  const [sourceTime, setSourceTime] = useState<number>(0);

  const [activeTool, setActiveTool] = useState<PrTool>('select');
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [showSafeMargins, setShowSafeMargins] = useState<boolean>(false);
  const [previewQuality, setPreviewQuality] = useState<'Full' | '1/2' | '1/4'>('Full');
  const [markers, setMarkers] = useState<{ id: string; time: number; label: string }[]>([]);

  const [trackState, setTrackState] = useState<
    Record<'V3' | 'V2' | 'V1' | 'A1' | 'A2', { visible: boolean; locked: boolean; muted: boolean; solo: boolean }>
  >({
    V3: { visible: true, locked: false, muted: false, solo: false },
    V2: { visible: true, locked: false, muted: false, solo: false },
    V1: { visible: true, locked: false, muted: false, solo: false },
    A1: { visible: true, locked: false, muted: false, solo: false },
    A2: { visible: true, locked: false, muted: false, solo: false },
  });

  const [clips, setClips] = useState<TimelineClip[]>([]);

  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(0); // 0 = paused, 1 = play, -1/2 = J/L shuttle
  const [loop, setLoop] = useState<boolean>(true);
  const [pxPerSec, setPxPerSec] = useState<number>(62);
  const [meterLevel, setMeterLevel] = useState<[number, number]>([0.08, 0.08]);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const programCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement>(null);
  const scopesCanvasRef = useRef<HTMLCanvasElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const timelineTracksRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    clipId: string;
    startX: number;
    origStart: number;
    origDur: number;
    origSourceOffset: number;
    origTrack: TimelineClip['track'];
    origScrollLeft: number;
    origClips: { id: string; track: TimelineClip['track']; start: number; duration: number }[];
    mode: 'move' | 'trim-r' | 'track-forward' | 'ripple-r' | 'slip' | 'hand';
  } | null>(null);

  const isPlaying = playbackRate !== 0;

  const toast = useCallback((msg: string) => {
    setStatusToast(msg);
    window.setTimeout(() => setStatusToast((cur) => (cur === msg ? null : cur)), 2600);
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function bootMedia() {
      const loaded: MediaAsset[] = [];
      for (const m of BUILTIN_MEDIA) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((res) => {
          img.onload = () => res();
          img.onerror = () => res();
          img.src = m.src;
        });
        loaded.push({
          id: m.id,
          name: m.name,
          kind: 'image',
          src: m.src,
          labelColor: m.labelColor,
          fps: '30.00 fps',
          defaultDuration: m.duration,
          inPoint: 0,
          outPoint: m.duration,
          imgEl: img,
        });
      }
      if (!cancelled) setMediaBin(loaded);
    }
    bootMedia();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedClip = clips.find((c) => c.id === selectedClipId) || null;
  const selectedAsset = mediaBin.find((m) => m.id === selectedAssetId) || mediaBin[0] || null;

  const totalDuration = useMemo(
    () => Math.max(12, Math.ceil(clips.reduce((m, c) => Math.max(m, c.start + c.duration), 12))),
    [clips]
  );

  const updateClip = useCallback((id: string, patch: Partial<TimelineClip>) => {
    setClips((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const handleSelectWorkspace = (ws: PrWorkspace) => {
    setWorkspace(ws);
    if (ws === 'Color') setTopLeftTab('lumetri');
    else if (ws === 'Effects') {
      setTopLeftTab('effects');
      setBottomLeftTab('effects-bin');
    } else if (ws === 'Graphics') {
      setTopLeftTab('graphics');
    } else if (ws === 'Audio') {
      setTopLeftTab('effects');
      const audioClip = clips.find((c) => c.kind === 'audio' || c.track.startsWith('A'));
      if (audioClip) setSelectedClipId(audioClip.id);
      toast('Audio radni prostor: podesi Audio Level i Master Meter');
    } else {
      setTopLeftTab('effects');
      setBottomLeftTab('project');
    }
  };

  // Draw Source Monitor
  useEffect(() => {
    const canvas = sourceCanvasRef.current;
    if (!canvas || topLeftTab !== 'source' || !selectedAsset) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#070707';
    ctx.fillRect(0, 0, W, H);
    if (selectedAsset.imgEl && selectedAsset.imgEl.naturalWidth > 0) {
      const img = selectedAsset.imgEl;
      const s = Math.min(W / img.naturalWidth, H / img.naturalHeight);
      ctx.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
    } else if (selectedAsset.videoEl && selectedAsset.videoEl.videoWidth > 0) {
      const v = selectedAsset.videoEl;
      const s = Math.min(W / v.videoWidth, H / v.videoHeight);
      ctx.drawImage(v, (W - v.videoWidth * s) / 2, (H - v.videoHeight * s) / 2, v.videoWidth * s, v.videoHeight * s);
    }
  }, [selectedAsset, sourceTime, topLeftTab]);

  // Draw Live Lumetri Scopes (RGB Parade + Luma Waveform)
  const renderLumetriScopes = useCallback(() => {
    const prog = programCanvasRef.current;
    const scope = scopesCanvasRef.current;
    if (!prog || !scope || topLeftTab !== 'scopes') return;
    const pctx = prog.getContext('2d');
    const sctx = scope.getContext('2d');
    if (!pctx || !sctx) return;

    const SW = scope.width;
    const SH = scope.height;
    sctx.fillStyle = '#0B0B0B';
    sctx.fillRect(0, 0, SW, SH);

    // IRE horizontal graticule lines
    sctx.strokeStyle = 'rgba(255,255,255,0.12)';
    sctx.lineWidth = 1;
    [0.15, 0.35, 0.55, 0.75, 0.9].forEach((gy) => {
      const y = gy * SH;
      sctx.beginPath();
      sctx.moveTo(0, y);
      sctx.lineTo(SW, y);
      sctx.stroke();
    });

    const sampleW = 120;
    const sampleH = 68;
    const data = pctx.getImageData(0, 0, prog.width, prog.height).data;
    const thirdW = SW / 3;

    for (let sx = 0; sx < sampleW; sx++) {
      const px = Math.floor((sx / sampleW) * prog.width);
      for (let sy = 0; sy < sampleH; sy++) {
        const py = Math.floor((sy / sampleH) * prog.height);
        const idx = (py * prog.width + px) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const xFrac = sx / sampleW;
        sctx.fillStyle = 'rgba(255, 65, 65, 0.18)';
        sctx.fillRect(xFrac * thirdW, SH - (r / 255) * SH, 2, 2);
        sctx.fillStyle = 'rgba(65, 255, 115, 0.18)';
        sctx.fillRect(thirdW + xFrac * thirdW, SH - (g / 255) * SH, 2, 2);
        sctx.fillStyle = 'rgba(70, 155, 255, 0.18)';
        sctx.fillRect(thirdW * 2 + xFrac * thirdW, SH - (b / 255) * SH, 2, 2);
      }
    }
  }, [topLeftTab]);

  // Draw Program Monitor
  const renderProgramFrame = useCallback(
    (t: number) => {
      const canvas = programCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const resScale = isExporting ? 1 : previewQuality === 'Full' ? 1 : previewQuality === '1/2' ? 0.5 : 0.25;
      const W = 960;
      const H = 540;
      ctx.save();
      ctx.setTransform(resScale, 0, 0, resScale, 0, 0);
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, W, H);

      const videoTracks: ('V1' | 'V2' | 'V3')[] = ['V1', 'V2', 'V3'];

      for (const tr of videoTracks) {
        if (!trackState[tr].visible) continue;
        const active = clips.filter(
          (c) => c.enabled && c.track === tr && t >= c.start && t <= c.start + c.duration
        );
        for (const clip of active) {
          const localT = Math.max(0, (t - clip.start) * clip.speed);
          let alpha = clip.opacity / 100;
          if (clip.crossDissolveIn > 0 && t - clip.start < clip.crossDissolveIn) {
            alpha *= (t - clip.start) / clip.crossDissolveIn;
          }
          if (clip.crossDissolveOut > 0 && clip.start + clip.duration - t < clip.crossDissolveOut) {
            alpha *= (clip.start + clip.duration - t) / clip.crossDissolveOut;
          }
          alpha = Math.max(0, Math.min(1, alpha));

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.globalCompositeOperation = clip.blendMode;
          ctx.translate(W / 2 + clip.posX, H / 2 + clip.posY);
          ctx.rotate((clip.rotation * Math.PI) / 180);

          if (clip.kind === 'title') {
            if (clip.titleStyle === 'cinematic-bars') {
              ctx.fillStyle = '#000000';
              ctx.fillRect(-W / 2, -H / 2, W, H * 0.11);
              ctx.fillRect(-W / 2, H / 2 - H * 0.11, W, H * 0.11);
            } else if (clip.titleStyle === 'lower-third') {
              ctx.fillStyle = 'rgba(10, 12, 22, 0.72)';
              ctx.fillRect(-W * 0.42, H * 0.18, W * 0.54, 78);
              ctx.fillStyle = '#31A8FF';
              ctx.fillRect(-W * 0.42, H * 0.18, 5, 78);
              ctx.textAlign = 'left';
              ctx.font = `700 28px "Plus Jakarta Sans", sans-serif`;
              ctx.fillStyle = clip.titleColor || '#FFFFFF';
              ctx.fillText(clip.titleText || 'NASLOV', -W * 0.42 + 18, H * 0.18 + 32);
              if (clip.titleSubtext) {
                ctx.font = `500 14px "Plus Jakarta Sans", sans-serif`;
                ctx.fillStyle = '#B8D4F5';
                ctx.fillText(clip.titleSubtext, -W * 0.42 + 18, H * 0.18 + 58);
              }
            } else {
              ctx.font = `700 ${clip.titleSize || 44}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.shadowColor = 'rgba(0,0,0,0.85)';
              ctx.shadowBlur = 18;
              ctx.fillStyle = clip.titleColor || '#FFFFFF';
              ctx.fillText(clip.titleText || 'NASLOV', 0, 0);
              if (clip.titleSubtext) {
                ctx.font = `500 18px "Plus Jakarta Sans", sans-serif`;
                ctx.fillStyle = '#31A8FF';
                ctx.fillText(clip.titleSubtext, 0, 38);
              }
            }
            ctx.restore();
            continue;
          }

          const asset = mediaBin.find((m) => m.id === clip.mediaId);
          if (!asset) {
            ctx.restore();
            continue;
          }

          let brightness = 100 + clip.exposure + clip.highlights * 0.25 + clip.shadows * 0.2;
          let contrast = 100 + clip.contrast;
          let saturate = clip.saturation;
          let grayscale = clip.grayscale ? 100 : 0;
          let sepia = 0;

          if (clip.lookPreset === 'Noir B&W') {
            grayscale = 100;
            contrast += 25;
          } else if (clip.lookPreset === 'Kodak Warm') {
            sepia = 24;
            saturate += 15;
          } else if (clip.lookPreset === 'Vivid') {
            saturate += 35;
            contrast += 12;
          } else if (clip.lookPreset === 'Cinematic Teal') {
            contrast += 15;
            saturate -= 10;
          }

          const blurStr = clip.blur > 0 ? ` blur(${clip.blur}px)` : '';
          ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) grayscale(${grayscale}%) sepia(${sepia}%)${blurStr}`;

          const totalScale = clip.scale / 100;

          if (asset.kind === 'image' && asset.imgEl && asset.imgEl.naturalWidth > 0) {
            const img = asset.imgEl;
            const cover = Math.max(W / img.naturalWidth, H / img.naturalHeight) * totalScale;
            const dw = img.naturalWidth * cover;
            const dh = img.naturalHeight * cover;
            ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
          } else if (asset.kind === 'video' && asset.videoEl) {
            const v = asset.videoEl;
            const vTime = clip.sourceOffset + localT;
            if (Math.abs(v.currentTime - vTime) > 0.14 && v.readyState >= 2) {
              try {
                v.currentTime = Math.min(v.duration || vTime, vTime);
              } catch {
                // ignore seek
              }
            }
            if (v.videoWidth > 0) {
              const cover = Math.max(W / v.videoWidth, H / v.videoHeight) * (clip.scale / 100);
              const dw = v.videoWidth * cover;
              const dh = v.videoHeight * cover;
              ctx.drawImage(v, -dw / 2, -dh / 2, dw, dh);
            }
          }

          if (clip.temperature !== 0 || clip.lookPreset === 'Cinematic Teal') {
            ctx.filter = 'none';
            ctx.globalCompositeOperation = 'color';
            const tempVal = clip.lookPreset === 'Cinematic Teal' ? -18 : clip.temperature;
            ctx.fillStyle =
              tempVal > 0
                ? `rgba(255, 160, 60, ${Math.min(0.28, tempVal / 170)})`
                : `rgba(50, 175, 220, ${Math.min(0.28, Math.abs(tempVal) / 170)})`;
            ctx.fillRect(-W / 2, -H / 2, W, H);
          }

          if (clip.shadowTint !== '#000000') {
            ctx.filter = 'none';
            ctx.globalCompositeOperation = 'screen';
            ctx.globalAlpha = 0.12;
            ctx.fillStyle = clip.shadowTint;
            ctx.fillRect(-W / 2, -H / 2, W, H);
          }

          if (clip.vignette > 0) {
            ctx.filter = 'none';
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'source-over';
            const vg = ctx.createRadialGradient(0, 0, H * 0.25, 0, 0, W * 0.65);
            vg.addColorStop(0, 'rgba(0,0,0,0)');
            vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, clip.vignette / 80)})`);
            ctx.fillStyle = vg;
            ctx.fillRect(-W / 2, -H / 2, W, H);
          }

          ctx.restore();
        }
      }

      if (showSafeMargins && !isExporting) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
        ctx.strokeRect(W * 0.1, H * 0.1, W * 0.8, H * 0.8);
        ctx.restore();
      }

      ctx.restore();
      renderLumetriScopes();
    },
    [clips, mediaBin, trackState, showSafeMargins, isExporting, previewQuality, renderLumetriScopes]
  );

  useEffect(() => {
    renderProgramFrame(currentTime);
  }, [currentTime, renderProgramFrame]);

  // Playback loop + Audio Meter
  useEffect(() => {
    if (playbackRate === 0) {
      setMeterLevel([0.05, 0.05]);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * playbackRate;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        const end = clips.reduce((m, c) => Math.max(m, c.start + c.duration), 8);
        const audioClip = clips.find(
          (c) => c.enabled && c.track === 'A1' && next >= c.start && next <= c.start + c.duration
        );
        if (!trackState.A1.muted && audioClip) {
          const gainFactor = Math.max(0.1, 1 + audioClip.audioGainDb / 24);
          const base = (0.45 + Math.sin(now * 0.014) * 0.2 + Math.cos(now * 0.023) * 0.15) * gainFactor;
          setMeterLevel([
            Math.max(0.1, Math.min(0.96, base)),
            Math.max(0.1, Math.min(0.96, base * 0.92 + Math.sin(now * 0.019) * 0.08)),
          ]);
        } else {
          setMeterLevel([0.05, 0.05]);
        }
        if (next < 0) {
          setPlaybackRate(0);
          return 0;
        }
        if (next >= end) {
          if (loop) return 0;
          setPlaybackRate(0);
          return end;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playbackRate, loop, clips, trackState.A1.muted]);

  // Dragging, trimming, ripple editing, track-forward shifting, slipping, and hand panning
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.mode === 'hand') {
        if (timelineTracksRef.current) {
          timelineTracksRef.current.scrollLeft = Math.max(0, d.origScrollLeft - (e.clientX - d.startX));
        }
        return;
      }
      const deltaSec = (e.clientX - d.startX) / pxPerSec;
      if (d.mode === 'move') {
        let nextStart = Math.max(0, d.origStart + deltaSec);
        if (snapEnabled) {
          if (Math.abs(nextStart - currentTime) < 0.2) nextStart = currentTime;
          for (const other of d.origClips) {
            if (other.id === d.clipId) continue;
            const otherEnd = other.start + other.duration;
            if (Math.abs(nextStart - otherEnd) < 0.2) nextStart = otherEnd;
          }
        }
        updateClip(d.clipId, { start: Number(nextStart.toFixed(2)) });
      } else if (d.mode === 'track-forward') {
        const clampedDelta = Math.max(-d.origStart, deltaSec);
        setClips((prev) =>
          prev.map((c) => {
            const orig = d.origClips.find((oc) => oc.id === c.id);
            if (!orig || orig.start < d.origStart - 0.01 || trackState[c.track].locked) return c;
            return { ...c, start: Math.max(0, Number((orig.start + clampedDelta).toFixed(2))) };
          })
        );
      } else if (d.mode === 'ripple-r') {
        const nextDur = Math.max(0.4, Number((d.origDur + deltaSec).toFixed(2)));
        const actualDeltaDur = nextDur - d.origDur;
        const origEnd = d.origStart + d.origDur;
        setClips((prev) =>
          prev.map((c) => {
            if (c.id === d.clipId) return { ...c, duration: nextDur };
            const orig = d.origClips.find((oc) => oc.id === c.id);
            if (orig && orig.track === d.origTrack && orig.start >= origEnd - 0.05 && !trackState[c.track].locked) {
              return { ...c, start: Math.max(0, Number((orig.start + actualDeltaDur).toFixed(2))) };
            }
            return c;
          })
        );
      } else if (d.mode === 'slip') {
        const nextOffset = Math.max(0, Number((d.origSourceOffset + deltaSec).toFixed(2)));
        updateClip(d.clipId, { sourceOffset: nextOffset });
        toast(`Slip Offset: ${nextOffset.toFixed(2)}s`);
      } else {
        const nextDur = Math.max(0.4, Number((d.origDur + deltaSec).toFixed(2)));
        updateClip(d.clipId, { duration: nextDur });
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [pxPerSec, snapEnabled, currentTime, trackState, updateClip, toast]);

  const handleImportFiles = (files: FileList) => {
    Array.from(files).forEach((file) => {
      const url = URL.createObjectURL(file);
      if (file.type.startsWith('video/')) {
        const v = document.createElement('video');
        v.src = url;
        v.muted = true;
        v.playsInline = true;
        v.onloadedmetadata = () => {
          const dur = Math.min(25, Math.max(2, Number(v.duration.toFixed(2)) || 5));
          const asset: MediaAsset = {
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: file.name,
            kind: 'video',
            src: url,
            labelColor: '#31A8FF',
            fps: '30.00 fps',
            defaultDuration: dur,
            inPoint: 0,
            outPoint: dur,
            videoEl: v,
          };
          setMediaBin((prev) => [asset, ...prev]);
          setSelectedAssetId(asset.id);
          toast(`Uvezen video: ${file.name}`);
        };
      } else if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          const asset: MediaAsset = {
            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            name: file.name,
            kind: 'image',
            src: url,
            labelColor: '#8B7AE6',
            fps: '30.00 fps',
            defaultDuration: 4.0,
            inPoint: 0,
            outPoint: 4.0,
            imgEl: img,
          };
          setMediaBin((prev) => [asset, ...prev]);
          setSelectedAssetId(asset.id);
          toast(`Uvezena slika: ${file.name}`);
        };
        img.src = url;
      }
    });
  };

  const insertAssetAtPlayhead = (asset: MediaAsset, mode: 'append' | 'playhead') => {
    const v1 = clips.filter((c) => c.track === 'V1');
    const lastEnd = v1.reduce((acc, c) => Math.max(acc, c.start + c.duration), 0);
    const start = mode === 'append' ? lastEnd : currentTime;
    const dur = Math.max(0.5, asset.outPoint - asset.inPoint);
    const clip = makeClip({
      id: `clip-${Date.now()}`,
      mediaId: asset.id,
      name: asset.name,
      track: 'V1',
      kind: asset.kind === 'video' ? 'video' : 'image',
      start: Number(start.toFixed(2)),
      duration: Number(dur.toFixed(2)),
      sourceOffset: asset.inPoint,
      color: asset.kind === 'video' ? '#3B7DC4' : '#4E5CB8',
    });
    setClips((prev) => [...prev, clip]);
    setSelectedClipId(clip.id);
    setTopLeftTab('effects');
    toast(`Dodat klip: ${asset.name}`);
  };

  const handleAddGraphic = (
    tpl: { name: string; style: 'center' | 'lower-third' | 'cinematic-bars'; title: string; sub: string } = {
      name: 'Novi_Naslov.mogrt',
      style: 'center',
      title: 'NOVI NASLOV',
      sub: 'PODNASLOV',
    }
  ) => {
    const clip = makeClip({
      id: `title-${Date.now()}`,
      name: tpl.name,
      track: 'V2',
      kind: 'title',
      start: Number(currentTime.toFixed(2)),
      duration: 3.2,
      color: '#B8548C',
      titleText: tpl.title,
      titleSubtext: tpl.sub,
      titleColor: '#FFFFFF',
      titleSize: 44,
      titleStyle: tpl.style,
    });
    setClips((prev) => [...prev, clip]);
    setSelectedClipId(clip.id);
    setTopLeftTab('effects');
    toast(`Dodat naslov: ${tpl.name}`);
  };

  const handleRazorCutAt = useCallback(
    (clip: TimelineClip, splitTime: number) => {
      if (trackState[clip.track].locked) return;
      if (splitTime <= clip.start + 0.2 || splitTime >= clip.start + clip.duration - 0.2) return;
      const leftDur = Number((splitTime - clip.start).toFixed(2));
      const rightDur = Number((clip.duration - leftDur).toFixed(2));
      const left: TimelineClip = { ...clip, duration: leftDur };
      const right: TimelineClip = {
        ...clip,
        id: `${clip.id}-cut-${Date.now()}`,
        start: Number(splitTime.toFixed(2)),
        duration: rightDur,
        sourceOffset: clip.sourceOffset + leftDur,
      };
      setClips((prev) => prev.flatMap((c) => (c.id === clip.id ? [left, right] : [c])));
      setSelectedClipId(right.id);
    },
    [trackState]
  );

  // Keyboard shortcuts (including Adobe J / K / L shuttle)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        setPlaybackRate((r) => (r === 0 ? 1 : 0));
      } else if (k === 'j') {
        setPlaybackRate(-1.5);
      } else if (k === 'k') {
        setPlaybackRate(0);
      } else if (k === 'l') {
        setPlaybackRate((r) => (r === 1 ? 2 : 1));
      } else if (k === 'v') {
        setActiveTool('select');
      } else if (k === 'a') {
        setActiveTool('track-select');
      } else if (k === 'b') {
        setActiveTool('ripple');
      } else if (k === 'c') {
        setActiveTool('razor');
      } else if (k === 'y') {
        setActiveTool('slip');
      } else if (k === 'p') {
        setActiveTool('pen');
      } else if (k === 'h') {
        setActiveTool('hand');
      } else if (k === 't') {
        handleAddGraphic();
      } else if (k === 'm') {
        setMarkers((p) => [...p, { id: `mk-${Date.now()}`, time: currentTime, label: 'Marker' }]);
      } else if (k === 's') {
        setSnapEnabled((s) => !s);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedClipId) {
        e.preventDefault();
        setClips((p) => p.filter((c) => c.id !== selectedClipId));
        setSelectedClipId('');
      } else if ((e.ctrlKey || e.metaKey) && k === 'k') {
        e.preventDefault();
        const target =
          selectedClip && currentTime > selectedClip.start && currentTime < selectedClip.start + selectedClip.duration
            ? selectedClip
            : clips.find((c) => c.track === 'V1' && currentTime > c.start && currentTime < c.start + c.duration);
        if (target) handleRazorCutAt(target, currentTime);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedClip, selectedClipId, currentTime, clips, handleRazorCutAt]);

  const handleApplyCatalogEffect = (effectName: string) => {
    if (!selectedClip) {
      toast('Prvo izaberi klip na timeline-u.');
      return;
    }
    if (effectName === 'Cross Dissolve' || effectName === 'Film Dissolve') {
      updateClip(selectedClip.id, { crossDissolveIn: 0.7, crossDissolveOut: 0.7 });
    } else if (effectName === 'Dip to Black') {
      updateClip(selectedClip.id, { crossDissolveIn: 0.9, crossDissolveOut: 0.9 });
    } else if (effectName === 'Gaussian Blur') {
      updateClip(selectedClip.id, { blur: 6 });
    } else if (effectName === 'Reset Blur') {
      updateClip(selectedClip.id, { blur: 0 });
    } else if (
      effectName === 'Cinematic Teal' ||
      effectName === 'Kodak Warm' ||
      effectName === 'Noir B&W'
    ) {
      updateClip(selectedClip.id, { lookPreset: effectName });
      setTopLeftTab('lumetri');
    } else if (effectName === 'Lumetri Color') {
      setTopLeftTab('lumetri');
    }
    toast(`Primenjen efekat: ${effectName}`);
  };

  const handleExportFrame = () => {
    const c = programCanvasRef.current;
    if (!c) return;
    const a = document.createElement('a');
    a.href = c.toDataURL('image/png');
    a.download = `Premiere_Frame_${formatTimecode(currentTime).replace(/;/g, '-')}.png`;
    a.click();
  };

  const handleExportVideo = () => {
    const canvas = programCanvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    setPlaybackRate(0);
    setIsExporting(true);
    toast('Renderovanje sekvence u .webm video...');

    const stream = canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const rec = new MediaRecorder(stream, { mimeType });
    const chunks: BlobPart[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Premiere_Sekvenca_01.webm';
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
      toast('Export videa završen!');
    };

    const end = Math.max(2, clips.reduce((m, c) => Math.max(m, c.start + c.duration), 6));
    rec.start();
    let t = 0;
    const timer = window.setInterval(() => {
      renderProgramFrame(t);
      setCurrentTime(t);
      t += 1 / 30;
      if (t >= end) {
        window.clearInterval(timer);
        rec.stop();
      }
    }, 33);
  };

  const menus: { id: string; label: string; items: { label: string; shortcut?: string; action: () => void }[] }[] = [
    {
      id: 'file',
      label: 'File',
      items: [
        { label: 'Import Media...', shortcut: 'Ctrl+I', action: () => fileInputRef.current?.click() },
        { label: 'Export Frame (PNG)', shortcut: 'Ctrl+Shift+E', action: handleExportFrame },
        { label: 'Export Media (.webm)', shortcut: 'Ctrl+M', action: handleExportVideo },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        {
          label: 'Delete Selected Clip',
          shortcut: 'Del',
          action: () => {
            if (!selectedClipId) return;
            setClips((p) => p.filter((c) => c.id !== selectedClipId));
            setSelectedClipId('');
          },
        },
        {
          label: 'Add Edit (Razor at Playhead)',
          shortcut: 'Ctrl+K',
          action: () => {
            const target =
              selectedClip && currentTime > selectedClip.start && currentTime < selectedClip.start + selectedClip.duration
                ? selectedClip
                : clips.find((c) => c.track === 'V1' && currentTime > c.start && currentTime < c.start + c.duration);
            if (target) handleRazorCutAt(target, currentTime);
          },
        },
      ],
    },
    {
      id: 'clip',
      label: 'Clip',
      items: [
        {
          label: 'Speed / Duration: 50% (Slow Motion)',
          action: () => selectedClip && updateClip(selectedClip.id, { speed: 0.5, duration: selectedClip.duration * 1.5 }),
        },
        {
          label: 'Speed / Duration: 200% (Fast)',
          action: () => selectedClip && updateClip(selectedClip.id, { speed: 2, duration: Math.max(0.5, selectedClip.duration * 0.5) }),
        },
        {
          label: 'Enable / Disable Clip',
          action: () => selectedClip && updateClip(selectedClip.id, { enabled: !selectedClip.enabled }),
        },
      ],
    },
    {
      id: 'sequence',
      label: 'Sequence',
      items: [
        { label: 'Sequence Settings...', action: () => setSeqModalOpen(true) },
        {
          label: 'Apply Default Cross Dissolve',
          shortcut: 'Ctrl+D',
          action: () => selectedClip && updateClip(selectedClip.id, { crossDissolveIn: 0.6, crossDissolveOut: 0.6 }),
        },
      ],
    },
    {
      id: 'markers',
      label: 'Markers',
      items: [
        {
          label: 'Add Marker at Playhead',
          shortcut: 'M',
          action: () => setMarkers((p) => [...p, { id: `mk-${Date.now()}`, time: currentTime, label: 'Marker' }]),
        },
        { label: 'Clear All Markers', action: () => setMarkers([]) },
      ],
    },
    {
      id: 'graphics',
      label: 'Graphics and Titles',
      items: [
        { label: 'New Text Layer', shortcut: 'Ctrl+T', action: () => handleAddGraphic() },
        { label: 'Browse Essential Graphics', action: () => setTopLeftTab('graphics') },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { label: showSafeMargins ? '✓ Safe Margins' : 'Safe Margins', action: () => setShowSafeMargins((s) => !s) },
        { label: snapEnabled ? '✓ Snap in Timeline' : 'Snap in Timeline', shortcut: 'S', action: () => setSnapEnabled((s) => !s) },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        { label: 'Lumetri Color', action: () => setTopLeftTab('lumetri') },
        { label: 'Lumetri Scopes', action: () => setTopLeftTab('scopes') },
        { label: 'Effect Controls', action: () => setTopLeftTab('effects') },
        { label: 'Essential Graphics', action: () => setTopLeftTab('graphics') },
        { label: 'Reset to Saved Layout', action: () => handleSelectWorkspace('Editing') },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'Shuttle Keys: J (Nazad) · K (Stop) · L (Napred)', action: () => toast('Koristi J / K / L ili Space za plejbek!') },
      ],
    },
  ];

  const scrubTimeline = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, e.clientX - rect.left + e.currentTarget.scrollLeft);
    setCurrentTime(Number((x / pxPerSec).toFixed(2)));
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#1D1D1D] text-[#DCDCDC] select-none overflow-hidden text-[11.5px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Row 1: Classic Premiere Pro Top Menu Bar (All 9 Adobe Menus + CC Switcher) */}
      <div
        ref={menuRef}
        className="h-7 bg-[#232323] border-b border-[#141414] px-2 flex items-center justify-between shrink-0 z-40"
      >
        <div className="flex items-center gap-0.5 overflow-x-auto">
          {onSwitchApp && (
            <SuiteSwitcherMenu
              currentApp="premiere"
              onSwitchApp={onSwitchApp}
              onOpenDeviceSelector={onOpenDeviceSelector}
            />
          )}

          <div className="w-[18px] h-[18px] rounded-[4px] bg-[#00005B] flex items-center justify-center mr-1 shrink-0">
            <span className="text-[9.5px] font-bold text-[#9999FF] leading-none">Pr</span>
          </div>

          {menus.map((m) => (
            <div key={m.id} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === m.id ? null : m.id)}
                onMouseEnter={() => {
                  if (openMenu) setOpenMenu(m.id);
                }}
                className={`px-2 py-0.5 rounded-[2px] text-[11px] whitespace-nowrap shrink-0 ${
                  openMenu === m.id ? 'bg-[#3D3D3D] text-white' : 'text-[#D0D0D0] hover:bg-[#333333]'
                }`}
              >
                {m.label}
              </button>
              {openMenu === m.id && (
                <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#2A2A2A] border border-[#444444] rounded shadow-2xl py-1 z-50">
                  {m.items.map((it) => (
                    <button
                      key={it.label}
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        it.action();
                      }}
                      className="w-full px-3 py-1 text-left text-[11px] flex items-center justify-between hover:bg-[#1473E6] hover:text-white"
                    >
                      <span>{it.label}</span>
                      {it.shortcut && <span className="text-[10px] font-mono opacity-75">{it.shortcut}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#9A9A9A] shrink-0">
          {statusToast && <span className="text-[#31A8FF] font-medium">{statusToast}</span>}
          {onOpenDeviceSelector && (
            <button
              type="button"
              onClick={onOpenDeviceSelector}
              className="px-2 py-0.5 rounded bg-[#2D2D2D] hover:bg-[#3A3A3A] text-[10.5px] text-[#B0D0FF] border border-[#3E3E3E] flex items-center gap-1"
            >
              <span>📱 Mobilni</span>
            </button>
          )}
          <span className="hidden md:inline">Moj_Projekat.prproj</span>
        </div>
      </div>

      {/* Row 2: Premiere Pro Header Bar (Import / Edit / Export + Workspaces) */}
      <div className="h-8 bg-[#1F1F1F] border-b border-[#111111] px-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded text-[11px] text-[#C8C8C8] hover:bg-[#2F2F2F] hover:text-white flex items-center gap-1"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Import</span>
          </button>
          <span className="px-2.5 py-1 rounded bg-[#2D2D2D] text-[11px] font-semibold text-white">
            Edit
          </span>
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportVideo}
            className="px-2.5 py-1 rounded text-[11px] text-[#C8C8C8] hover:bg-[#1473E6] hover:text-white flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>{isExporting ? 'Exporting...' : 'Export'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {(['Editing', 'Color', 'Effects', 'Audio', 'Graphics'] as PrWorkspace[]).map((ws) => (
            <button
              key={ws}
              type="button"
              onClick={() => handleSelectWorkspace(ws)}
              className={`px-2.5 py-1 rounded-[3px] text-[11px] font-medium transition-colors ${
                workspace === ws
                  ? 'text-[#31A8FF] bg-[#292929]'
                  : 'text-[#A0A0A0] hover:text-white hover:bg-[#272727]'
              }`}
            >
              {ws}
            </button>
          ))}
        </div>
      </div>

      {/* Upper Quadrants */}
      <div className="flex-1 flex min-h-0 gap-[3px] p-[3px] bg-[#141414]">
        {/* Top-Left Panel */}
        <section
          onMouseDown={() => setActivePanel('source')}
          className={`w-[45%] bg-[#232323] flex flex-col min-h-0 border-t-2 ${
            activePanel === 'source' ? 'border-[#31A8FF]' : 'border-transparent'
          }`}
        >
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] flex items-center px-1.5 gap-1 overflow-x-auto shrink-0">
            {[
              { id: 'source' as TopLeftTab, label: `Source: ${selectedAsset ? selectedAsset.name : '(no clips)'}` },
              { id: 'effects' as TopLeftTab, label: 'Effect Controls' },
              { id: 'lumetri' as TopLeftTab, label: 'Lumetri Color' },
              { id: 'scopes' as TopLeftTab, label: 'Lumetri Scopes' },
              { id: 'graphics' as TopLeftTab, label: 'Essential Graphics' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopLeftTab(t.id)}
                className={`px-2 h-full text-[11px] truncate max-w-[140px] border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  topLeftTab === t.id
                    ? 'border-[#31A8FF] text-white bg-[#252525] font-medium'
                    : 'border-transparent text-[#989898] hover:text-[#DCDCDC]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {topLeftTab === 'source' ? (
            <div className="flex-1 flex flex-col min-h-0 bg-[#181818]">
              <div className="h-6 px-2.5 flex items-center justify-between text-[11px] border-b border-[#242424]">
                <span className="font-mono tabular-nums text-[#31A8FF]">
                  {formatTimecode(sourceTime)}
                </span>
                <span className="font-mono tabular-nums text-[#9A9A9A]">
                  {selectedAsset ? formatTimecode(selectedAsset.defaultDuration) : '00;00;00;00'}
                </span>
              </div>
              <div className="flex-1 flex items-center justify-center p-2 min-h-0 overflow-hidden bg-[#101010]">
                <canvas
                  ref={sourceCanvasRef}
                  width={640}
                  height={360}
                  className="max-w-full max-h-full aspect-video bg-black"
                />
              </div>
              <div className="h-8 bg-[#222222] border-t border-[#141414] px-2 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedAsset) {
                        setMediaBin((prev) =>
                          prev.map((m) => (m.id === selectedAsset.id ? { ...m, inPoint: sourceTime } : m))
                        );
                        toast(`Mark In: ${sourceTime.toFixed(1)}s`);
                      }
                    }}
                    title="Mark In (I)"
                    className="px-1.5 py-0.5 rounded hover:bg-[#343434] font-mono text-[11px] text-[#CCCCCC]"
                  >
                    {'{'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedAsset) {
                        setMediaBin((prev) =>
                          prev.map((m) =>
                            m.id === selectedAsset.id
                              ? { ...m, outPoint: Math.max(m.inPoint + 0.5, sourceTime) }
                              : m
                          )
                        );
                        toast(`Mark Out: ${sourceTime.toFixed(1)}s`);
                      }
                    }}
                    title="Mark Out (O)"
                    className="px-1.5 py-0.5 rounded hover:bg-[#343434] font-mono text-[11px] text-[#CCCCCC]"
                  >
                    {'}'}
                  </button>
                </div>

                {selectedAsset && (
                  <input
                    type="range"
                    min={0}
                    max={selectedAsset.defaultDuration}
                    step={0.1}
                    value={sourceTime}
                    onChange={(e) => setSourceTime(Number(e.target.value))}
                    className="w-36 accent-[#31A8FF]"
                  />
                )}

                <button
                  type="button"
                  onClick={() => selectedAsset && insertAssetAtPlayhead(selectedAsset, 'playhead')}
                  className="px-2 py-0.5 rounded bg-[#323232] hover:bg-[#1473E6] text-[10.5px] text-white flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Insert</span>
                </button>
              </div>
            </div>
          ) : topLeftTab === 'effects' ? (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {selectedClip ? (
                <>
                  <div className="flex items-center justify-between border-b border-[#333333] pb-1.5">
                    <div className="font-semibold text-white truncate">
                      {selectedClip.track} · {selectedClip.name}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateClip(selectedClip.id, {
                          posX: 0,
                          posY: 0,
                          scale: 100,
                          rotation: 0,
                          opacity: 100,
                          blur: 0,
                          speed: 1,
                        })
                      }
                      className="text-[10.5px] text-[#A0A0A0] hover:text-white flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  {/* Motion */}
                  <div className="bg-[#1D1D1D] border border-[#2F2F2F] rounded p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                      <ChevronDown className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <span className="text-[#31A8FF] italic font-serif">fx</span>
                      <span>Motion</span>
                    </div>
                    {[
                      { label: 'Position X', key: 'posX' as const, min: -400, max: 400, unit: 'px' },
                      { label: 'Position Y', key: 'posY' as const, min: -300, max: 300, unit: 'px' },
                      { label: 'Scale', key: 'scale' as const, min: 25, max: 250, unit: '%' },
                      { label: 'Rotation', key: 'rotation' as const, min: -180, max: 180, unit: '°' },
                    ].map((row) => (
                      <div key={row.key} className="grid grid-cols-[95px_1fr_54px] items-center gap-2 pl-4">
                        <span className="text-[#B5B5B5] flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#707070]" />
                          {row.label}
                        </span>
                        <input
                          type="range"
                          min={row.min}
                          max={row.max}
                          value={selectedClip[row.key]}
                          onChange={(e) =>
                            updateClip(selectedClip.id, { [row.key]: Number(e.target.value) })
                          }
                          className="accent-[#31A8FF]"
                        />
                        <span className="text-right font-mono tabular-nums text-[#31A8FF] underline decoration-dotted">
                          {selectedClip[row.key]}
                          {row.unit}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Opacity & Audio Gain */}
                  <div className="bg-[#1D1D1D] border border-[#2F2F2F] rounded p-2 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                      <ChevronDown className="w-3.5 h-3.5 text-[#9A9A9A]" />
                      <span className="text-[#31A8FF] italic font-serif">fx</span>
                      <span>Opacity &amp; Volume</span>
                    </div>
                    <div className="grid grid-cols-[95px_1fr_54px] items-center gap-2 pl-4">
                      <span className="text-[#B5B5B5]">Opacity</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={selectedClip.opacity}
                        onChange={(e) =>
                          updateClip(selectedClip.id, { opacity: Number(e.target.value) })
                        }
                        className="accent-[#31A8FF]"
                      />
                      <span className="text-right font-mono tabular-nums text-[#31A8FF]">
                        {selectedClip.opacity}%
                      </span>
                    </div>
                    <div className="grid grid-cols-[95px_1fr_54px] items-center gap-2 pl-4">
                      <span className="text-[#B5B5B5]">Cross Dissolve</span>
                      <input
                        type="range"
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={selectedClip.crossDissolveIn}
                        onChange={(e) =>
                          updateClip(selectedClip.id, {
                            crossDissolveIn: Number(e.target.value),
                            crossDissolveOut: Number(e.target.value),
                          })
                        }
                        className="accent-[#31A8FF]"
                      />
                      <span className="text-right font-mono tabular-nums text-[#31A8FF]">
                        {selectedClip.crossDissolveIn.toFixed(2)}s
                      </span>
                    </div>
                    <div className="grid grid-cols-[95px_1fr_54px] items-center gap-2 pl-4">
                      <span className="text-[#B5B5B5]">Audio Level</span>
                      <input
                        type="range"
                        min={-24}
                        max={12}
                        value={selectedClip.audioGainDb}
                        onChange={(e) =>
                          updateClip(selectedClip.id, { audioGainDb: Number(e.target.value) })
                        }
                        className="accent-[#31A8FF]"
                      />
                      <span className="text-right font-mono tabular-nums text-[#31A8FF]">
                        {selectedClip.audioGainDb} dB
                      </span>
                    </div>
                  </div>

                  {selectedClip.kind === 'title' && (
                    <div className="bg-[#1D1D1D] border border-[#2F2F2F] rounded p-2 space-y-2">
                      <div className="font-semibold text-white">Essential Graphics · Title</div>
                      <input
                        type="text"
                        value={selectedClip.titleText || ''}
                        onChange={(e) => updateClip(selectedClip.id, { titleText: e.target.value })}
                        className="w-full bg-[#2B2B2B] border border-[#3E3E3E] rounded px-2 py-1 text-white outline-none focus:border-[#31A8FF]"
                      />
                      <input
                        type="text"
                        value={selectedClip.titleSubtext || ''}
                        onChange={(e) => updateClip(selectedClip.id, { titleSubtext: e.target.value })}
                        placeholder="Podnaslov..."
                        className="w-full bg-[#2B2B2B] border border-[#3E3E3E] rounded px-2 py-1 text-white outline-none focus:border-[#31A8FF]"
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center text-[#888888] py-8">
                  Izaberi klip u timeline traci da vidiš Effect Controls.
                </div>
              )}
            </div>
          ) : topLeftTab === 'lumetri' ? (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
              {selectedClip ? (
                <>
                  <div className="flex items-center justify-between border-b border-[#333333] pb-1.5">
                    <span className="font-semibold text-white">Lumetri Color · Basic &amp; Wheels</span>
                    <select
                      value={selectedClip.lookPreset}
                      onChange={(e) =>
                        updateClip(selectedClip.id, {
                          lookPreset: e.target.value as TimelineClip['lookPreset'],
                        })
                      }
                      className="bg-[#191919] border border-[#3A3A3A] rounded px-2 py-0.5 text-[11px] text-white"
                    >
                      <option value="None">Look: None</option>
                      <option value="Cinematic Teal">Cinematic Teal</option>
                      <option value="Kodak Warm">Kodak Warm</option>
                      <option value="Noir B&W">Noir B&amp;W</option>
                      <option value="Vivid">Vivid Punch</option>
                    </select>
                  </div>

                  {[
                    { label: 'Temperature', key: 'temperature' as const, min: -50, max: 50 },
                    { label: 'Exposure', key: 'exposure' as const, min: -50, max: 50 },
                    { label: 'Contrast', key: 'contrast' as const, min: -50, max: 50 },
                    { label: 'Highlights', key: 'highlights' as const, min: -50, max: 50 },
                    { label: 'Shadows', key: 'shadows' as const, min: -50, max: 50 },
                    { label: 'Saturation', key: 'saturation' as const, min: 0, max: 200 },
                    { label: 'Vignette', key: 'vignette' as const, min: 0, max: 80 },
                  ].map((item) => (
                    <div key={item.key} className="grid grid-cols-[90px_1fr_44px] items-center gap-2">
                      <span className="text-[#C0C0C0]">{item.label}</span>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        value={selectedClip[item.key]}
                        onChange={(e) =>
                          updateClip(selectedClip.id, { [item.key]: Number(e.target.value) })
                        }
                        className="accent-[#31A8FF]"
                      />
                      <span className="text-right font-mono tabular-nums text-[#31A8FF]">
                        {selectedClip[item.key]}
                      </span>
                    </div>
                  ))}

                  {/* Color Wheels Row */}
                  <div className="pt-2 border-t border-[#323232] grid grid-cols-3 gap-2 text-center">
                    {[
                      { label: 'Shadows', key: 'shadowTint' as const },
                      { label: 'Midtones', key: 'midtoneTint' as const },
                      { label: 'Highlights', key: 'highlightTint' as const },
                    ].map((w) => (
                      <div key={w.key} className="bg-[#1B1B1B] border border-[#2E2E2E] rounded p-1.5 space-y-1">
                        <div className="text-[10px] text-[#AAAAAA]">{w.label}</div>
                        <input
                          type="color"
                          value={selectedClip[w.key]}
                          onChange={(e) => updateClip(selectedClip.id, { [w.key]: e.target.value })}
                          className="w-8 h-8 rounded-full bg-transparent cursor-pointer mx-auto block"
                        />
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="text-center text-[#888888] py-8">
                  Izaberi klip za Lumetri Color korekciju.
                </div>
              )}
            </div>
          ) : topLeftTab === 'scopes' ? (
            <div className="flex-1 bg-[#121212] flex flex-col p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white font-semibold flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#31A8FF]" />
                  RGB Parade · Live Waveform
                </span>
                <span className="font-mono text-[10px] text-[#8E8E8E]">0 – 100 IRE</span>
              </div>
              <canvas
                ref={scopesCanvasRef}
                width={420}
                height={200}
                className="w-full flex-1 bg-[#0B0B0B] border border-[#2C2C2C] rounded"
              />
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              <div className="text-[11px] font-semibold text-white">Essential Graphics · Templates</div>
              <div className="grid grid-cols-1 gap-2">
                {GRAPHICS_TEMPLATES.map((tpl) => (
                  <div
                    key={tpl.name}
                    className="bg-[#1B1B1B] border border-[#323232] rounded p-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="font-semibold text-white">{tpl.name}</div>
                      <div className="text-[10.5px] text-[#9A9A9A]">{tpl.title}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddGraphic(tpl)}
                      className="px-2.5 py-1 rounded bg-[#31A8FF] hover:bg-[#1473E6] text-white text-[10.5px] font-semibold"
                    >
                      Dodaj na V2
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Top-Right Panel: Program Monitor */}
        <section
          onMouseDown={() => setActivePanel('program')}
          className={`flex-1 bg-[#232323] flex flex-col min-w-0 min-h-0 border-t-2 ${
            activePanel === 'program' ? 'border-[#31A8FF]' : 'border-transparent'
          }`}
        >
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] px-2.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-white font-medium border-b-2 border-[#31A8FF] h-7 flex items-center px-1">
                Program: Sekvenca 01
              </span>
              <span className="font-mono tabular-nums text-[12px] text-[#31A8FF]">
                {formatTimecode(currentTime, seqResolution.fps)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={previewQuality}
                onChange={(e) => setPreviewQuality(e.target.value as 'Full' | '1/2' | '1/4')}
                className="bg-[#181818] border border-[#383838] rounded px-1.5 py-0.5 text-[10.5px] text-[#D0D0D0]"
              >
                <option value="Full">Full</option>
                <option value="1/2">1/2</option>
                <option value="1/4">1/4</option>
              </select>
              <button
                type="button"
                onClick={() => setShowSafeMargins((s) => !s)}
                title="Safe Margins"
                className={`p-1 rounded ${
                  showSafeMargins ? 'bg-[#31A8FF] text-white' : 'text-[#A0A0A0] hover:text-white'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono tabular-nums text-[11px] text-[#A0A0A0]">
                {formatTimecode(totalDuration, seqResolution.fps)}
              </span>
            </div>
          </div>

          <div className="flex-1 bg-[#0C0C0C] flex items-center justify-center p-2 min-h-0 overflow-hidden">
            <canvas
              ref={programCanvasRef}
              width={Math.round(960 * (isExporting ? 1 : previewQuality === 'Full' ? 1 : previewQuality === '1/2' ? 0.5 : 0.25))}
              height={Math.round(540 * (isExporting ? 1 : previewQuality === 'Full' ? 1 : previewQuality === '1/2' ? 0.5 : 0.25))}
              className="max-w-full max-h-full aspect-video bg-black shadow-2xl"
            />
          </div>

          {/* Transport Bar */}
          <div className="h-9 bg-[#222222] border-t border-[#141414] px-3 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() =>
                setMarkers((p) => [...p, { id: `mk-${Date.now()}`, time: currentTime, label: 'Marker' }])
              }
              title="Add Marker (M)"
              className="px-2 py-1 rounded text-[#B8B8B8] hover:bg-[#333333] hover:text-white text-[10.5px]"
            >
              + Marker
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setPlaybackRate(0);
                  setCurrentTime(0);
                }}
                title="Go to Start"
                className="p-1.5 rounded text-[#CCCCCC] hover:bg-[#333333] hover:text-white"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.max(0, Number((t - 1 / 30).toFixed(3))))}
                title="Step Back 1 Frame"
                className="p-1.5 rounded text-[#CCCCCC] hover:bg-[#333333] hover:text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPlaybackRate((r) => (r === 0 ? 1 : 0))}
                title="Play / Stop (Space)"
                className="p-1.5 rounded bg-[#323232] hover:bg-[#1473E6] text-white"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentTime((t) => Math.min(totalDuration, Number((t + 1 / 30).toFixed(3))))
                }
                title="Step Forward 1 Frame"
                className="p-1.5 rounded text-[#CCCCCC] hover:bg-[#333333] hover:text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlaybackRate(0);
                  setCurrentTime(totalDuration);
                }}
                title="Go to End"
                className="p-1.5 rounded text-[#CCCCCC] hover:bg-[#333333] hover:text-white"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setLoop((l) => !l)}
                title="Loop Playback"
                className={`p-1.5 rounded ${
                  loop ? 'text-[#31A8FF] bg-[#2D2D2D]' : 'text-[#999999] hover:text-white'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportFrame}
              title="Export Frame (PNG)"
              className="p-1.5 rounded text-[#C5C5C5] hover:bg-[#333333] hover:text-white"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* Lower Quadrants: Project Bin + Premiere Tool Strip + Timeline + Audio Meter */}
      <div className="h-[275px] flex min-h-0 gap-[3px] px-[3px] pb-[3px] bg-[#141414] shrink-0">
        {/* Bottom-Left Panel */}
        <section
          onMouseDown={() => setActivePanel('project')}
          className={`w-[320px] bg-[#232323] flex flex-col min-h-0 shrink-0 border-t-2 ${
            activePanel === 'project' ? 'border-[#31A8FF]' : 'border-transparent'
          }`}
        >
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] flex items-center px-1.5 gap-1 shrink-0">
            {[
              { id: 'project' as BottomLeftTab, label: 'Project: Moj_Projekat' },
              { id: 'effects-bin' as BottomLeftTab, label: 'Effects' },
              { id: 'markers' as BottomLeftTab, label: 'Markers' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBottomLeftTab(t.id)}
                className={`px-2 h-full text-[11px] border-b-2 truncate ${
                  bottomLeftTab === t.id
                    ? 'border-[#31A8FF] text-white bg-[#252525] font-medium'
                    : 'border-transparent text-[#989898] hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {bottomLeftTab === 'project' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="h-7 px-2 border-b border-[#2E2E2E] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 flex-1 bg-[#181818] border border-[#343434] rounded px-1.5 py-0.5">
                  <Search className="w-3 h-3 text-[#888888]" />
                  <input
                    type="text"
                    placeholder="Pretraži klipove..."
                    value={binSearch}
                    onChange={(e) => setBinSearch(e.target.value)}
                    className="bg-transparent text-[10.5px] text-white outline-none w-full"
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setBinViewMode('list')}
                    className={`p-1 rounded ${binViewMode === 'list' ? 'bg-[#363636] text-white' : 'text-[#909090]'}`}
                  >
                    <List className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setBinViewMode('icon')}
                    className={`p-1 rounded ${binViewMode === 'icon' ? 'bg-[#363636] text-white' : 'text-[#909090]'}`}
                  >
                    <LayoutGrid className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5">
                {binViewMode === 'list' ? (
                  <div className="space-y-0.5">
                    {mediaBin
                      .filter((m) => m.name.toLowerCase().includes(binSearch.toLowerCase()))
                      .map((m) => (
                        <div
                          key={m.id}
                          onClick={() => {
                            setSelectedAssetId(m.id);
                            setTopLeftTab('source');
                          }}
                          onDoubleClick={() => insertAssetAtPlayhead(m, 'append')}
                          className={`px-2 py-1 rounded flex items-center justify-between cursor-pointer ${
                            selectedAssetId === m.id ? 'bg-[#2C4A6E] text-white' : 'hover:bg-[#2C2C2C]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              style={{ backgroundColor: m.labelColor }}
                              className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                            />
                            {m.kind === 'video' ? (
                              <Film className="w-3 h-3 text-[#31A8FF] shrink-0" />
                            ) : (
                              <ImageIcon className="w-3 h-3 text-[#9999FF] shrink-0" />
                            )}
                            <span className="truncate text-[11px]">{m.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              insertAssetAtPlayhead(m, 'append');
                            }}
                            className="px-1.5 py-0.5 rounded bg-[#383838] hover:bg-[#1473E6] text-[9.5px] text-white shrink-0"
                          >
                            + V1
                          </button>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5">
                    {mediaBin
                      .filter((m) => m.name.toLowerCase().includes(binSearch.toLowerCase()))
                      .map((m) => (
                        <div
                          key={m.id}
                          onClick={() => {
                            setSelectedAssetId(m.id);
                            setTopLeftTab('source');
                          }}
                          onDoubleClick={() => insertAssetAtPlayhead(m, 'append')}
                          className={`bg-[#1B1B1B] border rounded overflow-hidden cursor-pointer ${
                            selectedAssetId === m.id ? 'border-[#31A8FF]' : 'border-[#323232]'
                          }`}
                        >
                          <div className="h-14 bg-black flex items-center justify-center overflow-hidden">
                            {m.kind === 'image' ? (
                              <img src={m.src} alt={m.name} className="w-full h-full object-cover" />
                            ) : (
                              <Film className="w-5 h-5 text-[#31A8FF]" />
                            )}
                          </div>
                          <div className="px-1.5 py-1 text-[10px] truncate text-white">{m.name}</div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {bottomLeftTab === 'effects-bin' && (
            <div className="flex-1 flex flex-col min-h-0 p-2 space-y-2 overflow-y-auto">
              <div className="flex items-center gap-1 bg-[#181818] border border-[#343434] rounded px-1.5 py-0.5">
                <Search className="w-3 h-3 text-[#888888]" />
                <input
                  type="text"
                  placeholder="Pretraži efekte..."
                  value={effectsSearch}
                  onChange={(e) => setEffectsSearch(e.target.value)}
                  className="bg-transparent text-[10.5px] text-white outline-none w-full"
                />
              </div>
              {VIDEO_EFFECTS_CATALOG.map((cat) => (
                <div key={cat.group} className="space-y-0.5">
                  <div className="text-[10.5px] font-semibold text-[#9E9E9E] px-1">{cat.group}</div>
                  {cat.items
                    .filter((i) => i.toLowerCase().includes(effectsSearch.toLowerCase()))
                    .map((fx) => (
                      <button
                        key={fx}
                        type="button"
                        onClick={() => handleApplyCatalogEffect(fx)}
                        className="w-full text-left px-2 py-1 rounded hover:bg-[#31A8FF] hover:text-white text-[11px] flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3 h-3 text-[#31A8FF]" />
                        <span>{fx}</span>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}

          {bottomLeftTab === 'markers' && (
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {markers.map((mk) => (
                <button
                  key={mk.id}
                  type="button"
                  onClick={() => setCurrentTime(mk.time)}
                  className="w-full px-2 py-1 rounded bg-[#1B1B1B] hover:bg-[#2F2F2F] flex items-center justify-between text-[11px]"
                >
                  <span className="text-emerald-400 font-mono tabular-nums">
                    {formatTimecode(mk.time)}
                  </span>
                  <span className="text-white truncate">{mk.label}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Vertical Premiere Tool Dock */}
        <div className="w-9 bg-[#232323] py-1.5 flex flex-col items-center gap-1 shrink-0">
          {[
            { id: 'select' as PrTool, icon: MousePointer, title: 'Selection Tool (V)' },
            { id: 'track-select' as PrTool, icon: MoveRight, title: 'Track Select Forward (A)' },
            { id: 'ripple' as PrTool, icon: FastForward, title: 'Ripple Edit (B)' },
            { id: 'razor' as PrTool, icon: Scissors, title: 'Razor Tool (C)' },
            { id: 'slip' as PrTool, icon: Rewind, title: 'Slip Tool (Y)' },
            { id: 'pen' as PrTool, icon: PenTool, title: 'Pen Tool (P)' },
            { id: 'hand' as PrTool, icon: Hand, title: 'Hand Tool (H)' },
            { id: 'type' as PrTool, icon: Type, title: 'Type Tool (T)' },
          ].map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                title={tool.title}
                onClick={() => {
                  if (tool.id === 'type') {
                    handleAddGraphic();
                    setActiveTool('select');
                  } else {
                    setActiveTool(tool.id);
                  }
                }}
                className={`w-7 h-7 rounded-[3px] flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#31A8FF] text-white'
                    : 'text-[#B5B5B5] hover:bg-[#353535] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Timeline Section */}
        <section
          onMouseDown={() => setActivePanel('timeline')}
          className={`flex-1 bg-[#212121] flex flex-col min-w-0 min-h-0 border-t-2 ${
            activePanel === 'timeline' ? 'border-[#31A8FF]' : 'border-transparent'
          }`}
        >
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] px-2 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-white font-medium border-b-2 border-[#31A8FF] h-7 flex items-center px-1">
                Sekvenca 01
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#31A8FF]">
                {formatTimecode(currentTime, seqResolution.fps)}
              </span>
              <button
                type="button"
                onClick={() => setSnapEnabled((s) => !s)}
                title="Snap in Timeline (S)"
                className={`p-1 rounded ${snapEnabled ? 'text-[#31A8FF]' : 'text-[#888888]'}`}
              >
                <Magnet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!selectedClipId) return;
                  setClips((p) => p.filter((c) => c.id !== selectedClipId));
                  setSelectedClipId('');
                }}
                title="Delete Selected Clip"
                className="p-1 rounded text-[#A0A0A0] hover:text-red-400"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] text-[#8E8E8E]">Zoom</span>
              <input
                type="range"
                min={32}
                max={120}
                value={pxPerSec}
                onChange={(e) => setPxPerSec(Number(e.target.value))}
                className="w-24 accent-[#31A8FF]"
              />
            </div>
          </div>

          <div className="flex-1 flex min-h-0">
            {/* Track Headers */}
            <div className="w-32 bg-[#232323] border-r border-[#141414] flex flex-col shrink-0">
              <div className="h-6 border-b border-[#141414] px-2 flex items-center text-[10px] text-[#888888]">
                TRAKE
              </div>
              {(['V3', 'V2', 'V1', 'A1', 'A2'] as const).map((tr) => {
                const st = trackState[tr];
                const isAudio = tr.startsWith('A');
                return (
                  <div
                    key={tr}
                    className="flex-1 border-b border-[#191919] px-2 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setTrackState((p) => ({
                            ...p,
                            [tr]: { ...p[tr], locked: !p[tr].locked },
                          }))
                        }
                        className="text-[#888888] hover:text-white"
                      >
                        {st.locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3" />}
                      </button>
                      <span
                        className={`px-1 rounded text-[10px] font-bold ${
                          isAudio ? 'bg-[#1D4E42] text-emerald-300' : 'bg-[#2C3A64] text-[#99B8FF]'
                        }`}
                      >
                        {tr}
                      </span>
                    </div>

                    {isAudio ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setTrackState((p) => ({
                              ...p,
                              [tr]: { ...p[tr], muted: !p[tr].muted },
                            }))
                          }
                          className={`px-1 rounded text-[9.5px] font-bold ${
                            st.muted ? 'bg-emerald-500 text-black' : 'bg-[#323232] text-[#B0B0B0]'
                          }`}
                        >
                          M
                        </button>
                        {st.muted ? (
                          <VolumeX className="w-3 h-3 text-[#707070]" />
                        ) : (
                          <Volume2 className="w-3 h-3 text-emerald-400" />
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setTrackState((p) => ({
                            ...p,
                            [tr]: { ...p[tr], visible: !p[tr].visible },
                          }))
                        }
                        className="text-[#B5B5B5] hover:text-white"
                      >
                        {st.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-[#666666]" />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Scrollable Timeline Grid */}
            <div
              ref={timelineTracksRef}
              onMouseDown={(e) => {
                if (activeTool === 'hand') {
                  dragRef.current = {
                    clipId: '',
                    startX: e.clientX,
                    origStart: 0,
                    origDur: 0,
                    origSourceOffset: 0,
                    origTrack: 'V1',
                    origScrollLeft: e.currentTarget.scrollLeft,
                    origClips: [],
                    mode: 'hand',
                  };
                }
              }}
              className={`flex-1 overflow-x-auto overflow-y-hidden bg-[#171717] relative ${
                activeTool === 'hand' ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              <div style={{ width: `${totalDuration * pxPerSec + 140}px` }} className="h-full flex flex-col relative">
                <div
                  onClick={scrubTimeline}
                  className="h-6 bg-[#1D1D1D] border-b border-[#111111] relative cursor-pointer shrink-0"
                >
                  {Array.from({ length: totalDuration + 1 }).map((_, sec) => (
                    <div
                      key={sec}
                      style={{ left: `${sec * pxPerSec}px` }}
                      className="absolute top-0 bottom-0 border-l border-[#363636] pl-1 text-[9.5px] font-mono tabular-nums text-[#8F8F8F] flex items-center"
                    >
                      {formatTimecode(sec, seqResolution.fps).slice(3, 8)}
                    </div>
                  ))}
                  {markers.map((mk) => (
                    <div
                      key={mk.id}
                      style={{ left: `${mk.time * pxPerSec}px` }}
                      title={mk.label}
                      className="absolute top-0 w-2 h-2.5 bg-emerald-400 -translate-x-1/2"
                    />
                  ))}
                </div>

                {(['V3', 'V2', 'V1', 'A1', 'A2'] as const).map((tr) => (
                  <div
                    key={tr}
                    onClick={(e) => {
                      if (e.target === e.currentTarget && activeTool !== 'hand') scrubTimeline(e);
                    }}
                    className={`flex-1 border-b border-[#222222] relative ${
                      tr === 'V1' ? 'border-b-2 border-b-[#101010]' : ''
                    }`}
                  >
                    {clips
                      .filter((c) => c.track === tr)
                      .map((clip) => {
                        const isSel = clip.id === selectedClipId;
                        const asset = mediaBin.find((m) => m.id === clip.mediaId);
                        const rubberBandTop =
                          clip.kind === 'audio'
                            ? `${Math.max(12, Math.min(88, 50 - clip.audioGainDb * 2.5))}%`
                            : `${Math.max(8, Math.min(92, 100 - clip.opacity))}%`;
                        return (
                          <div
                            key={clip.id}
                            style={{
                              left: `${clip.start * pxPerSec}px`,
                              width: `${Math.max(22, clip.duration * pxPerSec)}px`,
                              backgroundColor: clip.color,
                            }}
                            onMouseDown={(e) => {
                              if (activeTool === 'hand') return;
                              e.stopPropagation();
                              setSelectedClipId(clip.id);
                              setActivePanel('timeline');

                              if (activeTool === 'razor') {
                                const rect = timelineTracksRef.current?.getBoundingClientRect();
                                const scrollL = timelineTracksRef.current?.scrollLeft || 0;
                                if (rect) {
                                  const clickSec = (e.clientX - rect.left + scrollL) / pxPerSec;
                                  handleRazorCutAt(clip, clickSec);
                                }
                                return;
                              }
                              if (trackState[tr].locked) return;

                              if (activeTool === 'pen') {
                                if (clip.kind === 'audio') {
                                  const nextDb = clip.audioGainDb === 0 ? -6 : clip.audioGainDb === -6 ? 6 : 0;
                                  updateClip(clip.id, { audioGainDb: nextDb });
                                  toast(`Audio Level: ${nextDb} dB`);
                                } else {
                                  const nextOp = clip.opacity === 100 ? 70 : clip.opacity === 70 ? 40 : 100;
                                  updateClip(clip.id, { opacity: nextOp });
                                  toast(`Opacity: ${nextOp}%`);
                                }
                                return;
                              }

                              const snapshot = clips.map((c) => ({
                                id: c.id,
                                track: c.track,
                                start: c.start,
                                duration: c.duration,
                              }));
                              const mode =
                                activeTool === 'track-select'
                                  ? 'track-forward'
                                  : activeTool === 'ripple'
                                  ? 'ripple-r'
                                  : activeTool === 'slip'
                                  ? 'slip'
                                  : 'move';

                              dragRef.current = {
                                clipId: clip.id,
                                startX: e.clientX,
                                origStart: clip.start,
                                origDur: clip.duration,
                                origSourceOffset: clip.sourceOffset,
                                origTrack: clip.track,
                                origScrollLeft: timelineTracksRef.current?.scrollLeft || 0,
                                origClips: snapshot,
                                mode,
                              };
                            }}
                            className={`absolute top-1 bottom-1 rounded-[2px] px-1.5 flex items-center justify-between overflow-hidden ${
                              activeTool === 'razor'
                                ? 'cursor-crosshair'
                                : activeTool === 'pen'
                                ? 'cursor-pointer'
                                : activeTool === 'slip' || activeTool === 'ripple' || activeTool === 'track-select'
                                ? 'cursor-ew-resize'
                                : 'cursor-grab active:cursor-grabbing'
                            } ${isSel ? 'ring-2 ring-white brightness-110' : 'opacity-90 hover:opacity-100'} ${
                              !clip.enabled ? 'opacity-40' : ''
                            }`}
                          >
                            {/* Opacity / Volume Rubber-band Level Line */}
                            <div
                              style={{ top: rubberBandTop }}
                              className="absolute left-0 right-0 h-[1px] bg-white/60 pointer-events-none"
                            />

                            {/* Audio Waveform visualization inside Audio clips */}
                            {clip.kind === 'audio' && (
                              <div className="absolute inset-x-1 bottom-0.5 top-3 flex items-end gap-[2px] opacity-40 pointer-events-none">
                                {WAVEFORM_BARS.map((h, i) => (
                                  <div
                                    key={i}
                                    style={{ height: `${h}%` }}
                                    className="flex-1 bg-emerald-200 rounded-t-[1px]"
                                  />
                                ))}
                              </div>
                            )}

                            <div className="relative z-10 flex items-center gap-1 min-w-0">
                              {asset?.kind === 'image' && (
                                <img
                                  src={asset.src}
                                  alt=""
                                  className="w-5 h-4 object-cover rounded-[1px] shrink-0"
                                />
                              )}
                              <span className="text-[9px] px-1 rounded bg-black/30 font-mono">fx</span>
                              <span className="text-[10.5px] font-medium text-white truncate">
                                {clip.name}
                              </span>
                            </div>

                            {clip.kind === 'audio' && (
                              <Music className="relative z-10 w-3 h-3 text-white/80 shrink-0" />
                            )}

                            <div
                              onMouseDown={(e) => {
                                if (activeTool === 'hand') return;
                                e.stopPropagation();
                                if (trackState[tr].locked) return;
                                setSelectedClipId(clip.id);
                                dragRef.current = {
                                  clipId: clip.id,
                                  startX: e.clientX,
                                  origStart: clip.start,
                                  origDur: clip.duration,
                                  origSourceOffset: clip.sourceOffset,
                                  origTrack: clip.track,
                                  origScrollLeft: timelineTracksRef.current?.scrollLeft || 0,
                                  origClips: clips.map((c) => ({
                                    id: c.id,
                                    track: c.track,
                                    start: c.start,
                                    duration: c.duration,
                                  })),
                                  mode: activeTool === 'ripple' ? 'ripple-r' : 'trim-r',
                                };
                              }}
                              className="relative z-10 w-1.5 h-full cursor-ew-resize hover:bg-white/40 shrink-0 -mr-1.5"
                              title="Prevlači da skratiš ili produžiš klip (sa B za Ripple Edit)"
                            />
                          </div>
                        );
                      })}
                  </div>
                ))}

                {/* Empty Timeline Prompt */}
                {clips.length === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
                    <div className="px-4 py-2 rounded bg-[#1D1D1D]/90 border border-[#323232] text-[11px] text-[#9E9E9E]">
                      Prazan timeline — uvezi video/sliku (Import) ili klikni + V1 u Project panelu da dodaš klipove
                    </div>
                  </div>
                )}

                {/* Blue CTI Playhead */}
                <div
                  style={{ left: `${currentTime * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#31A8FF] pointer-events-none z-20"
                >
                  <div className="w-2.5 h-3 bg-[#31A8FF] -translate-x-[4.5px] rounded-t-[1px]" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Master Audio Meter */}
        <aside className="w-12 bg-[#232323] flex flex-col items-center py-1.5 px-1 shrink-0">
          <span className="text-[9px] text-[#9A9A9A] mb-1">dB</span>
          <div className="flex-1 w-full flex justify-center gap-1 bg-[#141414] p-1 rounded border border-[#2F2F2F]">
            {[meterLevel[0], meterLevel[1]].map((lvl, idx) => (
              <div key={idx} className="w-2.5 h-full bg-[#1F1F1F] relative overflow-hidden rounded-[1px]">
                <div
                  style={{ height: `${Math.round(lvl * 100)}%` }}
                  className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-emerald-500 via-yellow-400 to-red-500 transition-[height] duration-75"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between w-full px-1.5 text-[9px] text-[#8E8E8E] mt-0.5 font-mono">
            <span>L</span>
            <span>R</span>
          </div>
        </aside>
      </div>

      {/* Sequence Settings Modal */}
      {seqModalOpen && (
        <div
          onMouseDown={() => setSeqModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="w-80 bg-[#2A2A2A] border border-[#454545] rounded shadow-2xl overflow-hidden"
          >
            <div className="h-9 bg-[#323232] border-b border-[#1E1E1E] px-3 flex items-center justify-between">
              <span className="font-semibold text-white">Sequence Settings</span>
              <button type="button" onClick={() => setSeqModalOpen(false)}>
                <X className="w-4 h-4 text-[#A0A0A0]" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span>Frame Size</span>
                <span className="font-mono text-[#31A8FF]">
                  {seqResolution.w} × {seqResolution.h} (16:9)
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>Timebase (FPS)</span>
                <select
                  value={seqResolution.fps}
                  onChange={(e) =>
                    setSeqResolution((s) => ({ ...s, fps: Number(e.target.value) }))
                  }
                  className="bg-[#1C1C1C] border border-[#404040] rounded px-2 py-1 text-white"
                >
                  <option value={24}>24.00 fps</option>
                  <option value={30}>30.00 fps</option>
                  <option value={60}>60.00 fps</option>
                </select>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setSeqModalOpen(false)}
                  className="px-4 py-1.5 rounded bg-[#1473E6] text-white font-semibold"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
