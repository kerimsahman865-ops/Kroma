export type ToolId =
  | 'move'
  | 'marquee'
  | 'ellipse-marquee'
  | 'lasso'
  | 'poly-lasso'
  | 'quick-select'
  | 'magic-wand'
  | 'crop'
  | 'eyedropper'
  | 'healing'
  | 'remove-ai'
  | 'brush'
  | 'pencil'
  | 'clone'
  | 'eraser'
  | 'gradient'
  | 'paint-bucket'
  | 'blur'
  | 'dodge'
  | 'burn'
  | 'sponge'
  | 'pen'
  | 'type'
  | 'shape-rect'
  | 'shape-circle'
  | 'shape-line'
  | 'shape-star'
  | 'hand'
  | 'zoom';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'
  | 'color-dodge'
  | 'difference';

export type ChannelFilter = 'RGB' | 'R' | 'G' | 'B';

export type WorkspacePreset = 'Essentials' | 'Photography' | 'Painting' | 'Graphic & Web';

export type PanelId =
  | 'layers'
  | 'color'
  | 'swatches'
  | 'properties'
  | 'adjustments'
  | 'history'
  | 'channels'
  | 'paths'
  | 'brushes';

export type BrushPresetId = 'soft-round' | 'hard-round' | 'airbrush' | 'ink' | 'chalk';

export interface LayerAdjustments {
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  hue: number; // -180..180
  exposure: number; // -100..100
  temperature: number; // -100..100
  blur: number; // 0..20
  vignette: number; // 0..100
}

export const DEFAULT_ADJUSTMENTS: LayerAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  temperature: 0,
  blur: 0,
  vignette: 0,
};

export interface LayerEffects {
  dropShadow: {
    enabled: boolean;
    blur: number;
    offsetX: number;
    offsetY: number;
    color: string;
    opacity: number;
  };
  stroke: {
    enabled: boolean;
    width: number;
    color: string;
  };
  outerGlow: {
    enabled: boolean;
    blur: number;
    color: string;
    opacity: number;
  };
}

export const DEFAULT_LAYER_EFFECTS: LayerEffects = {
  dropShadow: { enabled: false, blur: 14, offsetX: 6, offsetY: 8, color: '#000000', opacity: 65 },
  stroke: { enabled: false, width: 4, color: '#ffffff' },
  outerGlow: { enabled: false, blur: 18, color: '#31A8FF', opacity: 75 },
};

export interface TextLayerData {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '600' | '700';
  color: string;
  align: 'left' | 'center' | 'right';
}

export interface ShapeLayerData {
  shapeType: 'rect' | 'circle' | 'line' | 'star';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
}

export interface Layer {
  id: string;
  name: string;
  kind: 'raster' | 'text' | 'shape';
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..100
  fillOpacity: number; // 0..100
  blendMode: BlendMode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  adjustments: LayerAdjustments;
  effects: LayerEffects;
  canvas?: HTMLCanvasElement;
  maskCanvas?: HTMLCanvasElement;
  maskEnabled?: boolean;
  editingMask?: boolean;
  textData?: TextLayerData;
  shapeData?: ShapeLayerData;
  thumbnailUrl?: string;
  maskThumbnailUrl?: string;
}

export interface SerializedLayer {
  id: string;
  name: string;
  kind: 'raster' | 'text' | 'shape';
  visible: boolean;
  locked: boolean;
  opacity: number;
  fillOpacity: number;
  blendMode: BlendMode;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  adjustments: LayerAdjustments;
  effects: LayerEffects;
  imageDataUrl?: string;
  maskDataUrl?: string;
  maskEnabled?: boolean;
  textData?: TextLayerData;
  shapeData?: ShapeLayerData;
}

export interface SelectionRegion {
  type: 'rect' | 'ellipse' | 'lasso' | 'mask';
  x: number;
  y: number;
  width: number;
  height: number;
  points?: { x: number; y: number }[];
}

export interface VectorPath {
  id: string;
  name: string;
  points: { x: number; y: number }[];
  closed: boolean;
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  width: number;
  height: number;
  layersSnapshot: SerializedLayer[];
}

export interface PsDocument {
  id: string;
  name: string;
  width: number;
  height: number;
  layers: Layer[];
  activeLayerId: string;
  selection: SelectionRegion | null;
  paths: VectorPath[];
  activePathId: string | null;
  history: HistoryEntry[];
  historyIndex: number;
  zoom: number;
  panX: number;
  panY: number;
  channelFilter: ChannelFilter;
  showGrid: boolean;
  showRulers: boolean;
  showCheckerboard: boolean;
}

export interface ToolOptionsState {
  brushSize: number;
  brushHardness: number;
  brushOpacity: number;
  brushFlow: number;
  brushPreset: BrushPresetId;
  dodgeBurnRange: 'shadows' | 'midtones' | 'highlights';
  dodgeBurnStrength: number;
  selectionTolerance: number;
  feather: number;
  gradientType: 'linear' | 'radial';
  shapeFill: string;
  shapeStroke: string;
  shapeStrokeWidth: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '600' | '700';
}
