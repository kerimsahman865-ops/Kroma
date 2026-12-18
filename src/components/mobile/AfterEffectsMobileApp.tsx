import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Zap,
} from 'lucide-react';
import { SuiteAppId } from '../LauncherView';
import { MobileHeader } from './MobileHeader';

interface AfterEffectsMobileAppProps {
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

interface MobileAeLayer {
  id: string;
  name: string;
  kind: 'text' | 'shape' | 'solid';
  text?: string;
  shapeType?: 'circle' | 'star' | 'rect';
  color: string;
  posX: number;
  posY: number;
  scale: number;
  rotation: number;
  opacity: number;
  glow: number;
  blur: number;
  motionPreset: 'none' | 'slide-pop' | 'spin-bounce' | 'pulse-glow' | 'float';
}

export const AfterEffectsMobileApp: React.FC<AfterEffectsMobileAppProps> = ({
  onSwitchApp,
  onOpenDeviceSelector,
}) => {
  const [layers, setLayers] = useState<MobileAeLayer[]>([
    {
      id: 'ml-1',
      name: 'Glavni Naslov',
      kind: 'text',
      text: 'AFTER EFFECTS',
      color: '#FFFFFF',
      posX: 270,
      posY: 440,
      scale: 100,
      rotation: 0,
      opacity: 100,
      glow: 14,
      blur: 0,
      motionPreset: 'slide-pop',
    },
    {
      id: 'ml-2',
      name: 'Sjajna Zvezda',
      kind: 'shape',
      shapeType: 'star',
      color: '#CF96FD',
      posX: 270,
      posY: 320,
      scale: 90,
      rotation: 0,
      opacity: 85,
      glow: 24,
      blur: 0,
      motionPreset: 'spin-bounce',
    },
  ]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('ml-1');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<{ layerId: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || layers[0] || null;

  // Render Comp
  const renderComp = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = 540;
      const H = 960;
      canvas.width = W;
      canvas.height = H;

      // Dark futuristic background
      const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, H * 0.65);
      bgGrad.addColorStop(0, '#151326');
      bgGrad.addColorStop(1, '#08080E');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Render each layer
      layers.forEach((layer) => {
        let x = layer.posX;
        let y = layer.posY;
        let scale = layer.scale / 100;
        let rot = (layer.rotation * Math.PI) / 180;
        let opacity = layer.opacity / 100;

        // Apply motion preset dynamics based on currentTime
        if (layer.motionPreset === 'slide-pop') {
          const progress = Math.min(1, t / 1.2);
          const ease = 1 - Math.pow(1 - progress, 3);
          y = layer.posY + (1 - ease) * 120;
          scale = (layer.scale / 100) * (0.6 + ease * 0.4);
          opacity = ease * (layer.opacity / 100);
        } else if (layer.motionPreset === 'spin-bounce') {
          rot = (t * 1.5) % (Math.PI * 2);
          scale = (layer.scale / 100) * (0.95 + Math.sin(t * 3.5) * 0.12);
        } else if (layer.motionPreset === 'pulse-glow') {
          scale = (layer.scale / 100) * (0.98 + Math.sin(t * 4) * 0.08);
          opacity = Math.max(0.4, (layer.opacity / 100) * (0.8 + Math.cos(t * 4) * 0.2));
        } else if (layer.motionPreset === 'float') {
          y = layer.posY + Math.sin(t * 2.5) * 16;
          x = layer.posX + Math.cos(t * 2) * 8;
        }

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = opacity;

        if (layer.glow > 0) {
          ctx.shadowColor = layer.color;
          ctx.shadowBlur = layer.glow;
        }

        if (layer.kind === 'text') {
          ctx.font = '800 48px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = layer.color;
          ctx.fillText(layer.text || 'MOTION', 0, 0);
        } else if (layer.kind === 'shape') {
          ctx.fillStyle = layer.color;
          if (layer.shapeType === 'star') {
            ctx.beginPath();
            for (let p = 0; p < 10; p++) {
              const r = p % 2 === 0 ? 80 : 36;
              const a = (p * Math.PI) / 5 - Math.PI / 2;
              if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
              else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
            }
            ctx.closePath();
            ctx.fill();
          } else if (layer.shapeType === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, 65, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(-65, -45, 130, 90);
          }
        } else if (layer.kind === 'solid') {
          const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 180);
          g.addColorStop(0, layer.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, 180, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bounding selection box on selected layer
        if (layer.id === selectedLayerId) {
          ctx.strokeStyle = '#31A8FF';
          ctx.lineWidth = 2;
          ctx.strokeRect(-90, -45, 180, 90);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-93, -48, 6, 6);
          ctx.fillRect(87, -48, 6, 6);
          ctx.fillRect(-93, 42, 6, 6);
          ctx.fillRect(87, 42, 6, 6);
        }

        ctx.restore();
      });
    },
    [layers, selectedLayerId]
  );

  useEffect(() => {
    renderComp(currentTime);
  }, [currentTime, renderComp]);

  // Animation Loop
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        return next >= 4.0 ? 0 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  // Touch canvas drag layer
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    if (!selectedLayer) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    dragRef.current = {
      layerId: selectedLayer.id,
      startX: clientX,
      startY: clientY,
      origX: selectedLayer.posX,
      origY: selectedLayer.posY,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const dx = (clientX - d.startX) * scaleX;
    const dy = (clientY - d.startY) * scaleY;

    setLayers((prev) =>
      prev.map((l) => (l.id === d.layerId ? { ...l, posX: Math.round(d.origX + dx), posY: Math.round(d.origY + dy) } : l))
    );
  };

  const handleTouchEnd = () => {
    dragRef.current = null;
  };

