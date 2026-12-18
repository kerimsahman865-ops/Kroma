import React from 'react';
import { ChevronLeft, Laptop, LayoutGrid, Smartphone } from 'lucide-react';
import { SuiteAppId } from '../LauncherView';

interface MobileHeaderProps {
  currentApp: SuiteAppId;
  title: string;
  badge?: string;
  badgeColor?: string;
  onSwitchApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector?: () => void;
  rightAction?: React.ReactNode;
  showBack?: boolean;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  currentApp,
  title,
  badge,
  badgeColor = '#31A8FF',
  onSwitchApp,
  onOpenDeviceSelector,
  rightAction,
  showBack = true,
}) => {
  return (
    <header className="h-12 bg-[#1A1A1A] border-b border-[#2C2C2C] px-3 flex items-center justify-between shrink-0 select-none z-30">
      <div className="flex items-center gap-1.5 min-w-0">
        {showBack && currentApp !== 'launcher' && (
          <button
            type="button"
            onClick={() => onSwitchApp('launcher')}
            className="p-1 -ml-1 rounded-md text-[#A0A0A0] hover:text-white hover:bg-[#282828] transition-colors"
            title="Nazad na Launcher"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-[5px] flex items-center justify-center font-bold text-[11px] shrink-0"
            style={{
              backgroundColor:
                currentApp === 'photoshop'
                  ? '#001E36'
                  : currentApp === 'premiere' || currentApp === 'after-effects'
                  ? '#00005B'
                  : '#B91C1C',
              color:
                currentApp === 'photoshop'
                  ? '#31A8FF'
                  : currentApp === 'premiere'
                  ? '#9999FF'
                  : currentApp === 'after-effects'
                  ? '#CF96FD'
                  : '#FFFFFF',
            }}
          >
            {currentApp === 'photoshop'
              ? 'Ps'
              : currentApp === 'premiere'
              ? 'Pr'
              : currentApp === 'after-effects'
              ? 'Ae'
              : 'CC'}
          </div>

          <div className="flex flex-col min-w-0">
            <span className="text-[13px] font-bold text-white truncate leading-tight">{title}</span>
            {badge && (
              <span className="text-[9.5px] font-medium leading-none truncate" style={{ color: badgeColor }}>
                {badge}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {/* Quick App Switcher Pills on Mobile */}
        <div className="flex items-center bg-[#111111] p-0.5 rounded-lg border border-[#303030]">
          <button
            type="button"
            onClick={() => onSwitchApp('photoshop')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
              currentApp === 'photoshop' ? 'bg-[#001E36] text-[#31A8FF]' : 'text-[#888888] hover:text-white'
            }`}
            title="Photoshop Mobile"
          >
            Ps
          </button>
          <button
            type="button"
            onClick={() => onSwitchApp('premiere')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
              currentApp === 'premiere' ? 'bg-[#00005B] text-[#9999FF]' : 'text-[#888888] hover:text-white'
            }`}
            title="Premiere Rush Mobile"
          >
            Pr
          </button>
          <button
            type="button"
            onClick={() => onSwitchApp('after-effects')}
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
              currentApp === 'after-effects' ? 'bg-[#00005B] text-[#CF96FD]' : 'text-[#888888] hover:text-white'
            }`}
            title="After Effects Mobile"
          >
            Ae
          </button>
        </div>

        {/* Switch to PC / Change device button */}
        {onOpenDeviceSelector && (
          <button
            type="button"
            onClick={onOpenDeviceSelector}
            className="px-2 py-1 rounded-md bg-[#252525] hover:bg-[#323232] border border-[#3C3C3C] text-[10.5px] font-medium text-[#D0D0D0] hover:text-white flex items-center gap-1 transition-colors"
            title="Prebaci na PC ili Telefon"
          >
            <Laptop className="w-3 h-3 text-[#31A8FF]" />
            <span className="hidden xs:inline">PC</span>
          </button>
        )}

        {rightAction}
      </div>
    </header>
  );
};
