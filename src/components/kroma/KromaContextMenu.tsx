import React, { useEffect, useRef } from 'react';
import { KromaClip } from '../../types/kroma';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  ImagePlus,
  Layers,
  Paintbrush,
  RotateCcw,
  Scissors,
  Shapes,
  Trash2,
  Type,
  Undo2,
  CopyPlus,
} from 'lucide-react';

export interface ContextMenuState {
  x: number;
  y: number;
  clipId: string | null;
}

interface KromaContextMenuProps {
  menu: ContextMenuState;
  clip: KromaClip | null;
  hasClipboard: boolean;
  onClose: () => void;
  onDuplicate: (clipId: string) => void;
  onCopy: (clipId: string) => void;
  onPaste: () => void;
  onBringToFront: (clipId: string) => void;
  onSendToBack: (clipId: string) => void;
  onMoveLayer: (clipId: string, dir: 'up' | 'down') => void;
  onCenterH: (clipId: string) => void;
  onCenterV: (clipId: string) => void;
  onFlipX: (clipId: string) => void;
  onFlipY: (clipId: string) => void;
  onToggleHidden: (clipId: string) => void;
  onResetTransform: (clipId: string) => void;
  onDelete: (clipId: string) => void;
  onRemoveBg: (clipId: string) => void;
  onRestoreBg: (clipId: string) => void;
  onTouchUpBg: (clipId: string) => void;
  onAddText: () => void;
  onOpenElements: () => void;
  onImportImage: () => void;
  onDeselect: () => void;
}

