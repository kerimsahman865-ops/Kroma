import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveTool,
  AnimationPresetItem,
  ColorGrading,
  CustomAnimationPreset,
  KromaClip,
  TextLayer,
} from '../../types/kroma';
import {
  ANIMATION_PRESETS,
  BACKDROP_PRESETS,
  FILM_LUTS,
  FONT_CATEGORIES,
  FONT_LIBRARY,
  FX_PRESETS,
  SHAPE_PRESETS,
  TEXT_PRESETS,
} from '../../utils/kromaPresets';
import {
  ELEMENT_CATEGORIES,
  ElementCategory,
  KROMA_ELEMENTS,
  buildElementSvgDataUrl,
} from '../../utils/kromaElements';
import { StudioAppId } from './KromaLauncherModal';
import {
  Image,
  Type,
  Film,
  Brush,
  Plus,
  Upload,
  Trash2,
  Music,
  PanelLeftClose,
  Shapes,
  Wand2,
  Search,
  Play,
  Video,
  Menu,
  X,
} from 'lucide-react';

export type RailTab = 'media' | 'text' | 'animate' | 'elements' | 'luts' | 'fx' | 'audio' | 'brush';

interface ImportedAsset {
  id: string;
  title: string;
  kind: 'image' | 'video' | 'audio';
  url: string;
  duration: number;
}

interface KromaAssetBinProps {
  activeApp?: StudioAppId;
  requestedTab?: RailTab | null;
  onClearRequestedTab?: () => void;
  onAddClip: (clip: Partial<KromaClip>) => void;
  onApplyLutToSelected: (lutId: string) => void;
  onApplyFxToSelected: (settings: Partial<ColorGrading>) => void;
  onApplyAnimationPreset: (preset: AnimationPresetItem) => void;
  onApplyCustomAnimation: (preset: CustomAnimationPreset) => void;
  customAnimationPresets: CustomAnimationPreset[];
  onDeleteCustomAnimation: (id: string) => void;
  onInitCustomKeyframes: () => void;
  selectedClip: KromaClip | null;
  brushColor: string;
  onChangeBrushColor: (c: string) => void;
  brushSize: number;
  onChangeBrushSize: (s: number) => void;
  onClearDrawing: () => void;
  hasDrawingStrokes: boolean;
  onChangeTool: (tool: ActiveTool) => void;
  mobile?: boolean;
  onCloseMobile?: () => void;
}

