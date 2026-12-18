import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileDown,
  Film,
  GraduationCap,
  Layers,
  Play,
  Search,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallBanner';
import { usePWAInstall } from '../hooks/usePWAInstall';

import { Smartphone } from 'lucide-react';

export type SuiteAppId = 'launcher' | 'photoshop' | 'premiere' | 'after-effects';

interface LauncherViewProps {
  onOpenApp: (app: SuiteAppId, options?: { openCoach?: boolean }) => void;
  onOpenDeviceSelector?: () => void;
}

type CategoryFilter = 'all' | 'photo' | 'video' | 'learn';

export const LauncherView: React.FC<LauncherViewProps> = ({ onOpenApp, onOpenDeviceSelector }) => {
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const { isInstalled } = usePWAInstall();

  const apps = [
    {
      id: 'photoshop' as SuiteAppId,
      category: 'photo',
      code: 'Ps',
      name: 'Adobe Photoshop',
      role: 'Foto i grafički dizajn',
      desc: 'Profesionalna obrada fotografija, rad sa slojevima, maskama, Camera Raw filterima i retuširanjem.',
      badgeBg: '#001E36',
      badgeText: '#31A8FF',
      hasGuide: true,
    },
    {
      id: 'premiere' as SuiteAppId,
      category: 'video',
      code: 'Pr',
      name: 'Adobe Premiere Pro',
      role: 'Video montaža',
      desc: 'Četvoropanelna NLE montaža sa V1–V3/A1–A2 trakama, Razor sečenjem, Lumetri Scopes i Export videa.',
      badgeBg: '#00005B',
      badgeText: '#9999FF',
      hasGuide: false,
    },
    {
      id: 'after-effects' as SuiteAppId,
      category: 'video',
      code: 'Ae',
      name: 'Adobe After Effects',
      role: 'Animacija i VFX',
      desc: 'Motion graphics kompoziting sa keyframe animacijama, Easy Ease krivama, Info panelom i efektima.',
      badgeBg: '#00005B',
      badgeText: '#CF96FD',
      hasGuide: false,
    },
  ];

  const lessons = [
    {
      step: '01',
      title: 'Radni prostor i slojevi (Layers)',
      desc: 'Upoznaj gornji meni, levu traku alata, centralno platno i panel slojeva sa desne strane.',
    },
    {
      step: '02',
      title: 'Pomeranje (V) i isecanje (C)',
      desc: 'Nauči kako da pomeraš slojeve i isečeš fotografiju pomoću Crop alata.',
    },
    {
      step: '03',
      title: 'Četkica (B) i retuširanje (J)',
      desc: 'Crtaj na novom sloju bez uništavanja slike i uklanjaj sitne nepravilnosti.',
    },
    {
      step: '04',
      title: 'Tekst (T) i efekti slojeva (fx)',
      desc: 'Dodaj naslove na fotografiju i primeni Drop Shadow, Stroke ili Glow.',
    },
    {
      step: '05',
      title: 'Camera Raw i čuvanje (Export)',
      desc: 'Podesi svetlo, kontrast i boje, zatim sačuvaj gotovu sliku u PNG, JPG ili PSD formatu.',
    },
  ];

  const visibleApps = apps.filter((a) => {
    const matchesCat = filter === 'all' || a.category === filter;
    const matchesQuery =
      !query.trim() ||
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.role.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#181818] text-[#EBEBEB] overflow-hidden select-none">
      {/* Top Creative Cloud Header */}
      <header className="h-12 bg-[#1F1F1F] border-b border-[#2D2D2D] px-5 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-7 h-7 rounded-[6px] bg-gradient-to-br from-[#FA0F00] to-[#9B1C1C] flex items-center justify-center">
            <span className="text-[11px] font-extrabold text-white tracking-tight">CC</span>
          </div>
          <span className="text-[14px] font-semibold text-white whitespace-nowrap">
            Adobe Creative Cloud
          </span>
        </div>

        <div className="flex-1 max-w-md hidden sm:flex items-center gap-2 bg-[#141414] border border-[#343434] focus-within:border-[#1473E6] rounded-md px-3 py-1.5">
          <Search className="w-3.5 h-3.5 text-[#8E8E8E]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pretraži aplikacije (Photoshop, Premiere, After Effects)..."
            className="bg-transparent text-[12px] text-white outline-none w-full"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenDeviceSelector && (
            <button
              type="button"
              onClick={onOpenDeviceSelector}
              className="px-2.5 py-1.5 rounded-md bg-[#252525] hover:bg-[#323232] border border-[#3C3C3C] text-[12px] font-medium text-white flex items-center gap-1.5 transition-colors"
              title="Prebaci na mobilni ili desktop prikaz"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#31A8FF]" />
              <span className="hidden sm:inline">📱 Mobilni režim</span>
            </button>
          )}
          <a
            href="/api/download-launcher"
            download="Creative_Suite_Launcher.html"
            className="px-3 py-1.5 rounded-md bg-[#2C2C2C] hover:bg-[#383838] border border-[#424242] text-[12px] font-medium text-white flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileDown className="w-3.5 h-3.5 text-[#31A8FF]" />
            <span>Preuzmi Launcher</span>
          </a>
          <PWAInstallButton variant="compact" />
        </div>
      </header>

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Rail */}
        <aside className="w-56 bg-[#1C1C1C] border-r border-[#2B2B2B] p-3 flex flex-col justify-between shrink-0">
          <div className="space-y-4">
            <nav className="space-y-1">
              {[
                { id: 'all' as CategoryFilter, label: 'Sve aplikacije', icon: Layers },
                { id: 'photo' as CategoryFilter, label: 'Fotografija (Ps)', icon: Wand2 },
                { id: 'video' as CategoryFilter, label: 'Video i Efekti (Pr · Ae)', icon: Film },
                { id: 'learn' as CategoryFilter, label: 'Nauči Photoshop', icon: GraduationCap },
              ].map((item) => {
                const Icon = item.icon;
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`w-full px-3 py-2 rounded-md text-[12.5px] font-medium flex items-center gap-2.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#2B2B2B] text-white'
                        : 'text-[#A8A8A8] hover:bg-[#242424] hover:text-white'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#31A8FF]' : 'text-[#8C8C8C]'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-[#2A2A2A] pt-3 px-1 space-y-2">
              <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#31A8FF]" />
                <span>Vodič za početnike</span>
              </div>
              <p className="text-[11px] text-[#9E9E9E] leading-relaxed">
                Otvori Photoshop sa ugrađenim koracima za učenje alata, slojeva i filtera.
              </p>
              <button
                type="button"
                onClick={() => onOpenApp('photoshop', { openCoach: true })}
                className="w-full py-1.5 px-2.5 rounded-md bg-[#001E36] hover:bg-[#002B4D] text-[#31A8FF] text-[11.5px] font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Pokreni Ps sa vodičem</span>
              </button>
            </div>
          </div>

          <div className="border-t border-[#2A2A2A] pt-3 space-y-2">
            <div className="text-[11px] text-[#9E9E9E]">
              {isInstalled
                ? 'Status: Instalirano na računaru'
                : 'Instaliraj za rad u posebnom prozoru'}
            </div>
            <PWAInstallButton variant="primary" />
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
          {filter !== 'learn' ? (
            <>
              {/* Featured Banner */}
              <section className="rounded-xl bg-gradient-to-r from-[#1E2433] via-[#212030] to-[#281E32] border border-[#333645] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="text-[12px] font-medium text-[#31A8FF]">
                    Creative Suite Desktop · Ps · Pr · Ae
                  </div>
                  <h1 className="text-[24px] font-semibold text-white tracking-tight leading-snug">
                    Svi Adobe studiji na jednom mestu
                  </h1>
                  <p className="text-[13px] text-[#B8BCC8] leading-relaxed">
                    Pokreni Photoshop za uređivanje fotografija, Premiere Pro za video montažu ili After Effects za keyframe animacije. Preuzmi Launcher fajl na računar da bi programe otvarao direktno sa Desktopa.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href="/api/download-launcher"
                    download="Creative_Suite_Launcher.html"
                    className="px-4 py-2.5 rounded-md bg-[#2F3342] hover:bg-[#3A3F52] text-white text-[12.5px] font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <FileDown className="w-4 h-4 text-[#31A8FF]" />
                    <span>Preuzmi Launcher (.html)</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenApp('photoshop')}
                    className="px-4 py-2.5 rounded-md bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12.5px] font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Otvori Photoshop</span>
                  </button>
                </div>
              </section>

              {/* Apps Grid */}
              <section className="space-y-3">
                <div className="flex items-center justify-between text-[12px] text-[#9E9E9E]">
                  <span className="font-semibold text-white text-[14px]">Instalirane aplikacije</span>
                  <span>{visibleApps.length} aplikacije</span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {visibleApps.map((app) => (
                    <div
                      key={app.id}
                      className="bg-[#222222] border border-[#323232] hover:border-[#464646] rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3.5">
                          <div
                            style={{ backgroundColor: app.badgeBg, color: app.badgeText }}
                            className="w-12 h-12 rounded-[10px] flex items-center justify-center shrink-0"
                          >
                            <span className="text-[20px] font-bold tracking-tight">{app.code}</span>
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-semibold text-white truncate">
                              {app.name}
                            </h3>
                            <div className="text-[11.5px] text-[#9A9A9A] truncate">
                              {app.role} · Spreman za rad
                            </div>
                          </div>
                        </div>

                        <p className="text-[12.5px] text-[#B8B8B8] leading-relaxed">{app.desc}</p>
                      </div>

                      <div className="flex items-center gap-2 pt-3 border-t border-[#2E2E2E]">
                        <button
                          type="button"
                          onClick={() => onOpenApp(app.id)}
                          className="flex-1 py-2 px-3 rounded-md bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <span>Otvori</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>

                        {app.hasGuide && (
                          <button
                            type="button"
                            onClick={() => onOpenApp('photoshop', { openCoach: true })}
                            className="py-2 px-3 rounded-md bg-[#2E2E2E] hover:bg-[#3A3A3A] text-[#E5E5E5] text-[12px] font-medium transition-colors whitespace-nowrap"
                          >
                            Vodič
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <div className="max-w-4xl space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2C2C2C] pb-4">
                <div>
                  <h1 className="text-[20px] font-semibold text-white">
                    Nauči Adobe Photoshop — Korak po korak
                  </h1>
                  <p className="text-[12.5px] text-[#A8A8A8] mt-1">
                    Prati ovih 5 lekcija direktno unutar Photoshopa pomoću interaktivnog pomoćnika.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenApp('photoshop', { openCoach: true })}
                  className="px-4 py-2 rounded-md bg-[#1473E6] hover:bg-[#0D66D0] text-[12px] font-semibold text-white shrink-0"
                >
                  Pokreni trening u Photoshopu
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {lessons.map((l) => (
                  <div
                    key={l.step}
                    className="bg-[#222222] border border-[#323232] rounded-xl p-4 space-y-2"
                  >
                    <div className="text-[11px] font-mono text-[#31A8FF]">Lekcija {l.step}</div>
                    <h3 className="text-[14px] font-semibold text-white">{l.title}</h3>
                    <p className="text-[12px] text-[#B0B0B0] leading-relaxed">{l.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
