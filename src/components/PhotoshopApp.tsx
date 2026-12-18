import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasWorkspace } from './CanvasWorkspace';
import { HomeScreen } from './HomeScreen';
import { MenuBar } from './MenuBar';
import {
  CameraRawModal,
  ExportModal,
  GenerativeModal,
  HelpModal,
  LayerStyleModal,
  NewDocumentModal,
  ResizeModal,
} from './Modals';
import { OptionsBar } from './OptionsBar';
import { PhotoshopCoach } from './PhotoshopCoach';
import { SuiteAppId } from './LauncherView';
import { ColorPickerModal } from './PhotoshopColorPicker';
import { RightPanels } from './RightPanels';
import { StatusBar } from './StatusBar';
import { ToolDock } from './ToolDock';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_LAYER_EFFECTS,
  HistoryEntry,
  Layer,
  LayerAdjustments,
  LayerEffects,
  PanelId,
  PsDocument,
  SerializedLayer,
  ToolId,
  ToolOptionsState,
  WorkspacePreset,
} from '../types/photoshop';
import {
  applyGenerativeFillCanvas,
  applyPixelFilter,
  applySelectionClip,
  bakeLayerToRaster,
  cloneCanvas,
  compositeDocument,
  createOffscreenCanvas,
  deserializeLayers,
  generateLayerThumbnail,
  generateMaskThumbnail,
  loadHtmlImage,
  paintBrushSegment,
  removeBackgroundFromCanvas,
  renderLayerToContext,
  serializeLayers,
} from '../utils/canvasEngine';

const SAMPLE_DOCS = [
  {
    id: 'doc-portrait',
    name: 'Portret_Studio.psd',
    url: '/src/assets/images/sample_portrait_studio_1797363313532.jpg',
    caption: 'STUDIO PORTRET',
  },
  {
    id: 'doc-alpine',
    name: 'Alpi_Panorama.jpg',
    url: '/src/assets/images/sample_alpine_landscape_1797363312519.jpg',
    caption: '',
  },
  {
    id: 'doc-camera',
    name: 'Kamera_Proizvod.png',
    url: '/src/assets/images/sample_product_camera_1797363313827.jpg',
    caption: '',
  },
  {
    id: 'doc-street',
    name: 'Ulica_Arhitektura.jpg',
    url: '/src/assets/images/sample_architecture_street_1797363315599.jpg',
    caption: '',
  },
];

const INITIAL_PANELS: Record<PanelId, boolean> = {
  layers: true,
  color: true,
  swatches: true,
  properties: true,
  adjustments: true,
  history: true,
  channels: true,
  paths: true,
  brushes: true,
};

function createBlankDoc(
  id: string,
  name: string,
  width: number,
  height: number,
  bg: 'white' | 'black' | 'transparent'
): PsDocument {
  const c = createOffscreenCanvas(width, height);
  const ctx = c.getContext('2d');
  if (ctx && bg !== 'transparent') {
    ctx.fillStyle = bg === 'white' ? '#ffffff' : '#121212';
    ctx.fillRect(0, 0, width, height);
  }
  const layer: Layer = {
    id: `layer-${Date.now()}`,
    name: bg === 'transparent' ? 'Layer 1' : 'Background',
    kind: 'raster',
    visible: true,
    locked: false,
    opacity: 100,
    fillOpacity: 100,
    blendMode: 'normal',
    x: 0,
    y: 0,
    width,
    height,
    rotation: 0,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
    effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
    canvas: c,
  };
  layer.thumbnailUrl = generateLayerThumbnail(layer);

  const initEntry: HistoryEntry = {
    id: `hist-${Date.now()}`,
    label: 'New Document',
    timestamp: Date.now(),
    width,
    height,
    layersSnapshot: serializeLayers([layer]),
  };

  return {
    id,
    name,
    width,
    height,
    layers: [layer],
    activeLayerId: layer.id,
    selection: null,
    paths: [],
    activePathId: null,
    history: [initEntry],
    historyIndex: 0,
    zoom: Math.min(0.85, Number((640 / Math.max(width, height)).toFixed(2))),
    panX: 0,
    panY: 0,
    channelFilter: 'RGB',
    showGrid: false,
    showRulers: true,
    showCheckerboard: true,
  };
}