export const KromaAssetBin: React.FC<KromaAssetBinProps> = ({
  activeApp = 'video',
  requestedTab,
  onClearRequestedTab,
  onAddClip,
  onApplyLutToSelected,
  onApplyFxToSelected,
  onApplyAnimationPreset,
  onApplyCustomAnimation,
  customAnimationPresets,
  onDeleteCustomAnimation,
  onInitCustomKeyframes,
  selectedClip,
  brushColor,
  onChangeBrushColor,
  brushSize,
  onChangeBrushSize,
  onClearDrawing,
  hasDrawingStrokes,
  onChangeTool,
  mobile = false,
  onCloseMobile,
}) => {
  const isPhotoMode = activeApp === 'photo';
  const [activeTab, setActiveTab] = useState<RailTab | null>(requestedTab || 'media');
  const [textSubTab, setTextSubTab] = useState<'presets' | 'fonts'>('presets');
  const [fontCategory, setFontCategory] = useState<string>('All');
  const [fontSearch, setFontSearch] = useState<string>('');
  const [animCategory, setAnimCategory] = useState<'All' | 'Entrance' | 'Kinetic' | 'Camera' | 'Saved'>('All');
  const [elementCategory, setElementCategory] = useState<ElementCategory>('All');
  const [elementSearch, setElementSearch] = useState<string>('');
  const [importedAssets, setImportedAssets] = useState<ImportedAsset[]>([]);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isPhotoMode && (activeTab === 'audio' || activeTab === 'animate')) {
      setActiveTab('media');
    }
  }, [isPhotoMode, activeTab]);

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
      onClearRequestedTab?.();
    }
  }, [requestedTab, onClearRequestedTab]);

  const audioSamples = [
    { id: 'amb-1', title: 'Ambient Soundscape', meta: '11.0s · Atmosphere', duration: 11.0 },
    { id: 'amb-2', title: 'Soft Felt Piano', meta: '8.5s · Minimal', duration: 8.5 },
    { id: 'amb-3', title: 'Electronic Pulse', meta: '10.0s · Rhythm', duration: 10.0 },
    { id: 'amb-4', title: 'Vinyl Crackle Loop', meta: '12.0s · Lo-Fi Texture', duration: 12.0 },
    { id: 'amb-5', title: 'Cinematic Riser', meta: '4.5s · Transition SFX', duration: 4.5 },
    { id: 'amb-6', title: 'Deep Sub Impact', meta: '3.0s · Bass Hit', duration: 3.0 },
  ];

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const lowerName = file.name.toLowerCase();
      const isVideo =
        file.type.startsWith('video/') ||
        /\.(mp4|mov|webm|mkv|avi|m4v)$/.test(lowerName);
      const isAudio =
        file.type.startsWith('audio/') ||
        /\.(mp3|wav|ogg|m4a|aac|flac)$/.test(lowerName);

      // Kroma Photo strictly accepts image files only
      if (isPhotoMode && (isVideo || isAudio)) {
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const clipName = file.name.replace(/\.[^/.]+$/, '').substring(0, 24) || 'Imported Media';

      if (isVideo) {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => {
          const validDur =
            Number.isFinite(probe.duration) && probe.duration > 0.5
              ? Math.min(300, Number(probe.duration.toFixed(1)))
              : 6.0;
          const asset: ImportedAsset = {
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: clipName,
            kind: 'video',
            url: objectUrl,
            duration: validDur,
          };
          setImportedAssets((prev) => [asset, ...prev]);
          onAddClip({
            name: clipName,
            kind: 'video',
            trackId: 'v1',
            duration: validDur,
            mediaUrl: objectUrl,
          });
        };
        probe.onerror = () => {
          const asset: ImportedAsset = {
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: clipName,
            kind: 'video',
            url: objectUrl,
            duration: 6.0,
          };
          setImportedAssets((prev) => [asset, ...prev]);
          onAddClip({
            name: clipName,
            kind: 'video',
            trackId: 'v1',
            duration: 6.0,
            mediaUrl: objectUrl,
          });
        };
        probe.src = objectUrl;
      } else if (isAudio) {
        const audioProbe = document.createElement('audio');
        audioProbe.preload = 'metadata';
        audioProbe.onloadedmetadata = () => {
          const validDur =
            Number.isFinite(audioProbe.duration) && audioProbe.duration > 0.5
              ? Math.min(300, Number(audioProbe.duration.toFixed(1)))
              : 10.0;
          const asset: ImportedAsset = {
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: clipName,
            kind: 'audio',
            url: objectUrl,
            duration: validDur,
          };
          setImportedAssets((prev) => [asset, ...prev]);
          onAddClip({
            name: clipName,
            kind: 'audio',
            trackId: 'audio',
            duration: validDur,
            mediaUrl: objectUrl,
          });
        };
        audioProbe.onerror = () => {
          const asset: ImportedAsset = {
            id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title: clipName,
            kind: 'audio',
            url: objectUrl,
            duration: 10.0,
          };
          setImportedAssets((prev) => [asset, ...prev]);
          onAddClip({
            name: clipName,
            kind: 'audio',
            trackId: 'audio',
            duration: 10.0,
            mediaUrl: objectUrl,
          });
        };
        audioProbe.src = objectUrl;
      } else {
        const asset: ImportedAsset = {
          id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: clipName,
          kind: 'image',
          url: objectUrl,
          duration: 5.0,
        };
        setImportedAssets((prev) => [asset, ...prev]);
        onAddClip({
          name: clipName,
          kind: 'image',
          trackId: 'v1',
          duration: 5.0,
          mediaUrl: objectUrl,
        });
      }
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    processFiles(e.target.files);
    e.target.value = '';
  };

  const handleDropFiles = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    processFiles(e.dataTransfer.files);
  };

  const paletteColors = [
    '#FFFFFF', '#E4E4E7', '#EF4444', '#F59E0B', '#10B981',
    '#0EA5E9', '#3B82F6', '#8B5CF6', '#EC4899', '#18181B',
  ];

  const allRailItems: { id: RailTab; label: string; icon: React.ReactNode }[] = [
    { id: 'media', label: isPhotoMode ? 'Images' : 'Media', icon: <Image className="w-4 h-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
    { id: 'animate', label: 'Animate', icon: <Play className="w-4 h-4" /> },
    { id: 'elements', label: 'Elements', icon: <Shapes className="w-4 h-4" /> },
    { id: 'luts', label: 'Filters', icon: <Film className="w-4 h-4" /> },
    { id: 'fx', label: 'Effects', icon: <Wand2 className="w-4 h-4" /> },
    { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4" /> },
    { id: 'brush', label: 'Draw', icon: <Brush className="w-4 h-4" /> },
  ];

  const railItems = isPhotoMode
    ? allRailItems.filter((item) => item.id !== 'audio' && item.id !== 'animate')
    : allRailItems;

  const handleRailClick = (tab: RailTab) => {
    if (activeTab === tab) {
      setActiveTab(null);
      if (tab === 'brush') {
        onChangeTool('select');
      }
    } else {
      if (activeTab === 'brush' && tab !== 'brush') {
        onChangeTool('select');
      }
      setActiveTab(tab);
      if (tab === 'brush') {
        onChangeTool('brush');
      }
    }
  };

  const fontCategories = ['All', ...FONT_CATEGORIES];
  const visibleFonts = FONT_LIBRARY.filter((f) => {
    const catMatch = fontCategory === 'All' || f.category === fontCategory;
    const searchMatch =
      !fontSearch.trim() ||
      f.label.toLowerCase().includes(fontSearch.toLowerCase()) ||
      f.category.toLowerCase().includes(fontSearch.toLowerCase());
    return catMatch && searchMatch;
  });

  const visibleAnimations = ANIMATION_PRESETS.filter(
    (a) => animCategory === 'All' || a.category === animCategory
  );

  const addTextWithFont = (family: string, label: string) => {
    const config: TextLayer = {
      text: label.toUpperCase(),
      fontFamily: family,
      fontSize: 64,
      fontWeight: '700',
      color: '#FFFFFF',
      strokeColor: '#000000',
      strokeWidth: 0,
      glow: 0,
      glowColor: '#000000',
      shadowBlur: 18,
      shadowColor: 'rgba(0,0,0,0.65)',
      textAlign: 'center',
      animation: 'none',
    };
    onAddClip({
      name: label,
      kind: 'text',
      trackId: 'text',
      duration: 4.0,
      textConfig: config,
    });
  };

  return (
    <div className={mobile ? 'flex flex-col w-full h-full select-none overflow-hidden' : 'flex shrink-0 select-none h-full gap-[3px]'}>
      {/* Far-Left Vertical Tool Rail (Desktop only) */}
      {!mobile && (
        <nav className="w-[54px] bg-[#1C1C1C] border border-[#353535] flex flex-col items-center py-1.5 gap-[2px] shrink-0 overflow-y-auto">
          {railItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleRailClick(item.id)}
                className={`w-full py-2 flex flex-col items-center justify-center gap-1 transition-colors shrink-0 border-l-2 cursor-pointer ${
                  isActive
                    ? 'bg-[#2A2A2A] border-[#1473E6] text-white'
                    : 'border-transparent text-[#9E9E9E] hover:text-[#EBEBEB] hover:bg-[#252525]'
                }`}
                title={item.label}
              >
                {item.icon}
                <span className="text-[9.5px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Docked Premiere Pro Project / Effects Bin Panel */}
      {activeTab && (
        <aside
          className={
            mobile
              ? 'w-full h-full bg-[#1C1C1C] flex flex-col flex-1 overflow-hidden'
              : 'w-[280px] bg-[#232323] border border-[#353535] flex flex-col shrink-0 overflow-hidden'
          }
        >
          <div className={`${mobile ? 'h-9 px-3 bg-[#171717]' : 'h-[28px] px-2 bg-[#1C1C1C]'} border-b border-[#353535] flex items-center justify-between shrink-0`}>
            <div className={`h-full px-2 flex items-center gap-1.5 border-b-2 border-[#1473E6] ${mobile ? 'bg-transparent text-[12px]' : 'bg-[#232323] text-[11.5px]'} font-medium text-[#EBEBEB]`}>
              <span className="truncate">
                {activeTab === 'media' && 'Project: Media'}
                {activeTab === 'text' && `Graphics (${FONT_LIBRARY.length} fonts)`}
                {activeTab === 'animate' && 'Motion Presets'}
                {activeTab === 'elements' && `Elements (${KROMA_ELEMENTS.length + SHAPE_PRESETS.length})`}
                {activeTab === 'luts' && 'Color Looks'}
                {activeTab === 'fx' && 'Video Effects'}
                {activeTab === 'audio' && 'Audio Library'}
                {activeTab === 'brush' && 'Draw Tool'}
              </span>
              {!mobile && <Menu className="w-3 h-3 text-[#7E7E7E] shrink-0" />}
            </div>
            <button
              onClick={() => {
                if (mobile && onCloseMobile) {
                  onCloseMobile();
                } else {
                  setActiveTab(null);
                }
              }}
              className="p-1 rounded-[2px] text-[#8E8E8E] hover:text-white hover:bg-[#323232] transition-colors cursor-pointer"
              title={mobile ? 'Close panel' : 'Collapse panel'}
            >
              {mobile ? <X className="w-4 h-4" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* MEDIA & BACKDROPS */}
            {activeTab === 'media' && (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDropFiles}
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`flex flex-col items-center justify-center gap-1.5 w-full py-3 px-3 rounded-[3px] border border-dashed transition-colors text-xs font-medium cursor-pointer ${
                      isDraggingFile
                        ? 'border-white bg-[#2E2E2E] text-white'
                        : 'border-[#4A4A4A] hover:border-[#626262] bg-[#1C1C1C] hover:bg-[#2E2E2E] text-[#C6C6C6] hover:text-white'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    <span>{isPhotoMode ? 'Import Image' : 'Import from Device'}</span>
                    <span className="text-[10px] text-[#8A8A8A] font-normal">
                      {isPhotoMode
                        ? 'Images only (PNG, JPG, WebP)'
                        : 'Photos, Videos & Audio · or drag & drop'}
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={isPhotoMode ? 'image/*' : 'image/*,video/*,audio/*'}
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </div>

                {importedAssets.filter((a) => !isPhotoMode || a.kind === 'image').length > 0 && (
                  <div className="pt-1">
                    <span className="text-[11px] font-medium text-[#9E9E9E] block mb-2">
                      Imported Files ({importedAssets.filter((a) => !isPhotoMode || a.kind === 'image').length})
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {importedAssets
                        .filter((a) => !isPhotoMode || a.kind === 'image')
                        .map((item) => (
                        <div
                          key={item.id}
                          className="group relative rounded-[3px] overflow-hidden border border-[#424242] bg-[#1D1D1D] text-left"
                        >
                          <div className="relative aspect-video w-full overflow-hidden bg-black flex items-center justify-center">
                            {item.kind === 'image' && (
                              <img src={item.url} alt={item.title} className="w-full h-full object-cover" />
                            )}
                            {item.kind === 'video' && (
                              <video src={item.url} muted className="w-full h-full object-cover" />
                            )}
                            {item.kind === 'audio' && (
                              <Music className="w-5 h-5 text-[#9E9E9E]" />
                            )}
                            <div className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[9px] font-mono text-[#C6C6C6]">
                              {item.kind === 'video' ? <Video className="w-3 h-3" /> : item.kind.toUpperCase()}
                            </div>
                            <div
                              className={`absolute inset-0 bg-black/55 transition-opacity flex items-center justify-center gap-1.5 ${
                                mobile ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              {item.kind === 'audio' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAddClip({
                                      name: item.title,
                                      kind: 'audio',
                                      trackId: 'audio',
                                      duration: item.duration,
                                      mediaUrl: item.url,
                                    })
                                  }
                                  className="px-2 py-1 rounded bg-[#1473E6] text-white text-[10px] font-semibold"
                                >
                                  + Audio
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAddClip({
                                        name: item.title,
                                        kind: item.kind,
                                        trackId: 'v1',
                                        duration: item.duration,
                                        mediaUrl: item.url,
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-[#1473E6] text-white text-[10px] font-semibold"
                                  >
                                    + V1
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onAddClip({
                                        name: item.title,
                                        kind: item.kind,
                                        trackId: 'v2',
                                        duration: item.duration,
                                        mediaUrl: item.url,
                                      })
                                    }
                                    className="px-2 py-1 rounded bg-zinc-800 border border-white/20 text-white text-[10px] font-semibold"
                                  >
                                    + V2
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="p-1.5">
                            <p className="text-[11px] font-medium text-[#DCDCDC] truncate">{item.title}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#353535]">
                  <span className="text-[11px] font-medium text-[#8A8A8A] block mb-2">
                    Gradient Backdrops
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {BACKDROP_PRESETS.map((bg) => (
                      <button
                        key={bg.id}
                        onClick={() =>
                          onAddClip({
                            name: bg.name,
                            kind: 'backdrop',
                            trackId: 'v1',
                            duration: 5.0,
                            backdropConfig: { ...bg.config },
                          })
                        }
                        className="rounded-[3px] overflow-hidden border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] text-left transition-colors group"
                      >
                        <div
                          className="h-12 w-full"
                          style={{
                            background: bg.config.radial
                              ? `radial-gradient(circle, ${bg.config.color2}, ${bg.config.color1})`
                              : `linear-gradient(${bg.config.angle}deg, ${bg.config.color1}, ${bg.config.color2})`,
                          }}
                        />
                        <div className="p-1.5 flex items-center justify-between gap-1">
                          <p className="text-[11px] font-medium text-[#DCDCDC] truncate">{bg.name}</p>
                          <Plus className="w-3 h-3 text-[#8A8A8A] group-hover:text-white shrink-0" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* TEXT PRESETS + 102 FONT CATALOG */}
            {activeTab === 'text' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 p-0.5 bg-[#1C1C1C] rounded-[2px] border border-[#353535] text-[11px] font-medium">
                  <button
                    onClick={() => setTextSubTab('presets')}
                    className={`py-1 rounded-[2px] transition-colors ${
                      textSubTab === 'presets' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
                    }`}
                  >
                    Templates ({TEXT_PRESETS.length})
                  </button>
                  <button
                    onClick={() => setTextSubTab('fonts')}
                    className={`py-1 rounded-[2px] transition-colors ${
                      textSubTab === 'fonts' ? 'bg-[#1473E6] text-white' : 'text-[#8A8A8A] hover:text-[#DCDCDC]'
                    }`}
                  >
                    Fonts ({FONT_LIBRARY.length})
                  </button>
                </div>

                {textSubTab === 'presets' ? (
                  <div className="space-y-2">
                    {TEXT_PRESETS.map((preset, idx) => (
                      <button
                        key={idx}
                        onClick={() =>
                          onAddClip({
                            name: preset.label,
                            kind: 'text',
                            trackId: 'text',
                            duration: 4.0,
                            textConfig: {
                              text: preset.textLayer.text || 'Text',
                              fontFamily: preset.textLayer.fontFamily || 'Plus Jakarta Sans',
                              fontSize: preset.textLayer.fontSize || 48,
                              fontWeight: preset.textLayer.fontWeight || '700',
                              fontStyle: preset.textLayer.fontStyle || 'normal',
                              letterSpacing: preset.textLayer.letterSpacing || 0,
                              lineHeight: preset.textLayer.lineHeight || 1.2,
                              color: preset.textLayer.color || '#FFFFFF',
                              gradientEnabled: preset.textLayer.gradientEnabled || false,
                              gradientColor2: preset.textLayer.gradientColor2,
                              strokeColor: preset.textLayer.strokeColor || '#000000',
                              strokeWidth: preset.textLayer.strokeWidth ?? 0,
                              glow: preset.textLayer.glow || 0,
                              glowColor: preset.textLayer.glowColor || '#38BDF8',
                              shadowBlur: preset.textLayer.shadowBlur || 0,
                              shadowColor: preset.textLayer.shadowColor,
                              shadowOffsetY: preset.textLayer.shadowOffsetY,
                              backgroundColor: preset.textLayer.backgroundColor,
                              backgroundOpacity: preset.textLayer.backgroundOpacity || 0,
                              backgroundPadding: preset.textLayer.backgroundPadding || 12,
                              backgroundRadius: preset.textLayer.backgroundRadius || 6,
                              textAlign: preset.textLayer.textAlign || 'center',
                              animation: 'none',
                            },
                          })
                        }
                        className="w-full p-2.5 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-left transition-colors group"
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[11px] font-medium text-[#C6C6C6]">{preset.label}</span>
                          <Plus className="w-3.5 h-3.5 text-[#8A8A8A] group-hover:text-white transition-colors" />
                        </div>
                        <div
                          className="py-1.5 px-2 rounded bg-[#161616] text-center truncate text-sm"
                          style={{
                            color: preset.textLayer.color,
                            fontFamily: `"${preset.textLayer.fontFamily}", sans-serif`,
                            fontStyle: preset.textLayer.fontStyle || 'normal',
                          }}
                        >
                          {preset.textLayer.text}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#1C1C1C] border border-[#3A3A3A]">
                      <Search className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                      <input
                        type="text"
                        value={fontSearch}
                        onChange={(e) => setFontSearch(e.target.value)}
                        placeholder={`Search ${FONT_LIBRARY.length} fonts...`}
                        className="w-full bg-transparent text-xs text-white placeholder-[#7A7A7A] outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {fontCategories.map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setFontCategory(cat)}
                          className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                            fontCategory === cat
                              ? 'bg-[#1473E6] text-white font-semibold'
                              : 'bg-[#1D1D1D] text-[#9E9E9E] hover:text-[#DCDCDC]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-1">
                      {visibleFonts.map((font) => (
                        <button
                          key={font.family}
                          onClick={() => addTextWithFont(font.family, font.label)}
                          className="w-full px-2.5 py-2 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] flex items-center justify-between text-left transition-colors group"
                        >
                          <div className="min-w-0">
                            <p
                              className="text-base text-white truncate"
                              style={{ fontFamily: `"${font.family}", sans-serif` }}
                            >
                              {font.label}
                            </p>
                            <p className="text-[10px] text-[#8A8A8A]">{font.category}</p>
                          </div>
                          <Plus className="w-3.5 h-3.5 text-[#8A8A8A] group-hover:text-white shrink-0 ml-2" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* SIDE ANIMATIONS & CUSTOM MOTION */}
            {activeTab === 'animate' && (
              <div className="space-y-3">
                <button
                  onClick={onInitCustomKeyframes}
                  className="w-full py-2 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Build Custom Keyframes</span>
                </button>

                <p className="text-[10.5px] text-[#8A8A8A] leading-relaxed">
                  {selectedClip
                    ? `Click any motion preset to apply it to "${selectedClip.name}". Or edit custom keyframes in the Inspector.`
                    : 'Select any clip on the timeline to apply motion presets or animate keyframes.'}
                </p>

                <div className="flex flex-wrap gap-1">
                  {(['All', 'Entrance', 'Kinetic', 'Camera', 'Saved'] as const).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setAnimCategory(cat)}
                      className={`px-2 py-0.5 rounded text-[10px] transition-colors ${
                        animCategory === cat
                          ? 'bg-[#1473E6] text-white font-semibold'
                          : 'bg-[#1D1D1D] text-[#9E9E9E] hover:text-[#DCDCDC]'
                      }`}
                    >
                      {cat === 'Saved' ? `Saved (${customAnimationPresets.length})` : cat}
                    </button>
                  ))}
                </div>

                {animCategory === 'Saved' ? (
                  customAnimationPresets.length === 0 ? (
                    <div className="p-4 rounded-[3px] border border-[#353535] bg-[#1D1D1D] text-center space-y-1.5">
                      <p className="text-xs font-medium text-[#C6C6C6]">No saved animations yet</p>
                      <p className="text-[10.5px] text-[#8A8A8A]">
                        Build a keyframe animation in the Inspector Animate tab and click Save Preset.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {customAnimationPresets.map((preset) => (
                        <div
                          key={preset.id}
                          className="w-full p-2.5 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] flex items-center justify-between gap-2"
                        >
                          <button
                            onClick={() => onApplyCustomAnimation(preset)}
                            className="flex-1 text-left min-w-0"
                          >
                            <p className="text-xs font-medium text-white truncate">{preset.name}</p>
                            <p className="text-[10px] text-[#8A8A8A]">
                              {preset.frames.length} keyframes · {preset.easing}
                              {preset.loop ? ' · Loop' : ''}
                            </p>
                          </button>
                          <button
                            onClick={() => onDeleteCustomAnimation(preset.id)}
                            className="p-1 text-[#8A8A8A] hover:text-red-400 transition-colors"
                            title="Delete saved preset"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="space-y-1.5">
                    {visibleAnimations.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => onApplyAnimationPreset(preset)}
                        className="w-full p-2.5 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] flex items-center justify-between text-left transition-colors group"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#DCDCDC] truncate">{preset.name}</p>
                          <p className="text-[10px] text-[#8A8A8A] truncate">
                            {preset.category} · {preset.subtitle}
                          </p>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-[#8A8A8A] group-hover:text-white shrink-0 ml-2" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* CANVA-STYLE ELEMENTS LIBRARY */}
            {activeTab === 'elements' && (() => {
              const q = elementSearch.trim().toLowerCase();
              const filteredElements = KROMA_ELEMENTS.filter((el) => {
                const catMatch = elementCategory === 'All' || el.category === elementCategory;
                const searchMatch =
                  !q ||
                  el.name.toLowerCase().includes(q) ||
                  el.category.toLowerCase().includes(q) ||
                  el.keywords.toLowerCase().includes(q);
                return catMatch && searchMatch;
              });
              const showBasicShapes =
                (elementCategory === 'All' || elementCategory === 'Shapes') &&
                (!q || SHAPE_PRESETS.some((s) => s.name.toLowerCase().includes(q)));
              const filteredShapes = SHAPE_PRESETS.filter(
                (s) => !q || s.name.toLowerCase().includes(q)
              );

              return (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] bg-[#1C1C1C] border border-[#3A3A3A]">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] shrink-0" />
                    <input
                      type="text"
                      value={elementSearch}
                      onChange={(e) => setElementSearch(e.target.value)}
                      placeholder={`Search ${KROMA_ELEMENTS.length + SHAPE_PRESETS.length} elements...`}
                      className="w-full bg-transparent text-xs text-white placeholder-[#7A7A7A] outline-none"
                    />
                    {elementSearch && (
                      <button
                        type="button"
                        onClick={() => setElementSearch('')}
                        className="text-[10px] text-[#8A8A8A] hover:text-white cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {ELEMENT_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setElementCategory(cat)}
                        className={`px-2 py-0.5 rounded-[2px] text-[10px] transition-colors cursor-pointer ${
                          elementCategory === cat
                            ? 'bg-[#1473E6] text-white font-semibold'
                            : 'bg-[#1D1D1D] text-[#9E9E9E] hover:text-[#DCDCDC]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {showBasicShapes && filteredShapes.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-[#7E7E7E] block">
                        Basic Frames & Shapes
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {filteredShapes.map((el) => (
                          <button
                            key={el.id}
                            type="button"
                            onClick={() =>
                              onAddClip({
                                name: el.name,
                                kind: 'shape',
                                trackId: 'v2',
                                duration: 4.5,
                                shapeConfig: { ...el.config },
                              })
                            }
                            title={`Add ${el.name}`}
                            className="p-1.5 rounded-[2px] border border-[#353535] hover:border-[#1473E6] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-center transition-colors group flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <div className="w-full h-11 rounded-[2px] bg-[#141414] flex items-center justify-center">
                              <div
                                className="w-6 h-5"
                                style={{
                                  borderRadius:
                                    el.config.shape === 'circle' || el.config.shape === 'ring'
                                      ? '9999px'
                                      : `${Math.min(6, el.config.cornerRadius)}px`,
                                  backgroundColor:
                                    el.config.fillOpacity > 0 ? el.config.fillColor : 'transparent',
                                  border:
                                    el.config.strokeWidth > 0 ||
                                    el.config.shape === 'ring' ||
                                    el.config.shape === 'corner_frame'
                                      ? `2px solid ${el.config.strokeColor}`
                                      : 'none',
                                }}
                              />
                            </div>
                            <span className="text-[9.5px] font-medium text-[#C8C8C8] group-hover:text-white truncate w-full">
                              {el.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredElements.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-[#7E7E7E] block">
                        {elementCategory === 'All'
                          ? `Graphics & Stickers (${filteredElements.length})`
                          : `${elementCategory} (${filteredElements.length})`}
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {filteredElements.map((el) => (
                          <button
                            key={el.id}
                            type="button"
                            onClick={() =>
                              onAddClip({
                                name: el.name,
                                kind: 'shape',
                                trackId: 'v2',
                                duration: 4.5,
                                shapeConfig: { ...el.config },
                              })
                            }
                            title={`Add ${el.name}`}
                            className="p-1.5 rounded-[2px] border border-[#353535] hover:border-[#1473E6] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-center transition-colors group flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <div className="w-full h-11 rounded-[2px] bg-[#141414] flex items-center justify-center p-1.5">
                              <img
                                src={buildElementSvgDataUrl(el.config)}
                                alt={el.name}
                                className="w-full h-full object-contain group-hover:scale-110 transition-transform"
                                draggable={false}
                              />
                            </div>
                            <span className="text-[9.5px] font-medium text-[#C8C8C8] group-hover:text-white truncate w-full">
                              {el.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredElements.length === 0 && (!showBasicShapes || filteredShapes.length === 0) && (
                    <div className="p-4 rounded-[2px] border border-[#353535] bg-[#1D1D1D] text-center">
                      <p className="text-[11px] text-[#9E9E9E]">No elements match "{elementSearch}"</p>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* LUTS */}
            {activeTab === 'luts' && (
              <div className="space-y-1.5">
                {FILM_LUTS.map((lut) => (
                  <button
                    key={lut.id}
                    onClick={() => onApplyLutToSelected(lut.id)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-left transition-colors"
                  >
                    <div
                      className="w-7 h-7 rounded-[2px] shrink-0 border border-[#3E3E3E]"
                      style={{ background: lut.previewGradient }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-[#DCDCDC] truncate">{lut.name}</p>
                      <p className="text-[10px] text-[#8A8A8A] truncate">{lut.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* OPTICAL EFFECTS */}
            {activeTab === 'fx' && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-[#8A8A8A] block mb-1">
                  Instant Visual & Lens FX
                </span>
                {FX_PRESETS.map((fx) => (
                  <button
                    key={fx.id}
                    onClick={() => onApplyFxToSelected(fx.settings)}
                    className="w-full flex items-center justify-between p-2.5 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-left transition-colors group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#DCDCDC] truncate">{fx.name}</p>
                      <p className="text-[10px] text-[#8A8A8A] truncate">{fx.subtitle}</p>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#8A8A8A] group-hover:text-white shrink-0 ml-2" />
                  </button>
                ))}
              </div>
            )}

            {/* AUDIO */}
            {activeTab === 'audio' && (
              <div className="space-y-2">
                {audioSamples.map((aud) => (
                  <button
                    key={aud.id}
                    onClick={() =>
                      onAddClip({
                        name: `${aud.title}.wav`,
                        kind: 'audio',
                        trackId: 'audio',
                        duration: aud.duration,
                      })
                    }
                    className="w-full flex items-center justify-between p-2.5 rounded-[3px] border border-[#353535] hover:border-[#5C5C5C] bg-[#1D1D1D] hover:bg-[#2A2A2A] text-left transition-colors group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#DCDCDC] truncate">{aud.title}</p>
                      <p className="text-[10px] text-[#8A8A8A]">{aud.meta}</p>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-[#8A8A8A] group-hover:text-white shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* BRUSH */}
            {activeTab === 'brush' && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs text-[#C6C6C6] mb-1.5">
                    <span>Stroke Size</span>
                    <span className="font-mono text-[#9E9E9E] tabular-nums">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="40"
                    value={brushSize}
                    onChange={(e) => onChangeBrushSize(Number(e.target.value))}
                    className="kroma-slider w-full"
                  />
                </div>

                <div>
                  <span className="text-xs text-[#C6C6C6] block mb-2">Color</span>
                  <div className="grid grid-cols-5 gap-2">
                    {paletteColors.map((color) => (
                      <button
                        key={color}
                        onClick={() => onChangeBrushColor(color)}
                        className={`w-7 h-7 rounded-[2px] border transition-transform ${
                          brushColor.toLowerCase() === color.toLowerCase()
                            ? 'border-white scale-110 ring-1 ring-white/40'
                            : 'border-[#3E3E3E] hover:scale-105'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>

                {mobile ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeTool('brush');
                        onCloseMobile?.();
                      }}
                      className="py-2.5 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Draw on Canvas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeTool('select');
                        onCloseMobile?.();
                      }}
                      className="py-2.5 px-3 rounded-[3px] bg-[#2C2C2C] border border-[#424242] text-[#EBEBEB] text-xs font-medium transition-colors cursor-pointer"
                    >
                      Exit Brush
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeTool('select');
                      setActiveTab(null);
                    }}
                    className="w-full py-2 px-3 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Done Drawing (Esc / V)
                  </button>
                )}

                {hasDrawingStrokes && (
                  <button
                    onClick={onClearDrawing}
                    className="flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-[3px] border border-red-500/25 hover:border-red-500/50 bg-red-500/10 text-red-400 text-xs font-medium transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Drawings</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
