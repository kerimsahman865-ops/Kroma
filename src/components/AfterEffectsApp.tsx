import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  Grid,
  Hand,
  ImagePlus,
  Layers,
  LineChart,
  Lock,
  MousePointer,
  Pause,
  PenTool,
  Play,
  RotateCw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Trash2,
  Type,
  Unlock,
  Volume2,
  X,
  ZoomIn,
} from 'lucide-react';
import { SuiteAppId } from './LauncherView';
import { SuiteSwitcherMenu } from './SuiteSwitcherMenu';

type AeTool = 'select' | 'hand' | 'zoom' | 'rotate' | 'anchor' | 'shape' | 'pen' | 'type';
type AeWorkspace = 'Default' | 'Animation' | 'Motion Graphics' | 'Paint' | 'Text';
type AnimProp = 'x' | 'y' | 'scale' | 'rotation' | 'opacity';

interface Keyframe {
  time: number;
  value: number;
  easing: 'linear' | 'ease';
}

interface AeLayer {
  id: string;
  name: string;
  kind: 'text' | 'shape' | 'solid' | 'image';
  visible: boolean;
  locked: boolean;
  solo: boolean;
  expanded: boolean;
  motionBlur: boolean;
  is3D: boolean;
  blendMode: GlobalCompositeOperation;
  parentId: string;
  startTime: number;
  endTime: number;
  color: string;
  labelColor: string;
  textContent?: string;
  fontSize?: number;
  fontFamily?: string;
  shapeType?: 'rect' | 'circle' | 'star';
  imgEl?: HTMLImageElement;
  blur: number;
  glow: number;
  dropShadow: number;
  base: Record<AnimProp, number>;
  keyframes: Record<AnimProp, Keyframe[]>;
}

const COMP_DURATION = 5.0;
const EFFECTS_PRESETS = [
  { group: 'Blur & Sharpen', name: 'Gaussian Blur' },
  { group: 'Stylize', name: 'Glow' },
  { group: 'Perspective', name: 'Drop Shadow' },
  { group: 'Animation Presets', name: 'Fade In + Slide Up' },
  { group: 'Animation Presets', name: 'Spin & Scale Pop' },
];

function formatAeTimecode(sec: number, fps = 30): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s % 1) * fps);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `0:${pad(mins)}:${pad(secs)}:${pad(frames)}`;
}

function sampleProp(layer: AeLayer, prop: AnimProp, time: number): number {
  const kfs = [...layer.keyframes[prop]].sort((a, b) => a.time - b.time);
  if (kfs.length === 0) return layer.base[prop];
  if (time <= kfs[0].time) return kfs[0].value;
  if (time >= kfs[kfs.length - 1].time) return kfs[kfs.length - 1].value;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time || 0.001;
      const raw = (time - a.time) / span;
      const t =
        a.easing === 'linear' && b.easing === 'linear'
          ? raw
          : raw < 0.5
          ? 2 * raw * raw
          : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      return a.value + (b.value - a.value) * t;
    }
  }
  return layer.base[prop];
}