interface PhotoshopAppProps {
  isActive: boolean;
  showCoach: boolean;
  onToggleCoach: () => void;
  onCloseCoach: () => void;
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

export const PhotoshopApp: React.FC<PhotoshopAppProps> = ({
  isActive,
  showCoach,
  onToggleCoach,
  onCloseCoach,
  onSwitchApp,
  onOpenDeviceSelector,
}) => {
  const [documents, setDocuments] = useState<PsDocument[]>(() => [
    createBlankDoc('doc-init', 'Loading...', 1000, 750, 'transparent'),
  ]);
  const [activeDocId, setActiveDocId] = useState<string>('doc-init');
  const [showHome, setShowHome] = useState(false);
  const [workspacePreset, setWorkspacePreset] = useState<WorkspacePreset>('Essentials');
  const [activeTool, setActiveTool] = useState<ToolId>('move');
  const [foregroundColor, setForegroundColor] = useState('#31A8FF');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [colorPickerTarget, setColorPickerTarget] = useState<'fg' | 'bg' | null>(null);
  const [visiblePanels, setVisiblePanels] = useState<Record<PanelId, boolean>>(INITIAL_PANELS);
  const [toolOptions, setToolOptions] = useState<ToolOptionsState>({
    brushSize: 28,
    brushHardness: 65,
    brushOpacity: 90,
    brushFlow: 100,
    brushPreset: 'soft-round',
    dodgeBurnRange: 'midtones',
    dodgeBurnStrength: 45,
    selectionTolerance: 32,
    feather: 0,
    gradientType: 'linear',
    shapeFill: '#31A8FF',
    shapeStroke: '#FFFFFF',
    shapeStrokeWidth: 2,
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 42,
    fontWeight: '700',
  });

  const [cropDraft, setCropDraft] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [liquifyActive, setLiquifyActive] = useState(false);
  const [freeTransformSnapshot, setFreeTransformSnapshot] = useState<{
    layerId: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
  } | null>(null);
  const [cloneSource, setCloneSource] = useState<{ x: number; y: number } | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [modal, setModal] = useState<
    | null
    | 'new'
    | 'export'
    | 'camera-raw'
    | 'neural'
    | 'resize'
    | 'gen-fill'
    | 'gen-expand'
    | 'layer-style'
    | 'help'
  >(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    let cancelled = false;
    async function bootSamples() {
      const loaded: PsDocument[] = [];
      for (const sample of SAMPLE_DOCS) {
        try {
          const img = await loadHtmlImage(sample.url);
          const maxDim = 1100;
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(100, Math.round(img.naturalWidth * scale));
          const h = Math.max(100, Math.round(img.naturalHeight * scale));
          const canvas = createOffscreenCanvas(w, h);
          canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);

          const baseLayer: Layer = {
            id: `${sample.id}-bg`,
            name: 'Background',
            kind: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            fillOpacity: 100,
            blendMode: 'normal',
            x: 0,
            y: 0,
            width: w,
            height: h,
            rotation: 0,
            adjustments: { ...DEFAULT_ADJUSTMENTS },
            effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
            canvas,
          };
          baseLayer.thumbnailUrl = generateLayerThumbnail(baseLayer);

          const layers: Layer[] = [baseLayer];
          if (sample.caption) {
            const textLayer: Layer = {
              id: `${sample.id}-txt`,
              name: sample.caption,
              kind: 'text',
              visible: false,
              locked: false,
              opacity: 100,
              fillOpacity: 100,
              blendMode: 'normal',
              x: 42,
              y: h - 90,
              width: 380,
              height: 54,
              rotation: 0,
              adjustments: { ...DEFAULT_ADJUSTMENTS },
              effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
              textData: {
                text: sample.caption,
                fontFamily: 'Plus Jakarta Sans',
                fontSize: 38,
                fontWeight: '700',
                color: '#FFFFFF',
                align: 'left',
              },
            };
            textLayer.thumbnailUrl = generateLayerThumbnail(textLayer);
            layers.unshift(textLayer);
          }

          const initHistory: HistoryEntry = {
            id: `hist-${sample.id}`,
            label: 'Open',
            timestamp: Date.now(),
            width: w,
            height: h,
            layersSnapshot: serializeLayers(layers),
          };

          loaded.push({
            id: sample.id,
            name: sample.name,
            width: w,
            height: h,
            layers,
            activeLayerId: baseLayer.id,
            selection: null,
            paths: [],
            activePathId: null,
            history: [initHistory],
            historyIndex: 0,
            zoom: Math.min(0.72, Number((600 / Math.max(w, h)).toFixed(2))),
            panX: 0,
            panY: 0,
            channelFilter: 'RGB',
            showGrid: false,
            showRulers: true,
            showCheckerboard: true,
          });
        } catch {
          // Ignore single failed sample
        }
      }

      if (!cancelled && loaded.length > 0) {
        setDocuments(loaded);
        setActiveDocId(loaded[0].id);
      }
    }
    bootSamples();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0];
  const activeLayer = activeDoc.layers.find((l) => l.id === activeDoc.activeLayerId);

  const updateDoc = useCallback((docId: string, updater: (doc: PsDocument) => PsDocument) => {
    setDocuments((prev) => prev.map((d) => (d.id === docId ? updater(d) : d)));
  }, []);

