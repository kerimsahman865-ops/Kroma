import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_LAYER_EFFECTS,
  Layer,
  PsDocument,
  SelectionRegion,
  ToolId,
  ToolOptionsState,
} from '../types/photoshop';
import {
  applyCloneDab,
  applyDodgeBurnSpongeDab,
  applyHealingDab,
  applyLiquifyBrush,
  applyLocalBlurDab,
  applyPaintBucketFill,
  applySelectionClip,
  compositeDocument,
  computeQuickSelectionBox,
  inpaintRegion,
  paintBrushSegment,
  rgbToHex,
} from '../utils/canvasEngine';
import { RulersOverlay } from './RulersOverlay';

interface CanvasWorkspaceProps {
  documents: PsDocument[];
  activeDoc: PsDocument;
  onSelectDoc: (id: string) => void;
  onCloseDoc: (id: string) => void;
  onNewDocument: () => void;
  activeTool: ToolId;
  options: ToolOptionsState;
  foregroundColor: string;
  backgroundColor: string;
  onPickForeground: (hex: string) => void;
  onUpdateDoc: (docId: string, updater: (doc: PsDocument) => PsDocument) => void;
  onCommitHistory: (docId: string, label: string, mutate: (doc: PsDocument) => PsDocument) => void;
  cropDraft: { x: number; y: number; width: number; height: number } | null;
  onSetCropDraft: (rect: { x: number; y: number; width: number; height: number } | null) => void;
  liquifyActive: boolean;
  freeTransformActive: boolean;
  onEnterFreeTransform: () => void;
  onCommitTransform: () => void;
  onDuplicateLayer: () => void;
  onOpenLayerStyle: () => void;
  onDeselect: () => void;
  cloneSource: { x: number; y: number } | null;
  onSetCloneSource: (pt: { x: number; y: number } | null) => void;
  onCursorMove: (pt: { x: number; y: number } | null) => void;
  onDropFiles: (files: FileList) => void;
  onToast: (msg: string) => void;
  onOpenGenerativeFill: () => void;
  onOpenGenerativeExpand: () => void;
  onSelectSubject: () => void;
  onRemoveBackground: () => void;
}

