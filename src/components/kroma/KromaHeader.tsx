import React from 'react';
import { AspectRatio, DeviceMode } from '../../types/kroma';
import { ASPECT_RATIOS } from '../../utils/kromaPresets';
import { StudioAppId } from './KromaLauncherModal';
import { PWAInstallButton } from '../PWAInstallBanner';
import kromaIconUrl from '../../assets/kroma-icon.png';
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
  Home,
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
  const modeLabel =
    activeApp === 'effect' ? 'Effects' : activeApp === 'photo' ? 'Photo' : 'Video';

  return (
    <header className="h-[38px] bg-[#1C1C1C] border-b border-[#353535] px-2.5 flex items-center justify-between gap-3 select-none shrink-0 z-30">
      {/* Left: App Icon, Home/Projects, Mode & Project Name */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={onOpenProjects || onOpenLauncher}
          className="flex items-center gap-2 shrink-0 px-1.5 py-1 rounded-[3px] hover:bg-[#2C2C2C] transition-colors cursor-pointer"
          title="Back to Projects"
        >
          <img
            src={kromaIconUrl}
            alt="Kroma"
            className="w-[18px] h-[18px] rounded-[2px] shrink-0"
          />
          <span className="font-semibold text-[#EBEBEB] text-[12.5px] whitespace-nowrap hidden sm:inline">
            Kroma
          </span>
        </button>

        <div className="h-3.5 w-px bg-[#383838]" />

        <span className="text-[11px] font-medium text-[#1473E6] whitespace-nowrap hidden sm:inline">
          {modeLabel}
        </span>

        <span className="text-[#4E4E4E] text-xs hidden sm:inline">/</span>

        <input
          type="text"
          value={projectTitle}
          onChange={(e) => onUpdateTitle(e.target.value)}
          className="bg-transparent hover:bg-[#282828] focus:bg-[#161616] text-[12px] font-medium text-[#D6D6D6] hover:text-white focus:text-white px-2 py-0.5 rounded-[2px] border border-transparent focus:border-[#1473E6] outline-none max-w-[170px] truncate transition-colors"
          title="Project title"
        />

        <div className="h-3.5 w-px bg-[#383838] mx-0.5 hidden sm:block" />

        <div className="hidden sm:flex items-center gap-0.5">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-1 rounded-[2px] text-[#B0B0B0] transition-colors ${
              canUndo ? 'hover:text-white hover:bg-[#2E2E2E] cursor-pointer' : 'opacity-30 cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-1 rounded-[2px] text-[#B0B0B0] transition-colors ${
              canRedo ? 'hover:text-white hover:bg-[#2E2E2E] cursor-pointer' : 'opacity-30 cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Compact Aspect Ratio Selector */}
      <div className="hidden md:flex items-center bg-[#161616] rounded-[3px] p-[2px] border border-[#353535]">
        {ASPECT_RATIOS.map((ratio) => {
          const isActive = ratio.id === aspectRatio;
          return (
            <button
              key={ratio.id}
              onClick={() => onChangeAspectRatio(ratio.id)}
              className={`px-2 py-[3px] text-[10.5px] font-mono rounded-[2px] whitespace-nowrap transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#353535] text-white'
                  : 'text-[#969696] hover:text-[#EBEBEB]'
              }`}
              title={ratio.label}
            >
              {ratio.id}
            </button>
          );
        })}
      </div>

      {/* Right: Audio Level, Workspaces, Command Palette, Layout & Export */}
      <div className="flex items-center gap-1.5 shrink-0">
        {activeApp !== 'photo' && (
          <div className="hidden lg:flex items-center gap-1.5 px-1.5 py-0.5">
            <button
              onClick={() => onChangeMasterVolume(masterVolume > 0 ? 0 : 0.5)}
              className="text-[#A8A8A8] hover:text-white transition-colors cursor-pointer"
              title={masterVolume > 0 ? 'Mute audio' : 'Unmute audio'}
            >
              {masterVolume > 0 ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#6E6E6E]" />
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

        <PWAInstallButton variant="compact" />

        <button
          onClick={onOpenLauncher}
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-[3px] bg-[#282828] hover:bg-[#333333] border border-[#3C3C3C] text-[11px] font-medium text-[#D6D6D6] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          title="Workspaces & Downloads"
        >
          <Home className="w-3 h-3" />
          <span>Home</span>
        </button>

        <button
          onClick={onOpenCommandPalette}
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-[3px] bg-[#282828] hover:bg-[#333333] border border-[#3C3C3C] text-[10.5px] text-[#A8A8A8] hover:text-white transition-colors cursor-pointer"
          title="Quick Commands (Ctrl+K)"
        >
          <Command className="w-3 h-3" />
          <span className="font-mono">K</span>
        </button>

        <div className="flex items-center bg-[#161616] rounded-[3px] p-[2px] border border-[#353535]">
          <button
            onClick={() => onChangeDeviceMode('pc')}
            className={`p-1 rounded-[2px] transition-colors cursor-pointer ${
              deviceMode === 'pc' ? 'bg-[#353535] text-white' : 'text-[#8C8C8C] hover:text-[#EBEBEB]'
            }`}
            title="Desktop layout"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onChangeDeviceMode('mobile')}
            className={`p-1 rounded-[2px] transition-colors cursor-pointer ${
              deviceMode === 'mobile' ? 'bg-[#353535] text-white' : 'text-[#8C8C8C] hover:text-[#EBEBEB]'
            }`}
            title="Mobile layout"
          >
            <Smartphone className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={onToggleInspector}
          className={`p-1 rounded-[3px] border transition-colors cursor-pointer ${
            showInspector
              ? 'bg-[#353535] border-[#4A4A4A] text-white'
              : 'bg-[#282828] border-[#3C3C3C] text-[#9E9E9E] hover:text-white'
          }`}
          title="Toggle Effect Controls"
        >
          <Sliders className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenExport}
          className="flex items-center gap-1.5 px-3 py-1 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-medium text-[11.5px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </div>
    </header>
  );
};
