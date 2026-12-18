import React, { useEffect, useRef, useState } from 'react';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../utils/canvasEngine';

interface HsbSpectrumProps {
  color: string;
  onChange: (hex: string) => void;
  compact?: boolean;
}

export const HsbSpectrum: React.FC<HsbSpectrumProps> = ({ color, onChange, compact = false }) => {
  const rgb = hexToRgb(color);
  const initialHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const [hsv, setHsv] = useState(initialHsv);
  const squareRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);
  const [dragTarget, setDragTarget] = useState<'sq' | 'hue' | null>(null);

  useEffect(() => {
    const c = hexToRgb(color);
    const next = rgbToHsv(c.r, c.g, c.b);
    // Keep current hue if grayscale
    setHsv((prev) => ({
      h: next.s === 0 ? prev.h : next.h,
      s: next.s,
      v: next.v,
    }));
  }, [color]);

  const emitHsv = (nh: number, ns: number, nv: number) => {
    setHsv({ h: nh, s: ns, v: nv });
    const out = hsvToRgb(nh, ns, nv);
    onChange(rgbToHex(out.r, out.g, out.b));
  };

  const updateSquareFromPointer = (clientX: number, clientY: number) => {
    const rect = squareRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const v = Math.max(0, Math.min(100, Math.round((1 - (clientY - rect.top) / rect.height) * 100)));
    emitHsv(hsv.h, s, v);
  };

  const updateHueFromPointer = (clientY: number) => {
    const rect = hueRef.current?.getBoundingClientRect();
    if (!rect) return;
    const h = Math.max(0, Math.min(359, Math.round((1 - (clientY - rect.top) / rect.height) * 360)));
    emitHsv(h, hsv.s, hsv.v);
  };

  useEffect(() => {
    if (!dragTarget) return;
    const onMove = (e: PointerEvent) => {
      if (dragTarget === 'sq') updateSquareFromPointer(e.clientX, e.clientY);
      if (dragTarget === 'hue') updateHueFromPointer(e.clientY);
    };
    const onUp = () => setDragTarget(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  });

  const pureHueRgb = hsvToRgb(hsv.h, 100, 100);
  const pureHueHex = rgbToHex(pureHueRgb.r, pureHueRgb.g, pureHueRgb.b);
  const heightClass = compact ? 'h-32' : 'h-56';

  return (
    <div className="flex gap-2.5 select-none">
      {/* 2D Saturation & Brightness Square */}
      <div
        ref={squareRef}
        onPointerDown={(e) => {
          setDragTarget('sq');
          updateSquareFromPointer(e.clientX, e.clientY);
        }}
        className={`relative flex-1 ${heightClass} rounded-[2px] border border-[#191919] cursor-crosshair overflow-hidden`}
        style={{ backgroundColor: pureHueHex }}
      >
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
        />
        <div
          className="absolute w-3 h-3 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.85)] pointer-events-none"
          style={{
            left: `${hsv.s}%`,
            top: `${100 - hsv.v}%`,
            transform: 'translate(-50%, -50%)',
          }}
        />
      </div>

      {/* Vertical Rainbow Hue Strip */}
      <div
        ref={hueRef}
        onPointerDown={(e) => {
          setDragTarget('hue');
          updateHueFromPointer(e.clientY);
        }}
        className={`relative w-5 ${heightClass} rounded-[2px] border border-[#191919] cursor-ns-resize shrink-0`}
        style={{
          background:
            'linear-gradient(to top, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        <div
          className="absolute left-0 right-0 h-1 border-y border-white bg-black/40 pointer-events-none"
          style={{
            top: `${100 - (hsv.h / 360) * 100}%`,
            transform: 'translateY(-50%)',
          }}
        />
      </div>
    </div>
  );
};

export const ColorPickerModal: React.FC<{
  title: string;
  initialColor: string;
  onCancel: () => void;
  onConfirm: (hex: string) => void;
}> = ({ title, initialColor, onCancel, onConfirm }) => {
  const [color, setColor] = useState(initialColor);
  const rgb = hexToRgb(color);
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);

  return (
    <div
      onMouseDown={onCancel}
      className="fixed inset-0 bg-black/65 flex items-center justify-center p-4 z-50"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] bg-[#323232] border border-[#4A4A4A] rounded-md shadow-2xl overflow-hidden text-[#E5E5E5]"
      >
        <div className="h-8 bg-[#2A2A2A] border-b border-[#1D1D1D] px-3 flex items-center justify-between text-[12px] font-semibold">
          <span>{title}</span>
        </div>

        <div className="p-4 flex gap-4">
          <div className="flex-1">
            <HsbSpectrum color={color} onChange={setColor} />
          </div>

          <div className="w-36 flex flex-col justify-between text-[11px]">
            {/* New / Current Box */}
            <div className="border border-[#1A1A1A] rounded-sm overflow-hidden">
              <div className="text-[10px] text-center bg-[#282828] py-0.5 text-[#B5B5B5]">new</div>
              <div className="h-7" style={{ backgroundColor: color }} />
              <div className="h-7" style={{ backgroundColor: initialColor }} />
              <div className="text-[10px] text-center bg-[#282828] py-0.5 text-[#B5B5B5]">current</div>
            </div>

            {/* HSB & RGB Numeric Readouts */}
            <div className="space-y-1 font-mono tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[#A8A8A8]">H:</span>
                <span>{hsv.h}°</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A8A8A8]">S:</span>
                <span>{hsv.s}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#A8A8A8]">B:</span>
                <span>{hsv.v}%</span>
              </div>
              <div className="border-t border-[#424242] my-1" />
              {(['r', 'g', 'b'] as const).map((ch) => (
                <label key={ch} className="flex items-center justify-between">
                  <span className="text-[#A8A8A8] uppercase">{ch}:</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[ch]}
                    onChange={(e) => {
                      const val = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                      const next = { ...rgb, [ch]: val };
                      setColor(rgbToHex(next.r, next.g, next.b));
                    }}
                    className="w-14 bg-[#222222] border border-[#444444] rounded px-1.5 py-0.5 text-right text-white"
                  />
                </label>
              ))}
              <label className="flex items-center justify-between pt-1">
                <span className="text-[#A8A8A8]">#:</span>
                <input
                  type="text"
                  value={color.replace('#', '').toUpperCase()}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6);
                    if (clean.length === 6) setColor(`#${clean}`);
                  }}
                  className="w-20 bg-[#222222] border border-[#444444] rounded px-1.5 py-0.5 text-right text-white uppercase"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5 pt-2">
              <button
                type="button"
                onClick={() => onConfirm(color)}
                className="w-full py-1 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold"
              >
                OK
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="w-full py-1 rounded bg-[#424242] hover:bg-[#4F4F4F] text-white"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
