import React from 'react';
import { PsDocument } from '../types/photoshop';

interface StatusBarProps {
  doc: PsDocument;
  cursor: { x: number; y: number } | null;
  onChangeZoom: (zoom: number) => void;
  onZoomFit: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  doc,
  cursor,
  onChangeZoom,
  onZoomFit,
}) => {
  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);

  return (
    <footer className="h-7 bg-[#222222] border-t border-[#141414] px-3 flex items-center justify-between text-[11px] text-[#A8A8A8] select-none shrink-0 z-30">
      <div className="flex items-center gap-4 min-w-0">
        <select
          value={Math.round(doc.zoom * 100)}
          onChange={(e) => {
            if (e.target.value === 'fit') {
              onZoomFit();
            } else {
              onChangeZoom(Number(e.target.value) / 100);
            }
          }}
          className="bg-[#191919] border border-[#383838] rounded px-1.5 py-0.5 text-[11px] font-mono tabular-nums text-white"
        >
          <option value="25">25%</option>
          <option value="50">50%</option>
          <option value="75">75%</option>
          <option value="100">100%</option>
          <option value="150">150%</option>
          <option value="200">200%</option>
          <option value="fit">Prilagodi</option>
          {![25, 50, 75, 100, 150, 200].includes(Math.round(doc.zoom * 100)) && (
            <option value={Math.round(doc.zoom * 100)}>{Math.round(doc.zoom * 100)}%</option>
          )}
        </select>

        <span className="font-mono tabular-nums whitespace-nowrap">
          Dok: {doc.width} × {doc.height} px
        </span>

        <span className="hidden sm:inline font-mono tabular-nums whitespace-nowrap">
          {cursor ? `X: ${cursor.x}, Y: ${cursor.y}` : 'X: —, Y: —'}
        </span>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        {activeLayer && (
          <span className="hidden md:inline truncate max-w-[200px] text-[#CCCCCC]">
            Sloj: {activeLayer.name}
          </span>
        )}
        <span className="font-mono text-[#8C8C8C]">RGB / 8-bit · {doc.channelFilter}</span>
      </div>
    </footer>
  );
};
