import React from 'react';
import {
  Camera,
  Film,
  FileDown,
  Laptop,
  Layers,
  Play,
  Smartphone,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { SuiteAppId } from '../LauncherView';
import { PWAInstallButton } from '../PWAInstallBanner';

interface MobileLauncherViewProps {
  onOpenApp: (app: SuiteAppId) => void;
  onOpenDeviceSelector: () => void;
}

export const MobileLauncherView: React.FC<MobileLauncherViewProps> = ({
  onOpenApp,
  onOpenDeviceSelector,
}) => {
  const mobileApps = [
    {
      id: 'photoshop' as SuiteAppId,
      code: 'Ps',
      title: 'Photoshop Mobile',
      category: 'Foto & Dizajn',
      desc: 'Brza obrada slika prstom: profesionalni Camera Raw filteri, isecanje za Instagram/TikTok, četkica i slojevi.',
      bg: '#001E36',
      color: '#31A8FF',
      icon: Wand2,
      features: ['Filteri & LUTs', 'Isecanje 9:16 / 1:1', 'Touch Slojevi', 'PNG Export'],
    },
    {
      id: 'premiere' as SuiteAppId,
      code: 'Pr',
      title: 'Premiere Rush Mobile',
      category: 'Video Montaža',
      desc: 'Montaža videa za telefon: spajanje klipova, sečenje, promena brzine (Slow/Fast), tekst naslovi i muzika.',
      bg: '#00005B',
      color: '#9999FF',
      icon: Film,
      features: ['9:16 Reels format', 'Touch Razor sečenje', 'Audio & Brzina', 'Video Export'],
    },
    {
      id: 'after-effects' as SuiteAppId,
      code: 'Ae',
      title: 'After Effects Mobile',
      category: 'Motion & VFX',
      desc: 'Animirani tekst i pokretne grafike: touch animacija položaja, rotacije i skaliranja, svetlosni efekti i ključni kadrovi.',
      bg: '#00005B',
      color: '#CF96FD',
      icon: Sparkles,
      features: ['Animirani tekst', 'Stopwatch Keyframes', 'Glow & Blur efekti', 'MP4/WebM render'],
    },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#141414] text-[#EAEAEA] overflow-y-auto select-none">
      {/* Mobile Header */}
      <header className="h-13 bg-[#1C1C1C] border-b border-[#2B2B2B] px-4 flex items-center justify-between gap-2 shrink-0 sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#FA0F00] to-[#9B1C1C] flex items-center justify-center shadow-md">
            <span className="text-[12px] font-extrabold text-white">CC</span>
          </div>
          <div>
            <div className="text-[13.5px] font-bold text-white flex items-center gap-1.5">
              <span>Creative Cloud</span>
              <span className="text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400">
                Mobilni
              </span>
            </div>
            <div className="text-[10px] text-[#8E8E8E]">Ps · Pr · Ae za telefon</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenDeviceSelector}
            className="px-2.5 py-1 rounded-lg bg-[#272727] hover:bg-[#333333] border border-[#3E3E3E] text-[11px] font-semibold text-[#D0D0D0] hover:text-white flex items-center gap-1 transition-colors"
            title="Prebaci na PC desktop prikaz"
          >
            <Laptop className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>PC režim</span>
          </button>
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      {/* Hero Welcome Banner */}
      <div className="p-4 space-y-4 max-w-lg mx-auto w-full">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#1E2638] via-[#1B1F2A] to-[#161616] border border-[#2D3852] shadow-xl">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-[#31A8FF] mb-1">
            <Smartphone className="w-4 h-4" />
            <span>Optimizovano za telefon i dodir</span>
          </div>
          <h1 className="text-[17px] font-bold text-white leading-snug">
            Adobe Creative Suite na telefonu
          </h1>
          <p className="text-[12px] text-[#A8B2C4] mt-1 leading-relaxed">
            Izaberite mobilni studio ispod za brzo kreiranje, obradu slika prstom, montiranje Reels videa ili pravljenje animacija.
          </p>

          <div className="mt-3 pt-3 border-t border-[#293349] flex items-center justify-between text-[11px] text-[#909EB8]">
            <span>Uređaj: 📱 Mobilni režim</span>
            <button
              type="button"
              onClick={onOpenDeviceSelector}
              className="text-[#31A8FF] hover:underline font-semibold flex items-center gap-1"
            >
              <span>Promeni na PC</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* Mobile App Cards */}
        <div className="space-y-3">
          {mobileApps.map((app) => {
            const Icon = app.icon;
            return (
              <div
                key={app.id}
                onClick={() => onOpenApp(app.id)}
                className="group p-4 rounded-xl bg-[#1D1D1D] border border-[#2F2F2F] hover:border-[#3D3D3D] active:scale-[0.99] transition-all cursor-pointer shadow-lg"
              >
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-3">
                    <div
                      style={{ backgroundColor: app.bg, color: app.color }}
                      className="w-12 h-12 rounded-xl flex items-center justify-center font-extrabold text-[18px] shadow-md shrink-0"
                    >
                      {app.code}
                    </div>
                    <div>
                      <h2 className="text-[15.5px] font-bold text-white group-hover:text-[#31A8FF] transition-colors">
                        {app.title}
                      </h2>
                      <span className="text-[11px] font-medium text-[#8F8F8F]">{app.category}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenApp(app.id);
                    }}
                    style={{ backgroundColor: app.color }}
                    className="px-3 py-1.5 rounded-lg text-black font-bold text-[11.5px] hover:brightness-110 shadow-md shrink-0 flex items-center gap-1"
                  >
                    <span>Otvori</span>
                    <span>→</span>
                  </button>
                </div>

                <p className="text-[12px] text-[#A0A0A0] leading-relaxed mb-3">{app.desc}</p>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#262626]">
                  {app.features.map((feat) => (
                    <span
                      key={feat}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-[#252525] text-[#D0D0D0]"
                    >
                      {feat}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Launcher download button */}
        <div className="p-3.5 rounded-xl bg-[#1A1A1A] border border-[#2C2C2C] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#262626] flex items-center justify-center shrink-0 text-[#31A8FF]">
              <FileDown className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-white truncate">Preuzmi Launcher fajl</div>
              <div className="text-[10.5px] text-[#808080] truncate">Sačuvaj prečicu za telefon ili računar</div>
            </div>
          </div>
          <a
            href="/api/download-launcher"
            download="Creative_Suite_Launcher.html"
            className="px-3 py-1.5 rounded-lg bg-[#282828] hover:bg-[#343434] text-white font-medium text-[11px] shrink-0 border border-[#3C3C3C]"
          >
            Preuzmi
          </a>
        </div>
      </div>
    </div>
  );
};
