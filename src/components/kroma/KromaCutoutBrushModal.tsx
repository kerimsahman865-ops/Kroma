import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  Eye,
  Paintbrush,
  Redo2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface KromaCutoutBrushModalProps {
  isOpen: boolean;
  clipName: string;
  originalUrl: string;
  cutoutUrl: string;
  onClose: () => void;
  onSave: (newCutoutDataUrl: string) => void;
}

type BrushMode = 'erase' | 'restore';
type PreviewBg = 'checker' | 'dark' | 'white' | 'green';

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image.'));
    img.src = url;
  });
}

export const KromaCutoutBrushModal: React.FC<KromaCutoutBrushModalProps> = ({
  isOpen,
  clipName,
  originalUrl,
  cutoutUrl,
  onClose,
  onSave,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const isDrawingRef = useRef(false);

  const [mode, setMode] = useState<BrushMode>('erase');
  const [brushSize, setBrushSize] = useState(44);
  const [hardness, setHardness] = useState(65); // 0 soft .. 100 hard
  const [previewBg, setPreviewBg] = useState<PreviewBg>('checker');
  const [zoom, setZoom] = useState(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [ready, setReady] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef(-1);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncUndoRedo = () => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const pushSnapshot = useCallback(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const next = historyRef.current.slice(0, historyIdxRef.current + 1);
    next.push(snap);
    if (next.length > 14) next.shift();
    historyRef.current = next;
    historyIdxRef.current = next.length - 1;
    syncUndoRedo();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setReady(false);
    setShowOriginal(false);
    setZoom(1);

    (async () => {
      try {
        const [origImg, cutImg] = await Promise.all([
          loadImg(originalUrl),
          loadImg(cutoutUrl),
        ]);
        if (cancelled) return;

        const w = cutImg.naturalWidth || origImg.naturalWidth || 1000;
        const h = cutImg.naturalHeight || origImg.naturalHeight || 1000;
        setDims({ w, h });

        const origCanvas = document.createElement('canvas');
        origCanvas.width = w;
        origCanvas.height = h;
        const oCtx = origCanvas.getContext('2d');
        if (oCtx) {
          oCtx.drawImage(origImg, 0, 0, w, h);
        }
        originalCanvasRef.current = origCanvas;

        const canvas = displayCanvasRef.current;
        if (canvas) {
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(cutImg, 0, 0, w, h);
            historyRef.current = [ctx.getImageData(0, 0, w, h)];
            historyIdxRef.current = 0;
            syncUndoRedo();
          }
        }
        setReady(true);
      } catch {
        setReady(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, originalUrl, cutoutUrl]);

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    const canvas = displayCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    historyIdxRef.current -= 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncUndoRedo();
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    const canvas = displayCanvasRef.current;
    const ctx = canvas?.getContext('2d', { willReadFrequently: true });
    if (!canvas || !ctx) return;
    historyIdxRef.current += 1;
    ctx.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    syncUndoRedo();
  };

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
      scale: canvas.width / rect.width,
    };
  };

  const stampBrush = (x: number, y: number) => {
    const canvas = displayCanvasRef.current;
    const origCanvas = originalCanvasRef.current;
    if (!canvas || !origCanvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const r = Math.max(2, brushSize / 2);
    const innerR = Math.max(0, r * (hardness / 100) * 0.92);

    if (mode === 'erase') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      const grad = ctx.createRadialGradient(x, y, innerR, x, y, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      const size = Math.ceil(r * 2 + 2);
      const sx = Math.round(x - size / 2);
      const sy = Math.round(y - size / 2);

      const stamp = document.createElement('canvas');
      stamp.width = size;
      stamp.height = size;
      const sCtx = stamp.getContext('2d');
      if (!sCtx) return;

      sCtx.drawImage(origCanvas, sx, sy, size, size, 0, 0, size, size);
      sCtx.globalCompositeOperation = 'destination-in';
      const cx = x - sx;
      const cy = y - sy;
      const grad = sCtx.createRadialGradient(cx, cy, innerR, cx, cy, r);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      sCtx.fillStyle = grad;
      sCtx.beginPath();
      sCtx.arc(cx, cy, r, 0, Math.PI * 2);
      sCtx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(stamp, sx, sy);
      ctx.restore();
    }
  };

  const drawStrokeSegment = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const step = Math.max(1.5, brushSize * 0.14);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      stampBrush(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready || showOriginal) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawingRef.current = true;
    lastPointRef.current = { x: pt.x, y: pt.y };
    stampBrush(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (rect) {
      setCursorPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        visible: true,
      });
    }
    if (!isDrawingRef.current || !lastPointRef.current || showOriginal) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    if (!pt) return;
    drawStrokeSegment(lastPointRef.current, { x: pt.x, y: pt.y });
    lastPointRef.current = { x: pt.x, y: pt.y };
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    pushSnapshot();
  };

  const handleSave = () => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'));
    onClose();
  };

  if (!isOpen) return null;

  const canvasRect = displayCanvasRef.current?.getBoundingClientRect();
  const displayBrushPx =
    canvasRect && dims.w > 0 ? Math.max(8, (brushSize / dims.w) * canvasRect.width) : brushSize;

  const bgStyle: React.CSSProperties =
    previewBg === 'checker'
      ? {
          backgroundColor: '#1b1b20',
          backgroundImage:
            'linear-gradient(45deg, #2b2b33 25%, transparent 25%), linear-gradient(-45deg, #2b2b33 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2b2b33 75%), linear-gradient(-45deg, transparent 75%, #2b2b33 75%)',
          backgroundSize: '20px 20px',
          backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
        }
      : previewBg === 'white'
      ? { backgroundColor: '#ffffff' }
      : previewBg === 'green'
      ? { backgroundColor: '#00b140' }
      : { backgroundColor: '#070709' };

  return (
    <div className="fixed inset-0 z-[90] bg-[#08080A]/95 backdrop-blur-md flex flex-col select-none">
      {/* Top Toolbar */}
      <div className="h-14 px-4 bg-[#111114] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="text-xs font-semibold text-white truncate">
            Touch Up Cutout <span className="text-zinc-500 font-normal">· {clipName}</span>
          </div>

          <div className="h-4 w-px bg-white/[0.1] hidden sm:block" />

          {/* Erase / Restore Switch */}
          <div className="flex p-0.5 rounded-lg bg-[#09090B] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('erase')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                mode === 'erase'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                  : 'text-zinc-400 hover:text-white border border-transparent'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Erase</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('restore')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                mode === 'restore'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'text-zinc-400 hover:text-white border border-transparent'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          </div>
        </div>

        {/* Center Brush Controls */}
        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-400">Size</span>
            <input
              type="range"
              min={6}
              max={180}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="kroma-slider w-24"
            />
            <span className="font-mono text-[10.5px] text-zinc-200 w-8 tabular-nums">
              {brushSize}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-zinc-400">Hardness</span>
            <input
              type="range"
              min={0}
              max={100}
              value={hardness}
              onChange={(e) => setHardness(Number(e.target.value))}
              className="kroma-slider w-20"
            />
            <span className="font-mono text-[10.5px] text-zinc-200 w-8 tabular-nums">
              {hardness}%
            </span>
          </div>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            className="p-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            className="p-1.5 rounded-md text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onMouseDown={() => setShowOriginal(true)}
            onMouseUp={() => setShowOriginal(false)}
            onMouseLeave={() => setShowOriginal(false)}
            onTouchStart={() => setShowOriginal(true)}
            onTouchEnd={() => setShowOriginal(false)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
              showOriginal
                ? 'bg-white text-zinc-950 border-white'
                : 'bg-[#16161A] text-zinc-200 border-white/[0.1] hover:border-white/25'
            }`}
            title="Hold to view original photo"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Original</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.08] cursor-pointer ml-1"
            title="Cancel"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Cutout</span>
          </button>
        </div>
      </div>

      {/* Main Zoomable Canvas Area */}
      <div
        ref={viewportRef}
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.15 : -0.15;
          setZoom((z) => Math.max(0.5, Math.min(3.5, Number((z + delta).toFixed(2)))));
        }}
        onPointerLeave={() => setCursorPos((c) => ({ ...c, visible: false }))}
        className="flex-1 relative overflow-auto flex items-center justify-center p-8"
      >
        <div
          className="relative rounded-md shadow-2xl border border-white/[0.12] overflow-hidden shrink-0"
          style={{
            ...bgStyle,
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
            maxWidth: zoom === 1 ? '85vw' : undefined,
            maxHeight: zoom === 1 ? '72vh' : undefined,
          }}
        >
          <canvas
            ref={displayCanvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="block max-w-[82vw] max-h-[70vh] w-auto h-auto cursor-none touch-none"
          />

          {showOriginal && (
            <img
              src={originalUrl}
              alt="Original"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />
          )}
        </div>

        {/* Live Brush Ring Cursor */}
        {cursorPos.visible && !showOriginal && (
          <div
            className={`pointer-events-none fixed sm:absolute rounded-full border-2 shadow-sm -translate-x-1/2 -translate-y-1/2 z-40 ${
              mode === 'erase' ? 'border-rose-400 bg-rose-400/10' : 'border-emerald-400 bg-emerald-400/10'
            }`}
            style={{
              left: `${cursorPos.x}px`,
              top: `${cursorPos.y}px`,
              width: `${displayBrushPx}px`,
              height: `${displayBrushPx}px`,
            }}
          />
        )}
      </div>

      {/* Bottom Preview Backdrop & Zoom Bar */}
      <div className="h-11 px-4 bg-[#111114] border-t border-white/[0.08] flex items-center justify-between shrink-0 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-zinc-500">Preview BG:</span>
          {(
            [
              { id: 'checker', label: 'Transparent' },
              { id: 'dark', label: 'Dark' },
              { id: 'white', label: 'White' },
              { id: 'green', label: 'Green' },
            ] as { id: PreviewBg; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPreviewBg(opt.id)}
              className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer transition-colors ${
                previewBg === opt.id
                  ? 'bg-white/[0.15] border-white/30 text-white'
                  : 'bg-transparent border-white/[0.06] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="p-1 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[11px] text-zinc-300 w-11 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.25).toFixed(2))))}
            className="p-1 rounded hover:bg-white/[0.08] text-zinc-400 hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2 py-0.5 rounded border border-white/[0.08] text-[10.5px] text-zinc-300 hover:text-white cursor-pointer ml-1"
          >
            Fit
          </button>
        </div>
      </div>
    </div>
  );
};
