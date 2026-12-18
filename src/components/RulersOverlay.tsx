import React from 'react';

interface RulersOverlayProps {
  docWidth: number;
  docHeight: number;
  zoom: number;
  canvasOffsetLeft: number;
  canvasOffsetTop: number;
  cursor: { x: number; y: number } | null;
}

export const RulersOverlay: React.FC<RulersOverlayProps> = ({
  docWidth,
  docHeight,
  zoom,
  canvasOffsetLeft,
  canvasOffsetTop,
  cursor,
}) => {
  const step = zoom < 0.4 ? 200 : zoom < 0.8 ? 100 : 50;
  const xTicks: number[] = [];
  for (let x = 0; x <= docWidth; x += step) xTicks.push(x);
  const yTicks: number[] = [];
  for (let y = 0; y <= docHeight; y += step) yTicks.push(y);

  return (
    <>
      {/* Top-left corner unit badge */}
      <div className="absolute top-0 left-0 w-5 h-5 bg-[#2A2A2A] border-r border-b border-[#191919] z-20 flex items-center justify-center text-[8px] font-mono text-[#8E8E8E] pointer-events-none">
        px
      </div>

      {/* Horizontal Top Ruler */}
      <div className="absolute top-0 left-5 right-0 h-5 bg-[#2A2A2A] border-b border-[#191919] z-10 overflow-hidden pointer-events-none select-none">
        {xTicks.map((x) => {
          const pxPos = canvasOffsetLeft - 20 + x * zoom;
          return (
            <div
              key={x}
              className="absolute top-0 bottom-0 border-l border-[#555555]"
              style={{ left: `${pxPos}px` }}
            >
              <span className="text-[9px] font-mono tabular-nums text-[#9A9A9A] pl-1 leading-none block pt-0.5">
                {x}
              </span>
            </div>
          );
        })}
        {cursor && (
          <div
            className="absolute top-0 bottom-0 w-px bg-[#31A8FF]"
            style={{ left: `${canvasOffsetLeft - 20 + cursor.x * zoom}px` }}
          />
        )}
      </div>

      {/* Vertical Left Ruler */}
      <div className="absolute top-5 left-0 bottom-0 w-5 bg-[#2A2A2A] border-r border-[#191919] z-10 overflow-hidden pointer-events-none select-none">
        {yTicks.map((y) => {
          const pyPos = canvasOffsetTop - 20 + y * zoom;
          return (
            <div
              key={y}
              className="absolute left-0 right-0 border-t border-[#555555]"
              style={{ top: `${pyPos}px` }}
            >
              <span
                className="text-[9px] font-mono tabular-nums text-[#9A9A9A] block pl-0.5 leading-none pt-0.5"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                {y}
              </span>
            </div>
          );
        })}
        {cursor && (
          <div
            className="absolute left-0 right-0 h-px bg-[#31A8FF]"
            style={{ top: `${canvasOffsetTop - 20 + cursor.y * zoom}px` }}
          />
        )}
      </div>
    </>
  );
};
