import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, Home, LayoutTemplate, Search } from 'lucide-react';
import { PanelId, WorkspacePreset } from '../types/photoshop';
import { SuiteAppId } from './LauncherView';
import { SuiteSwitcherMenu } from './SuiteSwitcherMenu';

interface MenuItem {
  label: string;
  shortcut?: string;
  action?: () => void;
  checked?: boolean;
  divider?: boolean;
  disabled?: boolean;
}

interface MenuBarProps {
  showHome: boolean;
  onToggleHome: () => void;
  workspacePreset: WorkspacePreset;
  onSelectWorkspace: (preset: WorkspacePreset) => void;
  onNewDocument: () => void;
  onOpenFile: () => void;
  onSaveProject: () => void;
  onOpenExport: () => void;
  onCloseTab: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onFreeTransform: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onRotate90: () => void;
  onClearSelection: () => void;
  onFillSelection: () => void;
  onOpenResize: () => void;
  onApplyFilter: (
    filter:
      | 'blur'
      | 'sharpen'
      | 'noise'
      | 'distort'
      | 'oil-paint'
      | 'posterize'
      | 'emboss'
      | 'sepia'
      | 'grayscale'
      | 'invert'
      | 'auto-contrast'
  ) => void;
  onOpenCameraRaw: () => void;
  onOpenNeuralFilters: () => void;
  onActivateLiquify: () => void;
  onNewRasterLayer: () => void;
  onNewTextLayer: () => void;
  onDuplicateLayer: () => void;
  onAddLayerMask: () => void;
  onOpenLayerStyle: () => void;
  onMergeDown: () => void;
  onFlattenImage: () => void;
  onDeleteLayer: () => void;
  onRasterizeLayer: () => void;
  onSelectAll: () => void;
  onDeselect: () => void;
  onSelectSubject: () => void;
  onRemoveBackground: () => void;
  onOpenGenerativeFill: () => void;
  onOpenGenerativeExpand: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onZoom100: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  showCheckerboard: boolean;
  onToggleCheckerboard: () => void;
  visiblePanels: Record<PanelId, boolean>;
  onTogglePanel: (panel: PanelId) => void;
  onResetWorkspace: () => void;
  onOpenHelp: () => void;
  showCoach?: boolean;
  onToggleCoach?: () => void;
  onSwitchApp?: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

export const MenuBar: React.FC<MenuBarProps> = (props) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menus: { id: string; label: string; items: MenuItem[] }[] = [
    {
      id: 'file',
      label: 'File',
      items: [
        { label: 'New...', shortcut: 'Ctrl+N', action: props.onNewDocument },
        { label: 'Open...', shortcut: 'Ctrl+O', action: props.onOpenFile },
        { divider: true, label: '' },
        { label: 'Save Project (.psd.json)', shortcut: 'Ctrl+S', action: props.onSaveProject },
        { label: 'Export As...', shortcut: 'Shift+Ctrl+S', action: props.onOpenExport },
        { divider: true, label: '' },
        { label: 'Close Tab', shortcut: 'Ctrl+W', action: props.onCloseTab },
      ],
    },
    {
      id: 'edit',
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: 'Ctrl+Z', action: props.onUndo, disabled: !props.canUndo },
        { label: 'Redo', shortcut: 'Ctrl+Y', action: props.onRedo, disabled: !props.canRedo },
        { divider: true, label: '' },
        { label: 'Fill with Foreground Color', shortcut: 'Alt+Back', action: props.onFillSelection },
        { label: 'Clear Selection', shortcut: 'Del', action: props.onClearSelection },
        { divider: true, label: '' },
        { label: 'Free Transform', shortcut: 'Ctrl+T', action: props.onFreeTransform },
        { label: 'Flip Horizontal', action: props.onFlipHorizontal },
        { label: 'Flip Vertical', action: props.onFlipVertical },
        { label: 'Rotate 90° Clockwise', action: props.onRotate90 },
      ],
    },
    {
      id: 'image',
      label: 'Image',
      items: [
        { label: 'Image Size...', shortcut: 'Alt+Ctrl+I', action: props.onOpenResize },
        { divider: true, label: '' },
        { label: 'Auto Tone / Contrast', action: () => props.onApplyFilter('auto-contrast') },
        { label: 'Grayscale (Black & White)', action: () => props.onApplyFilter('grayscale') },
        { label: 'Invert Colors', shortcut: 'Ctrl+I', action: () => props.onApplyFilter('invert') },
        { label: 'Sepia Tone', action: () => props.onApplyFilter('sepia') },
      ],
    },
    {
      id: 'layer',
      label: 'Layer',
      items: [
        { label: 'New Layer...', shortcut: 'Shift+Ctrl+N', action: props.onNewRasterLayer },
        { label: 'Duplicate Layer', shortcut: 'Ctrl+J', action: props.onDuplicateLayer },
        { label: 'Delete Layer', action: props.onDeleteLayer },
        { divider: true, label: '' },
        { label: 'Add Layer Mask (Reveal All)', action: props.onAddLayerMask },
        { label: 'Layer Style (fx — Shadow / Stroke / Glow)...', action: props.onOpenLayerStyle },
        { divider: true, label: '' },
        { label: 'Rasterize Layer', action: props.onRasterizeLayer },
        { label: 'Merge Down', shortcut: 'Ctrl+E', action: props.onMergeDown },
        { label: 'Flatten Image', action: props.onFlattenImage },
      ],
    },
    {
      id: 'type',
      label: 'Type',
      items: [
        { label: 'New Text Layer', shortcut: 'T', action: props.onNewTextLayer },
        { label: 'Rasterize Type Layer', action: props.onRasterizeLayer },
      ],
    },
    {
      id: 'select',
      label: 'Select',
      items: [
        { label: 'All', shortcut: 'Ctrl+A', action: props.onSelectAll },
        { label: 'Deselect', shortcut: 'Ctrl+D', action: props.onDeselect },
        { divider: true, label: '' },
        { label: 'Subject (AI)', action: props.onSelectSubject },
        { label: 'Remove Background', action: props.onRemoveBackground },
      ],
    },
    {
      id: 'filter',
      label: 'Filter',
      items: [
        { label: 'Camera Raw Filter...', shortcut: 'Shift+Ctrl+A', action: props.onOpenCameraRaw },
        { label: 'Neural Filters...', action: props.onOpenNeuralFilters },
        { label: 'Liquify...', action: props.onActivateLiquify },
        { divider: true, label: '' },
        { label: 'Generative Fill...', action: props.onOpenGenerativeFill },
        { label: 'Generative Expand...', action: props.onOpenGenerativeExpand },
        { divider: true, label: '' },
        { label: 'Blur > Gaussian Blur', action: () => props.onApplyFilter('blur') },
        { label: 'Sharpen > Sharpen', action: () => props.onApplyFilter('sharpen') },
        { label: 'Noise > Add Noise', action: () => props.onApplyFilter('noise') },
        { label: 'Distort > Twirl', action: () => props.onApplyFilter('distort') },
        { label: 'Stylize > Oil Paint', action: () => props.onApplyFilter('oil-paint') },
        { label: 'Artistic > Posterize', action: () => props.onApplyFilter('posterize') },
        { label: 'Stylize > Emboss', action: () => props.onApplyFilter('emboss') },
      ],
    },
    {
      id: 'view',
      label: 'View',
      items: [
        { label: 'Zoom In', shortcut: 'Ctrl++', action: props.onZoomIn },
        { label: 'Zoom Out', shortcut: 'Ctrl+-', action: props.onZoomOut },
        { label: 'Fit on Screen', shortcut: 'Ctrl+0', action: props.onZoomFit },
        { label: '100% Actual Pixels', shortcut: 'Ctrl+1', action: props.onZoom100 },
        { divider: true, label: '' },
        { label: 'Rulers', shortcut: 'Ctrl+R', checked: props.showRulers, action: props.onToggleRulers },
        { label: 'Show Grid', checked: props.showGrid, action: props.onToggleGrid },
        { label: 'Transparency Grid', checked: props.showCheckerboard, action: props.onToggleCheckerboard },
      ],
    },
    {
      id: 'window',
      label: 'Window',
      items: [
        { label: 'Layers', shortcut: 'F7', checked: props.visiblePanels.layers, action: () => props.onTogglePanel('layers') },
        { label: 'Color', shortcut: 'F6', checked: props.visiblePanels.color, action: () => props.onTogglePanel('color') },
        { label: 'Swatches', checked: props.visiblePanels.swatches, action: () => props.onTogglePanel('swatches') },
        { label: 'Properties', checked: props.visiblePanels.properties, action: () => props.onTogglePanel('properties') },
        { label: 'Adjustments', checked: props.visiblePanels.adjustments, action: () => props.onTogglePanel('adjustments') },
        { label: 'History', checked: props.visiblePanels.history, action: () => props.onTogglePanel('history') },
        { label: 'Channels', checked: props.visiblePanels.channels, action: () => props.onTogglePanel('channels') },
        { label: 'Paths', checked: props.visiblePanels.paths, action: () => props.onTogglePanel('paths') },
        { label: 'Brushes', shortcut: 'F5', checked: props.visiblePanels.brushes, action: () => props.onTogglePanel('brushes') },
        { divider: true, label: '' },
        { label: 'Reset Workspace', action: props.onResetWorkspace },
      ],
    },
    {
      id: 'help',
      label: 'Help',
      items: [
        { label: 'Photoshop Keyboard Shortcuts & Guide', shortcut: 'F1', action: props.onOpenHelp },
        { label: 'Supported File Formats (PSD, PSB, RAW...)', action: props.onOpenHelp },
      ],
    },
  ];

  return (
    <header
      ref={barRef}
      className="h-8 bg-[#323232] border-b border-[#1E1E1E] flex items-center justify-between px-2.5 select-none z-40 shrink-0"
    >
      <div className="flex items-center gap-0.5 min-w-0">
        {props.onSwitchApp && (
          <SuiteSwitcherMenu
            currentApp="photoshop"
            onSwitchApp={props.onSwitchApp}
            onOpenDeviceSelector={props.onOpenDeviceSelector}
          />
        )}

        {/* Home Workspace Button */}
        <button
          type="button"
          onClick={props.onToggleHome}
          title={props.showHome ? 'Vrati se u radni prostor' : 'Photoshop Home Screen'}
          className={`p-1 rounded mr-1 transition-colors ${
            props.showHome
              ? 'bg-[#1473E6] text-white'
              : 'text-[#BDBDBD] hover:bg-[#424242] hover:text-white'
          }`}
        >
          <Home className="w-3.5 h-3.5" />
        </button>

        {/* Authentic Ps Emblem */}
        <div
          className="w-[22px] h-[22px] rounded-[5px] bg-[#001E36] flex items-center justify-center mr-1.5 shrink-0"
          title="Adobe Photoshop"
        >
          <span className="text-[11px] font-bold tracking-tight text-[#31A8FF] leading-none">
            Ps
          </span>
        </div>

        <nav className="flex items-center">
          {menus.map((menu) => {
            const isOpen = openMenu === menu.id;
            return (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(isOpen ? null : menu.id)}
                  onMouseEnter={() => {
                    if (openMenu) setOpenMenu(menu.id);
                  }}
                  className={`px-2 py-0.5 text-[11.5px] font-medium rounded-[3px] transition-colors whitespace-nowrap shrink-0 ${
                    isOpen
                      ? 'bg-[#464646] text-white'
                      : 'text-[#DCDCDC] hover:bg-[#404040] hover:text-white'
                  }`}
                >
                  {menu.label}
                </button>

                {isOpen && (
                  <div className="absolute left-0 top-full mt-0.5 w-64 bg-[#2A2A2A] border border-[#454545] rounded shadow-2xl py-1 z-50">
                    {menu.items.map((item, idx) =>
                      item.divider ? (
                        <div key={`div-${idx}`} className="my-1 border-t border-[#3D3D3D]" />
                      ) : (
                        <button
                          key={item.label}
                          type="button"
                          disabled={item.disabled}
                          onClick={() => {
                            if (item.disabled) return;
                            setOpenMenu(null);
                            item.action?.();
                          }}
                          className={`w-full px-3 py-1 text-left text-[11.5px] flex items-center justify-between transition-colors ${
                            item.disabled
                              ? 'text-[#6E6E6E] cursor-not-allowed'
                              : 'text-[#E8E8E8] hover:bg-[#1473E6] hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <span className="w-3 inline-block text-center text-[10px]">
                              {item.checked ? '✓' : ''}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.shortcut && (
                            <span className="text-[10px] font-mono opacity-75 ml-3 shrink-0">
                              {item.shortcut}
                            </span>
                          )}
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Right side: Workspace Preset Switcher & Export / Help */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-1 bg-[#262626] border border-[#444444] rounded px-1.5 py-0.5">
          <LayoutTemplate className="w-3 h-3 text-[#A0A0A0]" />
          <select
            value={props.workspacePreset}
            onChange={(e) => props.onSelectWorkspace(e.target.value as WorkspacePreset)}
            title="Choose a Workspace"
            className="bg-transparent text-[11px] text-[#E0E0E0] outline-none cursor-pointer"
          >
            <option value="Essentials" className="bg-[#2A2A2A]">Essentials</option>
            <option value="Photography" className="bg-[#2A2A2A]">Photography</option>
            <option value="Painting" className="bg-[#2A2A2A]">Painting</option>
            <option value="Graphic & Web" className="bg-[#2A2A2A]">Graphic &amp; Web</option>
          </select>
        </div>

        {props.onToggleCoach && (
          <button
            type="button"
            onClick={props.onToggleCoach}
            title="Interaktivni vodič za početnike"
            className={`px-2 py-0.5 text-[11px] font-medium rounded-[3px] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              props.showCoach
                ? 'bg-[#001E36] border border-[#31A8FF] text-[#31A8FF]'
                : 'bg-[#262626] border border-[#444444] text-[#DCDCDC] hover:bg-[#3A3A3A] hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Nauči Ps</span>
          </button>
        )}

        {props.onOpenDeviceSelector && (
          <button
            type="button"
            onClick={props.onOpenDeviceSelector}
            title="Prebaci na telefon / mobilni režim"
            className="px-2 py-0.5 text-[11px] font-medium rounded-[3px] bg-[#262626] border border-[#444444] text-[#B0D0FF] hover:bg-[#3A3A3A] hover:text-white flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>📱 Mobilni</span>
          </button>
        )}

        <button
          type="button"
          onClick={props.onOpenHelp}
          title="Help & Shortcuts (F1)"
          className="p-1 rounded text-[#BDBDBD] hover:bg-[#424242] hover:text-white"
        >
          <Search className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={props.onOpenExport}
          className="px-2.5 py-0.5 text-[11px] font-semibold text-white bg-[#1473E6] hover:bg-[#0D66D0] rounded-[3px] transition-colors whitespace-nowrap shrink-0"
        >
          Share / Export
        </button>
      </div>
    </header>
  );
};
