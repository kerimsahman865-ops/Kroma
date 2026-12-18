import React from 'react';
import { Check, X } from 'lucide-react';
import { BrushPresetId, Layer, SelectionRegion, ToolId, ToolOptionsState } from '../types/photoshop';
import { ALL_SUBTOOLS } from './ToolDock';

interface OptionsBarProps {
  activeTool: ToolId;
  options: ToolOptionsState;
  onChangeOptions: (patch: Partial<ToolOptionsState>) => void;
  hasCropDraft: boolean;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  selection: SelectionRegion | null;
  onDeselect: () => void;
  onSelectSubject: () => void;
  onRemoveBackground: () => void;
  onOpenGenerativeFill: () => void;
  onStrokePenPath: () => void;
  onClearPenPath: () => void;
  hasActivePath: boolean;
  liquifyActive: boolean;
  onExitLiquify: () => void;
  freeTransformActive: boolean;
  activeLayer?: Layer;
  onUpdateTransform: (patch: Partial<Pick<Layer, 'x' | 'y' | 'width' | 'height' | 'rotation'>>) => void;
  onCommitTransform: () => void;
  onCancelTransform: () => void;
  cloneSource: { x: number; y: number } | null;
}

export const OptionsBar: React.FC<OptionsBarProps> = ({
  activeTool,
  options,
  onChangeOptions,
  hasCropDraft,
  onApplyCrop,
  onCancelCrop,
  selection,
  onDeselect,
  onSelectSubject,
  onRemoveBackground,
  onOpenGenerativeFill,
  onStrokePenPath,
  onClearPenPath,
  hasActivePath,
  liquifyActive,
  onExitLiquify,
  freeTransformActive,
  activeLayer,
  onUpdateTransform,
  onCommitTransform,
  onCancelTransform,
  cloneSource,
}) => {
  const toolInfo = ALL_SUBTOOLS.find((t) => t.id === activeTool);
  const Icon = toolInfo?.icon;

  const showBrushControls =
    liquifyActive ||
    [
      'brush',
      'pencil',
      'eraser',
      'healing',
      'clone',
      'blur',
      'dodge',
      'burn',
      'sponge',
      'remove-ai',
    ].includes(activeTool);

  return (
    <div className="h-[34px] bg-[#383838] border-b border-[#202020] px-3 flex items-center justify-between gap-4 text-[11px] text-[#D8D8D8] select-none shrink-0 overflow-x-auto">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="flex items-center gap-1.5 shrink-0 pr-3 border-r border-[#4B4B4B]">
          {Icon && <Icon className="w-3.5 h-3.5 text-[#31A8FF]" />}
          <span className="font-semibold text-white whitespace-nowrap">
            {freeTransformActive
              ? 'Free Transform (Ctrl+T)'
              : liquifyActive
              ? 'Liquify'
              : toolInfo?.name}
          </span>
        </div>

        {freeTransformActive && activeLayer && (
          <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
            <label className="flex items-center gap-1">
              <span className="text-[#A8A8A8]">X:</span>
              <input
                type="number"
                value={activeLayer.x}
                onChange={(e) => onUpdateTransform({ x: Number(e.target.value) || 0 })}
                className="w-14 bg-[#262626] border border-[#4C4C4C] rounded px-1.5 py-0.5 text-white"
              />
            </label>
            <label className="flex items-center gap-1">
              <span className="text-[#A8A8A8]">Y:</span>
              <input
                type="number"
                value={activeLayer.y}
                onChange={(e) => onUpdateTransform({ y: Number(e.target.value) || 0 })}
                className="w-14 bg-[#262626] border border-[#4C4C4C] rounded px-1.5 py-0.5 text-white"
              />
            </label>
            <label className="flex items-center gap-1">
              <span className="text-[#A8A8A8]">W:</span>
              <input
                type="number"
                min={8}
                value={activeLayer.width}
                onChange={(e) =>
                  onUpdateTransform({ width: Math.max(8, Number(e.target.value) || 8) })
                }
                className="w-14 bg-[#262626] border border-[#4C4C4C] rounded px-1.5 py-0.5 text-white"
              />
            </label>
            <label className="flex items-center gap-1">
              <span className="text-[#A8A8A8]">H:</span>
              <input
                type="number"
                min={8}
                value={activeLayer.height}
                onChange={(e) =>
                  onUpdateTransform({ height: Math.max(8, Number(e.target.value) || 8) })
                }
                className="w-14 bg-[#262626] border border-[#4C4C4C] rounded px-1.5 py-0.5 text-white"
              />
            </label>
            <label className="flex items-center gap-1">
              <span className="text-[#A8A8A8]">∠:</span>
              <input
                type="number"
                min={-180}
                max={180}
                value={activeLayer.rotation}
                onChange={(e) => onUpdateTransform({ rotation: Number(e.target.value) || 0 })}
                className="w-12 bg-[#262626] border border-[#4C4C4C] rounded px-1.5 py-0.5 text-white"
              />
              <span className="text-[#A8A8A8]">°</span>
            </label>
            <button
              type="button"
              onClick={onCancelTransform}
              title="Cancel Transform (Esc)"
              className="p-1 rounded bg-[#262626] hover:bg-[#484848] text-[#D4D4D4]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCommitTransform}
              title="Commit Transform (Enter)"
              className="p-1 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!freeTransformActive && liquifyActive && (
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[#9FD3FF]">Prevucite po fotografiji za oblikovanje</span>
            <button
              type="button"
              onClick={onExitLiquify}
              className="px-2 py-0.5 bg-[#1473E6] hover:bg-[#0D66D0] text-white rounded font-medium"
            >
              Završi Liquify
            </button>
          </div>
        )}

        {!freeTransformActive && showBrushControls && (
          <div className="flex items-center gap-3.5 shrink-0">
            <label className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-[#B0B0B0]">Size:</span>
              <input
                type="range"
                min={2}
                max={160}
                value={options.brushSize}
                onChange={(e) => onChangeOptions({ brushSize: Number(e.target.value) })}
                className="ps-slider w-20"
              />
              <span className="font-mono tabular-nums w-9 text-right">{options.brushSize}px</span>
            </label>

            {activeTool === 'brush' && (
              <>
                <label className="flex items-center gap-2 whitespace-nowrap">
                  <span className="text-[#B0B0B0]">Hardness:</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={options.brushHardness}
                    onChange={(e) => onChangeOptions({ brushHardness: Number(e.target.value) })}
                    className="ps-slider w-16"
                  />
                  <span className="font-mono tabular-nums w-8 text-right">
                    {options.brushHardness}%
                  </span>
                </label>
                <select
                  value={options.brushPreset}
                  onChange={(e) =>
                    onChangeOptions({ brushPreset: e.target.value as BrushPresetId })
                  }
                  className="bg-[#262626] border border-[#4D4D4D] rounded px-2 py-0.5 text-white"
                >
                  <option value="soft-round">Soft Round</option>
                  <option value="hard-round">Hard Round</option>
                  <option value="airbrush">Airbrush Soft</option>
                  <option value="ink">Ink Pen</option>
                  <option value="chalk">Dry Chalk</option>
                </select>
              </>
            )}

            {['brush', 'pencil', 'eraser', 'clone'].includes(activeTool) && (
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-[#B0B0B0]">Opacity:</span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={options.brushOpacity}
                  onChange={(e) => onChangeOptions({ brushOpacity: Number(e.target.value) })}
                  className="ps-slider w-16"
                />
                <span className="font-mono tabular-nums w-8 text-right">
                  {options.brushOpacity}%
                </span>
              </label>
            )}

            {activeTool === 'clone' && (
              <span className="text-[#9FD3FF] whitespace-nowrap font-mono tabular-nums">
                {cloneSource
                  ? `Source: ${Math.round(cloneSource.x)}, ${Math.round(cloneSource.y)}`
                  : 'Alt + Click to define clone source'}
              </span>
            )}

            {['dodge', 'burn', 'sponge'].includes(activeTool) && (
              <label className="flex items-center gap-2 whitespace-nowrap">
                <span className="text-[#B0B0B0]">Exposure:</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={options.dodgeBurnStrength}
                  onChange={(e) => onChangeOptions({ dodgeBurnStrength: Number(e.target.value) })}
                  className="ps-slider w-20"
                />
                <span className="font-mono tabular-nums w-8">{options.dodgeBurnStrength}%</span>
              </label>
            )}
          </div>
        )}

        {!freeTransformActive &&
          ['quick-select', 'magic-wand', 'paint-bucket'].includes(activeTool) && (
            <label className="flex items-center gap-2 whitespace-nowrap">
              <span className="text-[#B0B0B0]">Tolerance:</span>
              <input
                type="range"
                min={5}
                max={90}
                value={options.selectionTolerance}
                onChange={(e) => onChangeOptions({ selectionTolerance: Number(e.target.value) })}
                className="ps-slider w-20"
              />
              <span className="font-mono tabular-nums">{options.selectionTolerance}</span>
            </label>
          )}

        {!freeTransformActive && activeTool === 'gradient' && (
          <div className="flex items-center gap-1.5">
            <span className="text-[#B0B0B0]">Style:</span>
            {(['linear', 'radial'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onChangeOptions({ gradientType: g })}
                className={`px-2 py-0.5 rounded capitalize ${
                  options.gradientType === g
                    ? 'bg-[#1473E6] text-white font-medium'
                    : 'bg-[#262626] text-[#CCCCCC]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        )}

        {!freeTransformActive && activeTool === 'type' && (
          <div className="flex items-center gap-2.5 shrink-0">
            <select
              value={options.fontFamily}
              onChange={(e) => onChangeOptions({ fontFamily: e.target.value })}
              className="bg-[#262626] border border-[#4D4D4D] rounded px-2 py-0.5 text-white"
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
              <option value="Georgia">Georgia</option>
              <option value="JetBrains Mono">JetBrains Mono</option>
              <option value="Impact">Impact</option>
            </select>
            <label className="flex items-center gap-1">
              <span className="text-[#B0B0B0]">Size:</span>
              <input
                type="number"
                min={10}
                max={240}
                value={options.fontSize}
                onChange={(e) => onChangeOptions({ fontSize: Number(e.target.value) || 36 })}
                className="w-14 bg-[#262626] border border-[#4D4D4D] rounded px-1.5 py-0.5 font-mono text-white"
              />
              <span className="text-[#A8A8A8]">pt</span>
            </label>
            <select
              value={options.fontWeight}
              onChange={(e) =>
                onChangeOptions({ fontWeight: e.target.value as '400' | '600' | '700' })
              }
              className="bg-[#262626] border border-[#4D4D4D] rounded px-2 py-0.5 text-white"
            >
              <option value="400">Regular</option>
              <option value="600">SemiBold</option>
              <option value="700">Bold</option>
            </select>
          </div>
        )}

        {!freeTransformActive && activeTool.startsWith('shape-') && (
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-1.5">
              <span className="text-[#B0B0B0]">Fill:</span>
              <input
                type="color"
                value={options.shapeFill}
                onChange={(e) => onChangeOptions({ shapeFill: e.target.value })}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[#B0B0B0]">Stroke:</span>
              <input
                type="color"
                value={options.shapeStroke}
                onChange={(e) => onChangeOptions({ shapeStroke: e.target.value })}
                className="w-5 h-5 bg-transparent border-0 cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={30}
                value={options.shapeStrokeWidth}
                onChange={(e) => onChangeOptions({ shapeStrokeWidth: Number(e.target.value) || 0 })}
                className="w-12 bg-[#262626] border border-[#4D4D4D] rounded px-1.5 py-0.5 font-mono text-white"
              />
              <span className="text-[#B0B0B0]">px</span>
            </label>
          </div>
        )}

        {!freeTransformActive && activeTool === 'crop' && (
          <div className="flex items-center gap-2">
            <span className="text-[#B0B0B0]">Drag crop frame on canvas</span>
            {hasCropDraft && (
              <>
                <button
                  type="button"
                  onClick={onApplyCrop}
                  className="p-1 bg-[#1473E6] hover:bg-[#0D66D0] text-white rounded"
                  title="Commit Crop (Enter)"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onCancelCrop}
                  className="p-1 bg-[#262626] hover:bg-[#484848] text-white rounded"
                  title="Cancel Crop"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        )}

        {!freeTransformActive && activeTool === 'pen' && hasActivePath && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onStrokePenPath}
              className="px-2 py-0.5 bg-[#1473E6] text-white rounded font-medium"
            >
              Stroke Path
            </button>
            <button
              type="button"
              onClick={onClearPenPath}
              className="px-2 py-0.5 bg-[#262626] text-white rounded"
            >
              Clear Path
            </button>
          </div>
        )}
      </div>

      {/* Right side quick selection / subject actions */}
      <div className="flex items-center gap-2 shrink-0">
        {selection && (
          <>
            <button
              type="button"
              onClick={onOpenGenerativeFill}
              className="px-2.5 py-0.5 bg-[#1473E6] hover:bg-[#0D66D0] text-white rounded font-semibold whitespace-nowrap"
            >
              Generative Fill
            </button>
            <button
              type="button"
              onClick={onDeselect}
              className="px-2 py-0.5 bg-[#262626] hover:bg-[#484848] text-white rounded whitespace-nowrap"
            >
              Deselect
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onSelectSubject}
          className="px-2.5 py-0.5 bg-[#2B2B2B] hover:bg-[#444444] border border-[#4F4F4F] text-[#E5E5E5] rounded whitespace-nowrap"
        >
          Select Subject
        </button>
        <button
          type="button"
          onClick={onRemoveBackground}
          className="px-2.5 py-0.5 bg-[#2B2B2B] hover:bg-[#444444] border border-[#4F4F4F] text-[#E5E5E5] rounded whitespace-nowrap"
        >
          Remove Background
        </button>
      </div>
    </div>
  );
};
