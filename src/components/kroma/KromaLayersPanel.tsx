import React, { useRef } from 'react';
import { BlendMode, KromaClip, Transform } from '../../types/kroma';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Shapes,
  Square,
  Trash2,
  Type,
} from 'lucide-react';

interface KromaLayersPanelProps {
  clips: KromaClip[];
  selectedClipId: string | null;
  onSelectClip: (clipId: string) => void;
  onToggleHidden: (clipId: string) => void;
  onReorderLayer: (clipId: string, direction: 'up' | 'down') => void;
  onDuplicateClip: (clipId: string) => void;
  onDeleteClip: (clipId: string) => void;
  onUpdateTransform: (clipId: string, patch: Partial<Transform>) => void;
  onAddImageFile: (files: FileList | null) => void;
  onAddQuickLayer: (kind: 'text' | 'shape') => void;
}

const BLEND_OPTIONS: { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'darken', label: 'Darken' },
  { value: 'difference', label: 'Difference' },
];

const TRACK_WEIGHT: Record<string, number> = {
  v1: 100,
  v2: 200,
  text: 300,
  audio: 0,
};

export const KromaLayersPanel: React.FC<KromaLayersPanelProps> = ({
  clips,
  selectedClipId,
  onSelectClip,
  onToggleHidden,
  onReorderLayer,
  onDuplicateClip,
  onDeleteClip,
  onUpdateTransform,
  onAddImageFile,
  onAddQuickLayer,
}) => {
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  // Top-most layer rendered first (Photoshop convention)
  const layers = [...clips]
    .filter((c) => c.kind !== 'audio' && c.kind !== 'video')
    .sort((a, b) => {
      const wa = typeof a.zIndex === 'number' ? a.zIndex : TRACK_WEIGHT[a.trackId] ?? 100;
      const wb = typeof b.zIndex === 'number' ? b.zIndex : TRACK_WEIGHT[b.trackId] ?? 100;
      return wb - wa;
    });

  const selectedLayer = layers.find((l) => l.id === selectedClipId) || null;

  return (
    <div className="h-48 bg-[#0B0B0D] border-t border-white/[0.07] flex shrink-0 select-none overflow-hidden">
      {/* Left: Photoshop-style Layer Controls & Blend/Opacity */}
      <div className="w-60 bg-[#0F0F12] border-r border-white/[0.06] p-3 flex flex-col justify-between shrink-0">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Layers</span>
            <span className="ml-auto text-[10px] font-mono text-zinc-500">{layers.length}</span>
          </div>

          {selectedLayer ? (
            <div className="space-y-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-medium text-zinc-500 block">Blend Mode</label>
                <select
                  value={selectedLayer.transform.blendMode || 'source-over'}
                  onChange={(e) =>
                    onUpdateTransform(selectedLayer.id, {
                      blendMode: e.target.value as BlendMode,
                    })
                  }
                  className="w-full bg-[#16161A] border border-white/[0.08] rounded-md px-2 py-1 text-[11px] text-zinc-200 outline-none cursor-pointer"
                >
                  {BLEND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#16161A]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-zinc-500">Opacity</span>
                  <span className="font-mono text-zinc-300 tabular-nums">
                    {Math.round((selectedLayer.transform.opacity ?? 1) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={selectedLayer.transform.opacity ?? 1}
                  onChange={(e) =>
                    onUpdateTransform(selectedLayer.id, { opacity: Number(e.target.value) })
                  }
                  className="kroma-slider w-full"
                />
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-zinc-500">Select a layer to adjust blend or opacity.</p>
          )}
        </div>

        {/* Add Layer Actions */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-zinc-100 text-[10.5px] font-medium transition-colors cursor-pointer"
            title="Import image layer"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            <span>Image</span>
          </button>
          <input
            ref={imageInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              onAddImageFile(e.target.files);
              e.target.value = '';
            }}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => onAddQuickLayer('text')}
            className="p-1.5 rounded-md bg-[#16161A] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 hover:text-white transition-colors cursor-pointer"
            title="Add text layer"
          >
            <Type className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onAddQuickLayer('shape')}
            className="p-1.5 rounded-md bg-[#16161A] hover:bg-white/[0.1] border border-white/[0.07] text-zinc-300 hover:text-white transition-colors cursor-pointer"
            title="Add shape layer"
          >
            <Shapes className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Right: Layer Stack List */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="h-8 px-3 bg-[#111113] border-b border-white/[0.06] flex items-center justify-between text-[10.5px] text-zinc-400 shrink-0">
          <span>Top to Bottom · Click to select & drag on canvas</span>
          {selectedLayer && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onReorderLayer(selectedLayer.id, 'up')}
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
                title="Move layer up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onReorderLayer(selectedLayer.id, 'down')}
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
                title="Move layer down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicateClip(selectedLayer.id)}
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-300 hover:text-white cursor-pointer"
                title="Duplicate layer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteClip(selectedLayer.id)}
                className="p-1 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-red-400 cursor-pointer"
                title="Delete layer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {layers.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-zinc-500">
              No image layers yet. Import a photo to start editing.
            </div>
          ) : (
            layers.map((layer) => {
              const isSelected = layer.id === selectedClipId;
              const isHidden = Boolean(layer.hidden);
              return (
                <div
                  key={layer.id}
                  onClick={() => onSelectClip(layer.id)}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-amber-500/12 border-amber-400/40 text-white'
                      : 'bg-[#121215] border-white/[0.05] hover:border-white/15 text-zinc-300'
                  } ${isHidden ? 'opacity-50' : ''}`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleHidden(layer.id);
                    }}
                    className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/[0.08] shrink-0 cursor-pointer"
                    title={isHidden ? 'Show layer' : 'Hide layer'}
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>

                  <div className="w-9 h-6 rounded overflow-hidden border border-white/[0.1] bg-[#0A0A0C] flex items-center justify-center shrink-0">
                    {layer.kind === 'image' && layer.mediaUrl ? (
                      <img
                        src={layer.mediaUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : layer.kind === 'text' ? (
                      <Type className="w-3.5 h-3.5 text-indigo-300" />
                    ) : layer.kind === 'shape' ? (
                      <Square className="w-3 h-3 text-teal-300" />
                    ) : (
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[11.5px] font-medium truncate">{layer.name}</p>
                    <p className="text-[9.5px] font-mono text-zinc-500 uppercase">
                      {layer.kind} · {Math.round((layer.transform.opacity ?? 1) * 100)}%
                    </p>
                  </div>

                  <span className="text-[9.5px] font-mono text-zinc-500 shrink-0 hidden sm:inline">
                    {layer.transform.blendMode && layer.transform.blendMode !== 'source-over'
                      ? layer.transform.blendMode
                      : 'normal'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