export const CanvasWorkspace: React.FC<CanvasWorkspaceProps> = ({
  documents,
  activeDoc,
  onSelectDoc,
  onCloseDoc,
  onNewDocument,
  activeTool,
  options,
  foregroundColor,
  backgroundColor,
  onPickForeground,
  onUpdateDoc,
  onCommitHistory,
  cropDraft,
  onSetCropDraft,
  liquifyActive,
  freeTransformActive,
  onEnterFreeTransform,
  onCommitTransform,
  onDuplicateLayer,
  onOpenLayerStyle,
  onDeselect,
  cloneSource,
  onSetCloneSource,
  onCursorMove,
  onDropFiles,
  onToast,
  onOpenGenerativeFill,
  onOpenGenerativeExpand,
  onSelectSubject,
  onRemoveBackground,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragMode, setDragMode] = useState<string | null>(null);
  const [startPt, setStartPt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [lastPt, setLastPt] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [transformOrigin, setTransformOrigin] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
    rot: number;
  } | null>(null);
  const [panStart, setPanStart] = useState<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<{ x: number; y: number }[]>([]);
  const [polyPoints, setPolyPoints] = useState<{ x: number; y: number }[]>([]);
  const [gradientEnd, setGradientEnd] = useState<{ x: number; y: number } | null>(null);
  const [shapePreview, setShapePreview] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [cursorScreen, setCursorScreen] = useState<{ x: number; y: number } | null>(null);
  const [cursorDoc, setCursorDoc] = useState<{ x: number; y: number } | null>(null);
  const [canvasOffset, setCanvasOffset] = useState<{ left: number; top: number }>({ left: 60, top: 60 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const [removeStrokeBounds, setRemoveStrokeBounds] = useState<{
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
  } | null>(null);

  const [textDraft, setTextDraft] = useState<{ x: number; y: number; value: string } | null>(null);
  const [renderTick, setRenderTick] = useState(0);

  useEffect(() => {
    if (!displayCanvasRef.current) return;
    compositeDocument(activeDoc, displayCanvasRef.current);
  }, [activeDoc, renderTick]);

  // Measure canvas offset inside viewport for exact ruler tick alignment
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    const cv = displayCanvasRef.current;
    if (!vp || !cv) return;
    const vpRect = vp.getBoundingClientRect();
    const cvRect = cv.getBoundingClientRect();
    setCanvasOffset({
      left: cvRect.left - vpRect.left,
      top: cvRect.top - vpRect.top,
    });
  }, [activeDoc.zoom, activeDoc.panX, activeDoc.panY, activeDoc.width, activeDoc.height, activeDoc.showRulers]);

  const activeLayer: Layer | undefined = activeDoc.layers.find(
    (l) => l.id === activeDoc.activeLayerId
  );

  const toDocCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * activeDoc.width;
    const y = ((clientY - rect.top) / rect.height) * activeDoc.height;
    return { x, y };
  };

  const ensureEditableCanvas = (layer: Layer | undefined): HTMLCanvasElement | null => {
    if (!layer) return null;
    if (layer.locked) {
      onToast('Aktivni sloj je zaključan. Otključajte ga u Layers panelu.');
      return null;
    }
    if (layer.editingMask && layer.maskCanvas) {
      return layer.maskCanvas;
    }
    if (layer.kind !== 'raster' || !layer.canvas) {
      onToast('Izaberite rasterski sloj ili rasterizujte tekst/oblik.');
      return null;
    }
    return layer.canvas;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    if (e.button !== 0) return;
    const pt = toDocCoords(e.clientX, e.clientY);

    if (activeTool === 'hand') {
      setIsDragging(true);
      setDragMode('pan');
      setPanStart({ x: e.clientX, y: e.clientY, panX: activeDoc.panX, panY: activeDoc.panY });
      return;
    }

    if (activeTool === 'zoom') {
      const factor = e.altKey ? 0.8 : 1.25;
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        zoom: Math.max(0.15, Math.min(4, Number((doc.zoom * factor).toFixed(2)))),
      }));
      return;
    }

    if (activeTool === 'eyedropper') {
      const canvas = displayCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const px = Math.max(0, Math.min(activeDoc.width - 1, Math.round(pt.x)));
      const py = Math.max(0, Math.min(activeDoc.height - 1, Math.round(pt.y)));
      const d = ctx.getImageData(px, py, 1, 1).data;
      const hex = rgbToHex(d[0], d[1], d[2]);
      onPickForeground(hex);
      onToast(`Uzorkovana boja: ${hex.toUpperCase()}`);
      return;
    }

    if (activeTool === 'paint-bucket') {
      const targetCanvas = ensureEditableCanvas(activeLayer);
      if (!targetCanvas || !activeLayer) return;
      onCommitHistory(activeDoc.id, 'Paint Bucket Fill', (doc) => {
        const l = doc.layers.find((x) => x.id === doc.activeLayerId);
        const c = l?.editingMask ? l.maskCanvas : l?.canvas;
        if (c && l) {
          applyPaintBucketFill(c, pt.x - l.x, pt.y - l.y, foregroundColor, options.selectionTolerance);
        }
        return { ...doc };
      });
      return;
    }

    if (activeTool === 'type') {
      setTextDraft({ x: Math.round(pt.x), y: Math.round(pt.y), value: '' });
      return;
    }

    if (activeTool === 'poly-lasso') {
      // Close polygon if clicked near first point
      if (polyPoints.length > 2) {
        const first = polyPoints[0];
        if (Math.hypot(pt.x - first.x, pt.y - first.y) < 14 / activeDoc.zoom) {
          const xs = polyPoints.map((p) => p.x);
          const ys = polyPoints.map((p) => p.y);
          onUpdateDoc(activeDoc.id, (doc) => ({
            ...doc,
            selection: {
              type: 'lasso',
              x: Math.min(...xs),
              y: Math.min(...ys),
              width: Math.max(4, Math.max(...xs) - Math.min(...xs)),
              height: Math.max(4, Math.max(...ys) - Math.min(...ys)),
              points: polyPoints,
            },
          }));
          setPolyPoints([]);
          return;
        }
      }
      setPolyPoints((prev) => [...prev, pt]);
      return;
    }

    if (activeTool === 'pen') {
      onUpdateDoc(activeDoc.id, (doc) => {
        const currentPathId = doc.activePathId;
        const paths = [...doc.paths];
        let target = paths.find((p) => p.id === currentPathId);
        if (!target) {
          target = {
            id: `path-${Date.now()}`,
            name: `Path ${paths.length + 1}`,
            points: [],
            closed: false,
          };
          paths.push(target);
        } else {
          target = { ...target, points: [...target.points] };
          const idx = paths.findIndex((p) => p.id === target!.id);
          paths[idx] = target;
        }
        target.points.push({ x: Math.round(pt.x), y: Math.round(pt.y) });
        return { ...doc, paths, activePathId: target.id };
      });
      return;
    }

    if (activeTool === 'quick-select' || activeTool === 'magic-wand') {
      if (!activeLayer || activeLayer.kind !== 'raster' || !activeLayer.canvas) return;
      const lx = pt.x - activeLayer.x;
      const ly = pt.y - activeLayer.y;
      const box = computeQuickSelectionBox(activeLayer.canvas, lx, ly, options.selectionTolerance);
      if (box) {
        onUpdateDoc(activeDoc.id, (doc) => ({
          ...doc,
          selection: {
            ...box,
            x: box.x + activeLayer.x,
            y: box.y + activeLayer.y,
          },
        }));
      }
      return;
    }

    if (activeTool === 'move' || freeTransformActive) {
      if (!activeLayer || activeLayer.locked) {
        onToast('Sloj je zaključan.');
        return;
      }
      setIsDragging(true);
      setDragMode('move');
      setStartPt(pt);
      setLastPt({ x: activeLayer.x, y: activeLayer.y });
      return;
    }

    if (activeTool === 'marquee' || activeTool === 'ellipse-marquee') {
      setIsDragging(true);
      setDragMode('marquee');
      setStartPt(pt);
      const shape = activeTool === 'ellipse-marquee' ? 'ellipse' : 'rect';
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        selection: { type: shape, x: pt.x, y: pt.y, width: 1, height: 1 },
      }));
      return;
    }

    if (activeTool === 'lasso') {
      setIsDragging(true);
      setDragMode('lasso');
      setLassoPoints([pt]);
      return;
    }

    if (activeTool === 'crop') {
      setIsDragging(true);
      setDragMode('crop');
      setStartPt(pt);
      onSetCropDraft({ x: pt.x, y: pt.y, width: 1, height: 1 });
      return;
    }

    if (activeTool === 'gradient') {
      const targetCanvas = ensureEditableCanvas(activeLayer);
      if (!targetCanvas) return;
      setIsDragging(true);
      setDragMode('gradient');
      setStartPt(pt);
      setGradientEnd(pt);
      return;
    }

    if (activeTool.startsWith('shape-')) {
      setIsDragging(true);
      setDragMode('shape');
      setStartPt(pt);
      setShapePreview({ x: pt.x, y: pt.y, w: 0, h: 0 });
      return;
    }

    if (activeTool === 'clone' && e.altKey) {
      onSetCloneSource(pt);
      onToast(`Izvor kloniranja: (${Math.round(pt.x)}, ${Math.round(pt.y)})`);
      return;
    }

    const targetCanvas = ensureEditableCanvas(activeLayer);
    if (!targetCanvas || !activeLayer) return;

    if (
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
      ].includes(activeTool)
    ) {
      setIsDragging(true);
      setDragMode(liquifyActive ? 'liquify' : activeTool);
      setStartPt(pt);
      setLastPt(pt);

      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;
      const lx = pt.x - activeLayer.x;
      const ly = pt.y - activeLayer.y;

      if (activeTool === 'remove-ai') {
        const r = options.brushSize / 2;
        setRemoveStrokeBounds({ minX: lx - r, minY: ly - r, maxX: lx + r, maxY: ly + r });
      } else if (activeTool === 'brush' || activeTool === 'pencil' || activeTool === 'eraser') {
        ctx.save();
        applySelectionClip(ctx, activeDoc.selection, activeLayer.x, activeLayer.y);
        paintBrushSegment(ctx, lx, ly, lx + 0.1, ly + 0.1, {
          color: foregroundColor,
          size: options.brushSize,
          hardness: options.brushHardness,
          opacity: options.brushOpacity,
          preset: options.brushPreset,
          eraser: activeTool === 'eraser',
          pencil: activeTool === 'pencil',
        });
        ctx.restore();
        setRenderTick((t) => t + 1);
      } else if (activeTool === 'healing') {
        applyHealingDab(ctx, lx, ly, options.brushSize / 2);
        setRenderTick((t) => t + 1);
      } else if (activeTool === 'blur') {
        applyLocalBlurDab(ctx, lx, ly, options.brushSize / 2);
        setRenderTick((t) => t + 1);
      } else if (activeTool === 'dodge' || activeTool === 'burn' || activeTool === 'sponge') {
        applyDodgeBurnSpongeDab(
          ctx,
          lx,
          ly,
          options.brushSize / 2,
          activeTool,
          options.dodgeBurnStrength
        );
        setRenderTick((t) => t + 1);
      } else if (activeTool === 'clone' && cloneSource) {
        applyCloneDab(
          ctx,
          lx,
          ly,
          cloneSource.x - activeLayer.x,
          cloneSource.y - activeLayer.y,
          options.brushSize / 2,
          options.brushOpacity
        );
        setRenderTick((t) => t + 1);
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const vpRect = viewportRef.current?.getBoundingClientRect();
    if (vpRect) {
      setCursorScreen({ x: e.clientX - vpRect.left, y: e.clientY - vpRect.top });
    }
    const pt = toDocCoords(e.clientX, e.clientY);
    if (pt.x >= 0 && pt.x <= activeDoc.width && pt.y >= 0 && pt.y <= activeDoc.height) {
      const rounded = { x: Math.round(pt.x), y: Math.round(pt.y) };
      setCursorDoc(rounded);
      onCursorMove(rounded);
    } else {
      setCursorDoc(null);
      onCursorMove(null);
    }

    if (!isDragging || !dragMode) return;

    if (dragMode === 'pan' && panStart) {
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        panX: panStart.panX + (e.clientX - panStart.x),
        panY: panStart.panY + (e.clientY - panStart.y),
      }));
      return;
    }

    if (dragMode === 'move' && activeLayer) {
      const dx = pt.x - startPt.x;
      const dy = pt.y - startPt.y;
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        layers: doc.layers.map((l) =>
          l.id === activeLayer.id
            ? { ...l, x: Math.round(lastPt.x + dx), y: Math.round(lastPt.y + dy) }
            : l
        ),
      }));
      return;
    }

    if (dragMode === 'ft-scale' && activeLayer && transformOrigin) {
      const dx = pt.x - startPt.x;
      const dy = pt.y - startPt.y;
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        layers: doc.layers.map((l) =>
          l.id === activeLayer.id
            ? {
                ...l,
                width: Math.max(16, Math.round(transformOrigin.w + dx)),
                height: Math.max(16, Math.round(transformOrigin.h + dy)),
              }
            : l
        ),
      }));
      return;
    }

    if (dragMode === 'ft-rotate' && activeLayer) {
      const cx = activeLayer.x + activeLayer.width / 2;
      const cy = activeLayer.y + activeLayer.height / 2;
      const deg = Math.round((Math.atan2(pt.y - cy, pt.x - cx) * 180) / Math.PI + 90);
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        layers: doc.layers.map((l) =>
          l.id === activeLayer.id ? { ...l, rotation: deg } : l
        ),
      }));
      return;
    }

    if (dragMode === 'marquee') {
      const rx = Math.min(startPt.x, pt.x);
      const ry = Math.min(startPt.y, pt.y);
      const rw = Math.abs(pt.x - startPt.x);
      const rh = Math.abs(pt.y - startPt.y);
      const shape = activeTool === 'ellipse-marquee' ? 'ellipse' : 'rect';
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        selection: { type: shape, x: rx, y: ry, width: rw, height: rh },
      }));
      return;
    }

    if (dragMode === 'lasso') {
      setLassoPoints((prev) => [...prev, pt]);
      return;
    }

    if (dragMode === 'crop') {
      onSetCropDraft({
        x: Math.max(0, Math.min(startPt.x, pt.x)),
        y: Math.max(0, Math.min(startPt.y, pt.y)),
        width: Math.abs(pt.x - startPt.x),
        height: Math.abs(pt.y - startPt.y),
      });
      return;
    }

    if (dragMode === 'gradient') {
      setGradientEnd(pt);
      return;
    }

    if (dragMode === 'shape') {
      setShapePreview({
        x: Math.min(startPt.x, pt.x),
        y: Math.min(startPt.y, pt.y),
        w: Math.abs(pt.x - startPt.x),
        h: Math.abs(pt.y - startPt.y),
      });
      return;
    }

    const targetCanvas = activeLayer?.editingMask ? activeLayer.maskCanvas : activeLayer?.canvas;
    if (!targetCanvas || !activeLayer) return;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const lx0 = lastPt.x - activeLayer.x;
    const ly0 = lastPt.y - activeLayer.y;
    const lx1 = pt.x - activeLayer.x;
    const ly1 = pt.y - activeLayer.y;

    if (dragMode === 'remove-ai') {
      const r = options.brushSize / 2;
      setRemoveStrokeBounds((prev) =>
        prev
          ? {
              minX: Math.min(prev.minX, lx1 - r),
              minY: Math.min(prev.minY, ly1 - r),
              maxX: Math.max(prev.maxX, lx1 + r),
              maxY: Math.max(prev.maxY, ly1 + r),
            }
          : { minX: lx1 - r, minY: ly1 - r, maxX: lx1 + r, maxY: ly1 + r }
      );
      setLastPt(pt);
      return;
    }

    if (dragMode === 'brush' || dragMode === 'pencil' || dragMode === 'eraser') {
      ctx.save();
      applySelectionClip(ctx, activeDoc.selection, activeLayer.x, activeLayer.y);
      paintBrushSegment(ctx, lx0, ly0, lx1, ly1, {
        color: foregroundColor,
        size: options.brushSize,
        hardness: options.brushHardness,
        opacity: options.brushOpacity,
        preset: options.brushPreset,
        eraser: dragMode === 'eraser',
        pencil: dragMode === 'pencil',
      });
      ctx.restore();
    } else if (dragMode === 'healing') {
      applyHealingDab(ctx, lx1, ly1, options.brushSize / 2);
    } else if (dragMode === 'blur') {
      applyLocalBlurDab(ctx, lx1, ly1, options.brushSize / 2);
    } else if (dragMode === 'dodge' || dragMode === 'burn' || dragMode === 'sponge') {
      applyDodgeBurnSpongeDab(
        ctx,
        lx1,
        ly1,
        options.brushSize / 2,
        dragMode,
        options.dodgeBurnStrength
      );
    } else if (dragMode === 'liquify') {
      applyLiquifyBrush(targetCanvas, lx0, ly0, lx1, ly1, options.brushSize * 0.7);
    } else if (dragMode === 'clone' && cloneSource) {
      const dx = pt.x - startPt.x;
      const dy = pt.y - startPt.y;
      applyCloneDab(
        ctx,
        lx1,
        ly1,
        cloneSource.x + dx - activeLayer.x,
        cloneSource.y + dy - activeLayer.y,
        options.brushSize / 2,
        options.brushOpacity
      );
    }

    setLastPt(pt);
    setRenderTick((t) => t + 1);
  };

  const handlePointerUp = () => {
    if (!isDragging || !dragMode) return;
    setIsDragging(false);

    if (dragMode === 'lasso' && lassoPoints.length > 2) {
      const xs = lassoPoints.map((p) => p.x);
      const ys = lassoPoints.map((p) => p.y);
      onUpdateDoc(activeDoc.id, (doc) => ({
        ...doc,
        selection: {
          type: 'lasso',
          x: Math.min(...xs),
          y: Math.min(...ys),
          width: Math.max(4, Math.max(...xs) - Math.min(...xs)),
          height: Math.max(4, Math.max(...ys) - Math.min(...ys)),
          points: lassoPoints,
        },
      }));
      setLassoPoints([]);
    } else if (dragMode === 'move' && !freeTransformActive) {
      onCommitHistory(activeDoc.id, 'Move Layer', (doc) => doc);
    } else if (dragMode === 'gradient' && gradientEnd && activeLayer) {
      onCommitHistory(activeDoc.id, 'Gradient Fill', (doc) => {
        const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
        const c = layer?.editingMask ? layer.maskCanvas : layer?.canvas;
        if (!c || !layer) return doc;
        const ctx = c.getContext('2d');
        if (!ctx) return doc;
        ctx.save();
        applySelectionClip(ctx, doc.selection, layer.x, layer.y);
        const x0 = startPt.x - layer.x;
        const y0 = startPt.y - layer.y;
        const x1 = gradientEnd.x - layer.x;
        const y1 = gradientEnd.y - layer.y;
        const grad =
          options.gradientType === 'radial'
            ? ctx.createRadialGradient(x0, y0, 2, x0, y0, Math.max(10, Math.hypot(x1 - x0, y1 - y0)))
            : ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, foregroundColor);
        grad.addColorStop(1, backgroundColor);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.restore();
        return { ...doc };
      });
      setGradientEnd(null);
    } else if (dragMode === 'shape' && shapePreview && shapePreview.w > 4 && shapePreview.h > 4) {
      const box = shapePreview;
      const shapeType =
        activeTool === 'shape-circle'
          ? 'circle'
          : activeTool === 'shape-line'
          ? 'line'
          : activeTool === 'shape-star'
          ? 'star'
          : 'rect';
      onCommitHistory(activeDoc.id, `Shape: ${shapeType}`, (doc) => {
        const id = `shape-${Date.now()}`;
        const newLayer: Layer = {
          id,
          name:
            shapeType === 'rect'
              ? 'Rectangle 1'
              : shapeType === 'circle'
              ? 'Ellipse 1'
              : shapeType === 'star'
              ? 'Star 1'
              : 'Line 1',
          kind: 'shape',
          visible: true,
          locked: false,
          opacity: 100,
          fillOpacity: 100,
          blendMode: 'normal',
          x: Math.round(box.x),
          y: Math.round(box.y),
          width: Math.round(box.w),
          height: Math.round(box.h),
          rotation: 0,
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
          shapeData: {
            shapeType,
            fillColor: options.shapeFill,
            strokeColor: options.shapeStroke,
            strokeWidth: options.shapeStrokeWidth,
          },
        };
        return { ...doc, layers: [newLayer, ...doc.layers], activeLayerId: id };
      });
      setShapePreview(null);
    } else if (dragMode === 'remove-ai' && removeStrokeBounds && activeLayer?.canvas) {
      const b = removeStrokeBounds;
      onCommitHistory(activeDoc.id, 'Remove Tool', (doc) => {
        const layer = doc.layers.find((l) => l.id === doc.activeLayerId);
        if (!layer?.canvas) return doc;
        const region: SelectionRegion = {
          type: 'rect',
          x: Math.max(0, b.minX),
          y: Math.max(0, b.minY),
          width: Math.max(8, b.maxX - b.minX),
          height: Math.max(8, b.maxY - b.minY),
        };
        inpaintRegion(layer.canvas, region);
        return { ...doc };
      });
      setRemoveStrokeBounds(null);
      onToast('Objekat je uklonjen i stopljen sa pozadinom.');
    } else if (
      [
        'brush',
        'pencil',
        'eraser',
        'healing',
        'blur',
        'dodge',
        'burn',
        'sponge',
        'clone',
        'liquify',
      ].includes(dragMode)
    ) {
      const labelMap: Record<string, string> = {
        brush: 'Brush Tool',
        pencil: 'Pencil Tool',
        eraser: 'Eraser Tool',
        healing: 'Spot Healing Brush',
        blur: 'Blur Tool',
        dodge: 'Dodge Tool',
        burn: 'Burn Tool',
        sponge: 'Sponge Tool',
        clone: 'Clone Stamp',
        liquify: 'Liquify',
      };
      onCommitHistory(activeDoc.id, labelMap[dragMode] || 'Edit Layer', (doc) => ({ ...doc }));
    }

    setDragMode(null);
    setPanStart(null);
    setShapePreview(null);
    setTransformOrigin(null);
  };

  const commitTextDraft = () => {
    if (!textDraft || !textDraft.value.trim()) {
      setTextDraft(null);
      return;
    }
    const val = textDraft.value;
    const x = textDraft.x;
    const y = textDraft.y;
    onCommitHistory(activeDoc.id, `Type: ${val.slice(0, 14)}`, (doc) => {
      const id = `text-${Date.now()}`;
      const newLayer: Layer = {
        id,
        name: val.slice(0, 22),
        kind: 'text',
        visible: true,
        locked: false,
        opacity: 100,
        fillOpacity: 100,
        blendMode: 'normal',
        x,
        y,
        width: Math.max(200, val.length * options.fontSize * 0.65),
        height: Math.round(options.fontSize * 1.4),
        rotation: 0,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        effects: JSON.parse(JSON.stringify(DEFAULT_LAYER_EFFECTS)),
        textData: {
          text: val,
          fontFamily: options.fontFamily,
          fontSize: options.fontSize,
          fontWeight: options.fontWeight,
          color: foregroundColor,
          align: 'left',
        },
      };
      return { ...doc, layers: [newLayer, ...doc.layers], activeLayerId: id };
    });
    setTextDraft(null);
  };

  const showBrushRing =
    cursorScreen &&
    !freeTransformActive &&
    (liquifyActive ||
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
      ].includes(activeTool));

  const scaledW = activeDoc.width * activeDoc.zoom;
  const scaledH = activeDoc.height * activeDoc.zoom;
  const activePath = activeDoc.paths.find((p) => p.id === activeDoc.activePathId);

  return (
    <main className="flex-1 flex flex-col bg-[#282828] min-w-0 min-h-0 relative">
      {/* Authentic Photoshop Document Tabs Bar */}
      <div className="h-[28px] bg-[#2B2B2B] border-b border-[#1A1A1A] flex items-center px-1.5 gap-0.5 overflow-x-auto shrink-0">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc.id;
          return (
            <div
              key={doc.id}
              onClick={() => onSelectDoc(doc.id)}
              className={`h-full px-3 flex items-center gap-2 text-[11px] cursor-pointer transition-colors shrink-0 border-r border-[#1F1F1F] ${
                isActive
                  ? 'bg-[#424242] text-white font-medium border-t-2 border-t-[#31A8FF]'
                  : 'bg-[#2E2E2E] text-[#A8A8A8] hover:bg-[#383838] hover:text-[#E5E5E5]'
              }`}
            >
              <span className="truncate max-w-[145px]">{doc.name}</span>
              <span className="text-[10px] font-mono opacity-65 tabular-nums">
                @ {Math.round(doc.zoom * 100)}% ({doc.channelFilter}/8)
              </span>
              {documents.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseDoc(doc.id);
                  }}
                  title="Close tab"
                  className="text-[#999999] hover:text-white rounded p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={onNewDocument}
          title="New Document (Ctrl+N)"
          className="h-5 w-5 rounded flex items-center justify-center text-[#A0A0A0] hover:text-white hover:bg-[#3A3A3A] ml-1 shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Viewport Pasteboard */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onContextMenu={(e) => {
          e.preventDefault();
          const vpRect = viewportRef.current?.getBoundingClientRect();
          if (vpRect) {
            setContextMenu({ x: e.clientX - vpRect.left, y: e.clientY - vpRect.top });
          }
        }}
        onPointerLeave={() => {
          setCursorScreen(null);
          setCursorDoc(null);
          onCursorMove(null);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (e.dataTransfer.files?.length) onDropFiles(e.dataTransfer.files);
        }}
        className={`flex-1 relative overflow-hidden flex items-center justify-center bg-[#282828] ${
          activeTool === 'hand'
            ? 'cursor-grab active:cursor-grabbing'
            : activeTool === 'zoom'
            ? 'cursor-zoom-in'
            : activeTool === 'move'
            ? 'cursor-move'
            : activeTool === 'type'
            ? 'cursor-text'
            : 'cursor-crosshair'
        }`}
      >
        {/* Pixel Rulers */}
        {activeDoc.showRulers && (
          <RulersOverlay
            docWidth={activeDoc.width}
            docHeight={activeDoc.height}
            zoom={activeDoc.zoom}
            canvasOffsetLeft={canvasOffset.left}
            canvasOffsetTop={canvasOffset.top}
            cursor={cursorDoc}
          />
        )}

        <div
          className="relative shadow-[0_12px_40px_rgba(0,0,0,0.65)] ring-1 ring-[#161616]"
          style={{
            width: `${scaledW}px`,
            height: `${scaledH}px`,
            transform: `translate(${activeDoc.panX}px, ${activeDoc.panY}px)`,
          }}
        >
          <div
            className={`absolute inset-0 ${
              activeDoc.showCheckerboard ? 'ps-checkerboard' : 'bg-[#121212]'
            }`}
          />

          <canvas
            ref={displayCanvasRef}
            width={activeDoc.width}
            height={activeDoc.height}
            className="absolute inset-0 w-full h-full block"
          />

          {activeDoc.showGrid && (
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox={`0 0 ${activeDoc.width} ${activeDoc.height}`}
              preserveAspectRatio="none"
            >
              <defs>
                <pattern id="ps-grid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path
                    d="M 50 0 L 0 0 0 50"
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#ps-grid)" />
            </svg>
          )}

          {/* Free Transform (Ctrl+T) Interactive Box or Move Bounding Box */}
          {(freeTransformActive || activeTool === 'move') && activeLayer && (
            <div
              className="absolute border border-[#31A8FF] pointer-events-none"
              style={{
                left: `${activeLayer.x * activeDoc.zoom}px`,
                top: `${activeLayer.y * activeDoc.zoom}px`,
                width: `${activeLayer.width * activeDoc.zoom}px`,
                height: `${activeLayer.height * activeDoc.zoom}px`,
                transform: `rotate(${activeLayer.rotation}deg)`,
                transformOrigin: 'center center',
              }}
            >
              {/* 4 Corner Handles */}
              <div className="w-2 h-2 bg-white border border-[#31A8FF] -top-1 -left-1 absolute" />
              <div className="w-2 h-2 bg-white border border-[#31A8FF] -top-1 -right-1 absolute" />
              <div className="w-2 h-2 bg-white border border-[#31A8FF] -bottom-1 -left-1 absolute" />

              {/* Bottom-right interactive scale handle when Free Transform active */}
              <div
                onPointerDown={(e) => {
                  if (!freeTransformActive) return;
                  e.stopPropagation();
                  setIsDragging(true);
                  setDragMode('ft-scale');
                  setStartPt(toDocCoords(e.clientX, e.clientY));
                  setTransformOrigin({
                    x: activeLayer.x,
                    y: activeLayer.y,
                    w: activeLayer.width,
                    h: activeLayer.height,
                    rot: activeLayer.rotation,
                  });
                }}
                className={`w-2.5 h-2.5 bg-white border border-[#31A8FF] -bottom-1 -right-1 absolute ${
                  freeTransformActive ? 'pointer-events-auto cursor-nwse-resize' : ''
                }`}
              />

              {/* Top rotation knob when Free Transform active */}
              {freeTransformActive && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setIsDragging(true);
                    setDragMode('ft-rotate');
                  }}
                  title="Povucite za rotaciju sloja"
                  className="pointer-events-auto cursor-grab w-3 h-3 rounded-full bg-[#31A8FF] border border-white -top-6 left-1/2 -translate-x-1/2 absolute shadow"
                />
              )}
            </div>
          )}

          {/* Selection, Lasso, Polygonal Lasso, Crop, Path & Shape Overlays */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${activeDoc.width} ${activeDoc.height}`}
            preserveAspectRatio="none"
          >
            {activeDoc.selection && activeDoc.selection.type === 'rect' && (
              <rect
                x={activeDoc.selection.x}
                y={activeDoc.selection.y}
                width={activeDoc.selection.width}
                height={activeDoc.selection.height}
                fill="rgba(49,168,255,0.08)"
                stroke="#ffffff"
                strokeWidth={1.5 / activeDoc.zoom}
                strokeDasharray="6 4"
                className="marching-ants-stroke"
              />
            )}

            {activeDoc.selection && activeDoc.selection.type === 'ellipse' && (
              <ellipse
                cx={activeDoc.selection.x + activeDoc.selection.width / 2}
                cy={activeDoc.selection.y + activeDoc.selection.height / 2}
                rx={activeDoc.selection.width / 2}
                ry={activeDoc.selection.height / 2}
                fill="rgba(49,168,255,0.08)"
                stroke="#ffffff"
                strokeWidth={1.5 / activeDoc.zoom}
                strokeDasharray="6 4"
                className="marching-ants-stroke"
              />
            )}

            {activeDoc.selection &&
              activeDoc.selection.type === 'lasso' &&
              activeDoc.selection.points && (
                <polygon
                  points={activeDoc.selection.points.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="rgba(49,168,255,0.08)"
                  stroke="#ffffff"
                  strokeWidth={1.5 / activeDoc.zoom}
                  strokeDasharray="6 4"
                  className="marching-ants-stroke"
                />
              )}

            {lassoPoints.length > 1 && (
              <polyline
                points={lassoPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke="#31A8FF"
                strokeWidth={1.5 / activeDoc.zoom}
              />
            )}

            {polyPoints.length > 0 && (
              <>
                <polyline
                  points={polyPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#31A8FF"
                  strokeWidth={1.5 / activeDoc.zoom}
                />
                {polyPoints.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r={4 / activeDoc.zoom}
                    fill={idx === 0 ? '#31A8FF' : '#ffffff'}
                    stroke="#000000"
                    strokeWidth={1 / activeDoc.zoom}
                  />
                ))}
              </>
            )}

            {cropDraft && (
              <rect
                x={cropDraft.x}
                y={cropDraft.y}
                width={cropDraft.width}
                height={cropDraft.height}
                fill="rgba(49,168,255,0.08)"
                stroke="#31A8FF"
                strokeWidth={2 / activeDoc.zoom}
              />
            )}

            {gradientEnd && dragMode === 'gradient' && (
              <line
                x1={startPt.x}
                y1={startPt.y}
                x2={gradientEnd.x}
                y2={gradientEnd.y}
                stroke="#31A8FF"
                strokeWidth={2 / activeDoc.zoom}
              />
            )}

            {shapePreview && (
              <rect
                x={shapePreview.x}
                y={shapePreview.y}
                width={shapePreview.w}
                height={shapePreview.h}
                fill="rgba(49,168,255,0.18)"
                stroke="#31A8FF"
                strokeWidth={1.5 / activeDoc.zoom}
              />
            )}

            {removeStrokeBounds && (
              <rect
                x={removeStrokeBounds.minX}
                y={removeStrokeBounds.minY}
                width={removeStrokeBounds.maxX - removeStrokeBounds.minX}
                height={removeStrokeBounds.maxY - removeStrokeBounds.minY}
                fill="rgba(236, 72, 153, 0.25)"
                stroke="#EC4899"
                strokeWidth={1.5 / activeDoc.zoom}
              />
            )}

            {activePath && activePath.points.length > 0 && (
              <>
                <polyline
                  points={activePath.points.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#31A8FF"
                  strokeWidth={1.5 / activeDoc.zoom}
                />
                {activePath.points.map((p, idx) => (
                  <rect
                    key={idx}
                    x={p.x - 3 / activeDoc.zoom}
                    y={p.y - 3 / activeDoc.zoom}
                    width={6 / activeDoc.zoom}
                    height={6 / activeDoc.zoom}
                    fill="#ffffff"
                    stroke="#31A8FF"
                    strokeWidth={1 / activeDoc.zoom}
                  />
                ))}
              </>
            )}
          </svg>

          {/* Inline Type Tool Input */}
          {textDraft && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute z-30 bg-[#2A2A2A] border border-[#31A8FF] rounded p-1.5 shadow-xl flex items-center gap-1.5"
              style={{
                left: `${Math.min(scaledW - 240, Math.max(8, textDraft.x * activeDoc.zoom))}px`,
                top: `${Math.min(scaledH - 52, Math.max(8, textDraft.y * activeDoc.zoom))}px`,
              }}
            >
              <input
                type="text"
                autoFocus
                placeholder="Type text..."
                value={textDraft.value}
                onChange={(e) => setTextDraft({ ...textDraft, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTextDraft();
                  if (e.key === 'Escape') setTextDraft(null);
                }}
                className="bg-[#1C1C1C] border border-[#444444] rounded px-2 py-1 text-[12px] text-white outline-none w-44"
              />
              <button
                type="button"
                onClick={commitTextDraft}
                className="px-2 py-1 bg-[#1473E6] text-white rounded text-[11px] font-medium"
              >
                OK
              </button>
            </div>
          )}
        </div>

        {/* Live Brush Cursor Circle */}
        {showBrushRing && cursorScreen && (
          <div
            className="pointer-events-none absolute rounded-full border border-white/85 shadow-[0_0_0_1px_rgba(0,0,0,0.65)] z-30"
            style={{
              width: `${Math.max(6, options.brushSize * activeDoc.zoom)}px`,
              height: `${Math.max(6, options.brushSize * activeDoc.zoom)}px`,
              left: `${cursorScreen.x}px`,
              top: `${cursorScreen.y}px`,
              transform: 'translate(-50%, -50%)',
            }}
          />
        )}

        {/* Right-Click Canvas Context Menu */}
        {contextMenu && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
            className="absolute w-52 bg-[#2B2B2B] border border-[#484848] rounded shadow-2xl py-1 z-50 text-[11.5px]"
          >
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onEnterFreeTransform();
              }}
              className="w-full px-3 py-1.5 text-left text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white flex justify-between"
            >
              <span>Free Transform</span>
              <span className="font-mono text-[10px] opacity-75">Ctrl+T</span>
            </button>
            {freeTransformActive && (
              <button
                type="button"
                onClick={() => {
                  setContextMenu(null);
                  onCommitTransform();
                }}
                className="w-full px-3 py-1.5 text-left text-[#9FD3FF] hover:bg-[#1473E6] hover:text-white"
              >
                Commit Transform
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onDuplicateLayer();
              }}
              className="w-full px-3 py-1.5 text-left text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white"
            >
              Duplicate Layer
            </button>
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onOpenLayerStyle();
              }}
              className="w-full px-3 py-1.5 text-left text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white"
            >
              Blending Options (fx)...
            </button>
            <div className="my-1 border-t border-[#3E3E3E]" />
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onSelectSubject();
              }}
              className="w-full px-3 py-1.5 text-left text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white"
            >
              Select Subject
            </button>
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                onDeselect();
              }}
              className="w-full px-3 py-1.5 text-left text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white"
            >
              Deselect
            </button>
          </div>
        )}

        {/* Authentic Photoshop Floating Contextual Task Bar */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-[#2C2C2C]/95 backdrop-blur border border-[#474747] rounded-md px-2 py-1 shadow-2xl flex items-center gap-1.5 z-20"
        >
          <button
            type="button"
            onClick={onSelectSubject}
            className="px-2.5 py-1 rounded text-[11px] font-medium text-[#E5E5E5] hover:bg-[#3E3E3E] transition-colors whitespace-nowrap"
          >
            Select Subject
          </button>
          <button
            type="button"
            onClick={onRemoveBackground}
            className="px-2.5 py-1 rounded text-[11px] font-medium text-[#E5E5E5] hover:bg-[#3E3E3E] transition-colors whitespace-nowrap"
          >
            Remove Background
          </button>
          <div className="w-px h-4 bg-[#464646]" />
          <button
            type="button"
            onClick={onOpenGenerativeFill}
            className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#1473E6] hover:bg-[#0D66D0] text-white transition-colors whitespace-nowrap"
          >
            Generative Fill
          </button>
          <button
            type="button"
            onClick={onOpenGenerativeExpand}
            className="px-2.5 py-1 rounded text-[11px] font-medium text-[#9FD3FF] hover:bg-[#3E3E3E] transition-colors whitespace-nowrap"
          >
            Generative Expand
          </button>
        </div>
      </div>
    </main>
  );
};
