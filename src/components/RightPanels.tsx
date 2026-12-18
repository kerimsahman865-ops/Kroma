import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brush,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Layers as LayersIcon,
  Lock,
  Palette,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  SquareDot,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import {
  BlendMode,
  ChannelFilter,
  DEFAULT_ADJUSTMENTS,
  Layer,
  LayerAdjustments,
  PanelId,
  PsDocument,
  ToolOptionsState,
} from '../types/photoshop';
import { computeRgbHistogram, hexToRgb } from '../utils/canvasEngine';
import { HsbSpectrum } from './PhotoshopColorPicker';

const SWATCH_PALETTE = [
  '#EF4444', '#F97316', '#FACC15', '#22C55E', '#31A8FF', '#1473E6',
  '#8B5CF6', '#EC4899', '#FFFFFF', '#A3A3A3', '#404040', '#000000',
  '#DC2626', '#EA580C', '#CA8A04', '#16A34A', '#0284C7', '#7C3AED',
];

interface RightPanelsProps {
  doc: PsDocument;
  visiblePanels: Record<PanelId, boolean>;
  foregroundColor: string;
  onPickForeground: (hex: string) => void;
  options: ToolOptionsState;
  onChangeOptions: (patch: Partial<ToolOptionsState>) => void;
  onUpdateDoc: (docId: string, updater: (doc: PsDocument) => PsDocument) => void;
  onCommitHistory: (docId: string, label: string, mutate: (doc: PsDocument) => PsDocument) => void;
  onJumpHistory: (index: number) => void;
  onNewRasterLayer: () => void;
  onNewTextLayer: () => void;
  onDuplicateLayer: () => void;
  onDeleteLayer: () => void;
  onMergeDown: () => void;
  onAddLayerMask: () => void;
  onOpenLayerStyle: () => void;
  onStrokePath: (pathId: string) => void;
  onPathToSelection: (pathId: string) => void;
  onDeletePath: (pathId: string) => void;
}

