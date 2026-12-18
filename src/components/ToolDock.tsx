import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bandage,
  Brush,
  ChevronsLeft,
  ChevronsRight,
  CircleDashed,
  Crop,
  Droplet,
  Eraser,
  Flame,
  Hand,
  Lasso,
  Moon,
  MousePointer2,
  PaintBucket,
  PenTool,
  Pencil,
  Pipette,
  Search,
  Shapes,
  Slash,
  Sparkles,
  SquareDashed,
  Stamp,
  Star,
  SunMedium,
  Type,
  Wand2,
} from 'lucide-react';
import { ToolId } from '../types/photoshop';

interface SubToolDef {
  id: ToolId;
  name: string;
  shortcut: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface ToolGroupDef {
  groupId: string;
  items: SubToolDef[];
  dividerAfter?: boolean;
}

// Note: fallback Polygon icon if not present? Let's use Shapes/Star/CircleDashed safely from lucide-react!
export const TOOL_GROUPS: ToolGroupDef[] = [
  {
    groupId: 'move',
    items: [
      { id: 'move', name: 'Move Tool', shortcut: 'V', desc: 'Pomeranje slojeva i transformacija', icon: MousePointer2 },
    ],
  },
  {
    groupId: 'marquee',
    items: [
      { id: 'marquee', name: 'Rectangular Marquee Tool', shortcut: 'M', desc: 'Pravougaono označavanje', icon: SquareDashed },
      { id: 'ellipse-marquee', name: 'Elliptical Marquee Tool', shortcut: 'M', desc: 'Eliptično / kružno označavanje', icon: CircleDashed },
    ],
  },
  {
    groupId: 'lasso',
    items: [
      { id: 'lasso', name: 'Lasso Tool', shortcut: 'L', desc: 'Ručno slobodno označavanje', icon: Lasso },
      { id: 'poly-lasso', name: 'Polygonal Lasso Tool', shortcut: 'L', desc: 'Pravolinijsko poligonalno označavanje', icon: PenTool },
    ],
  },
  {
    groupId: 'select',
    items: [
      { id: 'quick-select', name: 'Quick Selection Tool', shortcut: 'W', desc: 'Brzo označavanje objekta', icon: Wand2 },
      { id: 'magic-wand', name: 'Magic Wand Tool', shortcut: 'W', desc: 'Čarobni štapić — selekcija sličnih boja', icon: Sparkles },
    ],
  },
  {
    groupId: 'crop',
    items: [
      { id: 'crop', name: 'Crop Tool', shortcut: 'C', desc: 'Isecanje fotografije i promena kadra', icon: Crop },
    ],
  },
  {
    groupId: 'eyedropper',
    dividerAfter: true,
    items: [
      { id: 'eyedropper', name: 'Eyedropper Tool', shortcut: 'I', desc: 'Pipeta — uzorkovanje boje sa slike', icon: Pipette },
    ],
  },
  {
    groupId: 'healing',
    items: [
      { id: 'healing', name: 'Spot Healing Brush Tool', shortcut: 'J', desc: 'Uklanjanje fleka i nepravilnosti', icon: Bandage },
      { id: 'remove-ai', name: 'Remove Tool (AI)', shortcut: 'K', desc: 'Pametno uklanjanje objekata sa slike', icon: Sparkles },
    ],
  },
  {
    groupId: 'brush',
    items: [
      { id: 'brush', name: 'Brush Tool', shortcut: 'B', desc: 'Četkica za crtanje i slikanje', icon: Brush },
      { id: 'pencil', name: 'Pencil Tool', shortcut: 'B', desc: 'Oštra olovka za precizne linije', icon: Pencil },
    ],
  },
  {
    groupId: 'clone',
    items: [
      { id: 'clone', name: 'Clone Stamp Tool', shortcut: 'S', desc: 'Alt+Klik izvor za kloniranje slike', icon: Stamp },
    ],
  },
  {
    groupId: 'eraser',
    items: [
      { id: 'eraser', name: 'Eraser Tool', shortcut: 'E', desc: 'Gumica za brisanje delova sloja', icon: Eraser },
    ],
  },
  {
    groupId: 'gradient',
    items: [
      { id: 'gradient', name: 'Gradient Tool', shortcut: 'G', desc: 'Prelaz između dve boje', icon: SunMedium },
      { id: 'paint-bucket', name: 'Paint Bucket Tool', shortcut: 'G', desc: 'Kantica — popuna oblasti bojom', icon: PaintBucket },
    ],
  },
  {
    groupId: 'blur',
    items: [
      { id: 'blur', name: 'Blur Tool', shortcut: 'R', desc: 'Lokalno zamućivanje četkicom', icon: Droplet },
    ],
  },
  {
    groupId: 'toning',
    dividerAfter: true,
    items: [
      { id: 'dodge', name: 'Dodge Tool', shortcut: 'O', desc: 'Posvetljivanje delova fotografije', icon: SunMedium },
      { id: 'burn', name: 'Burn Tool', shortcut: 'O', desc: 'Potamnjivanje delova fotografije', icon: Moon },
      { id: 'sponge', name: 'Sponge Tool', shortcut: 'O', desc: 'Promena zasićenosti boja', icon: Flame },
    ],
  },
  {
    groupId: 'pen',
    items: [
      { id: 'pen', name: 'Pen Tool', shortcut: 'P', desc: 'Crtanje preciznih vektorskih putanja', icon: PenTool },
    ],
  },
  {
    groupId: 'type',
    items: [
      { id: 'type', name: 'Horizontal Type Tool', shortcut: 'T', desc: 'Dodavanje i uređivanje teksta', icon: Type },
    ],
  },
  {
    groupId: 'shape',
    dividerAfter: true,
    items: [
      { id: 'shape-rect', name: 'Rectangle Tool', shortcut: 'U', desc: 'Crtanje pravougaonika', icon: Shapes },
      { id: 'shape-circle', name: 'Ellipse Tool', shortcut: 'U', desc: 'Crtanje kruga i elipse', icon: CircleDashed },
      { id: 'shape-star', name: 'Star / Polygon Tool', shortcut: 'U', desc: 'Crtanje zvezde i poligona', icon: Star },
      { id: 'shape-line', name: 'Line Tool', shortcut: 'U', desc: 'Crtanje ravnih linija', icon: Slash },
    ],
  },
  {
    groupId: 'hand',
    items: [
      { id: 'hand', name: 'Hand Tool', shortcut: 'H', desc: 'Pomeranje prikaza fotografije', icon: Hand },
    ],
  },
  {
    groupId: 'zoom',
    items: [
      { id: 'zoom', name: 'Zoom Tool', shortcut: 'Z', desc: 'Uvećavanje i smanjivanje (Alt+Klik)', icon: Search },
    ],
  },
];

export const ALL_SUBTOOLS: SubToolDef[] = TOOL_GROUPS.flatMap((g) => g.items);

interface ToolDockProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  foregroundColor: string;
  backgroundColor: string;
  onSwapColors: () => void;
  onResetColors: () => void;
  onOpenColorPicker: (target: 'fg' | 'bg') => void;
}

