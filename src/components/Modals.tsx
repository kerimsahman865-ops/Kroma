import React, { useState } from 'react';
import { X } from 'lucide-react';
import { LayerAdjustments, LayerEffects } from '../types/photoshop';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}) => (
  <div
    onMouseDown={onClose}
    className="fixed inset-0 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 z-50"
  >
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className={`w-full ${maxWidth} bg-[#2C2C2C] border border-[#484848] rounded-md shadow-2xl overflow-hidden text-[#E5E5E5]`}
    >
      <div className="h-9 bg-[#363636] border-b border-[#1E1E1E] px-4 flex items-center justify-between">
        <h2 className="text-[12.5px] font-semibold text-white">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-[#A0A0A0] hover:text-white rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4">{children}</div>
    </div>
  </div>
);

export const LayerStyleModal: React.FC<{
  initial: LayerEffects;
  onClose: () => void;
  onApply: (fx: LayerEffects) => void;
}> = ({ initial, onClose, onApply }) => {
  const [fx, setFx] = useState<LayerEffects>(() => JSON.parse(JSON.stringify(initial)));

  return (
    <ModalShell title="Layer Style (fx — Efekti sloja)" onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-4 text-[12px]">
        {/* Drop Shadow */}
        <div className="bg-[#242424] border border-[#3C3C3C] rounded p-3 space-y-2">
          <label className="flex items-center justify-between font-semibold text-white cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={fx.dropShadow.enabled}
                onChange={(e) =>
                  setFx({ ...fx, dropShadow: { ...fx.dropShadow, enabled: e.target.checked } })
                }
              />
              Drop Shadow (Senka)
            </span>
            <input
              type="color"
              value={fx.dropShadow.color}
              onChange={(e) =>
                setFx({ ...fx, dropShadow: { ...fx.dropShadow, color: e.target.value } })
              }
              className="w-6 h-5 bg-transparent border-0 cursor-pointer"
            />
          </label>
          {fx.dropShadow.enabled && (
            <div className="space-y-1.5 pt-1 text-[11px]">
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#A8A8A8] w-20">Blur:</span>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={fx.dropShadow.blur}
                  onChange={(e) =>
                    setFx({ ...fx, dropShadow: { ...fx.dropShadow, blur: Number(e.target.value) } })
                  }
                  className="ps-slider flex-1"
                />
                <span className="font-mono tabular-nums w-8 text-right">{fx.dropShadow.blur}px</span>
              </label>
              <label className="flex items-center justify-between gap-2">
                <span className="text-[#A8A8A8] w-20">Opacity:</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={fx.dropShadow.opacity}
                  onChange={(e) =>
                    setFx({
                      ...fx,
                      dropShadow: { ...fx.dropShadow, opacity: Number(e.target.value) },
                    })
                  }
                  className="ps-slider flex-1"
                />
                <span className="font-mono tabular-nums w-8 text-right">
                  {fx.dropShadow.opacity}%
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Stroke */}
        <div className="bg-[#242424] border border-[#3C3C3C] rounded p-3 space-y-2">
          <label className="flex items-center justify-between font-semibold text-white cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={fx.stroke.enabled}
                onChange={(e) =>
                  setFx({ ...fx, stroke: { ...fx.stroke, enabled: e.target.checked } })
                }
              />
              Stroke (Kontura / Okvir)
            </span>
            <input
              type="color"
              value={fx.stroke.color}
              onChange={(e) =>
                setFx({ ...fx, stroke: { ...fx.stroke, color: e.target.value } })
              }
              className="w-6 h-5 bg-transparent border-0 cursor-pointer"
            />
          </label>
          {fx.stroke.enabled && (
            <label className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#A8A8A8] w-20">Size:</span>
              <input
                type="range"
                min={1}
                max={24}
                value={fx.stroke.width}
                onChange={(e) =>
                  setFx({ ...fx, stroke: { ...fx.stroke, width: Number(e.target.value) } })
                }
                className="ps-slider flex-1"
              />
              <span className="font-mono tabular-nums w-8 text-right">{fx.stroke.width}px</span>
            </label>
          )}
        </div>

        {/* Outer Glow */}
        <div className="bg-[#242424] border border-[#3C3C3C] rounded p-3 space-y-2">
          <label className="flex items-center justify-between font-semibold text-white cursor-pointer">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={fx.outerGlow.enabled}
                onChange={(e) =>
                  setFx({ ...fx, outerGlow: { ...fx.outerGlow, enabled: e.target.checked } })
                }
              />
              Outer Glow (Spoljašnji sjaj)
            </span>
            <input
              type="color"
              value={fx.outerGlow.color}
              onChange={(e) =>
                setFx({ ...fx, outerGlow: { ...fx.outerGlow, color: e.target.value } })
              }
              className="w-6 h-5 bg-transparent border-0 cursor-pointer"
            />
          </label>
          {fx.outerGlow.enabled && (
            <label className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-[#A8A8A8] w-20">Spread:</span>
              <input
                type="range"
                min={4}
                max={60}
                value={fx.outerGlow.blur}
                onChange={(e) =>
                  setFx({ ...fx, outerGlow: { ...fx.outerGlow, blur: Number(e.target.value) } })
                }
                className="ps-slider flex-1"
              />
              <span className="font-mono tabular-nums w-8 text-right">{fx.outerGlow.blur}px</span>
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onApply(fx)}
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const NewDocumentModal: React.FC<{
  onClose: () => void;
  onCreate: (name: string, width: number, height: number, bg: 'white' | 'black' | 'transparent') => void;
}> = ({ onClose, onCreate }) => {
  const [name, setName] = useState('Untitled-1.psd');
  const [width, setWidth] = useState(1200);
  const [height, setHeight] = useState(800);
  const [bg, setBg] = useState<'white' | 'black' | 'transparent'>('white');

  const presets = [
    { label: 'Instagram Square (1080 × 1080)', w: 1080, h: 1080 },
    { label: 'HD Widescreen (1280 × 720)', w: 1280, h: 720 },
    { label: 'Portrait Poster (900 × 1200)', w: 900, h: 1200 },
    { label: 'Banner 16:9 (1600 × 900)', w: 1600, h: 900 },
  ];

  return (
    <ModalShell title="New Document (Ctrl+N)" onClose={onClose}>
      <div className="space-y-4 text-[12px]">
        <div>
          <label className="block text-[#A3A3A3] mb-1">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 text-white outline-none focus:border-[#31A8FF]"
          />
        </div>

        <div>
          <span className="block text-[#A3A3A3] mb-1.5">Preset Details</span>
          <div className="grid grid-cols-2 gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setWidth(p.w);
                  setHeight(p.h);
                }}
                className="px-2.5 py-1.5 text-left rounded bg-[#222222] hover:bg-[#383838] border border-[#3E3E3E] text-[11px]"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[#A3A3A3] mb-1">Width (px)</label>
            <input
              type="number"
              min={64}
              max={4000}
              value={width}
              onChange={(e) => setWidth(Math.max(64, Number(e.target.value) || 800))}
              className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-[#A3A3A3] mb-1">Height (px)</label>
            <input
              type="number"
              min={64}
              max={4000}
              value={height}
              onChange={(e) => setHeight(Math.max(64, Number(e.target.value) || 600))}
              className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 font-mono text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[#A3A3A3] mb-1">Background Contents</label>
          <select
            value={bg}
            onChange={(e) => setBg(e.target.value as 'white' | 'black' | 'transparent')}
            className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 text-white"
          >
            <option value="white">White</option>
            <option value="black">Black</option>
            <option value="transparent">Transparent</option>
          </select>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onCreate(name || 'Untitled.psd', width, height, bg)}
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
          >
            Create
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const ExportModal: React.FC<{
  docName: string;
  onClose: () => void;
  onExport: (format: 'png' | 'jpeg' | 'webp' | 'psd-json', quality: number, fileName: string) => void;
}> = ({ docName, onClose, onExport }) => {
  const baseName = docName.replace(/\.[^/.]+$/, '');
  const [fileName, setFileName] = useState(baseName);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp' | 'psd-json'>('png');
  const [quality, setQuality] = useState(92);

  return (
    <ModalShell title="Export As / Save As" onClose={onClose}>
      <div className="space-y-4 text-[12px]">
        <div>
          <label className="block text-[#A3A3A3] mb-1">File Name</label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 text-white"
          />
        </div>

        <div>
          <label className="block text-[#A3A3A3] mb-1">Format</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg' | 'webp' | 'psd-json')}
            className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 text-white"
          >
            <option value="png">PNG (Transparency supported)</option>
            <option value="jpeg">JPG / JPEG</option>
            <option value="webp">WEBP</option>
            <option value="psd-json">PSD Layered Project (.psd.json)</option>
          </select>
        </div>

        {(format === 'jpeg' || format === 'webp') && (
          <label className="flex items-center justify-between gap-3">
            <span className="text-[#A3A3A3]">Quality:</span>
            <input
              type="range"
              min={20}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="ps-slider flex-1"
            />
            <span className="font-mono tabular-nums w-10 text-right">{quality}%</span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onExport(format, quality / 100, fileName || 'image')}
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
          >
            Export
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const CameraRawModal: React.FC<{
  mode: 'camera-raw' | 'neural';
  initial: LayerAdjustments;
  onClose: () => void;
  onApply: (adj: LayerAdjustments, label: string) => void;
  onRequestAiSuggestion: (stylePrompt: string) => Promise<Partial<LayerAdjustments> & { summary?: string } | null>;
}> = ({ mode, initial, onClose, onApply, onRequestAiSuggestion }) => {
  const [adj, setAdj] = useState<LayerAdjustments>({ ...initial });
  const [stylePrompt, setStylePrompt] = useState('Studijski Portret i čiste boje');
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const neuralPresets: { name: string; patch: Partial<LayerAdjustments> }[] = [
    { name: 'Golden Hour', patch: { temperature: 32, contrast: 14, saturation: 18, brightness: 6, vignette: 24 } },
    { name: 'Cinematic', patch: { contrast: 28, saturation: -14, temperature: -16, exposure: -4, vignette: 35 } },
    { name: 'Vintage 35mm', patch: { contrast: -8, saturation: -22, temperature: 18, brightness: 8, vignette: 28 } },
    { name: 'Studio Clarity', patch: { contrast: 20, exposure: 10, saturation: 12, vignette: 10 } },
    { name: 'B&W Dramatic', patch: { saturation: -100, contrast: 38, exposure: 4, vignette: 42 } },
  ];

  const handleAiAnalyze = async () => {
    setLoading(true);
    setAiNote(null);
    const res = await onRequestAiSuggestion(stylePrompt);
    setLoading(false);
    if (res) {
      setAdj((prev) => ({
        ...prev,
        brightness: res.brightness ?? prev.brightness,
        contrast: res.contrast ?? prev.contrast,
        saturation: res.saturation ?? prev.saturation,
        temperature: res.temperature ?? prev.temperature,
        vignette: res.vignette ?? prev.vignette,
      }));
      if (res.summary) setAiNote(res.summary);
    }
  };

  return (
    <ModalShell
      title={mode === 'neural' ? 'Neural Filters' : 'Camera Raw Filter'}
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <div className="space-y-4 text-[12px]">
        {mode === 'neural' && (
          <div className="space-y-2.5 pb-3 border-b border-[#3E3E3E]">
            <div className="flex flex-wrap gap-1.5">
              {neuralPresets.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setAdj({ ...initial, ...p.patch })}
                  className="px-2.5 py-1 rounded bg-[#222222] hover:bg-[#383838] border border-[#444444] text-[11px] text-white"
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={stylePrompt}
                onChange={(e) => setStylePrompt(e.target.value)}
                placeholder="Opišite željeni stil..."
                className="flex-1 bg-[#1E1E1E] border border-[#454545] rounded px-2.5 py-1.5 text-white"
              />
              <button
                type="button"
                disabled={loading}
                onClick={handleAiAnalyze}
                className="px-3 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold whitespace-nowrap disabled:opacity-50"
              >
                {loading ? 'Analyzing...' : 'AI Auto Style'}
              </button>
            </div>
            {aiNote && <p className="text-[11px] text-[#9FD3FF]">{aiNote}</p>}
          </div>
        )}

        <div className="space-y-2.5">
          {(
            [
              ['exposure', 'Exposure', -60, 60],
              ['brightness', 'Brightness', -80, 80],
              ['contrast', 'Contrast', -80, 80],
              ['saturation', 'Vibrance / Saturation', -100, 100],
              ['temperature', 'Temperature', -80, 80],
              ['hue', 'Hue', -180, 180],
              ['vignette', 'Post Crop Vignette', 0, 100],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key} className="flex items-center justify-between gap-3">
              <span className="w-40 text-[#BFBFBF] shrink-0">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                value={adj[key]}
                onChange={(e) => setAdj({ ...adj, [key]: Number(e.target.value) })}
                className="ps-slider flex-1"
              />
              <span className="font-mono tabular-nums w-10 text-right text-white">
                {adj[key]}
              </span>
            </label>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() =>
              onApply(adj, mode === 'neural' ? 'Neural Filter' : 'Camera Raw Filter')
            }
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const ResizeModal: React.FC<{
  width: number;
  height: number;
  onClose: () => void;
  onResize: (w: number, h: number) => void;
}> = ({ width, height, onClose, onResize }) => {
  const [w, setW] = useState(width);
  const [h, setH] = useState(height);
  const [lockRatio, setLockRatio] = useState(true);
  const ratio = width / Math.max(1, height);

  return (
    <ModalShell title="Image Size" onClose={onClose} maxWidth="max-w-sm">
      <div className="space-y-4 text-[12px]">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[#A3A3A3] mb-1">Width (px)</label>
            <input
              type="number"
              min={32}
              max={4000}
              value={w}
              onChange={(e) => {
                const nv = Math.max(32, Number(e.target.value) || 32);
                setW(nv);
                if (lockRatio) setH(Math.max(32, Math.round(nv / ratio)));
              }}
              className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 font-mono text-white"
            />
          </div>
          <div>
            <label className="block text-[#A3A3A3] mb-1">Height (px)</label>
            <input
              type="number"
              min={32}
              max={4000}
              value={h}
              onChange={(e) => {
                const nv = Math.max(32, Number(e.target.value) || 32);
                setH(nv);
                if (lockRatio) setW(Math.max(32, Math.round(nv * ratio)));
              }}
              className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-1.5 font-mono text-white"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-[#C8C8C8] cursor-pointer">
          <input
            type="checkbox"
            checked={lockRatio}
            onChange={(e) => setLockRatio(e.target.checked)}
          />
          <span>Constrain Proportions</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onResize(w, h)}
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
          >
            OK
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const GenerativeModal: React.FC<{
  mode: 'fill' | 'expand';
  hasSelection: boolean;
  onClose: () => void;
  onExecute: (mode: 'fill' | 'expand', prompt: string, expandPadding: number) => Promise<void>;
}> = ({ mode, hasSelection, onClose, onExecute }) => {
  const [prompt, setPrompt] = useState(
    mode === 'expand'
      ? 'Prirodno proširenje pozadine i ambijentalnog svetla'
      : 'Toplo studijsko svetlo sa mekim prelazom'
  );
  const [expandPadding, setExpandPadding] = useState(140);
  const [busy, setBusy] = useState(false);

  const handleRun = async () => {
    setBusy(true);
    await onExecute(mode, prompt, expandPadding);
    setBusy(false);
    onClose();
  };

  return (
    <ModalShell
      title={mode === 'fill' ? 'Generative Fill' : 'Generative Expand'}
      onClose={onClose}
    >
      <div className="space-y-4 text-[12px]">
        {mode === 'fill' && !hasSelection && (
          <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/40 rounded px-3 py-2">
            No active selection — fill will blend into the central area of the active layer.
          </p>
        )}
        <div>
          <label className="block text-[#A3A3A3] mb-1">Prompt</label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what to generate..."
            className="w-full bg-[#1E1E1E] border border-[#454545] rounded px-3 py-2 text-white outline-none focus:border-[#31A8FF]"
          />
        </div>

        {mode === 'expand' && (
          <label className="flex items-center justify-between gap-3">
            <span className="text-[#A3A3A3]">Expand borders:</span>
            <input
              type="range"
              min={40}
              max={320}
              step={20}
              value={expandPadding}
              onChange={(e) => setExpandPadding(Number(e.target.value))}
              className="ps-slider flex-1"
            />
            <span className="font-mono tabular-nums w-14 text-right">{expandPadding} px</span>
          </label>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#3B3B3B] hover:bg-[#484848] text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRun}
            className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold disabled:opacity-50"
          >
            {busy ? 'Generating...' : 'Generate'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const HelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="Adobe Photoshop Studio — Prečice i vodič" onClose={onClose} maxWidth="max-w-2xl">
    <div className="space-y-4 text-[12px] text-[#D4D4D4] max-h-[70vh] overflow-y-auto pr-1">
      <div className="grid grid-cols-2 gap-3 bg-[#222222] border border-[#3E3E3E] rounded p-3">
        <div>
          <h4 className="text-white font-semibold mb-1.5">Alati (Desni klik za podmenije)</h4>
          <ul className="space-y-1 text-[11px] font-mono">
            <li>V — Move Tool</li>
            <li>M — Rectangular / Elliptical Marquee</li>
            <li>L — Lasso / Polygonal Lasso</li>
            <li>W — Quick Selection / Magic Wand</li>
            <li>C — Crop Tool · I — Eyedropper</li>
            <li>J / K — Spot Healing / Remove Tool</li>
            <li>B — Brush / Pencil · S — Clone Stamp</li>
            <li>E — Eraser · G — Gradient / Paint Bucket</li>
            <li>R — Blur · O — Dodge / Burn / Sponge</li>
            <li>P — Pen · T — Type · U — Shapes</li>
          </ul>
        </div>
        <div>
          <h4 className="text-white font-semibold mb-1.5">Komande i prečice</h4>
          <ul className="space-y-1 text-[11px] font-mono">
            <li>Ctrl+Z / Ctrl+Y — Undo / Redo</li>
            <li>Ctrl+T — Free Transform (skaliranje i rotacija)</li>
            <li>Ctrl+R — Prikaži / sakrij lenjire (Rulers)</li>
            <li>Ctrl+N / Ctrl+O — Novi dokument / Otvori</li>
            <li>Ctrl+S — Sačuvaj projekat (.psd.json)</li>
            <li>Ctrl+A / Ctrl+D — Select All / Deselect</li>
            <li>X / D — Swap Colors / Default B&amp;W</li>
            <li>Alt+Klik (S) — Izvor kloniranja</li>
            <li>fx — Layer Style (Senka, Kontura, Sjaj)</li>
          </ul>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
        >
          OK
        </button>
      </div>
    </div>
  </ModalShell>
);