export const RightPanels: React.FC<RightPanelsProps> = ({
  doc,
  visiblePanels,
  foregroundColor,
  onPickForeground,
  options,
  onChangeOptions,
  onUpdateDoc,
  onCommitHistory,
  onJumpHistory,
  onNewRasterLayer,
  onNewTextLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMergeDown,
  onAddLayerMask,
  onOpenLayerStyle,
  onStrokePath,
  onPathToSelection,
  onDeletePath,
}) => {
  const [topTab, setTopTab] = useState<'color' | 'swatches' | 'brushes' | 'properties'>('color');
  const [midTab, setMidTab] = useState<'adjustments' | 'channels' | 'paths'>('adjustments');
  const [botTab, setBotTab] = useState<'layers' | 'history'>('layers');
  const [editingNameId, setEditingNameId] = useState<string | null>(null);
  const [editingNameVal, setEditingNameVal] = useState('');
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const activeLayer: Layer | undefined = doc.layers.find((l) => l.id === doc.activeLayerId);
  const rgb = hexToRgb(foregroundColor);

  const histogram = useMemo(() => computeRgbHistogram(doc), [doc]);
  const maxHist = useMemo(
    () => Math.max(1, ...histogram.r, ...histogram.g, ...histogram.b),
    [histogram]
  );

  const showTopGroup =
    visiblePanels.color || visiblePanels.swatches || visiblePanels.brushes || visiblePanels.properties;
  const showMidGroup = visiblePanels.adjustments || visiblePanels.channels || visiblePanels.paths;
  const showBotGroup = visiblePanels.layers || visiblePanels.history;

  const updateAdjustment = (key: keyof LayerAdjustments, val: number) => {
    if (!activeLayer) return;
    onUpdateDoc(doc.id, (d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.id === activeLayer.id
          ? { ...l, adjustments: { ...l.adjustments, [key]: val } }
          : l
      ),
    }));
  };

  const resetAdjustments = () => {
    if (!activeLayer) return;
    onCommitHistory(doc.id, 'Reset Adjustments', (d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.id === activeLayer.id ? { ...l, adjustments: { ...DEFAULT_ADJUSTMENTS } } : l
      ),
    }));
  };

  const moveLayerOrder = (idx: number, delta: number) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= doc.layers.length) return;
    onCommitHistory(doc.id, 'Reorder Layers', (d) => {
      const next = [...d.layers];
      const [item] = next.splice(idx, 1);
      next.splice(targetIdx, 0, item);
      return { ...d, layers: next };
    });
  };

  const commitRename = (layerId: string) => {
    if (editingNameVal.trim()) {
      onUpdateDoc(doc.id, (d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.id === layerId ? { ...l, name: editingNameVal.trim() } : l
        ),
      }));
    }
    setEditingNameId(null);
  };

  return (
    <div className="flex shrink-0 select-none z-30">
      {/* Main Expanded Panel Column */}
      {!dockCollapsed && (showTopGroup || showMidGroup || showBotGroup) && (
        <aside className="w-[300px] bg-[#323232] border-l border-[#1E1E1E] flex flex-col overflow-hidden">
          {/* GROUP 1: Color / Swatches / Brushes / Properties */}
          {showTopGroup && (
            <section className="border-b border-[#1E1E1E] flex flex-col shrink-0">
              <div className="h-[26px] bg-[#292929] border-b border-[#1E1E1E] flex items-center px-1 gap-0.5">
                {(
                  [
                    ['color', 'Color'],
                    ['swatches', 'Swatches'],
                    ['brushes', 'Brushes'],
                    ['properties', 'Properties'],
                  ] as const
                ).map(
                  ([id, label]) =>
                    visiblePanels[id] && (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTopTab(id)}
                        className={`px-2.5 h-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                          topTab === id
                            ? 'bg-[#323232] text-white border-t-2 border-t-[#31A8FF]'
                            : 'text-[#9E9E9E] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    )
                )}
              </div>

              <div className="p-2.5 text-[11px]">
                {topTab === 'color' && (
                  <div className="space-y-2">
                    <HsbSpectrum color={foregroundColor} onChange={onPickForeground} compact />
                    <div className="flex items-center justify-between font-mono tabular-nums text-[10.5px] text-[#C8C8C8] pt-0.5">
                      <span>R:{rgb.r} G:{rgb.g} B:{rgb.b}</span>
                      <span className="uppercase text-white">{foregroundColor}</span>
                    </div>
                  </div>
                )}

                {topTab === 'swatches' && (
                  <div className="grid grid-cols-6 gap-1">
                    {SWATCH_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onPickForeground(hex)}
                        title={hex}
                        className={`h-5 rounded-[2px] border transition-transform hover:scale-105 ${
                          foregroundColor.toLowerCase() === hex.toLowerCase()
                            ? 'border-white ring-1 ring-[#31A8FF]'
                            : 'border-[#1E1E1E]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                )}

                {topTab === 'brushes' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['soft-round', 'Soft Round'],
                        ['hard-round', 'Hard Round'],
                        ['airbrush', 'Airbrush Soft'],
                        ['ink', 'Ink Pen'],
                        ['chalk', 'Dry Chalk'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangeOptions({ brushPreset: id })}
                        className={`px-2 py-1.5 rounded-[3px] text-left border transition-colors ${
                          options.brushPreset === id
                            ? 'bg-[#1473E6]/25 border-[#31A8FF] text-white'
                            : 'bg-[#262626] border-[#424242] text-[#C4C4C4] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {topTab === 'properties' && activeLayer && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[#D4D4D4]">
                      <div className="bg-[#252525] px-2 py-1 rounded border border-[#3E3E3E]">
                        X: {activeLayer.x} px
                      </div>
                      <div className="bg-[#252525] px-2 py-1 rounded border border-[#3E3E3E]">
                        Y: {activeLayer.y} px
                      </div>
                      <div className="bg-[#252525] px-2 py-1 rounded border border-[#3E3E3E]">
                        W: {activeLayer.width} px
                      </div>
                      <div className="bg-[#252525] px-2 py-1 rounded border border-[#3E3E3E]">
                        H: {activeLayer.height} px
                      </div>
                    </div>
                    {activeLayer.kind === 'text' && activeLayer.textData && (
                      <input
                        type="text"
                        value={activeLayer.textData.text}
                        onChange={(e) => {
                          const val = e.target.value;
                          onUpdateDoc(doc.id, (d) => ({
                            ...d,
                            layers: d.layers.map((l) =>
                              l.id === activeLayer.id && l.textData
                                ? {
                                    ...l,
                                    name: val.slice(0, 20) || 'Text',
                                    textData: { ...l.textData, text: val },
                                  }
                                : l
                            ),
                          }));
                        }}
                        className="w-full bg-[#242424] border border-[#454545] rounded px-2 py-1 text-white"
                      />
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* GROUP 2: Adjustments / Channels / Paths */}
          {showMidGroup && (
            <section className="border-b border-[#1E1E1E] flex flex-col shrink-0">
              <div className="h-[26px] bg-[#292929] border-b border-[#1E1E1E] flex items-center px-1 gap-0.5">
                {(
                  [
                    ['adjustments', 'Adjustments'],
                    ['channels', 'Channels'],
                    ['paths', 'Paths'],
                  ] as const
                ).map(
                  ([id, label]) =>
                    visiblePanels[id] && (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setMidTab(id)}
                        className={`px-2.5 h-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                          midTab === id
                            ? 'bg-[#323232] text-white border-t-2 border-t-[#31A8FF]'
                            : 'text-[#9E9E9E] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    )
                )}
              </div>

              <div className="p-2.5 text-[11px] max-h-48 overflow-y-auto">
                {midTab === 'adjustments' && activeLayer && (
                  <div className="space-y-1.5">
                    {(
                      [
                        ['brightness', 'Brightness', -80, 80],
                        ['contrast', 'Contrast', -80, 80],
                        ['saturation', 'Saturation', -100, 100],
                        ['hue', 'Hue', -180, 180],
                        ['temperature', 'Warmth', -80, 80],
                        ['vignette', 'Vignette', 0, 100],
                      ] as const
                    ).map(([key, label, min, max]) => (
                      <label key={key} className="flex items-center justify-between gap-2">
                        <span className="text-[#BDBDBD] w-20 shrink-0">{label}</span>
                        <input
                          type="range"
                          min={min}
                          max={max}
                          value={activeLayer.adjustments[key]}
                          onChange={(e) => updateAdjustment(key, Number(e.target.value))}
                          className="ps-slider flex-1"
                        />
                        <span className="font-mono tabular-nums w-8 text-right text-[#E5E5E5]">
                          {activeLayer.adjustments[key]}
                        </span>
                      </label>
                    ))}
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={resetAdjustments}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#282828] hover:bg-[#404040] border border-[#444444] text-[#D4D4D4] text-[10px]"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    </div>
                  </div>
                )}

                {midTab === 'channels' && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-1">
                      {(['RGB', 'R', 'G', 'B'] as ChannelFilter[]).map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => onUpdateDoc(doc.id, (d) => ({ ...d, channelFilter: ch }))}
                          className={`py-1 rounded-[2px] font-semibold border transition-colors ${
                            doc.channelFilter === ch
                              ? 'bg-[#1473E6] text-white border-[#31A8FF]'
                              : 'bg-[#252525] text-[#C4C4C4] border-[#424242] hover:text-white'
                          }`}
                        >
                          {ch === 'RGB' ? 'RGB' : ch === 'R' ? 'Red' : ch === 'G' ? 'Green' : 'Blue'}
                        </button>
                      ))}
                    </div>
                    <div className="h-14 bg-[#202020] border border-[#404040] rounded p-1 flex items-end gap-0.5">
                      {histogram.r.map((_, i) => (
                        <div key={i} className="flex-1 flex flex-col justify-end h-full relative">
                          <div
                            className="w-full bg-red-500/45 absolute bottom-0"
                            style={{ height: `${(histogram.r[i] / maxHist) * 100}%` }}
                          />
                          <div
                            className="w-full bg-emerald-500/45 absolute bottom-0"
                            style={{ height: `${(histogram.g[i] / maxHist) * 100}%` }}
                          />
                          <div
                            className="w-full bg-sky-500/45 absolute bottom-0"
                            style={{ height: `${(histogram.b[i] / maxHist) * 100}%` }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {midTab === 'paths' && (
                  <div className="space-y-1.5">
                    {doc.paths.length === 0 ? (
                      <p className="text-[#999999] py-1">
                        Use Pen Tool (P) on the canvas to create vector paths.
                      </p>
                    ) : (
                      doc.paths.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between bg-[#262626] border border-[#404040] rounded px-2 py-1"
                        >
                          <span className="truncate text-white">
                            {p.name} ({p.points.length})
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onStrokePath(p.id)}
                              className="px-1.5 py-0.5 bg-[#1473E6] text-white rounded text-[10px]"
                            >
                              Stroke
                            </button>
                            <button
                              type="button"
                              onClick={() => onPathToSelection(p.id)}
                              className="px-1.5 py-0.5 bg-[#383838] text-white rounded text-[10px]"
                            >
                              Select
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePath(p.id)}
                              className="p-0.5 text-[#999] hover:text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* GROUP 3: Layers / History */}
          {showBotGroup && (
            <section className="flex-1 flex flex-col min-h-0">
              <div className="h-[26px] bg-[#292929] border-b border-[#1E1E1E] flex items-center px-1 gap-0.5 shrink-0">
                {(
                  [
                    ['layers', 'Layers'],
                    ['history', 'History'],
                  ] as const
                ).map(
                  ([id, label]) =>
                    visiblePanels[id] && (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBotTab(id)}
                        className={`px-2.5 h-full text-[11px] font-medium transition-colors whitespace-nowrap ${
                          botTab === id
                            ? 'bg-[#323232] text-white border-t-2 border-t-[#31A8FF]'
                            : 'text-[#9E9E9E] hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    )
                )}
              </div>

              {botTab === 'layers' && (
                <div className="flex-1 flex flex-col min-h-0">
                  {/* Blend Mode, Opacity, Fill Bar */}
                  {activeLayer && (
                    <div className="p-2 border-b border-[#222222] space-y-1.5 text-[11px] shrink-0 bg-[#323232]">
                      <div className="flex items-center gap-2">
                        <select
                          value={activeLayer.blendMode}
                          onChange={(e) => {
                            const mode = e.target.value as BlendMode;
                            onCommitHistory(doc.id, `Blend Mode: ${mode}`, (d) => ({
                              ...d,
                              layers: d.layers.map((l) =>
                                l.id === activeLayer.id ? { ...l, blendMode: mode } : l
                              ),
                            }));
                          }}
                          className="bg-[#242424] border border-[#454545] rounded px-1.5 py-0.5 text-white flex-1 min-w-0"
                        >
                          <option value="normal">Normal</option>
                          <option value="multiply">Multiply</option>
                          <option value="screen">Screen</option>
                          <option value="overlay">Overlay</option>
                          <option value="soft-light">Soft Light</option>
                          <option value="darken">Darken</option>
                          <option value="lighten">Lighten</option>
                          <option value="color-dodge">Color Dodge</option>
                          <option value="difference">Difference</option>
                        </select>

                        <label className="flex items-center gap-1 shrink-0">
                          <span className="text-[#A8A8A8]">Opacity:</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={activeLayer.opacity}
                            onChange={(e) => {
                              const opacity = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              onUpdateDoc(doc.id, (d) => ({
                                ...d,
                                layers: d.layers.map((l) =>
                                  l.id === activeLayer.id ? { ...l, opacity } : l
                                ),
                              }));
                            }}
                            className="w-11 bg-[#242424] border border-[#454545] rounded px-1 py-0.5 font-mono tabular-nums text-right text-white"
                          />
                          <span className="text-[#A8A8A8]">%</span>
                        </label>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={activeLayer.opacity}
                          onChange={(e) => {
                            const opacity = Number(e.target.value);
                            onUpdateDoc(doc.id, (d) => ({
                              ...d,
                              layers: d.layers.map((l) =>
                                l.id === activeLayer.id ? { ...l, opacity } : l
                              ),
                            }));
                          }}
                          className="ps-slider flex-1"
                        />
                        <label className="flex items-center gap-1 shrink-0">
                          <span className="text-[#A8A8A8]">Fill:</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={activeLayer.fillOpacity}
                            onChange={(e) => {
                              const fillOpacity = Math.max(
                                0,
                                Math.min(100, Number(e.target.value) || 0)
                              );
                              onUpdateDoc(doc.id, (d) => ({
                                ...d,
                                layers: d.layers.map((l) =>
                                  l.id === activeLayer.id ? { ...l, fillOpacity } : l
                                ),
                              }));
                            }}
                            className="w-11 bg-[#242424] border border-[#454545] rounded px-1 py-0.5 font-mono tabular-nums text-right text-white"
                          />
                          <span className="text-[#A8A8A8]">%</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Layer Stack */}
                  <div className="flex-1 overflow-y-auto bg-[#292929] p-1 space-y-0.5">
                    {doc.layers.map((layer, index) => {
                      const isActive = layer.id === doc.activeLayerId;
                      const hasFx =
                        layer.effects?.dropShadow.enabled ||
                        layer.effects?.stroke.enabled ||
                        layer.effects?.outerGlow.enabled;

                      return (
                        <div
                          key={layer.id}
                          onClick={() =>
                            onUpdateDoc(doc.id, (d) => ({ ...d, activeLayerId: layer.id }))
                          }
                          className={`h-11 px-1.5 rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isActive
                              ? 'bg-[#484848] text-white'
                              : 'bg-[#323232] hover:bg-[#3A3A3A] text-[#D0D0D0]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateDoc(doc.id, (d) => ({
                                ...d,
                                layers: d.layers.map((l) =>
                                  l.id === layer.id ? { ...l, visible: !l.visible } : l
                                ),
                              }));
                            }}
                            className="w-5 flex justify-center text-[#B5B5B5] hover:text-white shrink-0"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 opacity-35" />
                            )}
                          </button>

                          {/* Layer Thumbnail */}
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateDoc(doc.id, (d) => ({
                                ...d,
                                activeLayerId: layer.id,
                                layers: d.layers.map((l) =>
                                  l.id === layer.id ? { ...l, editingMask: false } : l
                                ),
                              }));
                            }}
                            className={`w-9 h-7 rounded-[2px] border ps-checkerboard overflow-hidden shrink-0 flex items-center justify-center ${
                              isActive && !layer.editingMask
                                ? 'border-white ring-1 ring-[#31A8FF]'
                                : 'border-[#1E1E1E]'
                            }`}
                          >
                            {layer.thumbnailUrl ? (
                              <img
                                src={layer.thumbnailUrl}
                                alt={layer.name}
                                className="w-full h-full object-contain"
                              />
                            ) : (
                              <span className="text-[10px] font-bold text-white">
                                {layer.kind === 'text' ? 'T' : 'S'}
                              </span>
                            )}
                          </div>

                          {/* Optional Layer Mask Thumbnail */}
                          {layer.maskCanvas && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateDoc(doc.id, (d) => ({
                                  ...d,
                                  activeLayerId: layer.id,
                                  layers: d.layers.map((l) =>
                                    l.id === layer.id ? { ...l, editingMask: true } : l
                                  ),
                                }));
                              }}
                              title="Kliknite da crtate po maski (crna sakriva, bela otkriva)"
                              className={`w-7 h-7 rounded-[2px] border bg-white overflow-hidden shrink-0 ${
                                isActive && layer.editingMask
                                  ? 'border-white ring-1 ring-[#31A8FF]'
                                  : 'border-[#1E1E1E]'
                              }`}
                            >
                              {layer.maskThumbnailUrl && (
                                <img
                                  src={layer.maskThumbnailUrl}
                                  alt="Layer Mask"
                                  className="w-full h-full object-cover"
                                />
                              )}
                            </div>
                          )}

                          {/* Layer Name (double-click to rename) */}
                          <div
                            className="flex-1 min-w-0"
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingNameId(layer.id);
                              setEditingNameVal(layer.name);
                            }}
                          >
                            {editingNameId === layer.id ? (
                              <input
                                type="text"
                                autoFocus
                                value={editingNameVal}
                                onChange={(e) => setEditingNameVal(e.target.value)}
                                onBlur={() => commitRename(layer.id)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename(layer.id);
                                  if (e.key === 'Escape') setEditingNameId(null);
                                }}
                                className="w-full bg-[#202020] border border-[#31A8FF] rounded px-1 text-[11px] text-white outline-none"
                              />
                            ) : (
                              <span className="block text-[11px] font-medium truncate">
                                {layer.name}
                              </span>
                            )}
                          </div>

                          {/* fx Indicator */}
                          {hasFx && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateDoc(doc.id, (d) => ({ ...d, activeLayerId: layer.id }));
                                onOpenLayerStyle();
                              }}
                              title="Layer Style (fx)"
                              className="text-[10px] font-serif italic font-bold text-[#9FD3FF] px-1"
                            >
                              fx
                            </button>
                          )}

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveLayerOrder(index, -1);
                              }}
                              disabled={index === 0}
                              title="Move Layer Up"
                              className="p-0.5 text-[#999] hover:text-white disabled:opacity-20"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveLayerOrder(index, 1);
                              }}
                              disabled={index === doc.layers.length - 1}
                              title="Move Layer Down"
                              className="p-0.5 text-[#999] hover:text-white disabled:opacity-20"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateDoc(doc.id, (d) => ({
                                  ...d,
                                  layers: d.layers.map((l) =>
                                    l.id === layer.id ? { ...l, locked: !l.locked } : l
                                  ),
                                }));
                              }}
                              title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                              className="p-0.5 text-[#999] hover:text-white"
                            >
                              {layer.locked ? (
                                <Lock className="w-3 h-3 text-[#31A8FF]" />
                              ) : (
                                <Unlock className="w-3 h-3 opacity-45" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Authentic Layers Panel Footer Bar */}
                  <div className="h-8 bg-[#2E2E2E] border-t border-[#1D1D1D] px-2 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onOpenLayerStyle}
                        title="Add a Layer Style (fx)"
                        className="px-1.5 py-0.5 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-white text-[11px] font-serif italic font-bold"
                      >
                        fx
                      </button>
                      <button
                        type="button"
                        onClick={onAddLayerMask}
                        title="Add Layer Mask"
                        className="p-1 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-white"
                      >
                        <SquareDot className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onNewRasterLayer}
                        title="Create a New Layer"
                        className="p-1 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-white"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onNewTextLayer}
                        title="New Text Layer"
                        className="p-1 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-white"
                      >
                        <Type className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onDuplicateLayer}
                        title="Duplicate Layer"
                        className="p-1 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-white"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onMergeDown}
                        title="Merge Down"
                        className="px-1.5 py-0.5 rounded bg-[#3A3A3A] hover:bg-[#4A4A4A] text-[10px] text-[#E5E5E5]"
                      >
                        Merge
                      </button>
                      <button
                        type="button"
                        onClick={onDeleteLayer}
                        title="Delete Layer"
                        className="p-1 rounded hover:bg-[#404040] text-[#D4D4D4] hover:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {botTab === 'history' && (
                <div className="flex-1 overflow-y-auto bg-[#292929] p-1 space-y-0.5">
                  {doc.history.map((entry, idx) => {
                    const isCurrent = idx === doc.historyIndex;
                    const isFuture = idx > doc.historyIndex;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onJumpHistory(idx)}
                        className={`w-full px-2.5 py-1 rounded-[2px] text-left text-[11px] flex items-center justify-between transition-colors ${
                          isCurrent
                            ? 'bg-[#1473E6] text-white font-semibold'
                            : isFuture
                            ? 'text-[#737373] hover:bg-[#353535]'
                            : 'text-[#D4D4D4] hover:bg-[#383838]'
                        }`}
                      >
                        <span className="truncate">{entry.label}</span>
                        <span className="text-[10px] font-mono tabular-nums opacity-70">
                          #{idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </aside>
      )}

      {/* Collapsed / Quick Panel Icon Dock Rail (just like Photoshop CC right icon strip) */}
      <div className="w-8 bg-[#323232] border-l border-[#1E1E1E] flex flex-col items-center py-2 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          title={dockCollapsed ? 'Expand Panels' : 'Collapse Panels'}
          className="w-6 h-6 rounded flex items-center justify-center text-[#A8A8A8] hover:bg-[#444444] hover:text-white"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>
        <div className="w-4 border-t border-[#242424]" />
        <button
          type="button"
          onClick={() => {
            setDockCollapsed(false);
            setTopTab('color');
          }}
          title="Color Panel"
          className={`w-6 h-6 rounded flex items-center justify-center ${
            !dockCollapsed && topTab === 'color' ? 'bg-[#464646] text-white' : 'text-[#B0B0B0] hover:text-white'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDockCollapsed(false);
            setTopTab('brushes');
          }}
          title="Brushes Panel"
          className={`w-6 h-6 rounded flex items-center justify-center ${
            !dockCollapsed && topTab === 'brushes' ? 'bg-[#464646] text-white' : 'text-[#B0B0B0] hover:text-white'
          }`}
        >
          <Brush className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDockCollapsed(false);
            setMidTab('adjustments');
          }}
          title="Adjustments Panel"
          className={`w-6 h-6 rounded flex items-center justify-center ${
            !dockCollapsed && midTab === 'adjustments' ? 'bg-[#464646] text-white' : 'text-[#B0B0B0] hover:text-white'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDockCollapsed(false);
            setBotTab('layers');
          }}
          title="Layers Panel"
          className={`w-6 h-6 rounded flex items-center justify-center ${
            !dockCollapsed && botTab === 'layers' ? 'bg-[#464646] text-white' : 'text-[#B0B0B0] hover:text-white'
          }`}
        >
          <LayersIcon className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setDockCollapsed(false);
            setBotTab('history');
          }}
          title="History Panel"
          className={`w-6 h-6 rounded flex items-center justify-center ${
            !dockCollapsed && botTab === 'history' ? 'bg-[#464646] text-white' : 'text-[#B0B0B0] hover:text-white'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
