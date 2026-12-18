import React, { useState } from 'react';
import { Check, Laptop, Monitor, Sparkles, Smartphone, X } from 'lucide-react';

export type DeviceMode = 'phone' | 'pc';

interface DeviceSelectorModalProps {
  currentMode?: DeviceMode | null;
  isOpen: boolean;
  canClose?: boolean;
  onSelectMode: (mode: DeviceMode, remember: boolean) => void;
  onClose?: () => void;
}

export const DeviceSelectorModal: React.FC<DeviceSelectorModalProps> = ({
  currentMode,
  isOpen,
  canClose = false,
  onSelectMode,
  onClose,
}) => {
  const [remember, setRemember] = useState(true);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto select-none">
      <div className="w-full max-w-2xl bg-[#1F1F1F] border border-[#3A3A3A] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-[#2C2C2C] flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FA0F00] to-[#9B1C1C] flex items-center justify-center shadow-lg shadow-red-900/30">
              <span className="text-white font-extrabold text-[15px] tracking-tight">CC</span>
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-white flex items-center gap-2">
                <span>Izaberite radni prostor</span>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#1473E6]/20 text-[#31A8FF] border border-[#1473E6]/30">
                  Novo
                </span>
              </h2>
              <p className="text-[13px] text-[#A0A0A0] mt-0.5">
                Da li želite interfejs prilagođen telefonu ili kompletan desktop studio za računar?
              </p>
            </div>
          </div>
          {canClose && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#888888] hover:text-white hover:bg-[#2C2C2C] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Content Options */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Card: Telefon */}
          <button
            type="button"
            onClick={() => onSelectMode('phone', remember)}
            className={`group text-left p-5 rounded-xl border transition-all flex flex-col justify-between ${
              currentMode === 'phone'
                ? 'bg-[#252525] border-[#31A8FF] shadow-lg shadow-[#31A8FF]/10'
                : 'bg-[#181818] border-[#333333] hover:border-[#4B8FD9] hover:bg-[#222222]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-xl bg-[#001E36] border border-[#003865] flex items-center justify-center text-[#31A8FF] group-hover:scale-105 transition-transform">
                  <Smartphone className="w-6 h-6" />
                </div>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  Touch interfejs
                </span>
              </div>
              <h3 className="text-[16px] font-bold text-white mb-1.5 flex items-center gap-1.5">
                <span>📱 Telefon</span>
                <span className="text-[12px] font-normal text-[#8A8A8A]">(Mobilni režim)</span>
              </h3>
              <p className="text-[12px] text-[#A6A6A6] leading-relaxed mb-3">
                Optimizovan za ekran telefona i dodir prstom. Krupne kontrole, brzi filteri, jednostavni slajderi i sečenje kadrova.
              </p>
              <div className="flex flex-wrap gap-1.5 mb-4">
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Ps Express</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Pr Rush</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Ae Motion</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#2A2A2A] flex items-center justify-between text-[#31A8FF] text-[12.5px] font-semibold">
              <span>Pokreni na telefonu</span>
              <span className="w-6 h-6 rounded-full bg-[#1473E6] text-white flex items-center justify-center text-[13px] group-hover:translate-x-1 transition-transform">
                →
              </span>
            </div>
          </button>

          {/* Card: Računar / PC */}
          <button
            type="button"
            onClick={() => onSelectMode('pc', remember)}
            className={`group text-left p-5 rounded-xl border transition-all flex flex-col justify-between ${
              currentMode === 'pc'
                ? 'bg-[#252525] border-[#9999FF] shadow-lg shadow-[#9999FF]/10'
                : 'bg-[#181818] border-[#333333] hover:border-[#9999FF] hover:bg-[#222222]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-12 h-12 rounded-xl bg-[#00005B] border border-[#1F1F8A] flex items-center justify-center text-[#9999FF] group-hover:scale-105 transition-transform">
                  <Laptop className="w-6 h-6" />
                </div>
                <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded bg-[#9999FF]/15 text-[#B8B8FF] border border-[#9999FF]/30">
                  Desktop interfejs
                </span>
              </div>
              <h3 className="text-[16px] font-bold text-white mb-1.5 flex items-center gap-1.5">
                <span>💻 Računar / PC</span>
                <span className="text-[12px] font-normal text-[#8A8A8A]">(Desktop režim)</span>
              </h3>
              <p className="text-[12px] text-[#A6A6A6] leading-relaxed mb-3">
                Kompletno profesionalno Adobe iskustvo sa gornjim menijima, 4 radna kvadranta, V1-V3 tajmlajnom i slojevima.
              </p>
              <div className="flex flex-wrap gap-1.5 mb-4">
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Ps Photoshop</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Pr Premiere</span>
                <span className="text-[10.5px] px-2 py-0.5 rounded bg-[#282828] text-[#D0D0D0]">Ae After Effects</span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#2A2A2A] flex items-center justify-between text-[#9999FF] text-[12.5px] font-semibold">
              <span>Pokreni na računaru</span>
              <span className="w-6 h-6 rounded-full bg-[#5252C7] text-white flex items-center justify-center text-[13px] group-hover:translate-x-1 transition-transform">
                →
              </span>
            </div>
          </button>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#181818] border-t border-[#2C2C2C] flex items-center justify-between flex-wrap gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-[12px] text-[#A0A0A0] hover:text-white">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded accent-[#1473E6] cursor-pointer"
            />
            <span>Zapamti moj izbor (uvek možete promeniti u gornjem meniju)</span>
          </label>
          <span className="text-[11px] text-[#707070]">
            Možete prebaciti prikaz u bilo kom trenutku
          </span>
        </div>
      </div>
    </div>
  );
};
