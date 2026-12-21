import React, { useState, useEffect, useRef } from 'react';
import {
  AspectRatio,
  BackdropConfig,
  BackgroundRemovalSettings,
  BlendMode,
  ColorGrading,
  EasingType,
  Keyframe,
  KromaClip,
  MotionEffect,
  ShapeConfig,
  TextAnimation,
  TextLayer,
  Transform,
} from '../../types/kroma';
import { FILM_LUTS, FONT_CATEGORIES, FONT_LIBRARY } from '../../utils/kromaPresets';
import { QUICK_COLOR_SWATCHES } from '../../utils/kromaElements';
import { drawRgbParade } from '../../utils/kromaEngine';
import {
  BgRemovalProgress,
  DEFAULT_BG_REMOVAL_SETTINGS,
} from '../../utils/kromaBackgroundRemoval';
import {
  Sliders,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Volume2,
  VolumeX,
  Activity,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Italic,
  Search,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Diamond,
  Save,
  Repeat,
  Scissors,
  Loader2,
  Undo2,
  Paintbrush,
  Eye,
  Menu,
  CopyPlus,
  ArrowUpToLine,
  ArrowDownToLine,
  AlignCenterHorizontal,
  AlignCenterVertical,
  X,
} from 'lucide-react';

export type InspectorTab = 'color' | 'optics' | 'lut' | 'text' | 'shape' | 'backdrop' | 'audio' | 'animate' | 'transform';

interface KromaInspectorProps {
  selectedClip: KromaClip | null;
  currentTime: number;
  onSeek: (t: number) => void;
  requestedTab?: InspectorTab | null;
  onClearRequestedTab?: () => void;
  onUpdateColorGrade: (clipId: string, cg: Partial<ColorGrading>) => void;
  onUpdateTransform: (clipId: string, t: Partial<Transform>) => void;
  onUpdateTextConfig: (clipId: string, tc: Partial<TextLayer>) => void;
  onUpdateShapeConfig: (clipId: string, sc: Partial<ShapeConfig>) => void;
  onUpdateBackdropConfig: (clipId: string, bc: Partial<BackdropConfig>) => void;
  onUpdateClipMeta: (clipId: string, meta: Partial<KromaClip>) => void;
  onAddKeyframeAtPlayhead: (clipId: string) => void;
  onUpdateKeyframe: (clipId: string, keyframeId: string, patch: Partial<Keyframe>) => void;
  onDeleteKeyframe: (clipId: string, keyframeId: string) => void;
  onApplyQuickKeyframePattern: (clipId: string, pattern: 'slide' | 'zoom' | 'spin' | 'float' | 'clear') => void;
  onSaveCustomAnimationPreset: (name: string, clip: KromaClip) => void;
  onRemoveBackground?: (
    clipId: string,
    settings?: Partial<BackgroundRemovalSettings>,
    forceRerun?: boolean
  ) => void;
  onRestoreBackground?: (clipId: string) => void;
  onOpenTouchUp?: (clipId: string) => void;
  onCompareOriginal?: (clipId: string | null) => void;
  bgProcessingClipId?: string | null;
  bgProgress?: BgRemovalProgress | null;
  bgError?: string | null;
  aspectRatio?: AspectRatio;
  onDuplicateClip?: (clipId: string) => void;
  onDeleteClip?: (clipId: string) => void;
  onBringToFront?: (clipId: string) => void;
  onSendToBack?: (clipId: string) => void;
  onReorderLayer?: (clipId: string, dir: 'up' | 'down') => void;
  mobile?: boolean;
  onCloseMobile?: () => void;
}

