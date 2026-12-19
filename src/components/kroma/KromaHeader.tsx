import React from 'react';
import { AspectRatio, DeviceMode } from '../../types/kroma';
import { ASPECT_RATIOS } from '../../utils/kromaPresets';
import { StudioAppId } from './KromaLauncherModal';
import {
  Download,
  RotateCcw,
  RotateCw,
  Monitor,
  Smartphone,
  Sliders,
  Command,
  Volume2,
  VolumeX,
  Layers,
} from 'lucide-react';

interface KromaHeaderProps {
  activeApp?: StudioAppId;
  projectTitle: string;
  onUpdateTitle: (title: string) => void;
  aspectRatio: AspectRatio;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  deviceMode: DeviceMode;
  onChangeDeviceMode: (mode: DeviceMode) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onOpenExport: () => void;
  onOpenLauncher: () => void;
  onOpenProjects?: () => void;
  onOpenCommandPalette: () => void;
  showInspector: boolean;
  onToggleInspector: () => void;
  masterVolume: number;
  onChangeMasterVolume: (vol: number) => void;
}

export const KromaHeader: React.FC<KromaHeaderProps> = ({
  activeApp = 'video',
  projectTitle,
  onUpdateTitle,
  aspectRatio,
  onChangeAspectRatio,
  deviceMode,
  onChangeDeviceMode,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onOpenExport,
  onOpenLauncher,
  onOpenProjects,
  onOpenCommandPalette,
  showInspector,
  onToggleInspector,
  masterVolume,
  onChangeMasterVolume,
}) => {
  return (
    <header className="h-11 bg-[#0B0B0D] border-b border-white/[0.06] px-3 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Left: Brand Mark, Project Title & Undo/Redo */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenProjects || onOpenLauncher}
          className="flex items-center gap-2 shrink-0 pl-1 pr-1.5 py-1 rounded-md hover:bg-white/[0.05] transition-colors cursor-pointer"
          title="Back to Projects"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-white shrink-0">
            <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.75" />
            <path d="M9 7V17M9 12L15.5 7M11.5 10.5L16 17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-semibold tracking-tight text-zinc-100 text-[13px] whitespace-nowrap">
            Kroma
          </span>
          <span
            className={`text-[11px] font-medium whitespace-nowrap ${
              activeApp === 'effect'
                ? 'text-violet-400'
                : activeApp === 'photo'
                ? 'text-amber-400'
                : 'text-sky-400'
            }`}
          >
            {activeApp === 'effect' ? 'Effects' : activeApp === 'photo' ? 'Photo' : 'Video'}
          </span>
        </button>

        <span className="text-zinc-700 text-xs select-none">/</span>

        <input
          type="text"
          value={projectTitle}
          onChange={(e) => onUpdateTitle(e.target.value)}
          className="bg-transparent hover:bg-white/[0.04] focus:bg-white/[0.06] text-xs font-medium text-zinc-300 hover:text-white focus:text-white px-2 py-1 rounded-md border border-transparent focus:border-white/15 outline-none max-w-[160px] truncate transition-colors"
          title="Project title"
        />

        <div className="h-3.5 w-px bg-white/[0.08] mx-1 hidden sm:block" />

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-1.5 rounded-md text-zinc-400 transition-colors ${
              canUndo ? 'hover:text-zinc-100 hover:bg-white/[0.06]' : 'opacity-25 cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-1.5 rounded-md text-zinc-400 transition-colors ${
              canRedo ? 'hover:text-zinc-100 hover:bg-white/[0.06]' : 'opacity-25 cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Aspect Ratio Switcher */}
      <div className="hidden md:flex items-center bg-[#141417] rounded-md p-0.5 border border-white/[0.06]">
        {ASPECT_RATIOS.map((ratio) => {
          const isActive = ratio.id === aspectRatio;
          return (
            <button
              key={ratio.id}
              onClick={() => onChangeAspectRatio(ratio.id)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-[4px] whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-white/[0.12] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title={ratio.label}
            >
              {ratio.id}
            </button>
          );
        })}
      </div>

      {/* Right: Master Audio, Command Palette, Device Mode, Inspector & Export */}
      <div className="flex items-center gap-2 shrink-0">
        {activeApp !== 'photo' && (
          <div className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-white/[0.04] transition-colors">
            <button
              onClick={() => onChangeMasterVolume(masterVolume > 0 ? 0 : 0.5)}
              className="text-zinc-400 hover:text-white transition-colors"
              title={masterVolume > 0 ? 'Mute audio' : 'Unmute audio'}
            >
              {masterVolume > 0 ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-zinc-600" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={masterVolume}
              onChange={(e) => onChangeMasterVolume(Number(e.target.value))}
              className="kroma-slider w-14"
              title={`Master volume: ${Math.round(masterVolume * 100)}%`}
            />
          </div>
        )}

        <button
          onClick={onOpenLauncher}
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#141417] hover:bg-[#1B1B1F] border border-white/[0.08] text-[11px] font-medium text-zinc-200 hover:text-white transition-colors whitespace-nowrap"
          title="Open App Launcher & Downloads"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Launcher</span>
        </button>

        <button
          onClick={onOpenCommandPalette}
          className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#141417] hover:bg-[#1B1B1F] border border-white/[0.06] text-[11px] text-zinc-400 hover:text-zinc-100 transition-colors"
          title="Quick Commands (Ctrl+K)"
        >
          <Command className="w-3 h-3" />
          <span className="font-mono text-[10px]">K</span>
        </button>

        <div className="flex items-center bg-[#141417] rounded-md p-0.5 border border-white/[0.06]">
          <button
            onClick={() => onChangeDeviceMode('pc')}
            className={`p-1 rounded-[4px] transition-colors ${
              deviceMode === 'pc' ? 'bg-white/[0.12] text-white' : 'text-zinc-500 hover:text-zinc-200'
            }`}
            title="Desktop layout"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onChangeDeviceMode('mobile')}
            className={`p-1 rounded-[4px] transition-colors ${
              deviceMode === 'mobile' ? 'bg-white/[0.12] text-white' : 'text-zinc-500 hover:text-zinc-200'
            }`}
            title="Mobile layout"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={onToggleInspector}
          className={`p-1.5 rounded-md border transition-colors ${
            showInspector
              ? 'bg-white/[0.1] border-white/[0.12] text-white'
              : 'bg-[#141417] border-white/[0.06] text-zinc-400 hover:text-white'
          }`}
          title="Toggle Inspector"
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs transition-colors active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.2]" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