export const AfterEffectsApp: React.FC<{
  onSwitchApp?: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}> = ({ onSwitchApp, onOpenDeviceSelector }) => {
  const [workspace, setWorkspace] = useState<AeWorkspace>('Default');
  const [activeTool, setActiveTool] = useState<AeTool>('select');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<'project' | 'effects'>('project');
  const [showGraphEditor, setShowGraphEditor] = useState<boolean>(false);
  const [showCheckerboard, setShowCheckerboard] = useState<boolean>(false);
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [compZoom, setCompZoom] = useState<string>('Fit');
  const [compBg, setCompBg] = useState<string>('#080914');
  const [compSettingsOpen, setCompSettingsOpen] = useState<boolean>(false);
  const [effectsSearch, setEffectsSearch] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [cursorInfo, setCursorInfo] = useState<{ x: number; y: number; r: number; g: number; b: number; a: number }>({
    x: 480,
    y: 270,
    r: 8,
    g: 9,
    b: 20,
    a: 255,
  });

  const [layers, setLayers] = useState<AeLayer[]>([]);

  const [selectedLayerId, setSelectedLayerId] = useState<string>('');
  const [selectedGraphProp, setSelectedGraphProp] = useState<AnimProp>('scale');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCanvasRef = useRef<{
    mode: 'move' | 'rotate' | 'pan';
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origRot: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || layers[0];

  const zoomScale =
    compZoom === '50%' ? 0.5 : compZoom === '125%' ? 1.25 : compZoom === '150%' ? 1.5 : 1;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((cur) => (cur === msg ? null : cur)), 2500);
  };

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  const updateLayer = useCallback((id: string, updater: (l: AeLayer) => AeLayer) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? updater(l) : l)));
  }, []);

  const setPropAtTime = (layer: AeLayer, prop: AnimProp, value: number) => {
    updateLayer(layer.id, (l) => {
      const kfs = l.keyframes[prop];
      if (kfs.length === 0) {
        return { ...l, base: { ...l.base, [prop]: value } };
      }
      const existingIdx = kfs.findIndex((k) => Math.abs(k.time - currentTime) < 0.08);
      const next = [...kfs];
      if (existingIdx >= 0) next[existingIdx] = { ...next[existingIdx], value };
      else next.push({ time: Number(currentTime.toFixed(2)), value, easing: 'ease' });
      return { ...l, keyframes: { ...l.keyframes, [prop]: next } };
    });
  };

  const toggleKeyframe = (layer: AeLayer, prop: AnimProp) => {
    updateLayer(layer.id, (l) => {
      const kfs = l.keyframes[prop];
      const existingIdx = kfs.findIndex((k) => Math.abs(k.time - currentTime) < 0.08);
      if (existingIdx >= 0) {
        return { ...l, keyframes: { ...l.keyframes, [prop]: kfs.filter((_, i) => i !== existingIdx) } };
      }
      const val = sampleProp(l, prop, currentTime);
      return {
        ...l,
        keyframes: {
          ...l.keyframes,
          [prop]: [
            ...kfs,
            { time: Number(currentTime.toFixed(2)), value: Number(val.toFixed(1)), easing: 'ease' },
          ],
        },
      };
    });
  };

  const toggleEasyEaseOnSelected = () => {
    if (!selectedLayer) return;
    updateLayer(selectedLayer.id, (l) => {
      const nextKf = { ...l.keyframes };
      (Object.keys(nextKf) as AnimProp[]).forEach((p) => {
        nextKf[p] = nextKf[p].map((k) => ({
          ...k,
          easing: k.easing === 'ease' ? 'linear' : 'ease',
        }));
      });
      return { ...l, keyframes: nextKf };
    });
    notify('Keyframe Assistant: Toggled Easy Ease (F9)');
  };

  const renderComp = useCallback(
    (time: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      if (showCheckerboard) {
        const size = 16;
        for (let y = 0; y < H; y += size) {
          for (let x = 0; x < W; x += size) {
            ctx.fillStyle = ((x / size + y / size) | 0) % 2 === 0 ? '#2A2A2A' : '#1E1E1E';
            ctx.fillRect(x, y, size, size);
          }
        }
      } else {
        ctx.fillStyle = compBg;
        ctx.fillRect(0, 0, W, H);
      }

      const anySolo = layers.some((l) => l.solo && l.visible);

      for (let i = layers.length - 1; i >= 0; i--) {
        const layer = layers[i];
        if (!layer.visible || (anySolo && !layer.solo)) continue;
        if (time < layer.startTime || time > layer.endTime) continue;

        const drawLayerPass = (passTime: number, alphaMul: number) => {
          let lx = sampleProp(layer, 'x', passTime);
          let ly = sampleProp(layer, 'y', passTime);
          if (layer.parentId) {
            const parent = layers.find((p) => p.id === layer.parentId);
            if (parent) {
              lx += sampleProp(parent, 'x', passTime) - 480;
              ly += sampleProp(parent, 'y', passTime) - 270;
            }
          }
          const lscale = sampleProp(layer, 'scale', passTime) / 100;
          const lrot = (sampleProp(layer, 'rotation', passTime) * Math.PI) / 180;
          const lopacity = Math.max(0, Math.min(1, sampleProp(layer, 'opacity', passTime) / 100)) * alphaMul;

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(lrot);
          ctx.scale(lscale, lscale);
          ctx.globalAlpha = lopacity;
          ctx.globalCompositeOperation = layer.blendMode;
          if (layer.blur > 0) ctx.filter = `blur(${layer.blur}px)`;
          if (layer.glow > 0) {
            ctx.shadowColor = layer.color;
            ctx.shadowBlur = layer.glow;
          } else if (layer.dropShadow > 0) {
            ctx.shadowColor = 'rgba(0,0,0,0.85)';
            ctx.shadowBlur = layer.dropShadow;
            ctx.shadowOffsetX = 6;
            ctx.shadowOffsetY = 6;
          }

          if (layer.kind === 'solid') {
            const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 240);
            g.addColorStop(0, layer.color);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, 240, 0, Math.PI * 2);
            ctx.fill();
          } else if (layer.kind === 'shape') {
            ctx.fillStyle = layer.color;
            if (layer.shapeType === 'circle') {
              ctx.beginPath();
              ctx.arc(0, 0, 95, 0, Math.PI * 2);
              ctx.fill();
            } else if (layer.shapeType === 'star') {
              ctx.beginPath();
              for (let p = 0; p < 10; p++) {
                const r = p % 2 === 0 ? 120 : 52;
                const a = (p * Math.PI) / 5 - Math.PI / 2;
                if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
                else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
              }
              ctx.closePath();
              ctx.fill();
            } else {
              ctx.fillRect(-100, -60, 200, 120);
            }
          } else if (layer.kind === 'text') {
            ctx.font = `700 ${layer.fontSize || 60}px ${layer.fontFamily || '"Plus Jakarta Sans", sans-serif'}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = layer.color;
            ctx.fillText(layer.textContent || 'TEXT', 0, 0);
          } else if (layer.kind === 'image' && layer.imgEl) {
            const img = layer.imgEl;
            const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
            const dh = 260;
            const dw = dh * aspect;
            ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
          }
          ctx.restore();
        };

        if (layer.motionBlur && isPlaying) {
          drawLayerPass(Math.max(0, time - 0.08), 0.12);
          drawLayerPass(Math.max(0, time - 0.04), 0.22);
        }
        drawLayerPass(time, 1);

        let x = sampleProp(layer, 'x', time);
        let y = sampleProp(layer, 'y', time);
        if (layer.parentId) {
          const parent = layers.find((p) => p.id === layer.parentId);
          if (parent) {
            x += sampleProp(parent, 'x', time) - 480;
            y += sampleProp(parent, 'y', time) - 270;
          }
        }
        const scale = sampleProp(layer, 'scale', time) / 100;
        const rot = (sampleProp(layer, 'rotation', time) * Math.PI) / 180;

        // Motion Path Trajectory + Bounding Box on Selected Layer
        if (showGuides && !isPlaying && !isExporting && layer.id === selectedLayerId) {
          if (layer.keyframes.x.length > 1 || layer.keyframes.y.length > 1) {
            ctx.save();
            ctx.strokeStyle = 'rgba(207, 150, 253, 0.75)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            for (let step = 0; step <= 40; step++) {
              const st = (step / 40) * COMP_DURATION;
              const px = sampleProp(layer, 'x', st);
              const py = sampleProp(layer, 'y', st);
              if (step === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          }

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rot);
          const bw = 280 * scale;
          const bh = 100 * scale;
          ctx.strokeStyle = layer.labelColor;
          ctx.lineWidth = 1.25;
          ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
          const corners = [
            [-bw / 2, -bh / 2],
            [bw / 2, -bh / 2],
            [-bw / 2, bh / 2],
            [bw / 2, bh / 2],
          ];
          ctx.fillStyle = '#FFFFFF';
          for (const [cx, cy] of corners) {
            ctx.fillRect(cx - 3.5, cy - 3.5, 7, 7);
          }
          ctx.beginPath();
          ctx.arc(0, 0, 6, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (showGuides && !isPlaying && !isExporting) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(W * 0.05, H * 0.05, W * 0.9, H * 0.9);
        ctx.strokeRect(W * 0.1, H * 0.1, W * 0.8, H * 0.8);
        ctx.restore();
      }
    },
    [layers, compBg, showCheckerboard, showGuides, isPlaying, isExporting, selectedLayerId]
  );

  useEffect(() => {
    renderComp(currentTime);
  }, [currentTime, renderComp]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((t) => {
        const next = t + dt;
        return next >= COMP_DURATION ? 0 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key === 'F9') {
        e.preventDefault();
        toggleEasyEaseOnSelected();
      } else if (k === 'v') {
        setActiveTool('select');
      } else if (k === 'h') {
        setActiveTool('hand');
      } else if (k === 'z') {
        setActiveTool('zoom');
      } else if (k === 'w') {
        setActiveTool('rotate');
      } else if (k === 'g') {
        setActiveTool('pen');
      } else if (k === 'q') {
        addLayer('shape');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && layers.length > 0) {
        e.preventDefault();
        const next = layers.filter((l) => l.id !== selectedLayerId);
        setLayers(next);
        setSelectedLayerId(next[0]?.id || '');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const addLayer = (
    kind: 'text' | 'shape' | 'solid',
    pos?: { x: number; y: number },
    shapeType: 'rect' | 'circle' | 'star' = 'circle'
  ) => {
    const id = `ae-${kind}-${Date.now()}`;
    const layer: AeLayer = {
      id,
      name:
        kind === 'text'
          ? 'Novi Tekst Sloj'
          : kind === 'shape'
          ? `Shape Layer (${shapeType === 'star' ? 'Zvezda' : shapeType === 'rect' ? 'Pravougaonik' : 'Krug'})`
          : 'Color Solid Glow',
      kind,
      shapeType: kind === 'shape' ? shapeType : undefined,
      visible: true,
      locked: false,
      solo: false,
      expanded: true,
      motionBlur: false,
      is3D: false,
      blendMode: kind === 'solid' ? 'screen' : 'source-over',
      parentId: '',
      startTime: 0,
      endTime: COMP_DURATION,
      color: kind === 'text' ? '#FFFFFF' : '#31A8FF',
      labelColor: kind === 'text' ? '#EF4444' : '#CF96FD',
      textContent: kind === 'text' ? 'Novi Tekst' : undefined,
      fontSize: 54,
      fontFamily: '"Plus Jakarta Sans", sans-serif',
      blur: kind === 'solid' ? 24 : 0,
      glow: 0,
      dropShadow: 0,
      base: {
        x: pos ? pos.x : 480,
        y: pos ? pos.y : 270,
        scale: 100,
        rotation: 0,
        opacity: 100,
      },
      keyframes: { x: [], y: [], scale: [], rotation: [], opacity: [] },
    };
    setLayers((prev) => [layer, ...prev]);
    setSelectedLayerId(id);
    notify(`Dodat sloj: ${layer.name}`);
  };

  const applyPresetOrEffect = (name: string) => {
    if (!selectedLayer) return;
    if (name === 'Gaussian Blur') {
      updateLayer(selectedLayer.id, (l) => ({ ...l, blur: 8 }));
    } else if (name === 'Glow') {
      updateLayer(selectedLayer.id, (l) => ({ ...l, glow: 28 }));
    } else if (name === 'Drop Shadow') {
      updateLayer(selectedLayer.id, (l) => ({ ...l, dropShadow: 18 }));
    } else if (name === 'Fade In + Slide Up') {
      updateLayer(selectedLayer.id, (l) => ({
        ...l,
        keyframes: {
          ...l.keyframes,
          y: [
            { time: currentTime, value: 330, easing: 'ease' },
            { time: Math.min(COMP_DURATION, currentTime + 1.0), value: 265, easing: 'ease' },
          ],
          opacity: [
            { time: currentTime, value: 0, easing: 'ease' },
            { time: Math.min(COMP_DURATION, currentTime + 0.8), value: 100, easing: 'ease' },
          ],
        },
      }));
    } else if (name === 'Spin & Scale Pop') {
      updateLayer(selectedLayer.id, (l) => ({
        ...l,
        keyframes: {
          ...l.keyframes,
          scale: [
            { time: currentTime, value: 30, easing: 'ease' },
            { time: Math.min(COMP_DURATION, currentTime + 0.9), value: 110, easing: 'ease' },
          ],
          rotation: [
            { time: currentTime, value: -90, easing: 'ease' },
            { time: Math.min(COMP_DURATION, currentTime + 0.9), value: 0, easing: 'ease' },
          ],
        },
      }));
    }
    setLeftTab('effects');
    notify(`Primenjeno: ${name}`);
  };

  const handleImageUpload = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const id = `ae-img-${Date.now()}`;
      const imgLayer: AeLayer = {
        id,
        name: file.name,
        kind: 'image',
        visible: true,
        locked: false,
        solo: false,
        expanded: true,
        motionBlur: false,
        is3D: false,
        blendMode: 'source-over',
        parentId: '',
        startTime: 0,
        endTime: COMP_DURATION,
        color: '#FFFFFF',
        labelColor: '#F59E0B',
        imgEl: img,
        blur: 0,
        glow: 0,
        dropShadow: 0,
        base: { x: 480, y: 270, scale: 100, rotation: 0, opacity: 100 },
        keyframes: { x: [], y: [], scale: [], rotation: [], opacity: [] },
      };
      setLayers((prev) => [imgLayer, ...prev]);
      setSelectedLayerId(id);
    };
    img.src = url;
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `AfterEffects_Frame_${currentTime.toFixed(2)}s.png`;
    a.click();
  };

  const handleExportVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    setIsPlaying(false);
    setIsExporting(true);
    notify('Renderovanje kompozicije (.webm)...');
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
      a.download = 'AfterEffects_Comp1.webm';
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
      notify('Renderovanje završeno!');
    };

    rec.start();
    let t = 0;
    const timer = window.setInterval(() => {
      renderComp(t);
      setCurrentTime(t);
      t += 1 / 30;
      if (t >= COMP_DURATION) {
        window.clearInterval(timer);
        rec.stop();
      }
    }, 33);
  };

  const propRows: { key: AnimProp; label: string; min: number; max: number; unit: string }[] = [
    { key: 'x', label: 'Position X', min: 0, max: 960, unit: 'px' },
    { key: 'y', label: 'Position Y', min: 0, max: 540, unit: 'px' },
    { key: 'scale', label: 'Scale', min: 10, max: 250, unit: '%' },
    { key: 'rotation', label: 'Rotation', min: -360, max: 360, unit: '°' },
    { key: 'opacity', label: 'Opacity', min: 0, max: 100, unit: '%' },
  ];

  const aeMenus: { id: string; label: string; items: { label: string; shortcut?: string; action: () => void }[] }[] = [
    {
      id: 'file',
      label: 'File',
      items: [
        { label: 'Import > File...', shortcut: 'Ctrl+I', action: () => fileInputRef.current?.click() },
        { label: 'Export > Save Frame As (PNG)', action: handleExportPng },
        { label: 'Export > Add to Render Queue (.webm)', shortcut: 'Ctrl+M', action: handleExportVideo },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        {
          label: 'Delete Selected Layer',
          shortcut: 'Del',
          action: () => {
            if (layers.length === 0) return;
            const next = layers.filter((l) => l.id !== selectedLayerId);
            setLayers(next);
            setSelectedLayerId(next[0]?.id || '');
          },
        },
        { label: 'Clear All Keyframes on Layer', action: () => selectedLayer && updateLayer(selectedLayer.id, (l) => ({ ...l, keyframes: { x: [], y: [], scale: [], rotation: [], opacity: [] } })) },
      ],
    },
    {
      id: 'composition',
      label: 'Composition',
      items: [
        { label: 'Composition Settings...', shortcut: 'Ctrl+K', action: () => setCompSettingsOpen(true) },
        { label: 'Save Frame As...', action: handleExportPng },
        { label: 'Add to Render Queue', shortcut: 'Ctrl+M', action: handleExportVideo },
      ],
    },
    {
      id: 'layer',
      label: 'Layer',
      items: [
        { label: 'New > Text', shortcut: 'Ctrl+Alt+Shift+T', action: () => addLayer('text') },
        { label: 'New > Shape Layer', action: () => addLayer('shape') },
        { label: 'New > Solid Glow', shortcut: 'Ctrl+Y', action: () => addLayer('solid') },
        {
          label: 'Transform > Center in View',
          shortcut: 'Ctrl+Home',
          action: () => {
            if (selectedLayer) {
              setPropAtTime(selectedLayer, 'x', 480);
              setPropAtTime(selectedLayer, 'y', 270);
            }
          },
        },
      ],
    },
    {
      id: 'effect',
      label: 'Effect',
      items: [
        { label: 'Blur & Sharpen > Gaussian Blur', action: () => applyPresetOrEffect('Gaussian Blur') },
        { label: 'Stylize > Glow', action: () => applyPresetOrEffect('Glow') },
        { label: 'Perspective > Drop Shadow', action: () => applyPresetOrEffect('Drop Shadow') },
      ],
    },
    {
      id: 'animation',
      label: 'Animation',
      items: [
        { label: 'Keyframe Assistant > Easy Ease', shortcut: 'F9', action: toggleEasyEaseOnSelected },
        { label: 'Apply Fade In + Slide Up', action: () => applyPresetOrEffect('Fade In + Slide Up') },
        { label: 'Apply Spin & Scale Pop', action: () => applyPresetOrEffect('Spin & Scale Pop') },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { label: showGuides ? '✓ Show Layer Controls & Motion Path' : 'Show Layer Controls', action: () => setShowGuides((g) => !g) },
        { label: showCheckerboard ? '✓ Transparency Grid' : 'Transparency Grid', action: () => setShowCheckerboard((c) => !c) },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        { label: 'Project', action: () => setLeftTab('project') },
        { label: 'Effect Controls', action: () => setLeftTab('effects') },
        { label: 'Graph Editor', action: () => setShowGraphEditor((g) => !g) },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'Prečice: Space (Play) · F9 (Easy Ease)', action: () => notify('Pritisni Space za play ili F9 za Easy Ease!') },
      ],
    },
  ];

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(canvas.width - 1, Math.round(((e.clientX - rect.left) / rect.width) * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.round(((e.clientY - rect.top) / rect.height) * canvas.height)));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const px = ctx.getImageData(x, y, 1, 1).data;
      setCursorInfo({ x, y, r: px[0], g: px[1], b: px[2], a: px[3] });
    }
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool === 'zoom') {
      const order = ['Fit', '125%', '150%', '50%'];
      const next = order[(order.indexOf(compZoom) + 1) % order.length];
      setCompZoom(next);
      if (next === 'Fit') setPan({ x: 0, y: 0 });
      notify(`Comp Zoom: ${next}`);
      return;
    }
    if (activeTool === 'hand') {
      dragCanvasRef.current = {
        mode: 'pan',
        layerId: '',
        startX: e.clientX,
        startY: e.clientY,
        origX: 0,
        origY: 0,
        origRot: 0,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }
    if (activeTool === 'pen') {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = Math.round(((e.clientX - rect.left) / rect.width) * canvas.width);
      const cy = Math.round(((e.clientY - rect.top) / rect.height) * canvas.height);
      addLayer('shape', { x: cx, y: cy }, 'star');
      return;
    }

    if (!selectedLayer || selectedLayer.locked) return;
    if (activeTool === 'select' || activeTool === 'rotate') {
      dragCanvasRef.current = {
        mode: activeTool === 'rotate' ? 'rotate' : 'move',
        layerId: selectedLayer.id,
        startX: e.clientX,
        startY: e.clientY,
        origX: sampleProp(selectedLayer, 'x', currentTime),
        origY: sampleProp(selectedLayer, 'y', currentTime),
        origRot: sampleProp(selectedLayer, 'rotation', currentTime),
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragCanvasRef.current;
      if (!d) return;
      if (d.mode === 'pan') {
        setPan({
          x: Math.round(d.origPanX + (e.clientX - d.startX)),
          y: Math.round(d.origPanY + (e.clientY - d.startY)),
        });
        return;
      }
      const layer = layers.find((l) => l.id === d.layerId);
      if (!layer) return;
      if (d.mode === 'rotate') {
        const nextRot = Math.round(d.origRot + (e.clientX - d.startX) * 0.6);
        setPropAtTime(layer, 'rotation', nextRot);
        return;
      }
      const dx = ((e.clientX - d.startX) * 1.3) / zoomScale;
      const dy = ((e.clientY - d.startY) * 1.3) / zoomScale;
      setPropAtTime(layer, 'x', Math.round(d.origX + dx));
      setPropAtTime(layer, 'y', Math.round(d.origY + dy));
    };
    const onUp = () => {
      dragCanvasRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  });

  return (
    <div className="h-screen w-screen flex flex-col bg-[#1B1B1B] text-[#DCDCDC] select-none overflow-hidden text-[11.5px]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleImageUpload(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Row 1: All 9 Authentic After Effects Top Menus */}
      <div
        ref={menuRef}
        className="h-7 bg-[#232323] border-b border-[#141414] px-2 flex items-center justify-between shrink-0 z-40"
      >
        <div className="flex items-center gap-0.5 overflow-x-auto">
          {onSwitchApp && (
            <SuiteSwitcherMenu
              currentApp="after-effects"
              onSwitchApp={onSwitchApp}
              onOpenDeviceSelector={onOpenDeviceSelector}
            />
          )}

          <div className="w-[18px] h-[18px] rounded-[4px] bg-[#00005B] flex items-center justify-center mr-1 shrink-0">
            <span className="text-[9.5px] font-bold text-[#CF96FD] leading-none">Ae</span>
          </div>

          {aeMenus.map((m) => (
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
        <div className="flex items-center gap-3 text-[11px] text-[#9A9A9A] shrink-0">
          {statusMsg && <span className="text-[#CF96FD] font-medium">{statusMsg}</span>}
          {onOpenDeviceSelector && (
            <button
              type="button"
              onClick={onOpenDeviceSelector}
              className="px-2 py-0.5 rounded bg-[#2D2D2D] hover:bg-[#3A3A3A] text-[10.5px] text-[#B0D0FF] border border-[#3E3E3E] flex items-center gap-1"
            >
              <span>📱 Mobilni</span>
            </button>
          )}
          <span className="hidden md:inline">Comp_1_Projekat.aep</span>
        </div>
      </div>

      {/* Row 2: After Effects Horizontal Tool Bar */}
      <div className="h-9 bg-[#262626] border-b border-[#121212] px-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          {[
            { id: 'select' as AeTool, icon: MousePointer, title: 'Selection Tool (V)' },
            { id: 'hand' as AeTool, icon: Hand, title: 'Hand Tool (H)' },
            { id: 'zoom' as AeTool, icon: ZoomIn, title: 'Zoom Tool (Z)' },
            { id: 'rotate' as AeTool, icon: RotateCw, title: 'Rotation Tool (W)' },
            { id: 'shape' as AeTool, icon: Square, title: 'Shape Tool (Q)' },
            { id: 'pen' as AeTool, icon: PenTool, title: 'Pen Tool (G)' },
            { id: 'type' as AeTool, icon: Type, title: 'Horizontal Type Tool' },
          ].map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                title={tool.title}
                onClick={() => {
                  if (tool.id === 'shape') {
                    addLayer('shape');
                    setActiveTool('select');
                  } else if (tool.id === 'type') {
                    addLayer('text');
                    setActiveTool('select');
                  } else {
                    setActiveTool(tool.id);
                  }
                }}
                className={`w-7 h-7 rounded-[3px] flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#31A8FF] text-white'
                    : 'text-[#C2C2C2] hover:bg-[#363636] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}

          <div className="h-5 w-px bg-[#3A3A3A] mx-2" />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 rounded bg-[#323232] hover:bg-[#3F3F3F] text-[11px] text-white flex items-center gap-1"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#CF96FD]" />
            <span>Import Image</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden lg:flex items-center gap-1 border-r border-[#3A3A3A] pr-2">
            {(['Default', 'Animation', 'Motion Graphics', 'Paint', 'Text'] as AeWorkspace[]).map((ws) => (
              <button
                key={ws}
                type="button"
                onClick={() => {
                  setWorkspace(ws);
                  if (ws === 'Animation') {
                    setShowGraphEditor(true);
                  } else if (ws === 'Motion Graphics') {
                    setShowGraphEditor(false);
                    setLeftTab('effects');
                  } else if (ws === 'Text') {
                    setShowGraphEditor(false);
                    const textLayer = layers.find((l) => l.kind === 'text');
                    if (textLayer) setSelectedLayerId(textLayer.id);
                  } else {
                    setShowGraphEditor(false);
                  }
                  notify(`Radni prostor: ${ws}`);
                }}
                className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap shrink-0 ${
                  workspace === ws ? 'bg-[#333333] text-[#31A8FF] font-medium' : 'text-[#9A9A9A] hover:text-white'
                }`}
              >
                {ws}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportVideo}
            className="px-3 py-1 rounded bg-[#1473E6] hover:bg-[#0D66D0] disabled:opacity-50 text-[11px] font-semibold text-white flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Rendering...' : 'Render Queue (.webm)'}</span>
          </button>
        </div>
      </div>

      {/* Middle 3-Column Area */}
      <div className="flex-1 flex min-h-0 gap-[3px] p-[3px] bg-[#141414]">
        {/* Left Panel */}
        <section className="w-[265px] bg-[#232323] flex flex-col min-h-0 shrink-0 border-t-2 border-[#31A8FF]">
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] flex items-center px-1.5 gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setLeftTab('project')}
              className={`px-2.5 h-full text-[11px] border-b-2 ${
                leftTab === 'project'
                  ? 'border-[#31A8FF] text-white bg-[#252525] font-medium'
                  : 'border-transparent text-[#989898] hover:text-white'
              }`}
            >
              Project
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('effects')}
              className={`px-2.5 h-full text-[11px] border-b-2 ${
                leftTab === 'effects'
                  ? 'border-[#31A8FF] text-white bg-[#252525] font-medium'
                  : 'border-transparent text-[#989898] hover:text-white'
              }`}
            >
              Effect Controls
            </button>
          </div>

          {leftTab === 'project' ? (
            <div className="flex-1 flex flex-col min-h-0 p-2 space-y-2 overflow-y-auto">
              <div className="bg-[#191919] border border-[#303030] rounded p-2 space-y-1">
                <div className="flex items-center gap-2 text-white font-semibold">
                  <Layers className="w-4 h-4 text-[#CF96FD]" />
                  <span>Comp 1</span>
                </div>
                <div className="text-[10.5px] font-mono tabular-nums text-[#9A9A9A]">
                  1920 × 1080 (1.0) · 30.00 fps
                </div>
                <div className="text-[10.5px] font-mono tabular-nums text-[#31A8FF]">
                  0:00:05:00 · {layers.length} slojeva
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="grid grid-cols-[1fr_65px] px-1.5 py-1 text-[10px] text-[#8A8A8A] border-b border-[#2E2E2E]">
                  <span>Name</span>
                  <span>Type</span>
                </div>
                <div className="px-1.5 py-1 rounded bg-[#2A425E] text-white flex items-center justify-between text-[11px]">
                  <span className="truncate">Comp 1</span>
                  <span className="text-[10px] text-[#B8D4F5]">Composition</span>
                </div>
                {layers.map((l) => (
                  <div
                    key={l.id}
                    onClick={() => setSelectedLayerId(l.id)}
                    className={`px-1.5 py-1 rounded flex items-center justify-between text-[11px] cursor-pointer ${
                      l.id === selectedLayerId ? 'bg-[#303030] text-white' : 'hover:bg-[#2A2A2A] text-[#BDBDBD]'
                    }`}
                  >
                    <span className="truncate">{l.name}</span>
                    <span className="text-[10px] text-[#8E8E8E] capitalize">{l.kind}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
              {selectedLayer && (
                <>
                  <div className="flex items-center justify-between border-b border-[#323232] pb-1.5">
                    <span className="font-semibold text-white truncate">{selectedLayer.name}</span>
                    {layers.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const next = layers.filter((l) => l.id !== selectedLayer.id);
                          setLayers(next);
                          setSelectedLayerId(next[0]?.id || '');
                        }}
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="bg-[#1B1B1B] border border-[#2F2F2F] rounded p-2 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <span className="text-[#31A8FF] italic font-serif">fx</span>
                      <span>Gaussian Blur</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#B5B5B5]">Blurriness</span>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={selectedLayer.blur}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) => ({ ...l, blur: Number(e.target.value) }))
                        }
                        className="w-24 accent-[#31A8FF]"
                      />
                      <span className="font-mono tabular-nums text-[#31A8FF] w-9 text-right">
                        {selectedLayer.blur}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#1B1B1B] border border-[#2F2F2F] rounded p-2 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <span className="text-[#31A8FF] italic font-serif">fx</span>
                      <span>Glow &amp; Drop Shadow</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#B5B5B5]">Glow Radius</span>
                      <input
                        type="range"
                        min={0}
                        max={45}
                        value={selectedLayer.glow}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) => ({ ...l, glow: Number(e.target.value) }))
                        }
                        className="w-24 accent-[#31A8FF]"
                      />
                      <span className="font-mono tabular-nums text-[#31A8FF] w-9 text-right">
                        {selectedLayer.glow}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#B5B5B5]">Drop Shadow</span>
                      <input
                        type="range"
                        min={0}
                        max={35}
                        value={selectedLayer.dropShadow}
                        onChange={(e) =>
                          updateLayer(selectedLayer.id, (l) => ({ ...l, dropShadow: Number(e.target.value) }))
                        }
                        className="w-24 accent-[#31A8FF]"
                      />
                      <span className="font-mono tabular-nums text-[#31A8FF] w-9 text-right">
                        {selectedLayer.dropShadow}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* Center Composition Viewport */}
        <section className="flex-1 bg-[#232323] flex flex-col min-w-0 min-h-0">
          <div className="h-7 bg-[#1E1E1E] border-b border-[#141414] px-2.5 flex items-center justify-between shrink-0">
            <span className="text-white font-medium border-b-2 border-[#31A8FF] h-7 flex items-center px-1">
              Composition: Comp 1
            </span>
            <div className="flex items-center gap-2 text-[10.5px]">
              <span className="font-mono tabular-nums text-[#31A8FF]">
                {formatAeTimecode(currentTime)}
              </span>
              <span className="text-[#8E8E8E]">Active Camera</span>
            </div>
          </div>

          <div className="flex-1 bg-[#141414] flex items-center justify-center p-2 min-h-0 overflow-hidden">
            <canvas
              ref={canvasRef}
              width={960}
              height={540}
              onMouseMove={handleCanvasMouseMove}
              onMouseDown={handleCanvasMouseDown}
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomScale})`,
                transformOrigin: 'center center',
              }}
              className={`max-w-full max-h-full aspect-video bg-black shadow-2xl transition-transform duration-75 ${
                activeTool === 'select'
                  ? 'cursor-move'
                  : activeTool === 'hand'
                  ? 'cursor-grab active:cursor-grabbing'
                  : activeTool === 'zoom'
                  ? 'cursor-zoom-in'
                  : activeTool === 'rotate'
                  ? 'cursor-ew-resize'
                  : activeTool === 'pen'
                  ? 'cursor-crosshair'
                  : 'cursor-default'
              }`}
            />
          </div>

          <div className="h-7 bg-[#202020] border-t border-[#141414] px-2.5 flex items-center justify-between text-[10.5px] shrink-0">
            <div className="flex items-center gap-2">
              <select
                value={compZoom}
                onChange={(e) => {
                  setCompZoom(e.target.value);
                  if (e.target.value === 'Fit') setPan({ x: 0, y: 0 });
                }}
                className="bg-[#181818] border border-[#383838] rounded px-1.5 py-0.5 text-[#D0D0D0]"
              >
                <option value="Fit">Fit</option>
                <option value="50%">50%</option>
                <option value="100%">100%</option>
                <option value="125%">125%</option>
                <option value="150%">150%</option>
              </select>
              <button
                type="button"
                onClick={() => setShowGuides((g) => !g)}
                title="Layer Controls & Motion Path"
                className={`p-1 rounded ${showGuides ? 'text-[#31A8FF]' : 'text-[#888888]'}`}
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowCheckerboard((c) => !c)}
                title="Toggle Transparency Grid"
                className={`px-1.5 py-0.5 rounded ${
                  showCheckerboard ? 'bg-[#31A8FF] text-white' : 'bg-[#2C2C2C] text-[#A8A8A8]'
                }`}
              >
                Alpha
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[#9A9A9A]">Bg</span>
              <input
                type="color"
                value={compBg}
                onChange={(e) => setCompBg(e.target.value)}
                className="w-5 h-4 bg-transparent cursor-pointer"
              />
              <button
                type="button"
                onClick={handleExportPng}
                title="Take Snapshot / Save PNG"
                className="p-1 rounded text-[#BDBDBD] hover:text-white"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* Right Dock: Info, Preview, Character/Align, Effects & Presets */}
        <aside className="w-[270px] bg-[#232323] flex flex-col min-h-0 shrink-0 overflow-y-auto divide-y divide-[#141414]">
          {/* Live Info RGB/XY Panel */}
          <div className="p-2.5 space-y-1.5">
            <div className="text-[11px] font-semibold text-white">Info</div>
            <div className="grid grid-cols-2 gap-1 bg-[#1B1B1B] border border-[#2E2E2E] rounded px-2 py-1.5 font-mono tabular-nums text-[10px]">
              <div className="text-[#FF6B6B]">R: {cursorInfo.r}</div>
              <div className="text-[#D4D4D4]">X: {cursorInfo.x}</div>
              <div className="text-[#69DB7C]">G: {cursorInfo.g}</div>
              <div className="text-[#D4D4D4]">Y: {cursorInfo.y}</div>
              <div className="text-[#4DABF7]">B: {cursorInfo.b}</div>
              <div className="text-[#AAAAAA]">A: {cursorInfo.a}</div>
            </div>
          </div>

          {/* Preview Panel */}
          <div className="p-2.5 space-y-2">
            <div className="text-[11px] font-semibold text-white">Preview</div>
            <div className="flex items-center justify-center gap-1.5 bg-[#1B1B1B] py-1.5 rounded border border-[#2E2E2E]">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(0);
                }}
                className="p-1 rounded text-[#CCCCCC] hover:bg-[#333333]"
                title="First Frame"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentTime((t) => Math.max(0, Number((t - 1 / 30).toFixed(3))))}
                className="p-1 rounded text-[#CCCCCC] hover:bg-[#333333]"
                title="Prev Frame"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="p-1.5 rounded bg-[#31A8FF] text-white"
                title="Play / Pause (Space)"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrentTime((t) => Math.min(COMP_DURATION, Number((t + 1 / 30).toFixed(3))))
                }
                className="p-1 rounded text-[#CCCCCC] hover:bg-[#333333]"
                title="Next Frame"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setCurrentTime(COMP_DURATION);
                }}
                className="p-1 rounded text-[#CCCCCC] hover:bg-[#333333]"
                title="Last Frame"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Character & Align */}
          {selectedLayer && (
            <div className="p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white">Character &amp; Align</span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setPropAtTime(selectedLayer, 'x', 240)}
                    className="p-1 rounded hover:bg-[#333333]"
                  >
                    <AlignLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPropAtTime(selectedLayer, 'x', 480)}
                    className="p-1 rounded hover:bg-[#333333]"
                  >
                    <AlignCenter className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPropAtTime(selectedLayer, 'x', 720)}
                    className="p-1 rounded hover:bg-[#333333]"
                  >
                    <AlignRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {selectedLayer.kind === 'text' && (
                <>
                  <input
                    type="text"
                    value={selectedLayer.textContent || ''}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({ ...l, textContent: e.target.value }))
                    }
                    className="w-full bg-[#181818] border border-[#383838] rounded px-2 py-1 text-white outline-none focus:border-[#31A8FF]"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B5B5B5]">Font</span>
                    <select
                      value={selectedLayer.fontFamily || '"Plus Jakarta Sans", sans-serif'}
                      onChange={(e) =>
                        updateLayer(selectedLayer.id, (l) => ({ ...l, fontFamily: e.target.value }))
                      }
                      className="bg-[#181818] border border-[#383838] rounded px-1.5 py-0.5 text-[10.5px] text-white max-w-[140px]"
                    >
                      <option value='"Plus Jakarta Sans", sans-serif'>Jakarta Sans</option>
                      <option value="Arial, sans-serif">Arial</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value='"Courier New", monospace'>Courier New</option>
                      <option value="Impact, sans-serif">Impact</option>
                    </select>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between">
                <span className="text-[#B5B5B5]">Fill Color</span>
                <input
                  type="color"
                  value={selectedLayer.color}
                  onChange={(e) =>
                    updateLayer(selectedLayer.id, (l) => ({ ...l, color: e.target.value }))
                  }
                  className="w-7 h-5 bg-transparent cursor-pointer"
                />
              </div>

              {selectedLayer.kind === 'text' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B5B5B5]">Font Size</span>
                  <input
                    type="range"
                    min={20}
                    max={110}
                    value={selectedLayer.fontSize || 60}
                    onChange={(e) =>
                      updateLayer(selectedLayer.id, (l) => ({
                        ...l,
                        fontSize: Number(e.target.value),
                      }))
                    }
                    className="w-24 accent-[#31A8FF]"
                  />
                  <span className="font-mono tabular-nums text-[#31A8FF] w-8 text-right">
                    {selectedLayer.fontSize || 60}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Effects & Presets */}
          <div className="p-2.5 space-y-2 flex-1">
            <div className="text-[11px] font-semibold text-white">Effects &amp; Presets</div>
            <div className="flex items-center gap-1 bg-[#181818] border border-[#343434] rounded px-1.5 py-0.5">
              <Search className="w-3 h-3 text-[#888888]" />
              <input
                type="text"
                placeholder="Pretraži efekte i presete..."
                value={effectsSearch}
                onChange={(e) => setEffectsSearch(e.target.value)}
                className="bg-transparent text-[10.5px] text-white outline-none w-full"
              />
            </div>

            <div className="space-y-1">
              {EFFECTS_PRESETS.filter((p) =>
                p.name.toLowerCase().includes(effectsSearch.toLowerCase())
              ).map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => applyPresetOrEffect(preset.name)}
                  className="w-full text-left px-2 py-1 rounded hover:bg-[#31A8FF] hover:text-white text-[11px] flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Sparkles className="w-3 h-3 text-[#CF96FD] shrink-0" />
                    <span className="truncate">{preset.name}</span>
                  </span>
                  <span className="text-[9.5px] opacity-65 shrink-0">+</span>
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Bottom Full-Width After Effects Timeline */}
      <section className="h-[260px] bg-[#212121] border-t-2 border-[#31A8FF] flex flex-col min-h-0 shrink-0">
        <div className="h-7 bg-[#1D1D1D] border-b border-[#121212] px-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-white font-medium">Comp 1 Timeline</span>
            <span className="font-mono tabular-nums text-[11.5px] text-[#31A8FF]">
              {formatAeTimecode(currentTime)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleEasyEaseOnSelected}
              title="Toggle Easy Ease (F9) on selected layer"
              className="px-2 py-0.5 rounded bg-[#2C2C2C] hover:bg-[#383838] text-[10.5px] text-[#D8D8D8]"
            >
              Easy Ease (F9)
            </button>
            <button
              type="button"
              onClick={() => setShowGraphEditor((g) => !g)}
              className={`px-2 py-0.5 rounded text-[10.5px] flex items-center gap-1 ${
                showGraphEditor ? 'bg-[#31A8FF] text-white' : 'bg-[#2C2C2C] text-[#C0C0C0] hover:text-white'
              }`}
            >
              <LineChart className="w-3 h-3" />
              <span>Graph Editor</span>
            </button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <div className="w-[540px] border-r border-[#121212] flex flex-col overflow-y-auto shrink-0">
            <div className="h-6 bg-[#242424] border-b border-[#141414] px-2 grid grid-cols-[18px_22px_18px_18px_14px_20px_1fr_68px_72px] items-center text-[9.5px] text-[#8F8F8F] shrink-0">
              <Eye className="w-3 h-3" />
              <span title="Motion Blur">MB</span>
              <span>●</span>
              <Lock className="w-3 h-3" />
              <span></span>
              <span>#</span>
              <span>Source Name</span>
              <span>Mode</span>
              <span>Parent</span>
            </div>

            {layers.map((layer, idx) => {
              const isSel = layer.id === selectedLayerId;
              return (
                <div key={layer.id} className="border-b border-[#292929]">
                  <div
                    onClick={() => setSelectedLayerId(layer.id)}
                    className={`h-7 px-2 grid grid-cols-[18px_22px_18px_18px_14px_20px_1fr_68px_72px] items-center cursor-pointer text-[11px] ${
                      isSel ? 'bg-[#2F3F52] text-white' : 'hover:bg-[#282828]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }));
                      }}
                    >
                      {layer.visible ? (
                        <Eye className="w-3 h-3 text-[#CCCCCC]" />
                      ) : (
                        <EyeOff className="w-3 h-3 text-[#5E5E5E]" />
                      )}
                    </button>
                    <button
                      type="button"
                      title="Toggle Motion Blur"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, (l) => ({ ...l, motionBlur: !l.motionBlur }));
                      }}
                      className={`text-[9.5px] font-bold ${
                        layer.motionBlur ? 'text-[#31A8FF]' : 'text-[#5E5E5E] hover:text-white'
                      }`}
                    >
                      ◌
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, (l) => ({ ...l, solo: !l.solo }));
                      }}
                      className={layer.solo ? 'text-[#31A8FF]' : 'text-[#5E5E5E] hover:text-white'}
                    >
                      ●
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }));
                      }}
                    >
                      {layer.locked ? (
                        <Lock className="w-3 h-3 text-amber-400" />
                      ) : (
                        <Unlock className="w-3 h-3 text-[#5E5E5E]" />
                      )}
                    </button>
                    <span
                      style={{ backgroundColor: layer.labelColor }}
                      className="w-2.5 h-2.5 rounded-[1px]"
                    />
                    <span className="font-mono text-[10px] text-[#909090]">{idx + 1}</span>
                    <div className="flex items-center gap-1 min-w-0 pr-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateLayer(layer.id, (l) => ({ ...l, expanded: !l.expanded }));
                        }}
                      >
                        {layer.expanded ? (
                          <ChevronDown className="w-3 h-3 text-[#AAAAAA]" />
                        ) : (
                          <ChevronRight className="w-3 h-3 text-[#AAAAAA]" />
                        )}
                      </button>
                      <span className="truncate font-medium">{layer.name}</span>
                    </div>

                    <select
                      value={layer.blendMode}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        updateLayer(layer.id, (l) => ({
                          ...l,
                          blendMode: e.target.value as GlobalCompositeOperation,
                        }))
                      }
                      className="bg-[#1A1A1A] border border-[#343434] rounded px-1 text-[10px] text-[#D0D0D0] mr-1"
                    >
                      <option value="source-over">Normal</option>
                      <option value="screen">Screen</option>
                      <option value="multiply">Multiply</option>
                      <option value="overlay">Overlay</option>
                    </select>

                    <select
                      value={layer.parentId}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        updateLayer(layer.id, (l) => ({ ...l, parentId: e.target.value }))
                      }
                      className="bg-[#1A1A1A] border border-[#343434] rounded px-1 text-[10px] text-[#D0D0D0]"
                    >
                      <option value="">None</option>
                      {layers
                        .filter((other) => other.id !== layer.id)
                        .map((other, oi) => (
                          <option key={other.id} value={other.id}>
                            {oi + 1}. {other.name.slice(0, 8)}
                          </option>
                        ))}
                    </select>
                  </div>

                  {layer.expanded && (
                    <div className="bg-[#191919] py-0.5">
                      {propRows.map((pr) => {
                        const val = Number(sampleProp(layer, pr.key, currentTime).toFixed(0));
                        const kfHere = layer.keyframes[pr.key].find(
                          (k) => Math.abs(k.time - currentTime) < 0.08
                        );
                        const hasAnyKf = layer.keyframes[pr.key].length > 0;
                        return (
                          <div
                            key={pr.key}
                            onClick={() => setSelectedGraphProp(pr.key)}
                            className="h-6 px-3 pl-14 flex items-center justify-between text-[10.5px] hover:bg-[#232323]"
                          >
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleKeyframe(layer, pr.key);
                                }}
                                title="Stopwatch — Keyframe on/off"
                                className={hasAnyKf ? 'text-[#31A8FF]' : 'text-[#6A6A6A] hover:text-white'}
                              >
                                <Clock className="w-3 h-3" />
                              </button>
                              <span className="text-[#C8C8C8]">{pr.label}</span>
                              {kfHere && (
                                <span className="text-[#31A8FF] text-[10px]">
                                  {kfHere.easing === 'ease' ? '⧗' : '◆'}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2">
                              <input
                                type="range"
                                min={pr.min}
                                max={pr.max}
                                value={val}
                                onChange={(e) =>
                                  setPropAtTime(layer, pr.key, Number(e.target.value))
                                }
                                className="w-24 accent-[#31A8FF]"
                              />
                              <span className="w-12 text-right font-mono tabular-nums text-[#31A8FF] underline decoration-dotted">
                                {val}
                                {pr.unit}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex-1 bg-[#161616] flex flex-col overflow-y-auto relative">
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setCurrentTime(Number((ratio * COMP_DURATION).toFixed(2)));
              }}
              className="h-6 bg-[#1E1E1E] border-b border-[#111111] relative cursor-pointer shrink-0"
            >
              {[0, 1, 2, 3, 4, 5].map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${(sec / COMP_DURATION) * 100}%` }}
                  className="absolute top-0 bottom-0 border-l border-[#343434] pl-1 text-[9.5px] font-mono tabular-nums text-[#989898] flex items-center"
                >
                  0{sec}s
                </div>
              ))}
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#4B8FD9]/80" />
            </div>

            {showGraphEditor && selectedLayer ? (
              <div className="flex-1 bg-[#141414] p-3 flex flex-col">
                <div className="text-[10.5px] text-[#9A9A9A] mb-1">
                  Value Graph · {selectedLayer.name} · {selectedGraphProp.toUpperCase()}
                </div>
                <svg viewBox="0 0 500 140" className="w-full flex-1 bg-[#101010] border border-[#2B2B2B] rounded">
                  <polyline
                    fill="none"
                    stroke="#31A8FF"
                    strokeWidth="2.2"
                    points={Array.from({ length: 51 })
                      .map((_, idx) => {
                        const t = (idx / 50) * COMP_DURATION;
                        const v = sampleProp(selectedLayer, selectedGraphProp, t);
                        const normY = Math.max(8, Math.min(132, 132 - (v / 300) * 110));
                        return `${idx * 10},${normY.toFixed(1)}`;
                      })
                      .join(' ')}
                  />
                </svg>
              </div>
            ) : (
              <div className="flex-1 relative">
                {layers.map((layer) => (
                  <div key={layer.id} className="border-b border-[#292929]">
                    <div className="h-7 relative flex items-center">
                      <div
                        style={{
                          left: `${(layer.startTime / COMP_DURATION) * 100}%`,
                          width: `${((layer.endTime - layer.startTime) / COMP_DURATION) * 100}%`,
                          backgroundColor: `${layer.labelColor}44`,
                          borderColor: layer.labelColor,
                        }}
                        className="h-4 border rounded-[2px] px-1.5 flex items-center text-[10px] text-white truncate"
                      >
                        {layer.name}
                      </div>
                    </div>

                    {layer.expanded && (
                      <div className="bg-[#141414] py-0.5">
                        {propRows.map((pr) => (
                          <div key={pr.key} className="h-6 relative border-b border-[#1E1E1E]/60">
                            {layer.keyframes[pr.key].map((kf, kIdx) => (
                              <button
                                key={`${pr.key}-${kIdx}`}
                                type="button"
                                onClick={() => setCurrentTime(kf.time)}
                                style={{ left: `${(kf.time / COMP_DURATION) * 100}%` }}
                                title={`${pr.label}: ${kf.value}${pr.unit} @ ${kf.time}s (${kf.easing})`}
                                className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[#31A8FF] hover:bg-white border border-[#141414] ${
                                  kf.easing === 'ease' ? 'rounded-xs' : 'rotate-45'
                                }`}
                              />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {layers.length === 0 && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center z-10">
                    <div className="text-[11px] text-[#9E9E9E]">
                      Prazna kompozicija — dodaj sloj pa napravi sopstvenu animaciju pomoću Stopwatch (sat) dugmića
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => addLayer('text')}
                        className="px-2.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#31A8FF] text-white text-[10.5px] font-medium"
                      >
                        + Text
                      </button>
                      <button
                        type="button"
                        onClick={() => addLayer('shape')}
                        className="px-2.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#31A8FF] text-white text-[10.5px] font-medium"
                      >
                        + Shape
                      </button>
                      <button
                        type="button"
                        onClick={() => addLayer('solid')}
                        className="px-2.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#31A8FF] text-white text-[10.5px] font-medium"
                      >
                        + Solid
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 rounded bg-[#2B2B2B] hover:bg-[#31A8FF] text-white text-[10.5px] font-medium"
                      >
                        + Image
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{ left: `${(currentTime / COMP_DURATION) * 100}%` }}
                  className="absolute top-0 bottom-0 w-[1.5px] bg-[#31A8FF] pointer-events-none z-20"
                >
                  <div className="w-2.5 h-2.5 bg-[#31A8FF] -translate-x-[4.5px]" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Composition Settings Modal */}
      {compSettingsOpen && (
        <div
          onMouseDown={() => setCompSettingsOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="w-80 bg-[#2A2A2A] border border-[#454545] rounded shadow-2xl overflow-hidden"
          >
            <div className="h-9 bg-[#323232] border-b border-[#1E1E1E] px-3 flex items-center justify-between">
              <span className="font-semibold text-white">Composition Settings</span>
              <button type="button" onClick={() => setCompSettingsOpen(false)}>
                <X className="w-4 h-4 text-[#A0A0A0]" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex justify-between">
                <span>Preset</span>
                <span className="font-mono text-[#31A8FF]">HDTV 1080 29.97</span>
              </div>
              <div className="flex justify-between">
                <span>Dimensions</span>
                <span className="font-mono">1920 × 1080 px</span>
              </div>
              <div className="flex justify-between items-center">
                <span>Background Color</span>
                <input
                  type="color"
                  value={compBg}
                  onChange={(e) => setCompBg(e.target.value)}
                  className="w-8 h-6 bg-transparent cursor-pointer"
                />
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setCompSettingsOpen(false)}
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