  const commitHistory = useCallback(
    (docId: string, label: string, mutate: (doc: PsDocument) => PsDocument) => {
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== docId) return d;
          const nextDoc = mutate(d);
          const refreshedLayers = nextDoc.layers.map((l) => ({
            ...l,
            thumbnailUrl: generateLayerThumbnail(l),
            maskThumbnailUrl: generateMaskThumbnail(l.maskCanvas),
          }));
          const sliced = nextDoc.history.slice(0, nextDoc.historyIndex + 1);
          const entry: HistoryEntry = {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label,
            timestamp: Date.now(),
            width: nextDoc.width,
            height: nextDoc.height,
            layersSnapshot: serializeLayers(refreshedLayers),
          };
          const trimmed = [...sliced, entry].slice(-25);
          return {
            ...nextDoc,
            layers: refreshedLayers,
            history: trimmed,
            historyIndex: trimmed.length - 1,
          };
        })
      );
    },
    []
  );

  const jumpToHistory = useCallback(
    async (index: number) => {
      if (!activeDoc || index < 0 || index >= activeDoc.history.length) return;
      const entry = activeDoc.history[index];
      const restored = await deserializeLayers(entry.layersSnapshot);
      updateDoc(activeDoc.id, (d) => ({
        ...d,
        width: entry.width,
        height: entry.height,
        layers: restored,
        activeLayerId: restored.some((l) => l.id === d.activeLayerId)
          ? d.activeLayerId
          : restored[0]?.id || '',
        historyIndex: index,
      }));
    },
    [activeDoc, updateDoc]
  );

  const handleUndo = useCallback(() => {
    if (activeDoc.historyIndex > 0) jumpToHistory(activeDoc.historyIndex - 1);
  }, [activeDoc, jumpToHistory]);

  const handleRedo = useCallback(() => {
    if (activeDoc.historyIndex < activeDoc.history.length - 1) jumpToHistory(activeDoc.historyIndex + 1);
  }, [activeDoc, jumpToHistory]);

  const handleSelectWorkspace = (preset: WorkspacePreset) => {
    setWorkspacePreset(preset);
    if (preset === 'Essentials') {
      setVisiblePanels(INITIAL_PANELS);
    } else if (preset === 'Photography') {
      setVisiblePanels({
        ...INITIAL_PANELS,
        brushes: false,
        paths: false,
        adjustments: true,
        channels: true,
        layers: true,
        history: true,
      });
    } else if (preset === 'Painting') {
      setVisiblePanels({
        ...INITIAL_PANELS,
        channels: false,
        paths: false,
        brushes: true,
        color: true,
        swatches: true,
        layers: true,
      });
    } else {
      setVisiblePanels({
        ...INITIAL_PANELS,
        channels: false,
        properties: true,
        layers: true,
        paths: true,
      });
    }
    showToast(`Workspace: ${preset}`);
  };

  const handleFilesOpen = useCallback(
    async (files: FileList) => {
      for (const file of Array.from(files)) {
        if (file.name.endsWith('.psd.json') || file.name.endsWith('.json')) {
          try {
            const text = await file.text();
            const parsed = JSON.parse(text) as {
              name?: string;
              width: number;
              height: number;
              layers: SerializedLayer[];
            };
            const restored = await deserializeLayers(parsed.layers);
            const id = `doc-${Date.now()}`;
            const hist: HistoryEntry = {
              id: `hist-${Date.now()}`,
              label: 'Open PSD Project',
              timestamp: Date.now(),
              width: parsed.width,
              height: parsed.height,
              layersSnapshot: serializeLayers(restored),
            };
            const newDoc: PsDocument = {
              id,
              name: parsed.name || file.name,
              width: parsed.width,
              height: parsed.height,
              layers: restored,
              activeLayerId: restored[0]?.id || '',
              selection: null,
              paths: [],
              activePathId: null,
              history: [hist],
              historyIndex: 0,
              zoom: Math.min(0.75, Number((600 / Math.max(parsed.width, parsed.height)).toFixed(2))),
              panX: 0,
              panY: 0,
              channelFilter: 'RGB',
              showGrid: false,
              showRulers: true,
              showCheckerboard: true,
            };
            setDocuments((prev) => [...prev, newDoc]);
            setActiveDocId(id);
            setShowHome(false);
            showToast(`Opened project: ${newDoc.name}`);
          } catch {
            showToast('Neispravan format PSD projekta.');
          }
          continue;
        }

        const reader = new FileReader();
        reader.onload = async (ev) => {
          const dataUrl = ev.target?.result as string;
          if (!dataUrl) return;
          try {
            const img = await loadHtmlImage(dataUrl);
            const maxDim = 1400;
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
            const w = Math.max(64, Math.round(img.naturalWidth * scale));
            const h = Math.max(64, Math.round(img.naturalHeight * scale));
            const canvas = createOffscreenCanvas(w, h);
            canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);

            const layer: Layer = {
              id: `layer-${Date.now()}`,
              name: 'Background',
              kind: 'raster',
              visible: true,
              locked: false,
              opacity: 100,
              fillOpacity: 100,
              blendMode: 'normal',
              x: 0,
              y: 0,
              width: w,
              height: h,
              rotation: 0,
              adjustments: { ...DEFAULT_ADJUSTMENTS },
              effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
              canvas,
            };
            layer.thumbnailUrl = generateLayerThumbnail(layer);
            const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            const hist: HistoryEntry = {
              id: `hist-${Date.now()}`,
              label: 'Open Image',
              timestamp: Date.now(),
              width: w,
              height: h,
              layersSnapshot: serializeLayers([layer]),
            };
            const newDoc: PsDocument = {
              id,
              name: file.name,
              width: w,
              height: h,
              layers: [layer],
              activeLayerId: layer.id,
              selection: null,
              paths: [],
              activePathId: null,
              history: [hist],
              historyIndex: 0,
              zoom: Math.min(0.75, Number((600 / Math.max(w, h)).toFixed(2))),
              panX: 0,
              panY: 0,
              channelFilter: 'RGB',
              showGrid: false,
              showRulers: true,
              showCheckerboard: true,
            };
            setDocuments((prev) => [...prev, newDoc]);
            setActiveDocId(id);
            setShowHome(false);
            showToast(`Opened: ${file.name}`);
          } catch {
            showToast(`Cannot open ${file.name}.`);
          }
        };
        reader.readAsDataURL(file);
      }
    },
    [showToast]
  );

  // Layer actions
  const handleNewRasterLayer = () => {
    commitHistory(activeDoc.id, 'New Layer', (d) => {
      const c = createOffscreenCanvas(d.width, d.height);
      const id = `layer-${Date.now()}`;
      const newLayer: Layer = {
        id,
        name: `Layer ${d.layers.length + 1}`,
        kind: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x: 0,
        y: 0,
        width: d.width,
        height: d.height,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        canvas: c,
      };
      return { ...d, layers: [newLayer, ...d.layers], activeLayerId: id };
    });
  };

  const handleNewTextLayer = () => {
    commitHistory(activeDoc.id, 'New Type Layer', (d) => {
      const id = `text-${Date.now()}`;
      const textLayer: Layer = {
        id,
        name: 'New Text',
        kind: 'text',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x: Math.round(d.width * 0.15),
        y: Math.round(d.height * 0.42),
        width: 360,
        height: 60,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        textData: {
          text: 'New Text',
          fontFamily: toolOptions.fontFamily,
          fontSize: toolOptions.fontSize,
          fontWeight: toolOptions.fontWeight,
          color: foregroundColor,
          align: 'left',
        },
      };
      return { ...d, layers: [textLayer, ...d.layers], activeLayerId: id };
    });
  };

  const handleDuplicateLayer = () => {
    if (!activeLayer) return;
    commitHistory(activeDoc.id, `Duplicate: ${activeLayer.name}`, (d) => {
      const id = `layer-${Date.now()}`;
      const copy: Layer = {
        ...activeLayer,
        id,
        name: `${activeLayer.name} copy`,
        adjustments: { ...activeLayer.adjustments },
        effects: JSON.parse(JSON.stringify(activeLayer.effects)),
        canvas: activeLayer.canvas ? cloneCanvas(activeLayer.canvas) : undefined,
        maskCanvas: activeLayer.maskCanvas ? cloneCanvas(activeLayer.maskCanvas) : undefined,
        textData: activeLayer.textData ? { ...activeLayer.textData } : undefined,
        shapeData: activeLayer.shapeData ? { ...activeLayer.shapeData } : undefined,
      };
      const idx = d.layers.findIndex((l) => l.id === activeLayer.id);
      const next = [...d.layers];
      next.splice(idx, 0, copy);
      return { ...d, layers: next, activeLayerId: id };
    });
  };

  const handleAddLayerMask = () => {
    if (!activeLayer) return;
    if (activeLayer.maskCanvas) {
      updateDoc(activeDoc.id, (d) => ({
        ...d,
        layers: d.layers.map((l) =>
          l.id === activeLayer.id ? { ...l, editingMask: !l.editingMask } : l
        ),
      }));
      return;
    }
    commitHistory(activeDoc.id, 'Add Layer Mask', (d) => ({
      ...d,
      layers: d.layers.map((l) => {
        if (l.id !== activeLayer.id) return l;
        const m = createOffscreenCanvas(l.width, l.height);
        const ctx = m.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, m.width, m.height);
          if (d.selection) {
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, m.width, m.height);
            ctx.save();
            applySelectionClip(ctx, d.selection, l.x, l.y);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, m.width, m.height);
            ctx.restore();
          }
        }
        return { ...l, maskCanvas: m, maskEnabled: true, editingMask: true };
      }),
    }));
    showToast('Maska sloja dodata! Crtajte crnom bojom da sakrijete ili belom da otkrijete.');
  };

  const handleDeleteLayer = () => {
    if (activeDoc.layers.length <= 1) {
      showToast('Dokument mora imati najmanje jedan sloj.');
      return;
    }
    commitHistory(activeDoc.id, 'Delete Layer', (d) => {
      const next = d.layers.filter((l) => l.id !== d.activeLayerId);
      return { ...d, layers: next, activeLayerId: next[0].id };
    });
  };

  const handleMergeDown = () => {
    const idx = activeDoc.layers.findIndex((l) => l.id === activeDoc.activeLayerId);
    if (idx < 0 || idx === activeDoc.layers.length - 1) {
      showToast('Nema donjeg sloja za spajanje.');
      return;
    }
    commitHistory(activeDoc.id, 'Merge Down', (d) => {
      const top = d.layers[idx];
      const bot = d.layers[idx + 1];
      const c = createOffscreenCanvas(d.width, d.height);
      const ctx = c.getContext('2d');
      if (ctx) {
        renderLayerToContext(ctx, bot, true);
        renderLayerToContext(ctx, top, true);
      }
      const merged: Layer = {
        id: bot.id,
        name: bot.name,
        kind: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x: 0,
        y: 0,
        width: d.width,
        height: d.height,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        canvas: c,
      };
      const next = [...d.layers];
      next.splice(idx, 2, merged);
      return { ...d, layers: next, activeLayerId: merged.id };
    });
  };

  const handleFlattenImage = () => {
    commitHistory(activeDoc.id, 'Flatten Image', (d) => {
      const c = createOffscreenCanvas(d.width, d.height);
      compositeDocument({ ...d, channelFilter: 'RGB' }, c);
      const flat: Layer = {
        id: `flat-${Date.now()}`,
        name: 'Background',
        kind: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x: 0,
        y: 0,
        width: d.width,
        height: d.height,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        canvas: c,
      };
      return { ...d, layers: [flat], activeLayerId: flat.id };
    });
  };

  const handleRasterizeLayer = () => {
    if (!activeLayer || activeLayer.kind === 'raster') return;
    commitHistory(activeDoc.id, 'Rasterize Layer', (d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.id === activeLayer.id ? bakeLayerToRaster(l, d.width, d.height) : l
      ),
    }));
  };

  // Free Transform (Ctrl+T)
  const enterFreeTransform = () => {
    if (!activeLayer || activeLayer.locked) return;
    setFreeTransformSnapshot({
      layerId: activeLayer.id,
      x: activeLayer.x,
      y: activeLayer.y,
      width: activeLayer.width,
      height: activeLayer.height,
      rotation: activeLayer.rotation,
    });
  };

  const commitFreeTransform = () => {
    if (!freeTransformSnapshot) return;
    commitHistory(activeDoc.id, 'Free Transform', (d) => ({ ...d }));
    setFreeTransformSnapshot(null);
  };

  const cancelFreeTransform = () => {
    if (!freeTransformSnapshot) return;
    const snap = freeTransformSnapshot;
    updateDoc(activeDoc.id, (d) => ({
      ...d,
      layers: d.layers.map((l) =>
        l.id === snap.layerId
          ? { ...l, x: snap.x, y: snap.y, width: snap.width, height: snap.height, rotation: snap.rotation }
          : l
      ),
    }));
    setFreeTransformSnapshot(null);
  };

  const handleApplyFilter = (
    filter:
      | 'blur'
      | 'sharpen'
      | 'noise'
      | 'distort'
      | 'oil-paint'
      | 'posterize'
      | 'emboss'
      | 'sepia'
      | 'grayscale'
      | 'invert'
      | 'auto-contrast'
  ) => {
    if (!activeLayer || activeLayer.kind !== 'raster' || !activeLayer.canvas) {
      showToast('Filteri se primenjuju na rasterski sloj.');
      return;
    }
    commitHistory(activeDoc.id, `Filter: ${filter}`, (d) => {
      const l = d.layers.find((x) => x.id === d.activeLayerId);
      if (l?.canvas) applyPixelFilter(l.canvas, filter);
      return { ...d };
    });
  };

  const handleTransformLayer = (mode: 'flip-h' | 'flip-v' | 'rotate-90') => {
    if (!activeLayer || activeLayer.kind !== 'raster' || !activeLayer.canvas) return;
    commitHistory(activeDoc.id, `Transform: ${mode}`, (d) => {
      const l = d.layers.find((x) => x.id === d.activeLayerId);
      if (!l?.canvas) return d;
      const src = cloneCanvas(l.canvas);
      if (mode === 'rotate-90') {
        const dst = createOffscreenCanvas(src.height, src.width);
        const ctx = dst.getContext('2d');
        if (ctx) {
          ctx.translate(dst.width / 2, dst.height / 2);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(src, -src.width / 2, -src.height / 2);
        }
        return {
          ...d,
          layers: d.layers.map((item) =>
            item.id === l.id
              ? { ...item, canvas: dst, width: dst.width, height: dst.height }
              : item
          ),
        };
      }
      const ctx = l.canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, l.canvas.width, l.canvas.height);
        ctx.save();
        ctx.translate(
          mode === 'flip-h' ? l.canvas.width : 0,
          mode === 'flip-v' ? l.canvas.height : 0
        );
        ctx.scale(mode === 'flip-h' ? -1 : 1, mode === 'flip-v' ? -1 : 1);
        ctx.drawImage(src, 0, 0);
        ctx.restore();
      }
      return { ...d };
    });
  };

  const handleApplyCrop = () => {
    if (!cropDraft || cropDraft.width < 16 || cropDraft.height < 16) {
      setCropDraft(null);
      return;
    }
    const cw = Math.round(cropDraft.width);
    const ch = Math.round(cropDraft.height);
    const cx = Math.round(cropDraft.x);
    const cy = Math.round(cropDraft.y);

    commitHistory(activeDoc.id, 'Crop', (d) => {
      const newLayers = d.layers.map((l) => {
        if (l.kind === 'raster' && l.canvas) {
          const dst = createOffscreenCanvas(cw, ch);
          dst.getContext('2d')?.drawImage(l.canvas, l.x - cx, l.y - cy);
          return { ...l, x: 0, y: 0, width: cw, height: ch, canvas: dst };
        }
        return { ...l, x: l.x - cx, y: l.y - cy };
      });
      return { ...d, width: cw, height: ch, layers: newLayers, selection: null };
    });
    setCropDraft(null);
    setActiveTool('move');
  };

  const handleResizeDoc = (newW: number, newH: number) => {
    commitHistory(activeDoc.id, `Image Size (${newW}×${newH})`, (d) => {
      const sx = newW / d.width;
      const sy = newH / d.height;
      const nextLayers = d.layers.map((l) => {
        if (l.kind === 'raster' && l.canvas) {
          const nw = Math.max(1, Math.round(l.width * sx));
          const nh = Math.max(1, Math.round(l.height * sy));
          const dst = createOffscreenCanvas(nw, nh);
          dst.getContext('2d')?.drawImage(l.canvas, 0, 0, nw, nh);
          return {
            ...l,
            x: Math.round(l.x * sx),
            y: Math.round(l.y * sy),
            width: nw,
            height: nh,
            canvas: dst,
          };
        }
        return {
          ...l,
          x: Math.round(l.x * sx),
          y: Math.round(l.y * sy),
          width: Math.round(l.width * sx),
          height: Math.round(l.height * sy),
        };
      });
      return { ...d, width: newW, height: newH, layers: nextLayers, selection: null };
    });
    setModal(null);
  };

  const getCompositeBase64 = (): { imageBase64: string; mimeType: string } => {
    const tmp = createOffscreenCanvas(
      Math.min(640, activeDoc.width),
      Math.min(640, Math.round((activeDoc.height / activeDoc.width) * Math.min(640, activeDoc.width)))
    );
    const full = createOffscreenCanvas(activeDoc.width, activeDoc.height);
    compositeDocument({ ...activeDoc, channelFilter: 'RGB' }, full);
    tmp.getContext('2d')?.drawImage(full, 0, 0, tmp.width, tmp.height);
    const url = tmp.toDataURL('image/jpeg', 0.85);
    return { imageBase64: url.split(',')[1], mimeType: 'image/jpeg' };
  };

  const handleSelectSubject = async () => {
    showToast('Select Subject...');
    try {
      const { imageBase64, mimeType } = getCompositeBase64();
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'select_subject', imageBase64, mimeType }),
      });
      if (res.ok) {
        const data = await res.json();
        const box = data.result;
        if (box && typeof box.x === 'number') {
          updateDoc(activeDoc.id, (d) => ({
            ...d,
            selection: {
              type: 'rect',
              x: (box.x / 1000) * d.width,
              y: (box.y / 1000) * d.height,
              width: Math.max(40, (box.width / 1000) * d.width),
              height: Math.max(40, (box.height / 1000) * d.height),
            },
          }));
          showToast(`Subject: ${box.label || 'Detected'}`);
          return;
        }
      }
    } catch {
      // Fallback below
    }

    updateDoc(activeDoc.id, (d) => ({
      ...d,
      selection: {
        type: 'rect',
        x: Math.round(d.width * 0.2),
        y: Math.round(d.height * 0.12),
        width: Math.round(d.width * 0.6),
        height: Math.round(d.height * 0.76),
      },
    }));
    showToast('Subject selected.');
  };

  const handleRemoveBackground = async () => {
    if (!activeLayer || activeLayer.kind !== 'raster' || !activeLayer.canvas) {
      showToast('Select a raster layer to remove background.');
      return;
    }
    const subjectBox = activeDoc.selection
      ? {
          x: activeDoc.selection.x - activeLayer.x,
          y: activeDoc.selection.y - activeLayer.y,
          width: activeDoc.selection.width,
          height: activeDoc.selection.height,
        }
      : undefined;

    commitHistory(activeDoc.id, 'Remove Background', (d) => {
      const l = d.layers.find((x) => x.id === d.activeLayerId);
      if (l?.canvas) removeBackgroundFromCanvas(l.canvas, subjectBox, 56);
      return { ...d };
    });
    showToast('Background removed.');
  };

  const handleNeuralSuggestion = async (
    stylePrompt: string
  ): Promise<(Partial<LayerAdjustments> & { summary?: string }) | null> => {
    try {
      const { imageBase64, mimeType } = getCompositeBase64();
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'neural_filter', imageBase64, mimeType, prompt: stylePrompt }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Gemini analysis unavailable.');
        return null;
      }
      return data.result;
    } catch {
      showToast('AI service connection failed.');
      return null;
    }
  };

  const handleGenerativeExecute = async (
    mode: 'fill' | 'expand',
    prompt: string,
    expandPadding: number
  ) => {
    let primaryColor = foregroundColor;
    let secondaryColor = backgroundColor;
    let textureMode = 'cloud';
    let opacity = 0.78;

    try {
      const { imageBase64, mimeType } = getCompositeBase64();
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'generative_fill', imageBase64, mimeType, prompt }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.result?.primaryColor) {
          primaryColor = data.result.primaryColor;
          secondaryColor = data.result.secondaryColor || secondaryColor;
          textureMode = data.result.textureMode || 'cloud';
          opacity = data.result.opacity || 0.78;
        }
      }
    } catch {
      // Local fallback
    }

    if (mode === 'fill') {
      commitHistory(activeDoc.id, `Generative Fill`, (d) => {
        const target = d.layers.find((l) => l.id === d.activeLayerId);
        if (!target?.canvas) return d;
        const region = d.selection || {
          type: 'ellipse',
          x: Math.round(d.width * 0.25),
          y: Math.round(d.height * 0.25),
          width: Math.round(d.width * 0.5),
          height: Math.round(d.height * 0.5),
        };
        applyGenerativeFillCanvas(
          target.canvas,
          { ...region, x: region.x - target.x, y: region.y - target.y },
          primaryColor,
          secondaryColor,
          textureMode,
          opacity
        );
        return { ...d };
      });
      showToast('Generative Fill applied.');
      return;
    }

    commitHistory(activeDoc.id, `Generative Expand (+${expandPadding}px)`, (d) => {
      const nw = d.width + expandPadding * 2;
      const nh = d.height + expandPadding * 2;
      const bgCanvas = createOffscreenCanvas(nw, nh);
      const bctx = bgCanvas.getContext('2d');
      const fullOld = createOffscreenCanvas(d.width, d.height);
      compositeDocument({ ...d, channelFilter: 'RGB' }, fullOld);
      if (bctx) {
        bctx.save();
        bctx.filter = 'blur(26px)';
        bctx.drawImage(fullOld, 0, 0, nw, nh);
        bctx.restore();
        bctx.fillStyle = primaryColor;
        bctx.globalAlpha = 0.14;
        bctx.fillRect(0, 0, nw, nh);
      }

      const extLayer: Layer = {
        id: `expand-bg-${Date.now()}`,
        name: 'Generative Expand',
        kind: 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x: 0,
        y: 0,
        width: nw,
        height: nh,
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        canvas: bgCanvas,
      };

      const shifted = d.layers.map((l) => ({
        ...l,
        x: l.x + expandPadding,
        y: l.y + expandPadding,
      }));

      return { ...d, width: nw, height: nh, layers: [...shifted, extLayer], selection: null };
    });
    showToast(`Expanded canvas by ${expandPadding}px.`);
  };

  const handleSaveProject = () => {
    const payload = {
      name: activeDoc.name.endsWith('.psd.json')
        ? activeDoc.name
        : `${activeDoc.name.replace(/\.[^/.]+$/, '')}.psd.json`,
      width: activeDoc.width,
      height: activeDoc.height,
      layers: serializeLayers(activeDoc.layers),
    };
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = payload.name;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Saved ${payload.name}`);
  };

  const handleExportFile = (
    format: 'png' | 'jpeg' | 'webp' | 'psd-json',
    quality: number,
    fileName: string
  ) => {
    if (format === 'psd-json') {
      handleSaveProject();
      setModal(null);
      return;
    }
    const out = createOffscreenCanvas(activeDoc.width, activeDoc.height);
    if (format === 'jpeg') {
      const ctx = out.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, out.width, out.height);
      }
    }
    compositeDocument(activeDoc, out);
    const mime =
      format === 'png' ? 'image/png' : format === 'webp' ? 'image/webp' : 'image/jpeg';
    const dataUrl = out.toDataURL(mime, quality);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${fileName}.${format === 'jpeg' ? 'jpg' : format}`;
    a.click();
    setModal(null);
    showToast(`Exported ${a.download}`);
  };

  const handleStrokePath = (pathId: string) => {
    const path = activeDoc.paths.find((p) => p.id === pathId);
    if (!path || path.points.length < 2) return;
    commitHistory(activeDoc.id, 'Stroke Path', (d) => {
      const target = d.layers.find((l) => l.id === d.activeLayerId);
      if (!target?.canvas) return d;
      const ctx = target.canvas.getContext('2d');
      if (!ctx) return d;
      for (let i = 1; i < path.points.length; i++) {
        paintBrushSegment(
          ctx,
          path.points[i - 1].x - target.x,
          path.points[i - 1].y - target.y,
          path.points[i].x - target.x,
          path.points[i].y - target.y,
          {
            color: foregroundColor,
            size: toolOptions.brushSize,
            hardness: toolOptions.brushHardness,
            opacity: toolOptions.brushOpacity,
            preset: toolOptions.brushPreset,
          }
        );
      }
      return { ...d };
    });
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isActive) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 't') {
        e.preventDefault();
        enterFreeTransform();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        updateDoc(activeDoc.id, (d) => ({ ...d, showRulers: !d.showRulers }));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        updateDoc(activeDoc.id, (d) => ({ ...d, selection: null }));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        updateDoc(activeDoc.id, (d) => ({
          ...d,
          selection: { type: 'rect', x: 0, y: 0, width: d.width, height: d.height },
        }));
        return;
      }
      if (e.key === 'Enter' && freeTransformSnapshot) {
        commitFreeTransform();
        return;
      }
      if (e.key === 'Escape' && freeTransformSnapshot) {
        cancelFreeTransform();
        return;
      }
      if (e.key === 'Enter' && cropDraft) {
        handleApplyCrop();
        return;
      }

      const keyMap: Record<string, ToolId> = {
        v: 'move',
        m: 'marquee',
        l: 'lasso',
        w: 'quick-select',
        c: 'crop',
        i: 'eyedropper',
        j: 'healing',
        b: 'brush',
        s: 'clone',
        e: 'eraser',
        g: 'gradient',
        r: 'blur',
        o: 'dodge',
        p: 'pen',
        t: 'type',
        u: 'shape-rect',
        k: 'remove-ai',
        h: 'hand',
        z: 'zoom',
      };
      const k = e.key.toLowerCase();
      if (keyMap[k] && !e.ctrlKey && !e.metaKey) {
        setLiquifyActive(false);
        setActiveTool(keyMap[k]);
      } else if (k === 'x') {
        setForegroundColor(backgroundColor);
        setBackgroundColor(foregroundColor);
      } else if (k === 'd') {
        setForegroundColor('#000000');
        setBackgroundColor('#FFFFFF');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col bg-[#282828] text-[#E8E8E8] overflow-hidden relative">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.json"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            handleFilesOpen(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <MenuBar
        showHome={showHome}
        onToggleHome={() => setShowHome((s) => !s)}
        workspacePreset={workspacePreset}
        onSelectWorkspace={handleSelectWorkspace}
        onNewDocument={() => setModal('new')}
        onOpenFile={() => fileInputRef.current?.click()}
        onSaveProject={handleSaveProject}
        onOpenExport={() => setModal('export')}
        onCloseTab={() => {
          if (documents.length <= 1) return;
          const remaining = documents.filter((d) => d.id !== activeDoc.id);
          setDocuments(remaining);
          setActiveDocId(remaining[0].id);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={activeDoc.historyIndex > 0}
        canRedo={activeDoc.historyIndex < activeDoc.history.length - 1}
        onFreeTransform={enterFreeTransform}
        onFlipHorizontal={() => handleTransformLayer('flip-h')}
        onFlipVertical={() => handleTransformLayer('flip-v')}
        onRotate90={() => handleTransformLayer('rotate-90')}
        onClearSelection={() => {
          if (!activeDoc.selection || !activeLayer?.canvas) return;
          commitHistory(activeDoc.id, 'Clear Selection', (d) => {
            const l = d.layers.find((x) => x.id === d.activeLayerId);
            if (!l?.canvas || !d.selection) return d;
            const ctx = l.canvas.getContext('2d');
            if (!ctx) return d;
            ctx.save();
            applySelectionClip(ctx, d.selection, l.x, l.y);
            ctx.clearRect(0, 0, l.canvas.width, l.canvas.height);
            ctx.restore();
            return { ...d };
          });
        }}
        onFillSelection={() => {
          if (!activeLayer?.canvas) return;
          commitHistory(activeDoc.id, 'Fill', (d) => {
            const l = d.layers.find((x) => x.id === d.activeLayerId);
            if (!l?.canvas) return d;
            const ctx = l.canvas.getContext('2d');
            if (!ctx) return d;
            ctx.save();
            applySelectionClip(ctx, d.selection, l.x, l.y);
            ctx.fillStyle = foregroundColor;
            ctx.fillRect(0, 0, l.canvas.width, l.canvas.height);
            ctx.restore();
            return { ...d };
          });
        }}
        onOpenResize={() => setModal('resize')}
        onApplyFilter={handleApplyFilter}
        onOpenCameraRaw={() => setModal('camera-raw')}
        onOpenNeuralFilters={() => setModal('neural')}
        onActivateLiquify={() => {
          setLiquifyActive(true);
          showToast('Liquify active — drag on image.');
        }}
        onNewRasterLayer={handleNewRasterLayer}
        onNewTextLayer={handleNewTextLayer}
        onDuplicateLayer={handleDuplicateLayer}
        onAddLayerMask={handleAddLayerMask}
        onOpenLayerStyle={() => setModal('layer-style')}
        onMergeDown={handleMergeDown}
        onFlattenImage={handleFlattenImage}
        onDeleteLayer={handleDeleteLayer}
        onRasterizeLayer={handleRasterizeLayer}
        onSelectAll={() =>
          updateDoc(activeDoc.id, (d) => ({
            ...d,
            selection: { type: 'rect', x: 0, y: 0, width: d.width, height: d.height },
          }))
        }
        onDeselect={() => updateDoc(activeDoc.id, (d) => ({ ...d, selection: null }))}
        onSelectSubject={handleSelectSubject}
        onRemoveBackground={handleRemoveBackground}
        onOpenGenerativeFill={() => setModal('gen-fill')}
        onOpenGenerativeExpand={() => setModal('gen-expand')}
        onZoomIn={() =>
          updateDoc(activeDoc.id, (d) => ({
            ...d,
            zoom: Math.min(4, Number((d.zoom * 1.25).toFixed(2))),
          }))
        }
        onZoomOut={() =>
          updateDoc(activeDoc.id, (d) => ({
            ...d,
            zoom: Math.max(0.15, Number((d.zoom * 0.8).toFixed(2))),
          }))
        }
        onZoomFit={() =>
          updateDoc(activeDoc.id, (d) => ({
            ...d,
            zoom: Math.min(0.75, Number((600 / Math.max(d.width, d.height)).toFixed(2))),
            panX: 0,
            panY: 0,
          }))
        }
        onZoom100={() => updateDoc(activeDoc.id, (d) => ({ ...d, zoom: 1, panX: 0, panY: 0 }))}
        showRulers={activeDoc.showRulers}
        onToggleRulers={() => updateDoc(activeDoc.id, (d) => ({ ...d, showRulers: !d.showRulers }))}
        showGrid={activeDoc.showGrid}
        onToggleGrid={() => updateDoc(activeDoc.id, (d) => ({ ...d, showGrid: !d.showGrid }))}
        showCheckerboard={activeDoc.showCheckerboard}
        onToggleCheckerboard={() =>
          updateDoc(activeDoc.id, (d) => ({ ...d, showCheckerboard: !d.showCheckerboard }))
        }
        visiblePanels={visiblePanels}
        onTogglePanel={(p) => setVisiblePanels((prev) => ({ ...prev, [p]: !prev[p] }))}
        onResetWorkspace={() => handleSelectWorkspace('Essentials')}
        onOpenHelp={() => setModal('help')}
        showCoach={showCoach}
        onToggleCoach={onToggleCoach}
        onSwitchApp={onSwitchApp}
        onOpenDeviceSelector={onOpenDeviceSelector}
      />

      {showHome ? (
        <HomeScreen
          documents={documents}
          onOpenDocument={(id) => {
            setActiveDocId(id);
            setShowHome(false);
          }}
          onNewDocument={() => setModal('new')}
          onOpenFromDisk={() => fileInputRef.current?.click()}
          onCreatePreset={(name, w, h, bg) => {
            const id = `doc-${Date.now()}`;
            const doc = createBlankDoc(id, name, w, h, bg);
            setDocuments((prev) => [...prev, doc]);
            setActiveDocId(id);
            setShowHome(false);
          }}
        />
      ) : (
        <>
          <OptionsBar
            activeTool={activeTool}
            options={toolOptions}
            onChangeOptions={(patch) => setToolOptions((prev) => ({ ...prev, ...patch }))}
            hasCropDraft={Boolean(cropDraft)}
            onApplyCrop={handleApplyCrop}
            onCancelCrop={() => setCropDraft(null)}
            selection={activeDoc.selection}
            onDeselect={() => updateDoc(activeDoc.id, (d) => ({ ...d, selection: null }))}
            onSelectSubject={handleSelectSubject}
            onRemoveBackground={handleRemoveBackground}
            onOpenGenerativeFill={() => setModal('gen-fill')}
            hasActivePath={Boolean(activeDoc.activePathId)}
            onStrokePenPath={() => {
              if (activeDoc.activePathId) handleStrokePath(activeDoc.activePathId);
            }}
            onClearPenPath={() =>
              updateDoc(activeDoc.id, (d) => ({
                ...d,
                paths: d.paths.filter((p) => p.id !== d.activePathId),
                activePathId: null,
              }))
            }
            liquifyActive={liquifyActive}
            onExitLiquify={() => setLiquifyActive(false)}
            freeTransformActive={Boolean(freeTransformSnapshot)}
            activeLayer={activeLayer}
            onUpdateTransform={(patch) => {
              if (!activeLayer) return;
              updateDoc(activeDoc.id, (d) => ({
                ...d,
                layers: d.layers.map((l) => (l.id === activeLayer.id ? { ...l, ...patch } : l)),
              }));
            }}
            onCommitTransform={commitFreeTransform}
            onCancelTransform={cancelFreeTransform}
            cloneSource={cloneSource}
          />

          <div className="flex-1 flex min-h-0 min-w-0">
            <ToolDock
              activeTool={activeTool}
              onSelectTool={(t) => {
                setLiquifyActive(false);
                setActiveTool(t);
              }}
              foregroundColor={foregroundColor}
              backgroundColor={backgroundColor}
              onSwapColors={() => {
                setForegroundColor(backgroundColor);
                setBackgroundColor(foregroundColor);
              }}
              onResetColors={() => {
                setForegroundColor('#000000');
                setBackgroundColor('#FFFFFF');
              }}
              onOpenColorPicker={(target) => setColorPickerTarget(target)}
            />

            <CanvasWorkspace
              documents={documents}
              activeDoc={activeDoc}
              onSelectDoc={setActiveDocId}
              onCloseDoc={(id) => {
                if (documents.length <= 1) return;
                const remaining = documents.filter((d) => d.id !== id);
                setDocuments(remaining);
                if (activeDocId === id) setActiveDocId(remaining[0].id);
              }}
              onNewDocument={() => setModal('new')}
              activeTool={activeTool}
              options={toolOptions}
              foregroundColor={foregroundColor}
              backgroundColor={backgroundColor}
              onPickForeground={setForegroundColor}
              onUpdateDoc={updateDoc}
              onCommitHistory={commitHistory}
              cropDraft={cropDraft}
              onSetCropDraft={setCropDraft}
              liquifyActive={liquifyActive}
              freeTransformActive={Boolean(freeTransformSnapshot)}
              onEnterFreeTransform={enterFreeTransform}
              onCommitTransform={commitFreeTransform}
              onDuplicateLayer={handleDuplicateLayer}
              onOpenLayerStyle={() => setModal('layer-style')}
              onDeselect={() => updateDoc(activeDoc.id, (d) => ({ ...d, selection: null }))}
              cloneSource={cloneSource}
              onSetCloneSource={setCloneSource}
              onCursorMove={setCursorCoords}
              onDropFiles={handleFilesOpen}
              onToast={showToast}
              onOpenGenerativeFill={() => setModal('gen-fill')}
              onOpenGenerativeExpand={() => setModal('gen-expand')}
              onSelectSubject={handleSelectSubject}
              onRemoveBackground={handleRemoveBackground}
            />

            <RightPanels
              doc={activeDoc}
              visiblePanels={visiblePanels}
              foregroundColor={foregroundColor}
              onPickForeground={setForegroundColor}
              options={toolOptions}
              onChangeOptions={(patch) => setToolOptions((prev) => ({ ...prev, ...patch }))}
              onUpdateDoc={updateDoc}
              onCommitHistory={commitHistory}
              onJumpHistory={jumpToHistory}
              onNewRasterLayer={handleNewRasterLayer}
              onNewTextLayer={handleNewTextLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onMergeDown={handleMergeDown}
              onAddLayerMask={handleAddLayerMask}
              onOpenLayerStyle={() => setModal('layer-style')}
              onStrokePath={handleStrokePath}
              onPathToSelection={(pathId) => {
                const path = activeDoc.paths.find((p) => p.id === pathId);
                if (!path || path.points.length < 3) return;
                const xs = path.points.map((p) => p.x);
                const ys = path.points.map((p) => p.y);
                updateDoc(activeDoc.id, (d) => ({
                  ...d,
                  selection: {
                    type: 'lasso',
                    x: Math.min(...xs),
                    y: Math.min(...ys),
                    width: Math.max(4, Math.max(...xs) - Math.min(...xs)),
                    height: Math.max(4, Math.max(...ys) - Math.min(...ys)),
                    points: path.points,
                  },
                }));
              }}
              onDeletePath={(pathId) =>
                updateDoc(activeDoc.id, (d) => ({
                  ...d,
                  paths: d.paths.filter((p) => p.id !== pathId),
                  activePathId: d.activePathId === pathId ? null : d.activePathId,
                }))
              }
            />
          </div>

          <StatusBar
            doc={activeDoc}
            cursor={cursorCoords}
            onChangeZoom={(z) => updateDoc(activeDoc.id, (d) => ({ ...d, zoom: z }))}
            onZoomFit={() =>
              updateDoc(activeDoc.id, (d) => ({
                ...d,
                zoom: Math.min(0.75, Number((600 / Math.max(d.width, d.height)).toFixed(2))),
                panX: 0,
                panY: 0,
              }))
            }
          />
        </>
      )}

      {toastMsg && (
        <div className="fixed bottom-10 right-12 bg-[#2C2C2C] border border-[#31A8FF] text-white px-3.5 py-2 rounded shadow-2xl text-[11.5px] z-50">
          {toastMsg}
        </div>
      )}

      {colorPickerTarget && (
        <ColorPickerModal
          title={
            colorPickerTarget === 'fg'
              ? 'Color Picker (Foreground Color)'
              : 'Color Picker (Background Color)'
          }
          initialColor={colorPickerTarget === 'fg' ? foregroundColor : backgroundColor}
          onCancel={() => setColorPickerTarget(null)}
          onConfirm={(hex) => {
            if (colorPickerTarget === 'fg') setForegroundColor(hex);
            else setBackgroundColor(hex);
            setColorPickerTarget(null);
          }}
        />
      )}

      {modal === 'new' && (
        <NewDocumentModal
          onClose={() => setModal(null)}
          onCreate={(name, w, h, bg) => {
            const id = `doc-${Date.now()}`;
            const doc = createBlankDoc(id, name, w, h, bg);
            setDocuments((prev) => [...prev, doc]);
            setActiveDocId(id);
            setShowHome(false);
            setModal(null);
          }}
        />
      )}

      {modal === 'export' && (
        <ExportModal
          docName={activeDoc.name}
          onClose={() => setModal(null)}
          onExport={handleExportFile}
        />
      )}

      {(modal === 'camera-raw' || modal === 'neural') && activeLayer && (
        <CameraRawModal
          mode={modal}
          initial={activeLayer.adjustments}
          onClose={() => setModal(null)}
          onRequestAiSuggestion={handleNeuralSuggestion}
          onApply={(adj, label) => {
            commitHistory(activeDoc.id, label, (d) => ({
              ...d,
              layers: d.layers.map((l) =>
                l.id === d.activeLayerId ? { ...l, adjustments: { ...adj } } : l
              ),
            }));
            setModal(null);
          }}
        />
      )}

      {modal === 'layer-style' && activeLayer && (
        <LayerStyleModal
          initial={activeLayer.effects || DEFAULT_LAYER_EFFECTS}
          onClose={() => setModal(null)}
          onApply={(fx: LayerEffects) => {
            commitHistory(activeDoc.id, 'Layer Style (fx)', (d) => ({
              ...d,
              layers: d.layers.map((l) =>
                l.id === d.activeLayerId ? { ...l, effects: fx } : l
              ),
            }));
            setModal(null);
          }}
        />
      )}

      {modal === 'resize' && (
        <ResizeModal
          width={activeDoc.width}
          height={activeDoc.height}
          onClose={() => setModal(null)}
          onResize={handleResizeDoc}
        />
      )}

      {(modal === 'gen-fill' || modal === 'gen-expand') && (
        <GenerativeModal
          mode={modal === 'gen-fill' ? 'fill' : 'expand'}
          hasSelection={Boolean(activeDoc.selection)}
          onClose={() => setModal(null)}
          onExecute={handleGenerativeExecute}
        />
      )}

      {modal === 'help' && <HelpModal onClose={() => setModal(null)} />}

      {showCoach && (
        <PhotoshopCoach
          activeTool={activeTool}
          onSelectTool={(t) => {
            setLiquifyActive(false);
            setShowHome(false);
            setActiveTool(t);
          }}
          onAddTextLayer={() => {
            setShowHome(false);
            handleNewTextLayer();
          }}
          onAddRasterLayer={() => {
            setShowHome(false);
            handleNewRasterLayer();
          }}
          onOpenCameraRaw={() => {
            setShowHome(false);
            setModal('camera-raw');
          }}
          onOpenExport={() => setModal('export')}
          onClose={onCloseCoach}
        />
      )}
    </div>
  );
};