export const KromaInspector: React.FC<KromaInspectorProps> = ({
  selectedClip,
  currentTime,
  onSeek,
  requestedTab,
  onClearRequestedTab,
  onUpdateColorGrade,
  onUpdateTransform,
  onUpdateTextConfig,
  onUpdateShapeConfig,
  onUpdateBackdropConfig,
  onUpdateClipMeta,
  onAddKeyframeAtPlayhead,
  onUpdateKeyframe,
  onDeleteKeyframe,
  onApplyQuickKeyframePattern,
  onSaveCustomAnimationPreset,
  onRemoveBackground,
  onRestoreBackground,
  onOpenTouchUp,
  onCompareOriginal,
  bgProcessingClipId,
  bgProgress,
  bgError,
  aspectRatio = '16:9',
  onDuplicateClip,
  onDeleteClip,
  onBringToFront,
  onSendToBack,
  onReorderLayer,
  mobile = false,
  onCloseMobile,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('color');
  const [showScope, setShowScope] = useState(false);
  const [showFontPicker, setShowFontPicker] = useState(false);
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<string>('All');
  const [selectedKeyframeId, setSelectedKeyframeId] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [presetSavedNotice, setPresetSavedNotice] = useState(false);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  useEffect(() => {
    if (!selectedClip) return;
    if (selectedClip.kind === 'text' && !['text', 'animate', 'transform'].includes(activeTab)) {
      setActiveTab('text');
    } else if (selectedClip.kind === 'shape' && !['shape', 'animate', 'transform'].includes(activeTab)) {
      setActiveTab('shape');
    } else if (selectedClip.kind === 'backdrop' && !['backdrop', 'animate', 'transform'].includes(activeTab)) {
      setActiveTab('backdrop');
    } else if (selectedClip.kind === 'audio' && activeTab !== 'audio') {
      setActiveTab('audio');
    } else if (
      (selectedClip.kind === 'image' || selectedClip.kind === 'video') &&
      ['text', 'shape', 'backdrop', 'audio'].includes(activeTab)
    ) {
      setActiveTab('color');
    }
  }, [selectedClip?.id, selectedClip?.kind]);

  useEffect(() => {
    if (!showScope) return;
    const interval = setInterval(() => {
      const mainCanvas = document.querySelector('canvas');
      const scopeCanvas = scopeCanvasRef.current;
      if (mainCanvas && scopeCanvas) {
        drawRgbParade(mainCanvas, scopeCanvas);
      }
    }, 180);

    return () => clearInterval(interval);
  }, [showScope]);

  if (!selectedClip) {
    return (
      <aside
        className={
          mobile
            ? 'w-full h-full bg-[#1C1C1C] flex flex-col select-none overflow-hidden'
            : 'w-[332px] bg-[#232323] border border-[#353535] flex flex-col select-none shrink-0 overflow-hidden'
        }
      >
        <div className={`${mobile ? 'h-9 px-3 bg-[#171717]' : 'h-[28px] px-2 bg-[#1C1C1C]'} border-b border-[#353535] flex items-center justify-between shrink-0`}>
          <div className={`h-full px-2 flex items-center gap-1.5 border-b-2 border-[#1473E6] ${mobile ? 'bg-transparent text-[12px]' : 'bg-[#232323] text-[11.5px]'} font-medium text-[#EBEBEB]`}>
            <span>Effect Controls</span>
            {!mobile && <Menu className="w-3 h-3 text-[#7E7E7E]" />}
          </div>
          {mobile && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 text-[#9E9E9E] hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <Sliders className="w-5 h-5 text-[#6E6E6E] mb-2" />
          <h4 className="text-[12px] font-medium text-[#CCCCCC] mb-1">No Clip Selected</h4>
          <p className="text-[11px] text-[#8A8A8A] max-w-[210px] leading-relaxed">
            Select a clip on the timeline or layer stack to inspect properties and effects.
          </p>
        </div>
      </aside>
    );
  }

  const isTextClip = selectedClip.kind === 'text';
  const isShapeClip = selectedClip.kind === 'shape';
  const isBackdropClip = selectedClip.kind === 'backdrop';
  const isAudioClip = selectedClip.kind === 'audio';
  const isMediaClip = !isTextClip && !isShapeClip && !isBackdropClip && !isAudioClip;

  const cg = selectedClip.colorGrade;
  const tf = selectedClip.transform;
  const tc = selectedClip.textConfig;
  const sc = selectedClip.shapeConfig;
  const bc = selectedClip.backdropConfig;
  const keyframes = [...(selectedClip.keyframes || [])].sort((a, b) => a.time - b.time);

  const activeKeyframe =
    keyframes.find((k) => k.id === selectedKeyframeId) || keyframes[0] || null;

  const clipLocalTime = Math.max(0, Math.min(selectedClip.duration, currentTime - selectedClip.start));

  const resetCgParam = (key: keyof ColorGrading, defaultVal = 0) => {
    onUpdateColorGrade(selectedClip.id, { [key]: defaultVal });
  };

  const filteredFonts = FONT_LIBRARY.filter((f) => {
    const matchesSearch =
      f.label.toLowerCase().includes(fontSearch.toLowerCase()) ||
      f.category.toLowerCase().includes(fontSearch.toLowerCase());
    const matchesCategory = fontCategory === 'All' || f.category === fontCategory;
    return matchesSearch && matchesCategory;
  });

  const fontCategories = ['All', ...FONT_CATEGORIES];

  const handleSavePreset = () => {
    if (!keyframes.length) return;
    const cleanName = presetName.trim() || `${selectedClip.name} Motion`;
    onSaveCustomAnimationPreset(cleanName, selectedClip);
    setPresetName('');
    setPresetSavedNotice(true);
    setTimeout(() => setPresetSavedNotice(false), 1800);
  };

  const logicalRes =
    aspectRatio === '9:16'
      ? { w: 1080, h: 1920 }
      : aspectRatio === '1:1'
      ? { w: 1080, h: 1080 }
      : aspectRatio === '4:5'
      ? { w: 1080, h: 1350 }
      : aspectRatio === '2.39:1'
      ? { w: 1920, h: 803 }
      : { w: 1920, h: 1080 };

  const alignClipOnCanvas = (posX: -1 | 0 | 1, posY: -1 | 0 | 1) => {
    const padX = Math.round(logicalRes.w * 0.28);
    const padY = Math.round(logicalRes.h * 0.28);
    onUpdateTransform(selectedClip.id, {
      x: posX * padX,
      y: posY * padY,
    });
  };

  const TEXT_QUICK_STYLES: { label: string; patch: Partial<TextLayer> }[] = [
    { label: 'Clean White', patch: { color: '#FFFFFF', gradientEnabled: false, strokeWidth: 0, glow: 0, shadowBlur: 12, shadowColor: 'rgba(0,0,0,0.65)', backgroundOpacity: 0 } },
    { label: 'Bold Outline', patch: { color: '#FFFFFF', gradientEnabled: false, strokeColor: '#000000', strokeWidth: 6, glow: 0, shadowBlur: 8, backgroundOpacity: 0 } },
    { label: 'Gold Luxe', patch: { color: '#FEF08A', gradientEnabled: true, gradientColor2: '#D97706', strokeColor: '#451A03', strokeWidth: 2, glow: 12, glowColor: '#F59E0B', backgroundOpacity: 0 } },
    { label: 'Electric Blue', patch: { color: '#FFFFFF', gradientEnabled: true, gradientColor2: '#38BDF8', strokeWidth: 0, glow: 18, glowColor: '#1473E6', backgroundOpacity: 0 } },
    { label: 'Neon Pink', patch: { color: '#FDE68A', gradientEnabled: false, strokeColor: '#EC4899', strokeWidth: 2, glow: 24, glowColor: '#EC4899', backgroundOpacity: 0 } },
    { label: 'Sports Red', patch: { color: '#FFFFFF', gradientEnabled: false, strokeColor: '#000000', strokeWidth: 4, glow: 0, backgroundColor: '#DC2626', backgroundOpacity: 1, backgroundPadding: 14, backgroundRadius: 4 } },
    { label: 'Dark Plate', patch: { color: '#FFFFFF', gradientEnabled: false, strokeWidth: 0, glow: 0, backgroundColor: '#0A0A0A', backgroundOpacity: 0.86, backgroundPadding: 14, backgroundRadius: 8 } },
    { label: 'Yellow Badge', patch: { color: '#111111', gradientEnabled: false, strokeWidth: 0, glow: 0, shadowBlur: 0, backgroundColor: '#FACC15', backgroundOpacity: 1, backgroundPadding: 14, backgroundRadius: 6 } },
    { label: 'Fire Glow', patch: { color: '#FEF08A', gradientEnabled: true, gradientColor2: '#EF4444', strokeWidth: 0, glow: 20, glowColor: '#F97316', backgroundOpacity: 0 } },
    { label: 'Emerald Mint', patch: { color: '#ECFDF5', gradientEnabled: true, gradientColor2: '#10B981', strokeWidth: 0, glow: 14, glowColor: '#10B981', backgroundOpacity: 0 } },
  ];

  const renderQuickActionsAndAlign = () => (
    <div className="space-y-2.5 pt-2 border-t border-[#353535]">
      <span className="text-[10.5px] font-semibold text-[#C6C6C6] block">Quick Align on Canvas</span>
      <div className="grid grid-cols-3 gap-1">
        {(
          [
            ['TL', -1, -1], ['TC', 0, -1], ['TR', 1, -1],
            ['ML', -1, 0],  ['CC', 0, 0],  ['MR', 1, 0],
            ['BL', -1, 1],  ['BC', 0, 1],  ['BR', 1, 1],
          ] as const
        ).map(([lbl, px, py]) => (
          <button
            key={lbl}
            type="button"
            onClick={() => alignClipOnCanvas(px, py)}
            className="py-1 rounded-[2px] bg-[#1C1C1C] hover:bg-[#1473E6] border border-[#353535] hover:border-[#1473E6] text-[9.5px] font-mono text-[#C6C6C6] hover:text-white transition-colors cursor-pointer"
            title={`Align ${lbl}`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onUpdateTransform(selectedClip.id, { x: 0 })}
          className="flex items-center justify-center gap-1 py-1 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[10.5px] text-[#C6C6C6] hover:text-white cursor-pointer"
        >
          <AlignCenterHorizontal className="w-3 h-3" />
          Center H
        </button>
        <button
          type="button"
          onClick={() => onUpdateTransform(selectedClip.id, { y: 0 })}
          className="flex items-center justify-center gap-1 py-1 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[10.5px] text-[#C6C6C6] hover:text-white cursor-pointer"
        >
          <AlignCenterVertical className="w-3 h-3" />
          Center V
        </button>
      </div>

      {(onDuplicateClip || onBringToFront || onSendToBack || onDeleteClip) && (
        <div className="space-y-1.5 pt-1">
          <span className="text-[10.5px] font-semibold text-[#C6C6C6] block">Layer Actions</span>
          <div className="grid grid-cols-4 gap-1">
            {onBringToFront && (
              <button
                type="button"
                onClick={() => onBringToFront(selectedClip.id)}
                className="flex flex-col items-center gap-0.5 py-1.5 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[9.5px] text-[#C6C6C6] hover:text-white cursor-pointer"
                title="Bring to Front"
              >
                <ArrowUpToLine className="w-3.5 h-3.5" />
                Front
              </button>
            )}
            {onSendToBack && (
              <button
                type="button"
                onClick={() => onSendToBack(selectedClip.id)}
                className="flex flex-col items-center gap-0.5 py-1.5 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[9.5px] text-[#C6C6C6] hover:text-white cursor-pointer"
                title="Send to Back"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                Back
              </button>
            )}
            {onDuplicateClip && (
              <button
                type="button"
                onClick={() => onDuplicateClip(selectedClip.id)}
                className="flex flex-col items-center gap-0.5 py-1.5 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[9.5px] text-[#C6C6C6] hover:text-white cursor-pointer"
                title="Duplicate Layer"
              >
                <CopyPlus className="w-3.5 h-3.5" />
                Copy
              </button>
            )}
            {onDeleteClip && (
              <button
                type="button"
                onClick={() => onDeleteClip(selectedClip.id)}
                className="flex flex-col items-center gap-0.5 py-1.5 rounded-[2px] bg-[#1C1C1C] hover:bg-[#DC2626] border border-[#353535] hover:border-[#DC2626] text-[9.5px] text-[#F87171] hover:text-white cursor-pointer"
                title="Delete Layer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}
          </div>
          {onReorderLayer && (
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onReorderLayer(selectedClip.id, 'up')}
                className="flex items-center justify-center gap-1 py-1 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[10px] text-[#B8B8B8] hover:text-white cursor-pointer"
              >
                <ChevronUp className="w-3 h-3" />
                Forward
              </button>
              <button
                type="button"
                onClick={() => onReorderLayer(selectedClip.id, 'down')}
                className="flex items-center justify-center gap-1 py-1 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] text-[10px] text-[#B8B8B8] hover:text-white cursor-pointer"
              >
                <ChevronDown className="w-3 h-3" />
                Backward
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <aside
      className={
        mobile
          ? 'w-full h-full bg-[#1C1C1C] flex flex-col shrink-0 select-none overflow-hidden'
          : 'w-[332px] bg-[#232323] border border-[#353535] flex flex-col shrink-0 select-none overflow-hidden'
      }
    >
      {/* Docked Premiere Pro Effect Controls Tab Bar */}
      <div className={`${mobile ? 'h-9 px-3 bg-[#171717]' : 'h-[28px] px-2 bg-[#1C1C1C]'} border-b border-[#353535] flex items-center justify-between shrink-0`}>
        <div className={`h-full px-2 flex items-center gap-1.5 border-b-2 border-[#1473E6] ${mobile ? 'bg-transparent text-[12px]' : 'bg-[#232323] text-[11.5px]'} font-medium text-[#EBEBEB] min-w-0`}>
          <span className="truncate">{mobile ? selectedClip.name : 'Effect Controls'}</span>
          {!mobile && <Menu className="w-3 h-3 text-[#7E7E7E]" />}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => setShowScope((s) => !s)}
            className={`p-1 rounded-[2px] transition-colors cursor-pointer ${
              showScope ? 'bg-[#1473E6]/25 text-[#66ADFF]' : 'text-[#8E8E8E] hover:text-white'
            }`}
            title="RGB Parade scope"
          >
            <Activity className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => onUpdateClipMeta(selectedClip.id, { muted: !selectedClip.muted })}
            className={`p-1 rounded-[2px] transition-colors cursor-pointer ${
              selectedClip.muted ? 'text-[#F05A5A] bg-[#8F3535]/30' : 'text-[#8E8E8E] hover:text-white'
            }`}
            title={selectedClip.muted ? 'Unmute clip' : 'Mute clip'}
          >
            {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          {mobile && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 ml-1 text-[#9E9E9E] hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Active Clip Name Row */}
      <div className="h-[30px] px-2.5 bg-[#1F1F1F] border-b border-[#323232] flex items-center gap-2 shrink-0">
        <span className="text-[10px] font-mono uppercase text-[#8A8A8A] shrink-0">Clip</span>
        <input
          type="text"
          value={selectedClip.name}
          onChange={(e) => onUpdateClipMeta(selectedClip.id, { name: e.target.value })}
          className="text-[11.5px] font-medium text-[#EBEBEB] bg-transparent hover:bg-[#2A2A2A] focus:bg-[#161616] px-1.5 py-0.5 rounded-[2px] outline-none truncate flex-1 border border-transparent focus:border-[#1473E6]"
        />
      </div>

      {/* Collapsible RGB Scope Monitor */}
      {showScope && (
        <div className="p-2.5 bg-[#181818] border-b border-[#353535] shrink-0">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8A8A8A] mb-1">
            <span>RGB PARADE</span>
            <span>REC.709</span>
          </div>
          <canvas
            ref={scopeCanvasRef}
            width={280}
            height={110}
            className="w-full h-24 rounded border border-[#353535] bg-black"
          />
        </div>
      )}

      {/* Segmented Navigation */}
      <div className="px-3 py-2 border-b border-[#353535] shrink-0">
        {isTextClip && (
          <div className="grid grid-cols-3 p-0.5 bg-[#1C1C1C] rounded-[2px] border border-[#353535] text-[11px] font-medium">
            <button
              onClick={() => setActiveTab('text')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'text' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              Style
            </button>
            <button
              onClick={() => setActiveTab('animate')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'animate' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              Animate
            </button>
            <button
              onClick={() => setActiveTab('transform')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'transform' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              Transform
            </button>
          </div>
        )}

        {(isShapeClip || isBackdropClip) && (
          <div className="grid grid-cols-3 p-0.5 bg-[#1C1C1C] rounded-[2px] border border-[#353535] text-[11px] font-medium">
            <button
              onClick={() => setActiveTab(isShapeClip ? 'shape' : 'backdrop')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'shape' || activeTab === 'backdrop'
                  ? 'bg-[#1473E6] text-white'
                  : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              {isShapeClip ? 'Shape' : 'Backdrop'}
            </button>
            <button
              onClick={() => setActiveTab('animate')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'animate' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              Animate
            </button>
            <button
              onClick={() => setActiveTab('transform')}
              className={`py-1 rounded-[2px] transition-colors ${
                activeTab === 'transform' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
              }`}
            >
              Transform
            </button>
          </div>
        )}

        {isAudioClip && (
          <div className="grid grid-cols-1 p-0.5 bg-[#1C1C1C] rounded-[2px] border border-[#353535] text-[11px] font-medium">
            <div className="py-1 rounded-[2px] bg-[#1473E6] text-white text-center">
              Audio Track Mix
            </div>
          </div>
        )}

        {isMediaClip && (
          <div className="grid grid-cols-5 p-0.5 bg-[#1C1C1C] rounded-[2px] border border-[#353535] text-[10.5px] font-medium">
            {[
              { id: 'color', label: 'Color' },
              { id: 'optics', label: 'Optics' },
              { id: 'lut', label: 'LUT' },
              { id: 'animate', label: 'Motion' },
              { id: 'transform', label: 'Frame' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as InspectorTab)}
                className={`py-1 rounded-[2px] transition-colors ${
                  activeTab === tab.id ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Inspector Controls Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
        {/* CUSTOM KEYFRAME ANIMATION BUILDER */}
        {activeTab === 'animate' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#DCDCDC] block">
                  Custom Keyframe Studio
                </span>
                <span className="text-[10px] text-[#8A8A8A] font-mono tabular-nums">
                  Playhead: {clipLocalTime.toFixed(2)}s / {selectedClip.duration.toFixed(1)}s
                </span>
              </div>

              <button
                onClick={() => onAddKeyframeAtPlayhead(selectedClip.id)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold text-[11px] transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Keyframe</span>
              </button>
            </div>

            {/* Quick Custom Animation Generators */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-medium text-[#8A8A8A] block">Quick Motion Templates</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'slide')}
                  className="px-2 py-1.5 rounded bg-[#1D1D1D] hover:bg-[#2A2A2A] border border-[#353535] text-[11px] text-[#DCDCDC] text-left"
                >
                  2-Point Slide
                </button>
                <button
                  onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'zoom')}
                  className="px-2 py-1.5 rounded bg-[#1D1D1D] hover:bg-[#2A2A2A] border border-[#353535] text-[11px] text-[#DCDCDC] text-left"
                >
                  Zoom & Fade
                </button>
                <button
                  onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'spin')}
                  className="px-2 py-1.5 rounded bg-[#1D1D1D] hover:bg-[#2A2A2A] border border-[#353535] text-[11px] text-[#DCDCDC] text-left"
                >
                  360° Spin In
                </button>
                <button
                  onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'float')}
                  className="px-2 py-1.5 rounded bg-[#1D1D1D] hover:bg-[#2A2A2A] border border-[#353535] text-[11px] text-[#DCDCDC] text-left"
                >
                  Hover Loop
                </button>
              </div>
            </div>

            {/* Easing & Loop Controls */}
            <div className="grid grid-cols-2 gap-2 border-t border-[#353535] pt-3">
              <div>
                <span className="text-[10px] text-[#9E9E9E] block mb-1">Easing Curve</span>
                <select
                  value={selectedClip.easing || 'ease-in-out'}
                  onChange={(e) =>
                    onUpdateClipMeta(selectedClip.id, { easing: e.target.value as EasingType })
                  }
                  className="w-full bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] px-2 py-1.5 text-[11px] text-[#DCDCDC] outline-none cursor-pointer"
                >
                  <option value="linear">Linear</option>
                  <option value="ease-in">Ease In</option>
                  <option value="ease-out">Ease Out</option>
                  <option value="ease-in-out">Ease In-Out</option>
                  <option value="spring">Elastic Spring</option>
                  <option value="bounce">Bounce</option>
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  onClick={() =>
                    onUpdateClipMeta(selectedClip.id, { animationLoop: !selectedClip.animationLoop })
                  }
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-[2px] border text-[11px] font-medium transition-colors ${
                    selectedClip.animationLoop
                      ? 'bg-[#1473E6] border-[#1473E6] text-white'
                      : 'bg-[#1C1C1C] border-[#3A3A3A] text-[#9E9E9E] hover:text-[#DCDCDC]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>Ping-Pong Loop</span>
                </button>
              </div>
            </div>

            {/* Keyframe Timeline List */}
            {keyframes.length === 0 ? (
              <div className="p-4 rounded-[3px] border border-dashed border-[#424242] bg-[#1C1C1C] text-center space-y-1.5">
                <Diamond className="w-4 h-4 text-[#8A8A8A] mx-auto" />
                <p className="text-xs font-medium text-[#C6C6C6]">No keyframes yet</p>
                <p className="text-[10.5px] text-[#8A8A8A] leading-relaxed">
                  Move the timeline playhead and click <strong className="text-[#C6C6C6]">+ Keyframe</strong> or pick a Quick Motion Template above to build your own animation.
                </p>
              </div>
            ) : (
              <div className="space-y-3 border-t border-[#353535] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#C6C6C6]">
                    Keyframes ({keyframes.length})
                  </span>
                  <button
                    onClick={() => onApplyQuickKeyframePattern(selectedClip.id, 'clear')}
                    className="text-[10.5px] text-[#8A8A8A] hover:text-red-400 transition-colors"
                  >
                    Clear All
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {keyframes.map((kf, idx) => {
                    const isSelected = activeKeyframe?.id === kf.id;
                    return (
                      <button
                        key={kf.id}
                        onClick={() => {
                          setSelectedKeyframeId(kf.id);
                          onSeek(selectedClip.start + kf.time);
                        }}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded text-[10.5px] font-mono border transition-colors ${
                          isSelected
                            ? 'bg-[#1473E6]/25 border-[#1473E6] text-white'
                            : 'bg-[#1D1D1D] border-[#3A3A3A] text-[#9E9E9E] hover:text-white'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 bg-current rotate-45 inline-block" />
                        <span>#{idx + 1} · {kf.time.toFixed(2)}s</span>
                      </button>
                    );
                  })}
                </div>

                {activeKeyframe && (
                  <div className="p-3 rounded-[3px] bg-[#1C1C1C] border border-[#3A3A3A] space-y-2.5">
                    <div className="flex items-center justify-between pb-1.5 border-b border-[#353535]">
                      <span className="text-[11px] font-semibold text-[#66ADFF] font-mono">
                        Keyframe @ {activeKeyframe.time.toFixed(2)}s
                      </span>
                      <button
                        onClick={() => onDeleteKeyframe(selectedClip.id, activeKeyframe.id)}
                        className="p-1 text-[#8A8A8A] hover:text-red-400 transition-colors"
                        title="Delete keyframe"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {[
                      { label: 'Time Offset', key: 'time', min: 0, max: selectedClip.duration, step: 0.05, unit: 's' },
                      { label: 'Position X', key: 'x', min: -700, max: 700, step: 5, unit: 'px' },
                      { label: 'Position Y', key: 'y', min: -500, max: 500, step: 5, unit: 'px' },
                      { label: 'Scale', key: 'scale', min: 0.1, max: 3, step: 0.05, unit: 'x' },
                      { label: 'Rotation', key: 'rotation', min: -360, max: 360, step: 2, unit: '°' },
                      { label: 'Opacity', key: 'opacity', min: 0, max: 1, step: 0.05, unit: '' },
                      { label: 'Motion Blur', key: 'blur', min: 0, max: 24, step: 1, unit: 'px' },
                    ].map((prop) => {
                      const val = Number((activeKeyframe as unknown as Record<string, number>)[prop.key] || 0);
                      return (
                        <div key={prop.key} className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-[#9E9E9E]">{prop.label}</span>
                            <span className="font-mono text-[#378EF0] tabular-nums">
                              {prop.step < 1 ? val.toFixed(2) : Math.round(val)}
                              {prop.unit}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={prop.min}
                            max={prop.max}
                            step={prop.step}
                            value={val}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              onUpdateKeyframe(selectedClip.id, activeKeyframe.id, {
                                [prop.key]: nextVal,
                              });
                              if (prop.key === 'time') {
                                onSeek(selectedClip.start + nextVal);
                              }
                            }}
                            className="kroma-slider w-full"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Save Custom Animation Preset */}
                <div className="border-t border-[#353535] pt-3 space-y-2">
                  <span className="text-[10.5px] font-medium text-[#9E9E9E] block">
                    Save to Sidebar Library
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Preset name..."
                      className="flex-1 bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] px-2 py-1 text-xs text-white placeholder-[#7A7A7A] outline-none"
                    />
                    <button
                      onClick={handleSavePreset}
                      className="px-2.5 py-1 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-xs font-medium flex items-center gap-1 transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                  {presetSavedNotice && (
                    <p className="text-[10.5px] text-emerald-400">
                      Saved to Animate → Saved in the left rail.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SHAPE & ELEMENT EDITOR */}
        {isShapeClip && sc && activeTab === 'shape' && (
          <div className="space-y-4">
            <span className="text-[11px] font-semibold text-[#C6C6C6] block">
              {sc.shape === 'custom_svg' ? 'Element Properties' : 'Shape Properties'}
            </span>

            {/* Quick Color Swatches */}
            <div className="space-y-1.5">
              <span className="text-[10px] text-[#8A8A8A] block">Quick Colors</span>
              <div className="grid grid-cols-6 gap-1.5">
                {QUICK_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onUpdateShapeConfig(selectedClip.id, {
                        fillColor: hex,
                        fillOpacity: sc.fillOpacity <= 0 ? 1 : sc.fillOpacity,
                      })
                    }
                    className={`h-6 rounded-[2px] border cursor-pointer transition-transform hover:scale-105 ${
                      sc.fillColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-white ring-1 ring-[#1473E6]'
                        : 'border-[#454545]'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Width</span>
                  <span className="font-mono">{sc.width}px</span>
                </div>
                <input
                  type="range"
                  min="40"
                  max="1920"
                  step="10"
                  value={sc.width}
                  onChange={(e) => onUpdateShapeConfig(selectedClip.id, { width: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Height</span>
                  <span className="font-mono">{sc.height}px</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="1200"
                  step="10"
                  value={sc.height}
                  onChange={(e) => onUpdateShapeConfig(selectedClip.id, { height: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            </div>

            {/* Gradient toggle + Color pickers */}
            <div className="space-y-2 border-t border-[#353535] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-medium text-[#C6C6C6]">Fill & Gradient</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateShapeConfig(selectedClip.id, {
                      gradientEnabled: !sc.gradientEnabled,
                      fillColor2: sc.fillColor2 || '#38BDF8',
                    })
                  }
                  className={`px-2 py-0.5 rounded-[2px] text-[10px] border cursor-pointer transition-colors ${
                    sc.gradientEnabled
                      ? 'bg-[#1473E6] text-white border-[#1473E6]'
                      : 'border-[#424242] text-[#9E9E9E] hover:text-white'
                  }`}
                >
                  Gradient
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Fill Color</span>
                  <input
                    type="color"
                    value={sc.fillColor}
                    onChange={(e) => onUpdateShapeConfig(selectedClip.id, { fillColor: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
                {sc.gradientEnabled ? (
                  <div>
                    <span className="text-[10px] text-[#8A8A8A] block mb-1">Gradient End</span>
                    <input
                      type="color"
                      value={sc.fillColor2 || '#38BDF8'}
                      onChange={(e) => onUpdateShapeConfig(selectedClip.id, { fillColor2: e.target.value })}
                      className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                    />
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] text-[#8A8A8A] block mb-1">Stroke Color</span>
                    <input
                      type="color"
                      value={sc.strokeColor}
                      onChange={(e) => onUpdateShapeConfig(selectedClip.id, { strokeColor: e.target.value })}
                      className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                    />
                  </div>
                )}
              </div>
              {sc.gradientEnabled && (
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Stroke Color</span>
                  <input
                    type="color"
                    value={sc.strokeColor}
                    onChange={(e) => onUpdateShapeConfig(selectedClip.id, { strokeColor: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
              )}
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                <span>Fill Opacity</span>
                <span className="font-mono">{Math.round(sc.fillOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={sc.fillOpacity}
                onChange={(e) => onUpdateShapeConfig(selectedClip.id, { fillOpacity: Number(e.target.value) })}
                className="kroma-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                <span>Stroke Width</span>
                <span className="font-mono">{sc.strokeWidth}px</span>
              </div>
              <input
                type="range"
                min="0"
                max="24"
                value={sc.strokeWidth}
                onChange={(e) => onUpdateShapeConfig(selectedClip.id, { strokeWidth: Number(e.target.value) })}
                className="kroma-slider w-full"
              />
            </div>

            {sc.shape !== 'custom_svg' && (
              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                  <span>Corner Radius</span>
                  <span className="font-mono">{sc.cornerRadius}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="200"
                  value={sc.cornerRadius}
                  onChange={(e) => onUpdateShapeConfig(selectedClip.id, { cornerRadius: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            )}

            {/* Glow / Drop Shadow */}
            <div className="space-y-2 border-t border-[#353535] pt-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1">
                  <div className="flex justify-between text-[10.5px] text-[#9E9E9E] mb-1">
                    <span>Glow / Shadow</span>
                    <span className="font-mono">{sc.glow || 0}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="60"
                    value={sc.glow || 0}
                    onChange={(e) => onUpdateShapeConfig(selectedClip.id, { glow: Number(e.target.value) })}
                    className="kroma-slider w-full"
                  />
                </div>
                <input
                  type="color"
                  value={sc.glowColor || sc.fillColor}
                  onChange={(e) => onUpdateShapeConfig(selectedClip.id, { glowColor: e.target.value })}
                  className="w-8 h-7 mt-3 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  title="Glow / shadow color"
                />
              </div>
            </div>

            {renderQuickActionsAndAlign()}
          </div>
        )}

        {/* BACKDROP EDITOR */}
        {isBackdropClip && bc && activeTab === 'backdrop' && (
          <div className="space-y-4">
            <span className="text-[11px] font-semibold text-[#C6C6C6] block">Gradient Backdrop</span>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-[#8A8A8A] block mb-1">Color 1</span>
                <input
                  type="color"
                  value={bc.color1}
                  onChange={(e) => onUpdateBackdropConfig(selectedClip.id, { color1: e.target.value })}
                  className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                />
              </div>
              <div>
                <span className="text-[10px] text-[#8A8A8A] block mb-1">Color 2</span>
                <input
                  type="color"
                  value={bc.color2}
                  onChange={(e) => onUpdateBackdropConfig(selectedClip.id, { color2: e.target.value })}
                  className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                <span>Angle</span>
                <span className="font-mono">{bc.angle}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                value={bc.angle}
                onChange={(e) => onUpdateBackdropConfig(selectedClip.id, { angle: Number(e.target.value) })}
                className="kroma-slider w-full"
              />
            </div>

            <button
              onClick={() => onUpdateBackdropConfig(selectedClip.id, { radial: !bc.radial })}
              className={`w-full py-1.5 rounded-[2px] border text-xs font-medium transition-colors ${
                bc.radial
                  ? 'bg-[#1473E6] border-[#1473E6] text-white'
                  : 'bg-[#1C1C1C] border-[#3A3A3A] text-[#9E9E9E]'
              }`}
            >
              {bc.radial ? 'Radial Gradient (Active)' : 'Switch to Radial Gradient'}
            </button>
          </div>
        )}

        {/* AUDIO TRACK MIXER */}
        {isAudioClip && activeTab === 'audio' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#C6C6C6]">Sound Level</span>
              <button
                onClick={() => onUpdateClipMeta(selectedClip.id, { muted: !selectedClip.muted })}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] border text-[11px] font-medium transition-colors ${
                  selectedClip.muted
                    ? 'bg-red-500/15 border-red-500/30 text-red-400'
                    : 'bg-[#1D1D1D] border-[#3A3A3A] text-[#DCDCDC] hover:text-white'
                }`}
              >
                {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{selectedClip.muted ? 'Muted' : 'Active'}</span>
              </button>
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1.5">
                <span>Clip Volume</span>
                <span className="font-mono text-[#378EF0] tabular-nums">
                  {Math.round((selectedClip.muted ? 0 : (selectedClip.volume ?? 1)) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.02"
                value={selectedClip.muted ? 0 : (selectedClip.volume ?? 1)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateClipMeta(selectedClip.id, {
                    volume: val,
                    muted: val === 0,
                  });
                }}
                className="kroma-slider w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#353535] pt-3">
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Fade In</span>
                  <span className="font-mono">{(tf.fadeIn || 0).toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="3"
                  step="0.1"
                  value={tf.fadeIn || 0}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { fadeIn: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Fade Out</span>
                  <span className="font-mono">{(tf.fadeOut || 0).toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="3"
                  step="0.1"
                  value={tf.fadeOut || 0}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { fadeOut: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            </div>

            <div className="border-t border-[#353535] pt-3 space-y-1.5 text-[11px] text-[#9E9E9E]">
              <div className="flex justify-between">
                <span>Source</span>
                <span className="font-mono text-[#DCDCDC]">
                  {selectedClip.mediaUrl ? 'Imported Media Audio' : 'Built-in Soundscape'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Duration</span>
                <span className="font-mono text-[#DCDCDC]">{selectedClip.duration.toFixed(1)}s</span>
              </div>
              <div className="flex justify-between">
                <span>Start Time</span>
                <span className="font-mono text-[#DCDCDC]">{selectedClip.start.toFixed(1)}s</span>
              </div>
            </div>
          </div>
        )}

        {/* COLOR GRADING + CREATIVE FILTERS */}
        {activeTab === 'color' && isMediaClip && (
          <div className="space-y-4">
            {/* Remove Background (image layers) */}
            {selectedClip.kind === 'image' && onRemoveBackground && onRestoreBackground && (() => {
              const isRemoving = bgProcessingClipId === selectedClip.id;
              const isRemoved = Boolean(selectedClip.backgroundRemoved);
              const bgSettings: BackgroundRemovalSettings = {
                ...DEFAULT_BG_REMOVAL_SETTINGS,
                ...selectedClip.bgRemovalSettings,
              };
              const isSmartMode = bgSettings.mode === 'smart';
              const isAiMode = bgSettings.mode === 'ai';
              const isLogoOrColorStrategy =
                bgSettings.mode === 'auto' ||
                bgSettings.mode === 'color' ||
                (isSmartMode && bgSettings.lastStrategy !== 'ai');
              const showAiQuality = isAiMode || isSmartMode;
              const showTolerance =
                bgSettings.mode === 'auto' ||
                bgSettings.mode === 'color' ||
                (isSmartMode && isRemoved && bgSettings.lastStrategy !== 'ai');
              const showEdgeShift = isRemoved;
              const protectInsideChecked = bgSettings.fillHoles !== false;

              return (
                <div className="rounded-[3px] border border-[#3A3A3A] bg-[#1C1C1C] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#EBEBEB] flex items-center gap-1.5">
                      <Scissors className="w-3.5 h-3.5 text-[#378EF0]" />
                      <span>Background Removal</span>
                    </span>
                    {isRemoved && (
                      <button
                        type="button"
                        onClick={() => onRestoreBackground(selectedClip.id)}
                        disabled={isRemoving}
                        className="text-[10.5px] text-[#9E9E9E] hover:text-white flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Undo2 className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                    )}
                  </div>

                  {/* Mode Switcher */}
                  <div className="grid grid-cols-4 p-0.5 bg-[#181818] rounded-[2px] border border-[#353535] text-[10px] font-medium">
                    {(
                      [
                        { id: 'smart', label: 'Smart' },
                        { id: 'ai', label: 'AI' },
                        { id: 'auto', label: 'Logo' },
                        { id: 'color', label: 'Color' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={isRemoving}
                        onClick={() => {
                          onUpdateClipMeta(selectedClip.id, {
                            bgRemovalSettings: { ...bgSettings, mode: m.id },
                          });
                          if (isRemoved) {
                            onRemoveBackground(
                              selectedClip.id,
                              { mode: m.id },
                              m.id === 'ai'
                            );
                          }
                        }}
                        className={`py-1 rounded-[2px] transition-colors cursor-pointer disabled:opacity-50 ${
                          bgSettings.mode === m.id
                            ? 'bg-[#1473E6] text-white'
                            : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* AI Quality selector */}
                  {showAiQuality && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-[#9E9E9E]">
                        {isSmartMode ? 'Photo AI Quality' : 'AI Quality'}
                      </span>
                      <div className="flex bg-[#181818] rounded-[2px] border border-[#353535] p-0.5 text-[10px]">
                        {(
                          [
                            { id: 'fast', label: 'Fast' },
                            { id: 'hd', label: 'HD' },
                            { id: 'ultra', label: 'Ultra' },
                          ] as const
                        ).map((q) => (
                          <button
                            key={q.id}
                            type="button"
                            disabled={isRemoving}
                            onClick={() =>
                              onUpdateClipMeta(selectedClip.id, {
                                bgRemovalSettings: { ...bgSettings, aiQuality: q.id },
                              })
                            }
                            className={`px-2 py-0.5 rounded-[2px] cursor-pointer transition-colors ${
                              (bgSettings.aiQuality || 'hd') === q.id
                                ? 'bg-[#1473E6] text-white'
                                : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
                            }`}
                          >
                            {q.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Color Picker for Color Key mode */}
                  {bgSettings.mode === 'color' && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10.5px] text-[#9E9E9E]">Target Color</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] text-[#C6C6C6] uppercase">
                          {bgSettings.targetColor}
                        </span>
                        <input
                          type="color"
                          value={bgSettings.targetColor}
                          onChange={(e) => {
                            const val = e.target.value;
                            onUpdateClipMeta(selectedClip.id, {
                              bgRemovalSettings: { ...bgSettings, targetColor: val },
                            });
                            if (isRemoved) {
                              onRemoveBackground(selectedClip.id, {
                                mode: 'color',
                                targetColor: val,
                              });
                            }
                          }}
                          className="w-6 h-6 bg-transparent cursor-pointer rounded-[2px] border border-[#454545]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Live progress bar during cutout */}
                  {isRemoving && bgProgress ? (
                    <div className="space-y-1.5 py-1">
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="text-[#DCDCDC] flex items-center gap-1.5">
                          <Loader2 className="w-3 h-3 animate-spin text-[#378EF0]" />
                          <span className="truncate">{bgProgress.label}</span>
                        </span>
                        <span className="font-mono text-[#378EF0] tabular-nums">
                          {bgProgress.percent}%
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-[#2E2E2E] rounded-[1px] overflow-hidden">
                        <div
                          className="h-full bg-[#1473E6] transition-all duration-150"
                          style={{ width: `${Math.max(4, bgProgress.percent)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onRemoveBackground(selectedClip.id, bgSettings, isRemoved)}
                      disabled={isRemoving}
                      className={`w-full flex items-center justify-center gap-1.5 py-2 rounded-[2px] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-60 ${
                        isRemoved
                          ? 'bg-[#323232] hover:bg-[#3A3A3A] text-white'
                          : 'bg-[#1473E6] hover:bg-[#0D66D0] text-white'
                      }`}
                    >
                      {isRemoving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Removing background...</span>
                        </>
                      ) : (
                        <>
                          <Scissors className="w-3.5 h-3.5" />
                          <span>
                            {isRemoved
                              ? isAiMode
                                ? 'Re-run AI Cutout'
                                : 'Re-apply Cutout'
                              : 'Remove Background'}
                          </span>
                        </>
                      )}
                    </button>
                  )}

                  {!isRemoved && !isRemoving && (
                    <p className="text-[9.5px] text-[#8A8A8A] leading-snug">
                      {isSmartMode
                        ? 'Auto-detects logos, crests & solid backgrounds to keep the inside intact, and uses AI for photos.'
                        : isAiMode
                        ? 'On-device AI for people, cars & complex scenes. Enable Protect Inside to keep enclosed crest colors.'
                        : bgSettings.mode === 'auto'
                        ? 'Cuts outside background edges only. Keeps 100% of logo/crest interiors untouched.'
                        : 'Removes a chosen background color cleanly with anti-aliased edge unmixing.'}
                    </p>
                  )}

                  {/* Edge Refinement controls after background is removed */}
                  {isRemoved && (
                    <div className="space-y-2.5 pt-1.5 border-t border-[#353535]">
                      {/* Strategy status line + 1-click Logo rescue if AI ran */}
                      {(isSmartMode || isAiMode) && bgSettings.lastStrategy && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] text-[#9E9E9E]">
                            <span>Engine Used</span>
                            <span className="font-mono text-[#DCDCDC]">
                              {bgSettings.lastStrategy === 'logo'
                                ? 'Outer BG Only (Logo)'
                                : bgSettings.lastStrategy === 'color'
                                ? 'Color Key'
                                : 'AI Subject Cut'}
                            </span>
                          </div>
                          {bgSettings.lastStrategy === 'ai' && (
                            <button
                              type="button"
                              disabled={isRemoving}
                              onClick={() =>
                                onRemoveBackground(
                                  selectedClip.id,
                                  {
                                    mode: 'auto',
                                    globalMatch: false,
                                    fillHoles: true,
                                  },
                                  true
                                )
                              }
                              className="w-full py-1 px-2 rounded-[2px] bg-[#2D2D2D] hover:bg-[#3A3A3A] border border-[#454545] text-[#EBEBEB] text-[10px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                            >
                              Logo got cut inside? Switch to Outer BG Only
                            </button>
                          )}
                        </div>
                      )}

                      {/* Touch Up Brush & Hold-to-Compare */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {onOpenTouchUp && (
                          <button
                            type="button"
                            onClick={() => onOpenTouchUp(selectedClip.id)}
                            disabled={isRemoving}
                            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold text-[10.5px] cursor-pointer disabled:opacity-50"
                            title="Manually erase or restore areas with a brush"
                          >
                            <Paintbrush className="w-3 h-3" />
                            <span>Touch Up</span>
                          </button>
                        )}
                        {onCompareOriginal && (
                          <button
                            type="button"
                            onMouseDown={() => onCompareOriginal(selectedClip.id)}
                            onMouseUp={() => onCompareOriginal(null)}
                            onMouseLeave={() => onCompareOriginal(null)}
                            onTouchStart={() => onCompareOriginal(selectedClip.id)}
                            onTouchEnd={() => onCompareOriginal(null)}
                            disabled={isRemoving}
                            className="flex items-center justify-center gap-1 py-1.5 px-2 rounded-[2px] bg-[#1D1D1D] hover:bg-[#343434] border border-[#3A3A3A] text-[#DCDCDC] font-medium text-[10.5px] cursor-pointer disabled:opacity-50"
                            title="Hold to compare with original photo"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Compare</span>
                          </button>
                        )}
                      </div>

                      {/* Protect Inside (Fill Enclosed Holes) — critical for football crests/logos */}
                      <label className="flex items-center justify-between pt-0.5 cursor-pointer">
                        <span className="text-[10.5px] text-[#C6C6C6]">
                          Protect Inside (Fill Holes)
                        </span>
                        <input
                          type="checkbox"
                          checked={protectInsideChecked}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            onRemoveBackground(selectedClip.id, {
                              fillHoles: checked,
                              ...(checked && isLogoOrColorStrategy
                                ? { globalMatch: false }
                                : {}),
                            });
                          }}
                          className="accent-[#1473E6] w-3.5 h-3.5 cursor-pointer"
                        />
                      </label>

                      {showTolerance && (
                        <>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px]">
                              <span className="text-[#9E9E9E]">Tolerance</span>
                              <span className="font-mono text-[#378EF0] tabular-nums">
                                {bgSettings.tolerance}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={5}
                              max={100}
                              value={bgSettings.tolerance}
                              onChange={(e) =>
                                onUpdateClipMeta(selectedClip.id, {
                                  bgRemovalSettings: {
                                    ...bgSettings,
                                    tolerance: Number(e.target.value),
                                  },
                                })
                              }
                              onMouseUp={(e) =>
                                onRemoveBackground(selectedClip.id, {
                                  tolerance: Number((e.target as HTMLInputElement).value),
                                })
                              }
                              onTouchEnd={(e) =>
                                onRemoveBackground(selectedClip.id, {
                                  tolerance: Number((e.target as HTMLInputElement).value),
                                })
                              }
                              className="kroma-slider w-full"
                            />
                          </div>

                          <label className="flex items-center justify-between pt-0.5 cursor-pointer">
                            <span className="text-[10.5px] text-[#9E9E9E]">Cut Matching Inside Too</span>
                            <input
                              type="checkbox"
                              checked={bgSettings.globalMatch}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                onRemoveBackground(selectedClip.id, {
                                  globalMatch: checked,
                                  ...(checked ? { fillHoles: false } : {}),
                                });
                              }}
                              className="accent-[#1473E6] w-3.5 h-3.5 cursor-pointer"
                            />
                          </label>
                        </>
                      )}

                      {showEdgeShift && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-[#9E9E9E]">Edge Shift</span>
                            <span className="font-mono text-[#378EF0] tabular-nums">
                              {(bgSettings.edgeShift || 0) > 0
                                ? `+${bgSettings.edgeShift}`
                                : bgSettings.edgeShift || 0}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-5}
                            max={5}
                            step={1}
                            value={bgSettings.edgeShift || 0}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              onRemoveBackground(selectedClip.id, { edgeShift: val });
                            }}
                            className="kroma-slider w-full"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px]">
                          <span className="text-[#9E9E9E]">Edge Softness</span>
                          <span className="font-mono text-[#378EF0] tabular-nums">
                            {bgSettings.feather}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={bgSettings.feather}
                          onChange={(e) =>
                            onUpdateClipMeta(selectedClip.id, {
                              bgRemovalSettings: {
                                ...bgSettings,
                                feather: Number(e.target.value),
                              },
                            })
                          }
                          onMouseUp={(e) =>
                            onRemoveBackground(selectedClip.id, {
                              feather: Number((e.target as HTMLInputElement).value),
                            })
                          }
                          onTouchEnd={(e) =>
                            onRemoveBackground(selectedClip.id, {
                              feather: Number((e.target as HTMLInputElement).value),
                            })
                          }
                          className="kroma-slider w-full"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10.5px]">
                          <span className="text-[#9E9E9E]">Halo Cleanup</span>
                          <span className="font-mono text-[#378EF0] tabular-nums">
                            {bgSettings.edgeCleanup}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={3}
                          step={1}
                          value={bgSettings.edgeCleanup}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onRemoveBackground(selectedClip.id, { edgeCleanup: val });
                          }}
                          className="kroma-slider w-full"
                        />
                      </div>
                    </div>
                  )}

                  {bgError && (
                    <p className="text-[10.5px] text-red-400 leading-snug">{bgError}</p>
                  )}
                </div>
              );
            })()}

            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[#C6C6C6]">Light & White Balance</span>
              <button
                onClick={() =>
                  onUpdateColorGrade(selectedClip.id, {
                    exposure: 0,
                    contrast: 0,
                    highlights: 0,
                    shadows: 0,
                    temperature: 0,
                    tint: 0,
                    saturation: 0,
                    hueRotate: 0,
                    sepia: 0,
                    invert: 0,
                    blur: 0,
                  })
                }
                className="text-[11px] text-[#9E9E9E] hover:text-white flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div className="space-y-3">
              {[
                { key: 'temperature', label: 'Temperature', min: -100, max: 100, unit: '' },
                { key: 'tint', label: 'Tint', min: -100, max: 100, unit: '' },
                { key: 'saturation', label: 'Saturation', min: -100, max: 100, unit: '%' },
                { key: 'exposure', label: 'Exposure', min: -100, max: 100, unit: '' },
                { key: 'contrast', label: 'Contrast', min: -100, max: 100, unit: '' },
                { key: 'highlights', label: 'Highlights', min: -100, max: 100, unit: '' },
                { key: 'shadows', label: 'Shadows', min: -100, max: 100, unit: '' },
              ].map((slider) => {
                const val = (cg as unknown as Record<string, number>)[slider.key] || 0;
                return (
                  <div key={slider.key} className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span
                        onDoubleClick={() => resetCgParam(slider.key as keyof ColorGrading, 0)}
                        className="text-[#9E9E9E] hover:text-[#DCDCDC] cursor-pointer"
                        title="Double-click to reset"
                      >
                        {slider.label}
                      </span>
                      <span className="font-mono text-[#378EF0] tabular-nums">
                        {val > 0 ? `+${val}` : val}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={val}
                      onChange={(e) =>
                        onUpdateColorGrade(selectedClip.id, { [slider.key]: Number(e.target.value) })
                      }
                      className="kroma-slider w-full"
                    />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#353535] pt-4 space-y-3">
              <span className="text-[11px] font-semibold text-[#C6C6C6] block">Creative Filters</span>
              {[
                { key: 'hueRotate', label: 'Hue Rotate', min: -180, max: 180, unit: '°' },
                { key: 'sepia', label: 'Sepia Tone', min: 0, max: 100, unit: '%' },
                { key: 'blur', label: 'Gaussian Blur', min: 0, max: 30, unit: 'px' },
                { key: 'invert', label: 'Negative Invert', min: 0, max: 100, unit: '%' },
              ].map((slider) => {
                const val = (cg as unknown as Record<string, number>)[slider.key] || 0;
                return (
                  <div key={slider.key} className="space-y-1.5">
                    <div className="flex justify-between text-[11px]">
                      <span
                        onDoubleClick={() => resetCgParam(slider.key as keyof ColorGrading, 0)}
                        className="text-[#9E9E9E] hover:text-[#DCDCDC] cursor-pointer"
                      >
                        {slider.label}
                      </span>
                      <span className="font-mono text-[#378EF0] tabular-nums">
                        {val}
                        {slider.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={slider.min}
                      max={slider.max}
                      value={val}
                      onChange={(e) =>
                        onUpdateColorGrade(selectedClip.id, { [slider.key]: Number(e.target.value) })
                      }
                      className="kroma-slider w-full"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* OPTICS */}
        {activeTab === 'optics' && isMediaClip && (
          <div className="space-y-4">
            <span className="text-[11px] font-semibold text-[#C6C6C6] block">Cinema Optics & Film Texture</span>
            {[
              { key: 'bloom', label: 'Pro-Mist Diffusion', desc: 'Soft highlight glow' },
              { key: 'halation', label: '35mm Halation', desc: 'Warm edge bleed around contrast' },
              { key: 'chromaticAberration', label: 'Lens Dispersion', desc: 'RGB chromatic edge split' },
              { key: 'grain', label: 'Film Grain', desc: 'Analog 35mm texture' },
              { key: 'vignette', label: 'Vignette', desc: 'Subtle corner darkening' },
            ].map((item) => {
              const val = (cg as unknown as Record<string, number>)[item.key] || 0;
              return (
                <div key={item.key} className="space-y-1.5 pb-3 border-b border-[#2E2E2E] last:border-b-0">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[#DCDCDC] font-medium">{item.label}</span>
                    <span className="font-mono text-[#C6C6C6] tabular-nums">{val}%</span>
                  </div>
                  <p className="text-[10px] text-[#8A8A8A]">{item.desc}</p>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={val}
                    onChange={(e) =>
                      onUpdateColorGrade(selectedClip.id, { [item.key]: Number(e.target.value) })
                    }
                    className="kroma-slider w-full"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* FILM LUTS */}
        {activeTab === 'lut' && isMediaClip && (
          <div className="space-y-1.5">
            {FILM_LUTS.map((lut) => {
              const isActive = cg.lut === lut.id;
              return (
                <button
                  key={lut.id}
                  onClick={() => onUpdateColorGrade(selectedClip.id, lut.settings)}
                  className={`w-full flex items-center gap-2.5 p-2 rounded-[3px] border text-left transition-colors ${
                    isActive
                      ? 'border-[#1473E6] bg-[#2E2E2E]'
                      : 'border-[#2E2E2E] hover:border-[#4F4F4F] bg-[#1D1D1D]'
                  }`}
                >
                  <div
                    className="w-7 h-7 rounded shrink-0 border border-[#3E3E3E]"
                    style={{ background: lut.previewGradient }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-medium truncate ${isActive ? 'text-white' : 'text-[#DCDCDC]'}`}>
                      {lut.name}
                    </p>
                    <p className="text-[10px] text-[#8A8A8A] truncate">{lut.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* RICH TYPOGRAPHY CONFIG */}
        {isTextClip && tc && activeTab === 'text' && (
          <div className="space-y-4">
            <div>
              <span className="text-[11px] font-medium text-[#9E9E9E] block mb-1.5">Text Content (Enter for new line)</span>
              <textarea
                value={tc.text}
                onChange={(e) => onUpdateTextConfig(selectedClip.id, { text: e.target.value })}
                rows={3}
                className="w-full bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] p-2 text-xs text-white outline-none focus:border-[#1473E6] resize-none"
              />
            </div>

            {/* One-click Text Style Presets */}
            <div className="space-y-1.5">
              <span className="text-[10.5px] font-semibold text-[#C6C6C6] block">Quick Style Presets</span>
              <div className="grid grid-cols-2 gap-1.5">
                {TEXT_QUICK_STYLES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdateTextConfig(selectedClip.id, preset.patch)}
                    className="py-1.5 px-2 rounded-[2px] bg-[#1C1C1C] hover:bg-[#2E2E2E] border border-[#353535] hover:border-[#1473E6] text-[10.5px] font-medium text-[#DCDCDC] text-left truncate cursor-pointer transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 102 Font Browser Trigger */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#9E9E9E]">Font Family ({FONT_LIBRARY.length} fonts)</span>
              </div>
              <button
                onClick={() => setShowFontPicker((p) => !p)}
                className="w-full px-2.5 py-2 rounded-[2px] bg-[#1C1C1C] border border-[#3A3A3A] hover:border-[#555555] flex items-center justify-between text-left transition-colors"
              >
                <span
                  className="text-sm text-white truncate"
                  style={{ fontFamily: `"${tc.fontFamily}", sans-serif` }}
                >
                  {tc.fontFamily}
                </span>
                {showFontPicker ? (
                  <ChevronUp className="w-3.5 h-3.5 text-[#9E9E9E] shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-[#9E9E9E] shrink-0" />
                )}
              </button>

              {showFontPicker && (
                <div className="bg-[#181818] border border-[#424242] rounded-[3px] p-2 space-y-2">
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-[#181818] border border-[#353535]">
                    <Search className="w-3 h-3 text-[#8A8A8A] shrink-0" />
                    <input
                      type="text"
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                      placeholder={`Search ${FONT_LIBRARY.length} fonts...`}
                      className="w-full bg-transparent text-[11px] text-white outline-none placeholder-[#7A7A7A]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {fontCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setFontCategory(cat)}
                        className={`px-1.5 py-0.5 rounded text-[10px] transition-colors ${
                          fontCategory === cat
                            ? 'bg-[#1473E6] text-white font-semibold'
                            : 'bg-[#181818] text-[#9E9E9E] hover:text-[#DCDCDC]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                    {filteredFonts.map((font) => {
                      const isCurrent = tc.fontFamily === font.family;
                      return (
                        <button
                          key={font.family}
                          onClick={() => {
                            onUpdateTextConfig(selectedClip.id, { fontFamily: font.family });
                            setShowFontPicker(false);
                          }}
                          className={`w-full px-2.5 py-1.5 rounded flex items-center justify-between text-left transition-colors ${
                            isCurrent
                              ? 'bg-[#1473E6] text-white'
                              : 'hover:bg-[#2E2E2E] text-[#C6C6C6]'
                          }`}
                        >
                          <span
                            className="text-sm truncate"
                            style={{ fontFamily: `"${font.family}", sans-serif` }}
                          >
                            {font.label}
                          </span>
                          <span className="text-[9px] text-[#8A8A8A] shrink-0 ml-2">
                            {font.category.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={tc.fontWeight}
                onChange={(e) => onUpdateTextConfig(selectedClip.id, { fontWeight: e.target.value as TextLayer['fontWeight'] })}
                className="bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] px-2 py-1.5 text-[11px] text-[#DCDCDC] outline-none cursor-pointer"
                title="Font weight"
              >
                <option value="400">Regular (400)</option>
                <option value="500">Medium (500)</option>
                <option value="600">SemiBold (600)</option>
                <option value="700">Bold (700)</option>
                <option value="800">ExtraBold (800)</option>
                <option value="900">Black (900)</option>
              </select>

              <div className="flex items-center bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] p-0.5">
                <button
                  onClick={() =>
                    onUpdateTextConfig(selectedClip.id, {
                      fontStyle: tc.fontStyle === 'italic' ? 'normal' : 'italic',
                    })
                  }
                  className={`flex-1 py-1 flex items-center justify-center rounded text-[11px] transition-colors ${
                    tc.fontStyle === 'italic' ? 'bg-[#1473E6] text-white' : 'text-[#9E9E9E] hover:text-[#DCDCDC]'
                  }`}
                  title="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateTextConfig(selectedClip.id, {
                      textTransform:
                        tc.textTransform === 'uppercase'
                          ? 'lowercase'
                          : tc.textTransform === 'lowercase'
                          ? 'none'
                          : 'uppercase',
                    })
                  }
                  className={`flex-1 py-1 flex items-center justify-center rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                    tc.textTransform && tc.textTransform !== 'none'
                      ? 'bg-[#1473E6] text-white'
                      : 'text-[#9E9E9E] hover:text-[#DCDCDC]'
                  }`}
                  title="Cycle Case (Aa / AA / aa)"
                >
                  {tc.textTransform === 'uppercase' ? 'AA' : tc.textTransform === 'lowercase' ? 'aa' : 'Aa'}
                </button>
                <button
                  onClick={() =>
                    onUpdateTextConfig(selectedClip.id, {
                      textAlign: tc.textAlign === 'left' ? 'center' : tc.textAlign === 'center' ? 'right' : 'left',
                    })
                  }
                  className="flex-1 py-1 flex items-center justify-center rounded text-[#C6C6C6] hover:bg-[#2E2E2E]"
                  title="Alignment"
                >
                  {tc.textAlign === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                  {tc.textAlign === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                  {tc.textAlign === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#353535] pt-3">
              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                  <span>Font Size</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{tc.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min="14"
                  max="150"
                  value={tc.fontSize}
                  onChange={(e) => onUpdateTextConfig(selectedClip.id, { fontSize: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                  <span>Letter Spacing</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{tc.letterSpacing || 0}px</span>
                </div>
                <input
                  type="range"
                  min="-4"
                  max="32"
                  value={tc.letterSpacing || 0}
                  onChange={(e) => onUpdateTextConfig(selectedClip.id, { letterSpacing: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                  <span>Line Height</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{(tc.lineHeight || 1.2).toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.8"
                  max="2.2"
                  step="0.1"
                  value={tc.lineHeight || 1.2}
                  onChange={(e) => onUpdateTextConfig(selectedClip.id, { lineHeight: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#353535] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#C6C6C6]">Fill & Gradient</span>
                <button
                  onClick={() =>
                    onUpdateTextConfig(selectedClip.id, {
                      gradientEnabled: !tc.gradientEnabled,
                      gradientColor2: tc.gradientColor2 || '#38BDF8',
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[10px] font-medium border transition-colors ${
                    tc.gradientEnabled
                      ? 'bg-[#1473E6] text-white border-white'
                      : 'border-[#424242] text-[#9E9E9E] hover:text-white'
                  }`}
                >
                  Gradient
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Primary Color</span>
                  <input
                    type="color"
                    value={tc.color}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { color: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
                {tc.gradientEnabled ? (
                  <div>
                    <span className="text-[10px] text-[#8A8A8A] block mb-1">Second Color</span>
                    <input
                      type="color"
                      value={tc.gradientColor2 || '#38BDF8'}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { gradientColor2: e.target.value })}
                      className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                    />
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] text-[#8A8A8A] block mb-1">Stroke Color</span>
                    <input
                      type="color"
                      value={tc.strokeColor}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { strokeColor: e.target.value })}
                      className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                    />
                  </div>
                )}
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1">
                  <span>Outline Width</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{tc.strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="12"
                  value={tc.strokeWidth}
                  onChange={(e) => onUpdateTextConfig(selectedClip.id, { strokeWidth: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#353535] pt-3">
              <span className="text-[11px] font-semibold text-[#C6C6C6] block">Background Plate</span>
              <div className="grid grid-cols-2 gap-2 items-center">
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Plate Color</span>
                  <input
                    type="color"
                    value={tc.backgroundColor || '#09090B'}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { backgroundColor: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                    <span>Opacity</span>
                    <span className="font-mono">{Math.round((tc.backgroundOpacity || 0) * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={tc.backgroundOpacity || 0}
                    onChange={(e) =>
                      onUpdateTextConfig(selectedClip.id, {
                        backgroundOpacity: Number(e.target.value),
                        backgroundColor: tc.backgroundColor || '#09090B',
                      })
                    }
                    className="kroma-slider w-full"
                  />
                </div>
              </div>

              {(tc.backgroundOpacity || 0) > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                      <span>Padding</span>
                      <span className="font-mono">{tc.backgroundPadding ?? 12}px</span>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="36"
                      value={tc.backgroundPadding ?? 12}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { backgroundPadding: Number(e.target.value) })}
                      className="kroma-slider w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                      <span>Radius</span>
                      <span className="font-mono">{tc.backgroundRadius ?? 6}px</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="28"
                      value={tc.backgroundRadius ?? 6}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { backgroundRadius: Number(e.target.value) })}
                      className="kroma-slider w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-[#353535] pt-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                    <span>Drop Shadow</span>
                    <span className="font-mono">{tc.shadowBlur || 0}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    value={tc.shadowBlur || 0}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { shadowBlur: Number(e.target.value) })}
                    className="kroma-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                    <span>Neon Glow</span>
                    <span className="font-mono">{tc.glow || 0}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="40"
                    value={tc.glow || 0}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { glow: Number(e.target.value) })}
                    className="kroma-slider w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Shadow Color</span>
                  <input
                    type="color"
                    value={tc.shadowColor?.startsWith('#') ? tc.shadowColor : '#000000'}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { shadowColor: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-[#8A8A8A] block mb-1">Glow Color</span>
                  <input
                    type="color"
                    value={tc.glowColor || tc.color || '#1473E6'}
                    onChange={(e) => onUpdateTextConfig(selectedClip.id, { glowColor: e.target.value })}
                    className="w-full h-7 bg-transparent cursor-pointer rounded border border-[#3A3A3A]"
                  />
                </div>
              </div>

              {(tc.shadowBlur || 0) > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                      <span>Shadow X</span>
                      <span className="font-mono">{tc.shadowOffsetX || 0}px</span>
                    </div>
                    <input
                      type="range"
                      min="-24"
                      max="24"
                      value={tc.shadowOffsetX || 0}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { shadowOffsetX: Number(e.target.value) })}
                      className="kroma-slider w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                      <span>Shadow Y</span>
                      <span className="font-mono">{tc.shadowOffsetY ?? 4}px</span>
                    </div>
                    <input
                      type="range"
                      min="-24"
                      max="24"
                      value={tc.shadowOffsetY ?? 4}
                      onChange={(e) => onUpdateTextConfig(selectedClip.id, { shadowOffsetY: Number(e.target.value) })}
                      className="kroma-slider w-full"
                    />
                  </div>
                </div>
              )}

              <div>
                <span className="text-[11px] font-medium text-[#9E9E9E] block mb-1.5">Entrance Animation</span>
                <select
                  value={tc.animation}
                  onChange={(e) => onUpdateTextConfig(selectedClip.id, { animation: e.target.value as TextAnimation })}
                  className="w-full bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] p-2 text-xs text-[#DCDCDC] outline-none cursor-pointer"
                >
                  <option value="none">None (Static)</option>
                  <option value="fade">Fade In</option>
                  <option value="slide_up">Slide Up</option>
                  <option value="slide_down">Drop Down</option>
                  <option value="slide_left">Slide Left</option>
                  <option value="slide_right">Slide Right</option>
                  <option value="zoom_in">Zoom In</option>
                  <option value="zoom_out">Zoom Out</option>
                  <option value="spin_in">Spin & Scale In</option>
                  <option value="typewriter">Typewriter</option>
                  <option value="pop">Kinetic Pop</option>
                  <option value="bounce">Elastic Bounce</option>
                  <option value="glitch">Digital Glitch</option>
                  <option value="neon">Neon Flicker</option>
                </select>
              </div>
            </div>

            {renderQuickActionsAndAlign()}
          </div>
        )}

        {/* TRANSFORM, BLEND MODES, CORNER RADIUS & MOTION */}
        {activeTab === 'transform' && (
          <div className="space-y-4">
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1.5">
                  <span>Scale</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{Math.round(tf.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.05"
                  value={tf.scale}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { scale: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1.5">
                  <span>Rotation</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{tf.rotation}°</span>
                </div>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={tf.rotation}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { rotation: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1.5">
                  <span>Opacity</span>
                  <span className="font-mono text-[#378EF0] tabular-nums">{Math.round(tf.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={tf.opacity}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { opacity: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>

              {isMediaClip && (
                <div>
                  <div className="flex justify-between text-[11px] text-[#9E9E9E] mb-1.5">
                    <span>Corner Radius</span>
                    <span className="font-mono text-[#378EF0] tabular-nums">{tf.cornerRadius || 0}px</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="250"
                    step="2"
                    value={tf.cornerRadius || 0}
                    onChange={(e) => onUpdateTransform(selectedClip.id, { cornerRadius: Number(e.target.value) })}
                    className="kroma-slider w-full"
                  />
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-[#353535] pt-3">
              <div>
                <span className="text-[11px] font-medium text-[#9E9E9E] block mb-1">Blend Mode</span>
                <select
                  value={tf.blendMode || 'source-over'}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { blendMode: e.target.value as BlendMode })}
                  className="w-full bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] p-2 text-xs text-[#DCDCDC] outline-none cursor-pointer"
                >
                  <option value="source-over">Normal</option>
                  <option value="screen">Screen</option>
                  <option value="multiply">Multiply</option>
                  <option value="overlay">Overlay</option>
                  <option value="lighten">Lighten</option>
                  <option value="darken">Darken</option>
                  <option value="difference">Difference</option>
                </select>
              </div>

              <div>
                <span className="text-[11px] font-medium text-[#9E9E9E] block mb-1">Camera Motion</span>
                <select
                  value={tf.motionEffect || 'none'}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { motionEffect: e.target.value as MotionEffect })}
                  className="w-full bg-[#1C1C1C] border border-[#3A3A3A] rounded-[2px] p-2 text-xs text-[#DCDCDC] outline-none cursor-pointer"
                >
                  <option value="none">Static</option>
                  <option value="ken_burns_in">Ken Burns Zoom In</option>
                  <option value="ken_burns_out">Ken Burns Zoom Out</option>
                  <option value="pan_left">Dolly Pan Left</option>
                  <option value="pan_right">Dolly Pan Right</option>
                  <option value="float">Smooth Float</option>
                  <option value="pulse">Breathing Pulse</option>
                  <option value="handheld">Handheld Rig</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 border-t border-[#353535] pt-3">
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Fade In</span>
                  <span className="font-mono">{(tf.fadeIn || 0).toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={tf.fadeIn || 0}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { fadeIn: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-[#9E9E9E] mb-1">
                  <span>Fade Out</span>
                  <span className="font-mono">{(tf.fadeOut || 0).toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={tf.fadeOut || 0}
                  onChange={(e) => onUpdateTransform(selectedClip.id, { fadeOut: Number(e.target.value) })}
                  className="kroma-slider w-full"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-[#353535]">
              <button
                onClick={() => onUpdateTransform(selectedClip.id, { flipX: !tf.flipX })}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-[2px] border text-xs font-medium transition-colors ${
                  tf.flipX ? 'border-[#1473E6] bg-[#323232] text-white' : 'border-[#3A3A3A] text-[#9E9E9E] hover:text-[#DCDCDC]'
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                Flip X
              </button>
              <button
                onClick={() => onUpdateTransform(selectedClip.id, { flipY: !tf.flipY })}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-[2px] border text-xs font-medium transition-colors ${
                  tf.flipY ? 'border-[#1473E6] bg-[#323232] text-white' : 'border-[#3A3A3A] text-[#9E9E9E] hover:text-[#DCDCDC]'
                }`}
              >
                <FlipVertical className="w-3.5 h-3.5" />
                Flip Y
              </button>
            </div>

            {(tf.cropTop || tf.cropRight || tf.cropBottom || tf.cropLeft) ? (
              <button
                type="button"
                onClick={() =>
                  onUpdateTransform(selectedClip.id, {
                    cropTop: 0,
                    cropRight: 0,
                    cropBottom: 0,
                    cropLeft: 0,
                  })
                }
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-[2px] border border-[#8B3DFF]/60 bg-[#8B3DFF]/15 hover:bg-[#8B3DFF]/25 text-[11px] font-medium text-white cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Crop
              </button>
            ) : null}

            <button
              type="button"
              onClick={() =>
                onUpdateTransform(selectedClip.id, {
                  x: 0,
                  y: 0,
                  scale: 1,
                  rotation: 0,
                  opacity: 1,
                  flipX: false,
                  flipY: false,
                  cropTop: 0,
                  cropRight: 0,
                  cropBottom: 0,
                  cropLeft: 0,
                })
              }
              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-[2px] border border-[#3A3A3A] hover:border-[#555555] bg-[#1C1C1C] hover:bg-[#2E2E2E] text-[11px] font-medium text-[#C6C6C6] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Transform
            </button>

            {renderQuickActionsAndAlign()}
          </div>
        )}
      </div>
    </aside>
  );
};
