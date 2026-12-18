import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Palette,
  PenTool,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { SuiteAppId } from '../LauncherView';
import { MobileHeader } from './MobileHeader';

interface PhotoshopMobileAppProps {
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

type MobileToolTab = 'adjust' | 'filters' | 'crop' | 'draw' | 'text' | 'layers';

interface MobileLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  kind: 'image' | 'drawing' | 'text';
  text?: string;
  textColor?: string;
  textSize?: number;
  textX?: number;
  textY?: number;
}

const SAMPLE_PHOTO = '/src/assets/images/sample_alpine_landscape_1797363312519.jpg';

const MOBILE_FILTERS = [
  { id: 'none', label: 'Original', filter: '' },
  { id: 'vivid', label: 'Vivid', filter: 'saturate(1.4) contrast(1.15)' },
  { id: 'teal', label: 'Cinematic', filter: 'contrast(1.2) hue-rotate(185deg) saturate(1.1)' },
  { id: 'noir', label: 'Noir B&W', filter: 'grayscale(1) contrast(1.35)' },
  { id: 'warm', label: 'Kodak Warm', filter: 'sepia(0.3) saturate(1.25) brightness(1.05)' },
  { id: 'drama', label: 'Dramatic', filter: 'contrast(1.4) brightness(0.9) saturate(1.1)' },
  { id: 'vintage', label: 'Vintage', filter: 'sepia(0.55) contrast(0.9) brightness(1.1)' },
];

