import React, { useRef } from 'react';
import { BlendMode, KromaClip, Transform } from '../../types/kroma';
import { BgRemovalProgress } from '../../utils/kromaBackgroundRemoval';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Loader2,
  Menu,
  Scissors,
  Shapes,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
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
  onRemoveBackground?: (clipId: string) => void;
  onRestoreBackground?: (clipId: string) => void;
  bgProcessingClipId?: string | null;
  bgProgress?: BgRemovalProgress | null;
  compact?: boolean;
  fullHeight?: boolean;
  onCloseMobile?: () => void;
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
  onRemoveBackground,
  onRestoreBackground,
  bgProcessingClipId,
  bgProgress,
  compact = false,
  fullHeight = false,
  onCloseMobile,
}) => {
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const layers = [...clips]
    .filter((c) => c.kind !== 'audio' && c.kind !== 'video')
    .sort((a, b) => {
      const wa = typeof a.zIndex === 'number' ? a.zIndex : TRACK_WEIGHT[a.trackId] ?? 100;
      const wb = typeof b.zIndex === 'number' ? b.zIndex : TRACK_WEIGHT[b.trackId] ?? 100;
      return wb - wa;
    });

  const selectedLayer = layers.find((l) => l.id === selectedClipId) || null;

  return (
    <div
      className={`${
        fullHeight ? 'h-full' : compact ? 'h-[172px]' : 'h-[208px]'
      } bg-[#232323] border border-[#353535] flex flex-col shrink-0 select-none overflow-hidden`}
    >
      {/* Docked Panel Header */}
      <div className="h-[28px] bg-[#1C1C1C] border-b border-[#353535] px-2 flex items-center justify-between shrink-0">
        <div className="h-full px-2.5 flex items-center gap-1.5 border-b-2 border-[#1473E6] text-[11.5px] font-medium text-[#EBEBEB] bg-[#232323]">
          <span>Layers</span>
          <span className="text-[10px] font-mono text-[#8C8C8C]">{layers.length}</span>
          <Menu className="w-3 h-3 text-[#7E7E7E] ml-1" />
        </div>

        {selectedLayer && (
          <div className="flex items-center gap-1">
            {selectedLayer.kind === 'image' && onRemoveBackground && onRestoreBackground && (
              selectedLayer.backgroundRemoved ? (
                <button
                  type="button"
                  onClick={() => onRestoreBackground(selectedLayer.id)}
                  disabled={bgProcessingClipId === selectedLayer.id}
                  className="flex items-center gap-1 px-2 py-0.5 mr-1 rounded-[2px] bg-[#2E2E2E] hover:bg-[#3A3A3A] border border-[#454545] text-[#EBEBEB] text-[10.5px] font-medium cursor-pointer disabled:opacity-50"
                  title="Restore original background"
                >
                  <Undo2 className="w-3 h-3" />
                  <span>Restore BG</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRemoveBackground(selectedLayer.id)}
                  disabled={bgProcessingClipId === selectedLayer.id}
                  className="flex items-center gap-1 px-2 py-0.5 mr-1 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[10.5px] font-medium cursor-pointer disabled:opacity-70"
                  title="Remove outer background (keeps logo interiors intact)"
                >
                  {bgProcessingClipId === selectedLayer.id ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>{bgProgress ? `${bgProgress.percent}%` : 'Cutting...'}</span>
                    </>
                  ) : (
                    <>
                      <Scissors className="w-3 h-3" />
                      <span>Remove BG</span>
                    </>
                  )}
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => onReorderLayer(selectedLayer.id, 'up')}
              className="p-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-white cursor-pointer"
              title="Move layer up"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onReorderLayer(selectedLayer.id, 'down')}
              className="p-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-white cursor-pointer"
              title="Move layer down"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateClip(selectedLayer.id)}
              className="p-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-white cursor-pointer"
              title="Duplicate layer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteClip(selectedLayer.id)}
              className="p-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-[#F05A5A] cursor-pointer"
              title="Delete layer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 ml-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-white cursor-pointer"
                title="Close layers"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        {!selectedLayer && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="p-1 rounded-[2px] hover:bg-[#323232] text-[#A8A8A8] hover:text-white cursor-pointer"
            title="Close layers"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left: Blend Mode, Opacity & Add Controls */}
        <div className="w-[148px] sm:w-[228px] bg-[#1F1F1F] border-r border-[#353535] p-2.5 sm:p-3 flex flex-col justify-between shrink-0">
          <div className="space-y-2.5">
            {selectedLayer ? (
              <>
                <div className="space-y-1">
                  <label className="text-[10.5px] text-[#9E9E9E] block">Blend Mode</label>
                  <select
                    value={selectedLayer.transform.blendMode || 'source-over'}
                    onChange={(e) =>
                      onUpdateTransform(selectedLayer.id, {
                        blendMode: e.target.value as BlendMode,
                      })
                    }
                    className="w-full bg-[#181818] border border-[#3E3E3E] focus:border-[#1473E6] rounded-[2px] px-2 py-1 text-[11px] text-[#EBEBEB] outline-none cursor-pointer"
                  >
                    {BLEND_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-[#9E9E9E]">Opacity</span>
                    <span className="font-mono text-[#378EF0] tabular-nums">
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
              </>
            ) : (
              <p className="text-[11px] text-[#8A8A8A]">Select a layer to adjust blend mode or opacity.</p>
            )}
          </div>

          <div className="flex items-center gap-1.5 pt-2 border-t border-[#323232]">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-1 py-1 rounded-[2px] bg-[#2E2E2E] hover:bg-[#3A3A3A] border border-[#454545] text-[#EBEBEB] text-[11px] font-medium transition-colors cursor-pointer"
              title="Import image layer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Add Image</span>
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
              className="p-1 rounded-[2px] bg-[#2C2C2C] hover:bg-[#3A3A3A] border border-[#3E3E3E] text-[#CCCCCC] hover:text-white transition-colors cursor-pointer"
              title="Add text layer"
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAddQuickLayer('shape')}
              className="p-1 rounded-[2px] bg-[#2C2C2C] hover:bg-[#3A3A3A] border border-[#3E3E3E] text-[#CCCCCC] hover:text-white transition-colors cursor-pointer"
              title="Add shape layer"
            >
              <Shapes className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Flat Photoshop-Style Layer Stack */}
        <div className="flex-1 overflow-y-auto bg-[#1D1D1D] divide-y divide-[#2B2B2B]">
          {layers.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[11.5px] text-[#8A8A8A]">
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
                  className={`flex items-center gap-2.5 px-3 py-1.5 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#1473E6]/25 text-white border-l-2 border-[#1473E6]'
                      : 'hover:bg-[#292929] text-[#D4D4D4] border-l-2 border-transparent'
                  } ${isHidden ? 'opacity-50' : ''}`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleHidden(layer.id);
                    }}
                    className="p-1 rounded-[2px] text-[#9E9E9E] hover:text-white hover:bg-[#363636] shrink-0 cursor-pointer"
                    title={isHidden ? 'Show layer' : 'Hide layer'}
                  >
                    {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>

                  <div
                    className="w-10 h-6 rounded-[1px] overflow-hidden border border-[#424242] bg-[#141414] flex items-center justify-center shrink-0"
                    style={
                      layer.backgroundRemoved
                        ? {
                            backgroundImage:
                              'linear-gradient(45deg, #2A2A2A 25%, transparent 25%), linear-gradient(-45deg, #2A2A2A 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2A2A2A 75%), linear-gradient(-45deg, transparent 75%, #2A2A2A 75%)',
                            backgroundSize: '8px 8px',
                            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0px',
                          }
                        : undefined
                    }
                  >
                    {layer.kind === 'image' && layer.mediaUrl ? (
                      <img
                        src={layer.mediaUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : layer.kind === 'text' ? (
                      <Type className="w-3.5 h-3.5 text-[#D4A5CC]" />
                    ) : layer.kind === 'shape' ? (
                      <Square className="w-3 h-3 text-[#8FC5C2]" />
                    ) : (
                      <Layers className="w-3.5 h-3.5 text-[#9E9E9E]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[11.5px] font-medium truncate">{layer.name}</p>
                    <p className="text-[9.5px] font-mono text-[#8A8A8A] uppercase">
                      {layer.kind} · {Math.round((layer.transform.opacity ?? 1) * 100)}%
                    </p>
                  </div>

                  <span className="text-[10px] font-mono text-[#8E8E8E] shrink-0 hidden sm:inline">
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
