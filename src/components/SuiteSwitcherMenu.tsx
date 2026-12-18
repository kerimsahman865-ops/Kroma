import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutGrid } from 'lucide-react';
import { SuiteAppId } from './LauncherView';

interface SuiteSwitcherMenuProps {
  currentApp: SuiteAppId;
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
}

export const SuiteSwitcherMenu: React.FC<SuiteSwitcherMenuProps> = ({
  currentApp,
  onSwitchApp,
  onOpenDeviceSelector,
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={ref} className="relative mr-1">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Creative Cloud Launcher — Prebaci program (Ps / Pr / Ae)"
        className="h-5 px-1.5 rounded-[3px] bg-[#262626] hover:bg-[#3A3A3A] border border-[#3E3E3E] flex items-center gap-1 text-[10px] font-semibold text-[#D6D6D6]"
      >
        <LayoutGrid className="w-3 h-3 text-[#FA0F00]" />
        <ChevronDown className="w-2.5 h-2.5 text-[#9A9A9A]" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 w-56 bg-[#262626] border border-[#444444] rounded shadow-2xl py-1 z-[70] text-[11.5px] text-[#E6E6E6]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSwitchApp('launcher');
            }}
            className="w-full px-3 py-1.5 text-left flex items-center gap-2.5 hover:bg-[#1473E6] hover:text-white"
          >
            <span className="w-5 h-5 rounded-[4px] bg-gradient-to-br from-[#FA0F00] to-[#9B1C1C] flex items-center justify-center text-[10px] font-bold text-white">
              CC
            </span>
            <span>Creative Cloud Launcher</span>
          </button>

          <div className="my-1 border-t border-[#383838]" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSwitchApp('photoshop');
            }}
            className={`w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-[#1473E6] hover:text-white ${
              currentApp === 'photoshop' ? 'bg-[#323232]' : ''
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-[4px] bg-[#001E36] flex items-center justify-center text-[10px] font-bold text-[#31A8FF]">
                Ps
              </span>
              <span>Adobe Photoshop</span>
            </span>
            {currentApp === 'photoshop' && <span className="text-[10px] text-[#31A8FF]">●</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSwitchApp('premiere');
            }}
            className={`w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-[#1473E6] hover:text-white ${
              currentApp === 'premiere' ? 'bg-[#323232]' : ''
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-[4px] bg-[#00005B] flex items-center justify-center text-[10px] font-bold text-[#9999FF]">
                Pr
              </span>
              <span>Adobe Premiere Pro</span>
            </span>
            {currentApp === 'premiere' && <span className="text-[10px] text-[#9999FF]">●</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSwitchApp('after-effects');
            }}
            className={`w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-[#1473E6] hover:text-white ${
              currentApp === 'after-effects' ? 'bg-[#323232]' : ''
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="w-5 h-5 rounded-[4px] bg-[#00005B] flex items-center justify-center text-[10px] font-bold text-[#CF96FD]">
                Ae
              </span>
              <span>Adobe After Effects</span>
            </span>
            {currentApp === 'after-effects' && <span className="text-[10px] text-[#CF96FD]">●</span>}
          </button>

          {onOpenDeviceSelector && (
            <>
              <div className="my-1 border-t border-[#383838]" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenDeviceSelector();
                }}
                className="w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-[#1473E6] hover:text-white text-[#B0D0FF]"
              >
                <span>📱 Promeni uređaj (Telefon / PC)</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