export const KromaContextMenu: React.FC<KromaContextMenuProps> = ({
  menu,
  clip,
  hasClipboard,
  onClose,
  onDuplicate,
  onCopy,
  onPaste,
  onBringToFront,
  onSendToBack,
  onMoveLayer,
  onCenterH,
  onCenterV,
  onFlipX,
  onFlipY,
  onToggleHidden,
  onResetTransform,
  onDelete,
  onRemoveBg,
  onRestoreBg,
  onTouchUpBg,
  onAddText,
  onOpenElements,
  onImportImage,
  onDeselect,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Keep menu cleanly inside viewport bounds
  const estimatedW = 224;
  const estimatedH = clip ? 420 : 190;
  const left = Math.max(8, Math.min(window.innerWidth - estimatedW - 8, menu.x));
  const top = Math.max(8, Math.min(window.innerHeight - estimatedH - 8, menu.y));

  const itemCls =
    'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11.5px] text-[#E0E0E0] hover:bg-[#1473E6] hover:text-white rounded-[2px] transition-colors cursor-pointer text-left';
  const dangerCls =
    'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11.5px] text-[#F87171] hover:bg-[#DC2626] hover:text-white rounded-[2px] transition-colors cursor-pointer text-left';
  const sep = <div className="my-1 border-t border-[#363636]" />;

  const act = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      onContextMenu={(e) => e.preventDefault()}
      style={{ left, top, width: estimatedW }}
      className="fixed z-[900] bg-[#1F1F1F] border border-[#454545] shadow-2xl rounded-[3px] p-1 select-none"
    >
      {clip ? (
        <>
          <div className="px-2.5 py-1 mb-0.5 text-[10px] font-mono uppercase text-[#8A8A8A] truncate border-b border-[#323232]">
            {clip.name}
          </div>

          <button type="button" className={itemCls} onClick={act(() => onCopy(clip.id))}>
            <span className="flex items-center gap-2">
              <Copy className="w-3.5 h-3.5" />
              Copy
            </span>
            <span className="text-[10px] font-mono opacity-65">Ctrl+C</span>
          </button>

          {hasClipboard && (
            <button type="button" className={itemCls} onClick={act(onPaste)}>
              <span className="flex items-center gap-2">
                <ClipboardPaste className="w-3.5 h-3.5" />
                Paste
              </span>
              <span className="text-[10px] font-mono opacity-65">Ctrl+V</span>
            </button>
          )}

          <button type="button" className={itemCls} onClick={act(() => onDuplicate(clip.id))}>
            <span className="flex items-center gap-2">
              <CopyPlus className="w-3.5 h-3.5" />
              Duplicate
            </span>
            <span className="text-[10px] font-mono opacity-65">Ctrl+D</span>
          </button>

          {sep}

          <button type="button" className={itemCls} onClick={act(() => onBringToFront(clip.id))}>
            <span className="flex items-center gap-2">
              <ArrowUpToLine className="w-3.5 h-3.5" />
              Bring to Front
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onMoveLayer(clip.id, 'up'))}>
            <span className="flex items-center gap-2">
              <ChevronUp className="w-3.5 h-3.5" />
              Bring Forward
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onMoveLayer(clip.id, 'down'))}>
            <span className="flex items-center gap-2">
              <ChevronDown className="w-3.5 h-3.5" />
              Send Backward
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onSendToBack(clip.id))}>
            <span className="flex items-center gap-2">
              <ArrowDownToLine className="w-3.5 h-3.5" />
              Send to Back
            </span>
          </button>

          {sep}

          <button type="button" className={itemCls} onClick={act(() => onCenterH(clip.id))}>
            <span className="flex items-center gap-2">
              <AlignCenterHorizontal className="w-3.5 h-3.5" />
              Center Horizontally
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onCenterV(clip.id))}>
            <span className="flex items-center gap-2">
              <AlignCenterVertical className="w-3.5 h-3.5" />
              Center Vertically
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onFlipX(clip.id))}>
            <span className="flex items-center gap-2">
              <FlipHorizontal className="w-3.5 h-3.5" />
              Flip Horizontal
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onFlipY(clip.id))}>
            <span className="flex items-center gap-2">
              <FlipVertical className="w-3.5 h-3.5" />
              Flip Vertical
            </span>
          </button>

          {clip.kind === 'image' && (
            <>
              {sep}
              {clip.backgroundRemoved ? (
                <>
                  <button type="button" className={itemCls} onClick={act(() => onTouchUpBg(clip.id))}>
                    <span className="flex items-center gap-2">
                      <Paintbrush className="w-3.5 h-3.5" />
                      Touch Up Cutout
                    </span>
                  </button>
                  <button type="button" className={itemCls} onClick={act(() => onRestoreBg(clip.id))}>
                    <span className="flex items-center gap-2">
                      <Undo2 className="w-3.5 h-3.5" />
                      Restore Background
                    </span>
                  </button>
                </>
              ) : (
                <button type="button" className={itemCls} onClick={act(() => onRemoveBg(clip.id))}>
                  <span className="flex items-center gap-2">
                    <Scissors className="w-3.5 h-3.5" />
                    Remove Background
                  </span>
                </button>
              )}
            </>
          )}

          {sep}

          <button type="button" className={itemCls} onClick={act(() => onToggleHidden(clip.id))}>
            <span className="flex items-center gap-2">
              {clip.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {clip.hidden ? 'Show Layer' : 'Hide Layer'}
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(() => onResetTransform(clip.id))}>
            <span className="flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Transform
            </span>
          </button>

          {sep}

          <button type="button" className={dangerCls} onClick={act(() => onDelete(clip.id))}>
            <span className="flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </span>
            <span className="text-[10px] font-mono opacity-65">Del</span>
          </button>
        </>
      ) : (
        <>
          {hasClipboard && (
            <>
              <button type="button" className={itemCls} onClick={act(onPaste)}>
                <span className="flex items-center gap-2">
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  Paste Layer
                </span>
                <span className="text-[10px] font-mono opacity-65">Ctrl+V</span>
              </button>
              {sep}
            </>
          )}
          <button type="button" className={itemCls} onClick={act(onAddText)}>
            <span className="flex items-center gap-2">
              <Type className="w-3.5 h-3.5" />
              Add Text
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(onOpenElements)}>
            <span className="flex items-center gap-2">
              <Shapes className="w-3.5 h-3.5" />
              Browse Elements
            </span>
          </button>
          <button type="button" className={itemCls} onClick={act(onImportImage)}>
            <span className="flex items-center gap-2">
              <ImagePlus className="w-3.5 h-3.5" />
              Import Image
            </span>
          </button>
          {sep}
          <button type="button" className={itemCls} onClick={act(onDeselect)}>
            <span className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5" />
              Deselect All
            </span>
          </button>
        </>
      )}
    </div>
  );
};