  // Add layer
  const handleAddLayer = (kind: 'text' | 'shape') => {
    const newLayer: MobileAeLayer = {
      id: `ml-${Date.now()}`,
      name: kind === 'text' ? 'Novi Tekst' : 'Zvezda',
      kind,
      text: kind === 'text' ? 'MOTION VIBES' : undefined,
      shapeType: kind === 'shape' ? 'star' : undefined,
      color: kind === 'text' ? '#FFFFFF' : '#FFD23F',
      posX: 270,
      posY: 480,
      scale: 100,
      rotation: 0,
      opacity: 100,
      glow: 18,
      blur: 0,
      motionPreset: 'slide-pop',
    };
    setLayers((prev) => [...prev, newLayer]);
    setSelectedLayerId(newLayer.id);
  };

  // Export animation to webm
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
      a.download = 'AfterEffects_Mobile_Motion.webm';
      a.click();
      URL.revokeObjectURL(url);
      setIsExporting(false);
    };

    rec.start();
    let t = 0;
    const timer = window.setInterval(() => {
      renderComp(t);
      setCurrentTime(t);
      t += 1 / 30;
      if (t >= 4.0) {
        window.clearInterval(timer);
        rec.stop();
      }
    }, 33);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#0E0E14] text-[#EAEAEA] overflow-hidden select-none">
      {/* Top Mobile Header */}
      <MobileHeader
        currentApp="after-effects"
        title="After Effects Mobile"
        badge="Motion & Reels VFX"
        badgeColor="#CF96FD"
        onSwitchApp={onSwitchApp}
        onOpenDeviceSelector={onOpenDeviceSelector}
        rightAction={
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExport}
            className="px-2.5 py-1 rounded-lg bg-[#7A3EB5] hover:bg-[#682FA0] disabled:opacity-50 text-white font-bold text-[11px] flex items-center gap-1 shadow-md"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Render...' : 'Export'}</span>
          </button>
        }
      />

      {/* Touch Composition Monitor */}
      <div className="flex-1 bg-[#050508] flex items-center justify-center p-2 min-h-0 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onMouseDown={handleTouchStart}
          onMouseMove={handleTouchMove}
          onMouseUp={handleTouchEnd}
          className="max-w-full max-h-full aspect-[9/16] object-contain shadow-2xl rounded-sm cursor-grab active:cursor-grabbing"
        />

        {/* Play/Pause Float pill */}
        <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-4 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/10 text-white font-semibold text-[11px] flex items-center gap-1.5 shadow-lg"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isPlaying ? 'Pauza' : 'Pusti animaciju'}</span>
            <span className="font-mono text-[#CF96FD] text-[10px] ml-1">{currentTime.toFixed(1)}s</span>
          </button>
        </div>
      </div>

      {/* Layer Settings & Motion Presets Drawer */}
      <div className="bg-[#181824] border-t border-[#29293D] p-3 flex flex-col gap-2.5 shrink-0">
        {selectedLayer && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold text-white truncate">{selectedLayer.name}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={selectedLayer.color}
                  onChange={(e) =>
                    setLayers((prev) =>
                      prev.map((l) => (l.id === selectedLayer.id ? { ...l, color: e.target.value } : l))
                    )
                  }
                  className="w-6 h-6 rounded-md bg-transparent cursor-pointer"
                />
                {layers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = layers.filter((l) => l.id !== selectedLayer.id);
                      setLayers(next);
                      setSelectedLayerId(next[0]?.id || '');
                    }}
                    className="text-red-400 p-1 hover:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {selectedLayer.kind === 'text' && (
              <input
                type="text"
                value={selectedLayer.text || ''}
                onChange={(e) =>
                  setLayers((prev) =>
                    prev.map((l) => (l.id === selectedLayer.id ? { ...l, text: e.target.value } : l))
                  )
                }
                className="w-full bg-[#111119] border border-[#35354F] rounded-lg px-2.5 py-1 text-white text-[11.5px] outline-none"
              />
            )}

            {/* Motion Preset Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
              {[
                { id: 'slide-pop' as const, label: 'Slide & Pop' },
                { id: 'spin-bounce' as const, label: 'Spin & Bounce' },
                { id: 'pulse-glow' as const, label: 'Pulse Glow' },
                { id: 'float' as const, label: 'Float Hover' },
                { id: 'none' as const, label: 'Bez pokreta' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setLayers((prev) =>
                      prev.map((l) => (l.id === selectedLayer.id ? { ...l, motionPreset: p.id } : l))
                    )
                  }
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap border transition-colors ${
                    selectedLayer.motionPreset === p.id
                      ? 'bg-[#CF96FD] text-black border-[#CF96FD]'
                      : 'bg-[#222233] text-[#A5A5C0] border-[#303046]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Add and Layers switch */}
        <div className="flex items-center justify-between pt-1 border-t border-[#252538]">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleAddLayer('text')}
              className="px-2 py-1 rounded bg-[#252538] hover:bg-[#32324C] text-[10.5px] font-semibold text-white flex items-center gap-1"
            >
              <Type className="w-3 h-3 text-[#31A8FF]" />
              <span>+ Tekst</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddLayer('shape')}
              className="px-2 py-1 rounded bg-[#252538] hover:bg-[#32324C] text-[10.5px] font-semibold text-white flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 text-[#CF96FD]" />
              <span>+ Zvezda</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            {layers.map((l, i) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setSelectedLayerId(l.id)}
                className={`w-6 h-6 rounded-md text-[10px] font-bold border ${
                  l.id === selectedLayerId
                    ? 'bg-[#31A8FF] text-white border-white'
                    : 'bg-[#202030] text-[#808098] border-[#35354A]'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