export const ToolDock: React.FC<ToolDockProps> = ({
  activeTool,
  onSelectTool,
  foregroundColor,
  backgroundColor,
  onSwapColors,
  onResetColors,
  onOpenColorPicker,
}) => {
  const [twoColumns, setTwoColumns] = useState(false);
  const [openFlyout, setOpenFlyout] = useState<string | null>(null);
  const [activePerGroup, setActivePerGroup] = useState<Record<string, ToolId>>(() => {
    const map: Record<string, ToolId> = {};
    TOOL_GROUPS.forEach((g) => {
      map[g.groupId] = g.items[0].id;
    });
    return map;
  });

  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Sync group representative when external shortcut selects a tool
    const grp = TOOL_GROUPS.find((g) => g.items.some((i) => i.id === activeTool));
    if (grp) {
      setActivePerGroup((prev) => ({ ...prev, [grp.groupId]: activeTool }));
    }
  }, [activeTool]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenFlyout(null);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <aside
      ref={dockRef}
      className={`${
        twoColumns ? 'w-[76px]' : 'w-[44px]'
      } bg-[#383838] border-r border-[#1E1E1E] flex flex-col items-center justify-between select-none shrink-0 z-30 transition-[width] duration-150`}
    >
      {/* Top double chevron collapse/expand toggle just like real Photoshop */}
      <div className="w-full flex flex-col items-center min-h-0 flex-1">
        <div className="w-full h-5 bg-[#2F2F2F] border-b border-[#222222] flex items-center justify-start px-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTwoColumns((v) => !v)}
            title={twoColumns ? 'Jedna kolona alata' : 'Dve kolone alata'}
            className="text-[#A8A8A8] hover:text-white"
          >
            {twoColumns ? (
              <ChevronsLeft className="w-3.5 h-3.5" />
            ) : (
              <ChevronsRight className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div
          className={`w-full p-1 overflow-y-auto overflow-x-visible ${
            twoColumns ? 'grid grid-cols-2 gap-0.5' : 'flex flex-col items-center gap-0.5'
          }`}
        >
          {TOOL_GROUPS.map((group) => {
            const currentId = activePerGroup[group.groupId] || group.items[0].id;
            const currentTool =
              group.items.find((i) => i.id === currentId) || group.items[0];
            const Icon = currentTool.icon;
            const isSelected = group.items.some((i) => i.id === activeTool);
            const hasFlyout = group.items.length > 1;

            return (
              <React.Fragment key={group.groupId}>
                <div className="relative flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTool(currentTool.id);
                      if (openFlyout === group.groupId) setOpenFlyout(null);
                    }}
                    onContextMenu={(e) => {
                      if (hasFlyout) {
                        e.preventDefault();
                        setOpenFlyout(openFlyout === group.groupId ? null : group.groupId);
                      }
                    }}
                    title={`${currentTool.name} (${currentTool.shortcut}) — ${currentTool.desc}${
                      hasFlyout ? ' · Desni klik za još alata' : ''
                    }`}
                    className={`w-8 h-7 rounded-[3px] flex items-center justify-center relative transition-colors ${
                      isSelected
                        ? 'bg-[#1D1D1D] text-white shadow-inner ring-1 ring-[#525252]'
                        : 'text-[#CBCBCB] hover:bg-[#464646] hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {hasFlyout && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenFlyout(openFlyout === group.groupId ? null : group.groupId);
                        }}
                        className="absolute bottom-0.5 right-0.5 w-0 h-0 border-l-[4px] border-l-transparent border-b-[4px] border-b-[#B5B5B5] cursor-pointer"
                      />
                    )}
                  </button>

                  {hasFlyout && openFlyout === group.groupId && (
                    <div className="absolute left-full top-0 ml-1 w-56 bg-[#2B2B2B] border border-[#4A4A4A] rounded shadow-2xl py-1 z-50">
                      {group.items.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = activeTool === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setActivePerGroup((prev) => ({
                                ...prev,
                                [group.groupId]: sub.id,
                              }));
                              onSelectTool(sub.id);
                              setOpenFlyout(null);
                            }}
                            className={`w-full px-2.5 py-1.5 text-left text-[11px] flex items-center justify-between ${
                              subActive
                                ? 'bg-[#1473E6] text-white'
                                : 'text-[#E0E0E0] hover:bg-[#3B3B3B]'
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <SubIcon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.name}</span>
                            </span>
                            <span className="font-mono text-[10px] opacity-70 ml-2">
                              {sub.shortcut}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {!twoColumns && group.dividerAfter && (
                  <div className="w-6 border-t border-[#292929] my-0.5" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Foreground & Background Color Swatches */}
      <div className="py-2 border-t border-[#242424] flex flex-col items-center gap-1.5 w-full shrink-0 bg-[#323232]">
        <div className="relative w-8 h-8">
          <button
            type="button"
            onClick={() => onOpenColorPicker('bg')}
            title="Set Background Color"
            className="absolute bottom-0 right-0 w-5 h-5 rounded-[2px] border border-[#1B1B1B] ring-1 ring-[#6A6A6A] cursor-pointer shadow"
            style={{ backgroundColor: backgroundColor }}
          />
          <button
            type="button"
            onClick={() => onOpenColorPicker('fg')}
            title="Set Foreground Color"
            className="absolute top-0 left-0 w-5 h-5 rounded-[2px] border border-[#1B1B1B] ring-1 ring-[#E8E8E8] cursor-pointer shadow-md z-10"
            style={{ backgroundColor: foregroundColor }}
          />
          <button
            type="button"
            onClick={onSwapColors}
            title="Switch Foreground and Background Colors (X)"
            className="absolute -top-0.5 -right-0.5 text-[#B5B5B5] hover:text-white"
          >
            <ArrowLeftRight className="w-2.5 h-2.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onResetColors}
          title="Default Foreground and Background Colors (D)"
          className="flex items-center gap-0.5 opacity-80 hover:opacity-100"
        >
          <span className="w-2.5 h-2.5 bg-black border border-[#999] inline-block" />
          <span className="w-2.5 h-2.5 bg-white border border-[#555] inline-block -ml-1 mt-1" />
        </button>
      </div>
    </aside>
  );
};