export const PhotoshopMobileApp: React.FC<PhotoshopMobileAppProps> = ({
  onSwitchApp,
  onOpenDeviceSelector,
}) => {
  const [activeTab, setActiveTab] = useState<MobileToolTab>('adjust');
  const [photoSrc, setPhotoSrc] = useState<string>(SAMPLE_PHOTO);
  const [selectedFilter, setSelectedFilter] = useState<string>('none');

  // Adjustments
  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);
  const [saturation, setSaturation] = useState<number>(100);
  const [warmth, setWarmth] = useState<number>(0);
  const [vignette, setVignette] = useState<number>(0);
  const [blur, setBlur] = useState<number>(0);

  // Drawing
  const [drawColor, setDrawColor] = useState<string>('#31A8FF');
  const [brushSize, setBrushSize] = useState<number>(12);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);

  // Crop / Aspect
  const [aspectRatio, setAspectRatio] = useState<'free' | '1:1' | '9:16' | '16:9' | '4:5'>('free');
  const [rotationDeg, setRotationDeg] = useState<number>(0);

  // Text overlay
  const [textInput, setTextInput] = useState<string>('MOJA FOTOGRAFIJA');
  const [textColor, setTextColor] = useState<string>('#FFFFFF');
  const [textSize, setTextSize] = useState<number>(36);
  const [textPos, setTextPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 }); // percentage

  // Layers
  const [layers, setLayers] = useState<MobileLayer[]>([
    { id: 'l-base', name: 'Pozadinska slika', visible: true, opacity: 100, kind: 'image' },
    { id: 'l-text', name: 'Tekst naslov', visible: true, opacity: 100, kind: 'text' },
  ]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPointerDownRef = useRef(false);

  // Render combined canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      // Calculate dimensions according to aspect ratio
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;

      if (aspectRatio === '1:1') {
        const s = Math.min(targetW, targetH);
        targetW = s;
        targetH = s;
      } else if (aspectRatio === '9:16') {
        targetW = Math.round(targetH * (9 / 16));
      } else if (aspectRatio === '16:9') {
        targetH = Math.round(targetW * (9 / 16));
      } else if (aspectRatio === '4:5') {
        targetW = Math.round(targetH * (4 / 5));
      }

      canvas.width = targetW;
      canvas.height = targetH;

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.save();

      // Rotation
      if (rotationDeg !== 0) {
        ctx.translate(targetW / 2, targetH / 2);
        ctx.rotate((rotationDeg * Math.PI) / 180);
        ctx.translate(-targetW / 2, -targetH / 2);
      }

      // Base Image with CSS filters
      const filterItem = MOBILE_FILTERS.find((f) => f.id === selectedFilter);
      let filterChain = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
      if (blur > 0) filterChain += ` blur(${blur}px)`;
      if (filterItem?.filter) filterChain += ` ${filterItem.filter}`;

      ctx.filter = filterChain;

      const baseLayer = layers.find((l) => l.kind === 'image');
      if (baseLayer?.visible) {
        ctx.globalAlpha = baseLayer.opacity / 100;
        const s = Math.max(targetW / img.naturalWidth, targetH / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        ctx.drawImage(img, (targetW - dw) / 2, (targetH - dh) / 2, dw, dh);
      }

      ctx.filter = 'none';

      // Warmth tint overlay
      if (warmth !== 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'color';
        ctx.fillStyle = warmth > 0 ? `rgba(255, 140, 20, ${Math.min(0.35, warmth / 150)})` : `rgba(30, 160, 255, ${Math.min(0.35, Math.abs(warmth) / 150)})`;
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
      }

      // Vignette overlay
      if (vignette > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const grad = ctx.createRadialGradient(targetW / 2, targetH / 2, targetH * 0.25, targetW / 2, targetH / 2, targetW * 0.65);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, vignette / 80)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
      }

      // Draw Drawing Canvas layer
      if (drawingCanvasRef.current) {
        ctx.save();
        ctx.drawImage(drawingCanvasRef.current, 0, 0, targetW, targetH);
        ctx.restore();
      }

      // Text Layer
      const textLayer = layers.find((l) => l.kind === 'text');
      if (textLayer?.visible && textInput.trim()) {
        ctx.save();
        ctx.globalAlpha = textLayer.opacity / 100;
        const scaledFont = Math.round((textSize / 100) * (targetW * 0.12));
        ctx.font = `bold ${scaledFont}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        const posX = (textPos.x / 100) * targetW;
        const posY = (textPos.y / 100) * targetH;
        ctx.fillText(textInput, posX, posY);
        ctx.restore();
      }

      ctx.restore();
    };
    img.src = photoSrc;
  }, [
    photoSrc,
    selectedFilter,
    brightness,
    contrast,
    saturation,
    warmth,
    vignette,
    blur,
    aspectRatio,
    rotationDeg,
    textInput,
    textColor,
    textSize,
    textPos,
    layers,
  ]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Handle Photo Upload
  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setPhotoSrc(url);
    }
  };

  // Export finished image
  const handleExport = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `Photoshop_Mobile_${Date.now()}.png`;
    a.click();
  };

  // Reset adjustments
  const handleResetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setWarmth(0);
    setVignette(0);
    setBlur(0);
    setSelectedFilter('none');
    setRotationDeg(0);
  };

  // Touch drawing handlers
  const handleTouchDrawStart = (e: React.TouchEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTab !== 'draw') return;
    isPointerDownRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    // init drawing layer canvas if needed
    if (!drawingCanvasRef.current) {
      const dc = document.createElement('canvas');
      dc.width = canvas.width;
      dc.height = canvas.height;
      drawingCanvasRef.current = dc;
    }
    const dctx = drawingCanvasRef.current.getContext('2d');
    if (!dctx) return;
    dctx.beginPath();
    dctx.moveTo(x, y);
    dctx.strokeStyle = drawColor;
    dctx.lineWidth = brushSize;
    dctx.lineCap = 'round';
    dctx.lineJoin = 'round';
  };

  const handleTouchDrawMove = (e: React.TouchEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPointerDownRef.current || activeTab !== 'draw' || !drawingCanvasRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    const dctx = drawingCanvasRef.current.getContext('2d');
    if (!dctx) return;
    dctx.lineTo(x, y);
    dctx.stroke();
    renderCanvas();
  };

  const handleTouchDrawEnd = () => {
    isPointerDownRef.current = false;
  };

  const clearDrawing = () => {
    if (drawingCanvasRef.current) {
      const dctx = drawingCanvasRef.current.getContext('2d');
      dctx?.clearRect(0, 0, drawingCanvasRef.current.width, drawingCanvasRef.current.height);
      renderCanvas();
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#121212] text-[#ECECEC] overflow-hidden select-none">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />

      {/* Mobile Top Header */}
      <MobileHeader
        currentApp="photoshop"
        title="Photoshop Mobile"
        badge="Camera Raw & Filteri"
        badgeColor="#31A8FF"
        onSwitchApp={onSwitchApp}
        onOpenDeviceSelector={onOpenDeviceSelector}
        rightAction={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-lg bg-[#272727] hover:bg-[#353535] text-white"
              title="Uvezi sliku iz galerije"
            >
              <Upload className="w-4 h-4 text-[#31A8FF]" />
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="px-2.5 py-1 rounded-lg bg-[#1473E6] hover:bg-[#0D66D0] text-white font-bold text-[11px] flex items-center gap-1 shadow-md"
              title="Sačuvaj u galeriju (PNG)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Sačuvaj</span>
            </button>
          </div>
        }
      />

      {/* Main Touch Canvas Viewport */}
      <div className="flex-1 bg-[#0A0A0A] flex items-center justify-center p-2 min-h-0 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          onTouchStart={handleTouchDrawStart}
          onTouchMove={handleTouchDrawMove}
          onTouchEnd={handleTouchDrawEnd}
          onMouseDown={handleTouchDrawStart}
          onMouseMove={handleTouchDrawMove}
          onMouseUp={handleTouchDrawEnd}
          className="max-w-full max-h-full object-contain shadow-2xl rounded-sm"
        />

        {/* Quick Reset Floating Pill */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetAdjustments}
            className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[10.5px] font-medium text-white flex items-center gap-1 shadow-md hover:bg-black/80"
          >
            <Undo2 className="w-3 h-3 text-[#31A8FF]" />
            <span>Poništi izmene</span>
          </button>
        </div>
      </div>

      {/* Tool Drawer (Adjust / Filters / Crop / Draw / Text / Layers) */}
      <div className="bg-[#1C1C1C] border-t border-[#2C2C2C] flex flex-col shrink-0 z-20">
        {/* Tool Category Sub-panel */}
        <div className="p-3.5 max-h-44 overflow-y-auto">
          {activeTab === 'adjust' && (
            <div className="space-y-3">
              {[
                { label: 'Svetlost (Brightness)', val: brightness, set: setBrightness, min: 30, max: 180, unit: '%' },
                { label: 'Kontrast (Contrast)', val: contrast, set: setContrast, min: 40, max: 180, unit: '%' },
                { label: 'Zasićenost (Saturation)', val: saturation, set: setSaturation, min: 0, max: 220, unit: '%' },
                { label: 'Toplina (Warmth)', val: warmth, set: setWarmth, min: -60, max: 60, unit: '' },
                { label: 'Vinjeta (Vignette)', val: vignette, set: setVignette, min: 0, max: 80, unit: '%' },
                { label: 'Zamućenje (Blur)', val: blur, set: setBlur, min: 0, max: 15, unit: 'px' },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-3 text-[11.5px]">
                  <span className="text-[#C0C0C0] w-36 truncate">{item.label}</span>
                  <input
                    type="range"
                    min={item.min}
                    max={item.max}
                    value={item.val}
                    onChange={(e) => item.set(Number(e.target.value))}
                    className="flex-1 accent-[#31A8FF] h-1.5"
                  />
                  <span className="w-10 text-right font-mono tabular-nums text-[#31A8FF] text-[11px]">
                    {item.val}
                    {item.unit}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'filters' && (
            <div className="flex items-center gap-2.5 overflow-x-auto py-1">
              {MOBILE_FILTERS.map((f) => {
                const active = selectedFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFilter(f.id)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl shrink-0 transition-all border ${
                      active ? 'bg-[#292929] border-[#31A8FF]' : 'bg-[#181818] border-[#303030] hover:bg-[#232323]'
                    }`}
                  >
                    <div
                      style={{ filter: f.filter || 'none' }}
                      className="w-14 h-14 rounded-lg bg-cover bg-center overflow-hidden border border-black/30"
                    >
                      <img src={photoSrc} alt="" className="w-full h-full object-cover" />
                    </div>
                    <span className="text-[10.5px] font-medium text-white">{f.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {activeTab === 'crop' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px] text-[#A0A0A0]">
                <span>Razmera za društvene mreže</span>
                <button
                  type="button"
                  onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                  className="px-2 py-1 rounded bg-[#272727] text-white flex items-center gap-1"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#31A8FF]" />
                  <span>Rotiraj ({rotationDeg}°)</span>
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {[
                  { id: 'free' as const, label: 'Slobodno' },
                  { id: '1:1' as const, label: '1:1 Post' },
                  { id: '9:16' as const, label: '9:16 Story' },
                  { id: '4:5' as const, label: '4:5 Insta' },
                  { id: '16:9' as const, label: '16:9 Video' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAspectRatio(item.id)}
                    className={`py-2 px-1 rounded-lg text-[10.5px] font-semibold text-center border transition-colors ${
                      aspectRatio === item.id
                        ? 'bg-[#1473E6] border-[#1473E6] text-white'
                        : 'bg-[#242424] border-[#343434] text-[#B0B0B0]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'draw' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#C0C0C0]">Crtaj prstom preko fotografije</span>
                <button
                  type="button"
                  onClick={clearDrawing}
                  className="text-red-400 hover:text-red-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Obriši crtež</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                {['#31A8FF', '#FF4141', '#41FF73', '#FFDD33', '#FFFFFF', '#000000'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setDrawColor(col)}
                    style={{ backgroundColor: col }}
                    className={`w-7 h-7 rounded-full border-2 ${
                      drawColor === col ? 'border-white scale-110' : 'border-transparent'
                    }`}
                  />
                ))}
                <div className="flex-1 flex items-center gap-2 ml-2">
                  <span className="text-[10.5px] text-[#8E8E8E]">Debljina</span>
                  <input
                    type="range"
                    min={4}
                    max={40}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="flex-1 accent-[#31A8FF]"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Unesi tekst..."
                  className="flex-1 bg-[#121212] border border-[#383838] focus:border-[#31A8FF] rounded-lg px-3 py-1.5 text-white text-[12px] outline-none"
                />
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-8 h-8 rounded-lg bg-transparent cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="text-[#A0A0A0]">Veličina teksta</span>
                <input
                  type="range"
                  min={16}
                  max={80}
                  value={textSize}
                  onChange={(e) => setTextSize(Number(e.target.value))}
                  className="flex-1 accent-[#31A8FF]"
                />
                <span className="font-mono text-[#31A8FF] w-8 text-right">{textSize}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Gore', x: 50, y: 20 },
                  { label: 'Centar', x: 50, y: 50 },
                  { label: 'Dole', x: 50, y: 80 },
                ].map((pos) => (
                  <button
                    key={pos.label}
                    type="button"
                    onClick={() => setTextPos({ x: pos.x, y: pos.y })}
                    className={`py-1 rounded text-[10.5px] border ${
                      textPos.y === pos.y ? 'bg-[#1473E6] border-[#1473E6] text-white' : 'bg-[#222222] border-[#333333] text-[#A0A0A0]'
                    }`}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'layers' && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-white">Slojevi fotografije (Touch Layers)</div>
              {layers.map((l) => (
                <div key={l.id} className="p-2 rounded-lg bg-[#242424] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLayers((prev) =>
                          prev.map((item) => (item.id === l.id ? { ...item, visible: !item.visible } : item))
                        )
                      }
                      className="text-[#9E9E9E] hover:text-white"
                    >
                      {l.visible ? <Eye className="w-4 h-4 text-[#31A8FF]" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <span className="text-[12px] font-medium text-white">{l.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={l.opacity}
                      onChange={(e) =>
                        setLayers((prev) =>
                          prev.map((item) => (item.id === l.id ? { ...item, opacity: Number(e.target.value) } : item))
                        )
                      }
                      className="w-18 accent-[#31A8FF]"
                    />
                    <span className="text-[10.5px] font-mono text-[#8E8E8E] w-8 text-right">{l.opacity}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bottom Tab Bar (5 Primary Tools) */}
        <div className="h-14 bg-[#161616] border-t border-[#242424] px-2 flex items-center justify-around shrink-0">
          {[
            { id: 'adjust' as MobileToolTab, label: 'Prilagodi', icon: Sliders },
            { id: 'filters' as MobileToolTab, label: 'Filteri', icon: Sparkles },
            { id: 'crop' as MobileToolTab, label: 'Iseci', icon: Crop },
            { id: 'draw' as MobileToolTab, label: 'Crtaj', icon: PenTool },
            { id: 'text' as MobileToolTab, label: 'Tekst', icon: Type },
            { id: 'layers' as MobileToolTab, label: 'Slojevi', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center gap-1 py-1 px-2 rounded-lg transition-colors ${
                  active ? 'text-[#31A8FF]' : 'text-[#8E8E8E] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
