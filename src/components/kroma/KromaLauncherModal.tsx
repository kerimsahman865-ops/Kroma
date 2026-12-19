import React, { useState } from 'react';
import kromaIconUrl from '../../assets/kroma-icon.png';
import {
  ArrowUpRight,
  CheckCircle2,
  Download,
  Film,
  Layers,
  Loader2,
  Play,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export type StudioAppId = 'video' | 'effect' | 'photo' | 'mobile';

const DIRECT_SETUP_ZIP_URL =
  'https://github.com/kerimsahman865-ops/Kroma/releases/latest/download/Kroma-Studio-Setup.zip';

function isElectronDesktop(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.userAgent.toLowerCase().includes('electron');
}

interface KromaLauncherModalProps {
  isOpen: boolean;
  standalone?: boolean;
  onClose: () => void;
  onLaunchApp: (appId: StudioAppId) => void;
}

interface LauncherAppDef {
  id: StudioAppId;
  name: string;
  tagline: string;
  badge: string;
  sizeLabel: string;
  accentText: string;
  accentIcon: string;
  accentGlow: string;
  accentBorderHover: string;
  icon: React.ReactNode;
  highlights: string[];
  cacheAssets: string[];
}

const INSTALLED_APPS_KEY = 'kroma_launcher_installed_apps_v1';

const STUDIO_APPS: LauncherAppDef[] = [
  {
    id: 'video',
    name: 'Kroma Video',
    tagline: 'Multi-track timeline editing with cuts, audio tracks, resize handles & WebM export.',
    badge: 'NLE Video Editor',
    sizeLabel: '42 MB',
    accentText: 'text-sky-400',
    accentIcon: 'text-sky-300 bg-sky-500/10 border-sky-500/25',
    accentGlow: 'from-sky-500/15 via-sky-500/5 to-transparent',
    accentBorderHover: 'hover:border-sky-400/40',
    icon: <Film className="w-4 h-4" />,
    highlights: ['Multi-track T1 / V2 / V1 / A1', 'Drag, trim & razor split', 'Corner resize & rotate'],
    cacheAssets: ['./', './manifest.webmanifest'],
  },
  {
    id: 'effect',
    name: 'Kroma Effects',
    tagline: 'Motion graphics & VFX compositing with diamond keyframes, curves & optical bloom.',
    badge: 'Motion & VFX Studio',
    sizeLabel: '36 MB',
    accentText: 'text-violet-400',
    accentIcon: 'text-violet-300 bg-violet-500/10 border-violet-500/25',
    accentGlow: 'from-violet-500/15 via-violet-500/5 to-transparent',
    accentBorderHover: 'hover:border-violet-400/40',
    icon: <Sparkles className="w-4 h-4" />,
    highlights: ['Keyframe timeline & easing', '102 Google Fonts & kinetic text', 'Halation, glow & lens FX'],
    cacheAssets: ['./'],
  },
  {
    id: 'photo',
    name: 'Kroma Photo',
    tagline: 'Dedicated image editor with layer stack, blend modes, retouch brush & cinema LUTs.',
    badge: 'Image & Color Lab',
    sizeLabel: '28 MB',
    accentText: 'text-amber-400',
    accentIcon: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
    accentGlow: 'from-amber-500/15 via-amber-500/5 to-transparent',
    accentBorderHover: 'hover:border-amber-400/40',
    icon: <Sliders className="w-4 h-4" />,
    highlights: ['Images-only canvas & layers', '12 cinema LUTs & grading', 'PNG / JPEG export'],
    cacheAssets: ['./'],
  },
];

function loadInstalledApps(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(INSTALLED_APPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function cacheBundleAssets(cacheName: string, urls: string[]): Promise<void> {
  try {
    if ('caches' in window) {
      const cache = await caches.open(cacheName);
      await Promise.all(
        urls.map((u) =>
          fetch(u)
            .then((res) => (res.ok ? cache.put(u, res) : undefined))
            .catch(() => undefined)
        )
      );
    }
  } catch {
    // Cache API unavailable in restricted contexts; proceed cleanly
  }
}

const WorkspacePreview: React.FC<{ appId: StudioAppId }> = ({ appId }) => {
  if (appId === 'video') {
    return (
      <div className="relative h-32 w-full rounded-lg bg-[#08080A] border border-white/[0.06] overflow-hidden p-2.5 flex flex-col gap-2">
        <div className="flex-1 flex gap-2 min-h-0">
          {/* Mini preview frame with corner resize circles */}
          <div className="relative flex-1 rounded bg-gradient-to-br from-sky-950/60 via-[#0E1621] to-[#08090C] border border-sky-400/25 overflow-hidden flex items-center justify-center">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_35%,rgba(56,189,248,0.18),transparent_55%)]" />
            <div className="absolute inset-2.5 border border-sky-300/80 rounded-[1px]">
              <span className="absolute -top-1 -left-1 w-2 h-2 rounded-full bg-white border border-sky-500" />
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-white border border-sky-500" />
              <span className="absolute -bottom-1 -left-1 w-2 h-2 rounded-full bg-white border border-sky-500" />
              <span className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full bg-white border border-sky-500" />
            </div>
          </div>
          {/* Mini right meter */}
          <div className="w-6 rounded bg-[#111114] border border-white/[0.05] p-1 flex flex-col justify-end gap-0.5">
            <div className="w-full h-1.5 rounded-[1px] bg-emerald-400/70" />
            <div className="w-full h-1.5 rounded-[1px] bg-emerald-400/80" />
            <div className="w-full h-1.5 rounded-[1px] bg-emerald-400/90" />
            <div className="w-full h-1.5 rounded-[1px] bg-amber-400/70" />
          </div>
        </div>
        {/* Mini multi-track timeline */}
        <div className="space-y-1 relative">
          <div className="flex gap-1 h-2">
            <div className="w-10 rounded-[2px] bg-indigo-500/35 border border-indigo-400/40" />
            <div className="flex-1 rounded-[2px] bg-indigo-500/20 border border-indigo-400/25" />
          </div>
          <div className="flex gap-1 h-2.5">
            <div className="w-16 rounded-[2px] bg-sky-500/40 border border-sky-400/50" />
            <div className="flex-1 rounded-[2px] bg-sky-500/25 border border-sky-400/35" />
          </div>
          <div className="flex gap-1 h-2">
            <div className="w-full rounded-[2px] bg-amber-500/25 border border-amber-400/35 flex items-center gap-[2px] px-1 overflow-hidden">
              {Array.from({ length: 24 }).map((_, i) => (
                <span
                  key={i}
                  className="flex-1 bg-amber-300/70 rounded-full"
                  style={{ height: `${30 + ((i * 23) % 60)}%` }}
                />
              ))}
            </div>
          </div>
          <div className="absolute -top-0.5 bottom-0 left-[44%] w-px bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.6)]" />
        </div>
      </div>
    );
  }

  if (appId === 'effect') {
    return (
      <div className="relative h-32 w-full rounded-lg bg-[#08080A] border border-white/[0.06] overflow-hidden p-2.5 flex flex-col gap-2">
        {/* Mini motion curve stage */}
        <div className="relative flex-1 rounded bg-gradient-to-br from-violet-950/60 via-[#120D1D] to-[#0A090E] border border-violet-400/20 overflow-hidden">
          <svg viewBox="0 0 220 72" className="w-full h-full">
            <defs>
              <linearGradient id="kromaFxGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.3" />
                <stop offset="50%" stopColor="#C4B5FD" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path d="M0 54 H220 M0 36 H220 M0 18 H220" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
            <path
              d="M14 58 C 68 58, 76 16, 122 22 C 166 28, 174 12, 208 12"
              fill="none"
              stroke="url(#kromaFxGrad)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <polygon points="14,54 18,58 14,62 10,58" fill="#FFFFFF" />
            <polygon points="122,18 126,22 122,26 118,22" fill="#22D3EE" />
            <polygon points="208,8 212,12 208,16 204,12" fill="#C4B5FD" />
          </svg>
          <span className="absolute top-1.5 right-2 text-[9px] font-mono text-violet-300/90 tracking-wider">
            GLOW · FX
          </span>
        </div>
        {/* Mini keyframe lanes */}
        <div className="space-y-1.5 px-1">
          <div className="relative h-2 flex items-center">
            <div className="w-full h-px bg-violet-400/25" />
            <span className="absolute left-[12%] w-2 h-2 rotate-45 bg-violet-300 border border-zinc-950" />
            <span className="absolute left-[48%] w-2 h-2 rotate-45 bg-cyan-300 border border-zinc-950" />
            <span className="absolute left-[82%] w-2 h-2 rotate-45 bg-violet-300 border border-zinc-950" />
          </div>
          <div className="relative h-2 flex items-center">
            <div className="w-full h-px bg-cyan-400/20" />
            <span className="absolute left-[26%] w-2 h-2 rotate-45 bg-cyan-300 border border-zinc-950" />
            <span className="absolute left-[68%] w-2 h-2 rotate-45 bg-white border border-zinc-950" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-32 w-full rounded-lg bg-[#08080A] border border-white/[0.06] overflow-hidden p-2.5 flex gap-2">
      {/* Mini photo canvas */}
      <div className="relative flex-1 rounded bg-gradient-to-br from-amber-950/40 via-[#151310] to-[#0A0A0C] border border-amber-400/20 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_65%_30%,rgba(251,191,36,0.2),transparent_55%)]" />
        <div className="absolute inset-3 rounded-sm border border-dashed border-amber-300/25" />
        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-[8px] font-mono text-amber-300">
          PNG · LUT
        </div>
      </div>
      {/* Mini Photoshop-style layers stack */}
      <div className="w-24 rounded bg-[#111114] border border-white/[0.06] p-1.5 flex flex-col gap-1">
        <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider px-0.5">
          Layers
        </span>
        {[
          { label: 'Title', active: false, swatch: 'bg-indigo-400/70' },
          { label: 'Portrait', active: true, swatch: 'bg-amber-400/80' },
          { label: 'Backdrop', active: false, swatch: 'bg-zinc-600' },
        ].map((layer) => (
          <div
            key={layer.label}
            className={`flex items-center gap-1.5 px-1 py-1 rounded text-[9px] ${
              layer.active
                ? 'bg-amber-500/15 border border-amber-400/35 text-white'
                : 'bg-white/[0.03] border border-transparent text-zinc-400'
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-[2px] shrink-0 ${layer.swatch}`} />
            <span className="truncate">{layer.label}</span>
          </div>
        ))}
        <div className="mt-auto pt-1 border-t border-white/[0.05] space-y-1">
          <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-3/4 bg-amber-400/80" />
          </div>
        </div>
      </div>
    </div>
  );
};

export const KromaLauncherModal: React.FC<KromaLauncherModalProps> = ({
  isOpen,
  standalone = false,
  onClose,
  onLaunchApp,
}) => {
  const [installedApps, setInstalledApps] = useState<Record<string, boolean>>(loadInstalledApps);
  const [downloadingAppId, setDownloadingAppId] = useState<string | null>(null);
  const [appProgress, setAppProgress] = useState<number>(0);

  if (!isOpen && !standalone) return null;

  const runningDesktopApp = isElectronDesktop();
  const isInstalledForApp = (appId: StudioAppId) =>
    runningDesktopApp || Boolean(installedApps[appId]);
  const installedCount = STUDIO_APPS.filter((a) => isInstalledForApp(a.id)).length;

  const persistInstalled = (next: Record<string, boolean>) => {
    setInstalledApps(next);
    try {
      localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDownloadApp = async (app: LauncherAppDef) => {
    if (downloadingAppId) return;
    setDownloadingAppId(app.id);
    setAppProgress(18);

    try {
      const cacheTask = cacheBundleAssets(`kroma-app-${app.id}-v1`, app.cacheAssets);
      const timeoutTask = new Promise<void>((resolve) => setTimeout(resolve, 1200));

      for (const pct of [42, 68, 90]) {
        await new Promise((r) => setTimeout(r, 140));
        setAppProgress(pct);
      }

      await Promise.race([cacheTask, timeoutTask]);
      setAppProgress(100);

      const next = { ...installedApps, [app.id]: true };
      persistInstalled(next);
    } finally {
      setDownloadingAppId(null);
      setAppProgress(0);
    }
  };

  const handleRemoveApp = (appId: string) => {
    const next = { ...installedApps };
    delete next[appId];
    persistInstalled(next);
  };

  const renderDownloadButton = (compact = false) => {
    if (runningDesktopApp) {
      return (
        <span
          className={`flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold ${
            compact ? 'px-3 py-1.5' : 'px-4 py-2'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{compact ? 'Desktop App' : 'Installed on Desktop'}</span>
        </span>
      );
    }

    return (
      <a
        href={DIRECT_SETUP_ZIP_URL}
        download="Kroma-Studio-Setup.zip"
        target="_blank"
        rel="noopener noreferrer"
        className={`flex items-center gap-2 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2'
        }`}
      >
        <Download className="w-3.5 h-3.5 stroke-[2.2]" />
        <span>Download</span>
      </a>
    );
  };

  const renderCard = (app: LauncherAppDef) => {
    const isAppInstalled = isInstalledForApp(app.id);
    const isDownloadingThis = downloadingAppId === app.id;

    return (
      <div
        key={app.id}
        className={`group relative rounded-2xl bg-[#111114] border border-white/[0.08] ${app.accentBorderHover} p-4 flex flex-col justify-between gap-4 transition-all duration-200 overflow-hidden shadow-xl`}
      >
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${app.accentGlow} opacity-60 group-hover:opacity-100 transition-opacity`}
        />

        <div className="relative space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${app.accentIcon}`}
              >
                {app.icon}
              </div>
              <div className="min-w-0">
                <h3 className="text-[14px] font-semibold text-white truncate">{app.name}</h3>
                <span className={`text-[10.5px] font-medium block leading-tight ${app.accentText}`}>
                  {app.badge}
                </span>
              </div>
            </div>

            {isAppInstalled ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Ready
              </span>
            ) : (
              <span className="text-[10px] font-mono text-zinc-500 shrink-0">{app.sizeLabel}</span>
            )}
          </div>

          <WorkspacePreview appId={app.id} />

          <p className="text-[11.5px] text-zinc-400 leading-relaxed">{app.tagline}</p>

          <ul className="space-y-1 pt-0.5">
            {app.highlights.map((item) => (
              <li key={item} className="text-[11px] text-zinc-300/90 flex items-center gap-2">
                <span className={`w-1 h-1 rounded-full shrink-0 bg-current ${app.accentText}`} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative pt-3 border-t border-white/[0.06]">
          {isDownloadingThis ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  Installing...
                </span>
                <span className="font-mono tabular-nums">{appProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-150"
                  style={{ width: `${appProgress}%` }}
                />
              </div>
            </div>
          ) : isAppInstalled ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onLaunchApp(app.id);
                  if (!standalone) onClose();
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-zinc-950" />
                <span>Open</span>
              </button>
              {!runningDesktopApp && (
                <button
                  type="button"
                  onClick={() => handleRemoveApp(app.id)}
                  className="p-2 rounded-lg bg-[#0B0B0D] border border-white/[0.08] text-zinc-500 hover:text-red-400 hover:border-red-500/30 transition-colors cursor-pointer"
                  title={`Uninstall ${app.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadApp(app)}
                disabled={Boolean(downloadingAppId)}
                className="flex-1 py-2 px-3 rounded-lg bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.2]" />
                <span>Install App</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLaunchApp(app.id);
                  if (!standalone) onClose();
                }}
                className="p-2 rounded-lg bg-[#0B0B0D] border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/25 transition-colors cursor-pointer"
                title={`Quick open ${app.name}`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (standalone) {
    return (
      <div className="w-screen h-screen bg-[#070709] text-zinc-100 flex flex-col overflow-hidden select-none relative">
        {/* Subtle ambient studio lighting */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className="absolute -top-40 left-1/4 w-[520px] h-[520px] rounded-full bg-sky-500/[0.05] blur-[120px]" />
          <div className="absolute -top-32 right-1/4 w-[480px] h-[480px] rounded-full bg-violet-500/[0.05] blur-[120px]" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[560px] h-[300px] rounded-full bg-amber-500/[0.03] blur-[120px]" />
        </div>

        {/* Clean Top Bar: Kroma + Download */}
        <header className="relative z-10 h-14 bg-[#09090B]/85 backdrop-blur-md border-b border-white/[0.07] px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <img
              src={kromaIconUrl}
              alt="Kroma"
              className="w-7 h-7 rounded-lg shrink-0 shadow-md"
            />
            <span className="font-semibold tracking-tight text-white text-base">Kroma</span>
          </div>

          <div className="flex items-center gap-3">{renderDownloadButton(false)}</div>
        </header>

        {/* Main Home Screen Content */}
        <main className="relative z-10 flex-1 overflow-y-auto flex items-center justify-center p-6 sm:p-8">
          <div className="w-full max-w-5xl space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-2 max-w-xl">
                <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                  Kroma Creative Suite
                </h1>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Choose a dedicated studio workspace for timeline video editing, keyframe visual
                  effects, or layered image retouching.
                </p>
              </div>
              <div className="text-xs font-mono text-zinc-500 shrink-0">
                {installedCount} / {STUDIO_APPS.length} installed
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STUDIO_APPS.map((app) => renderCard(app))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#0B0B0E] border border-white/[0.1] rounded-2xl shadow-2xl overflow-hidden text-zinc-100 flex flex-col max-h-[90vh]"
      >
        <div className="h-12 bg-[#111114] border-b border-white/[0.06] px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-white text-zinc-950 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-white">Kroma Home</span>
            <span className="text-[11px] font-mono text-zinc-500 hidden sm:inline">
              {installedCount} / {STUDIO_APPS.length} installed
            </span>
          </div>

          <div className="flex items-center gap-2">
            {renderDownloadButton(true)}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              title="Close launcher"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-4">
          {STUDIO_APPS.map((app) => renderCard(app))}
        </div>
      </div>
    </div>
  );
};
