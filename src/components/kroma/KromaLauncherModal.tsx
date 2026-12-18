import React, { useState } from 'react';
import {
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
import { usePWAInstall } from '../../hooks/usePWAInstall';

export type StudioAppId = 'video' | 'effect' | 'photo' | 'mobile';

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
  accent: string;
  icon: React.ReactNode;
  cacheAssets: string[];
}

const INSTALLED_APPS_KEY = 'kroma_launcher_installed_apps_v1';

const STUDIO_APPS: LauncherAppDef[] = [
  {
    id: 'video',
    name: 'Kroma Video',
    tagline:
      'Video editing workspace with multi-track timeline, A1 sound track, cuts, corner resize & WebM export.',
    badge: 'Video Editing',
    sizeLabel: '42 MB',
    accent: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
    icon: <Film className="w-5 h-5" />,
    cacheAssets: [
      '/',
      '/manifest.webmanifest',
      '/src/assets/images/sample_alpine_landscape_1797363312519.jpg',
    ],
  },
  {
    id: 'effect',
    name: 'Kroma Effects',
    tagline:
      'Motion & visual effects compositing with custom keyframes, 102 Google Fonts, halation, bloom & optical FX.',
    badge: 'Motion & VFX',
    sizeLabel: '36 MB',
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
    icon: <Sparkles className="w-5 h-5" />,
    cacheAssets: [
      '/',
      '/src/assets/images/sample_product_camera_1797363313827.jpg',
    ],
  },
  {
    id: 'photo',
    name: 'Kroma Photo',
    tagline:
      'Photo editing & color lab with 12 cinema LUTs, exposure grading, retouch brush, layers & PNG/JPEG export.',
    badge: 'Photo & Color',
    sizeLabel: '28 MB',
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
    icon: <Sliders className="w-5 h-5" />,
    cacheAssets: [
      '/',
      '/src/assets/images/sample_portrait_studio_1797363313532.jpg',
      '/src/assets/images/sample_architecture_street_1797363315599.jpg',
    ],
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

export const KromaLauncherModal: React.FC<KromaLauncherModalProps> = ({
  isOpen,
  standalone = false,
  onClose,
  onLaunchApp,
}) => {
  const { isInstallable, isInstalled, isIOS, inIframe, install } = usePWAInstall();

  const [installedApps, setInstalledApps] = useState<Record<string, boolean>>(loadInstalledApps);
  const [downloadingAppId, setDownloadingAppId] = useState<string | null>(null);
  const [appProgress, setAppProgress] = useState<number>(0);

  const [launcherDownloadState, setLauncherDownloadState] = useState<
    'idle' | 'downloading' | 'needs_browser_tab'
  >('idle');
  const [launcherProgress, setLauncherProgress] = useState<number>(0);

  if (!isOpen && !standalone) return null;

  const persistInstalled = (next: Record<string, boolean>) => {
    setInstalledApps(next);
    try {
      localStorage.setItem(INSTALLED_APPS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const standaloneInstallUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?desktop=1` : '/?desktop=1';

  const handleDownloadLauncher = async () => {
    if (launcherDownloadState === 'downloading') return;

    if (isInstallable) {
      await install();
      return;
    }

    setLauncherDownloadState('downloading');
    setLauncherProgress(20);

    await cacheBundleAssets('kroma-launcher-v1', [
      '/',
      '/manifest.webmanifest',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
    ]);

    setLauncherProgress(100);
    setLauncherDownloadState('needs_browser_tab');
  };

  const handleDownloadApp = async (app: LauncherAppDef) => {
    if (downloadingAppId) return;
    setDownloadingAppId(app.id);
    setAppProgress(15);

    const cacheTask = cacheBundleAssets(`kroma-app-${app.id}-v1`, app.cacheAssets);

    for (const pct of [38, 66, 89]) {
      await new Promise((r) => setTimeout(r, 160));
      setAppProgress(pct);
    }

    await cacheTask;
    setAppProgress(100);

    const next = { ...installedApps, [app.id]: true };
    persistInstalled(next);
    setDownloadingAppId(null);
    setAppProgress(0);
  };

  const handleRemoveApp = (appId: string) => {
    const next = { ...installedApps };
    delete next[appId];
    persistInstalled(next);
  };

  const showTopLevelHint =
    !inIframe &&
    !isInstallable &&
    !isInstalled &&
    (launcherDownloadState === 'needs_browser_tab' ||
      (typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('desktop') === '1'));

  const desktopNotice = showTopLevelHint
    ? isIOS
      ? 'Tap Share in Safari and choose "Add to Home Screen" to install Kroma on your device.'
      : 'Click the Install icon on the right side of the Chrome/Edge address bar (or Menu > Cast, save, and share > Install page as app) to place Kroma directly on your Desktop.'
    : null;

  const renderDownloadButton = (compact = false) => {
    if (isInstalled) {
      return (
        <span
          className={`flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold ${
            compact ? 'px-3 py-1.5' : 'px-4 py-2'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{compact ? 'Installed' : 'Installed on Desktop'}</span>
        </span>
      );
    }

    if (inIframe && !isInstallable) {
      return (
        <a
          href={standaloneInstallUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            cacheBundleAssets('kroma-launcher-v1', [
              '/',
              '/manifest.webmanifest',
              '/pwa-192x192.png',
              '/pwa-512x512.png',
            ]);
          }}
          className={`flex items-center gap-2 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors ${
            compact ? 'px-3 py-1.5' : 'px-4 py-2'
          }`}
        >
          <Download className="w-3.5 h-3.5 stroke-[2.2]" />
          <span>Install App</span>
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={handleDownloadLauncher}
        className={`flex items-center gap-2 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold transition-colors ${
          compact ? 'px-3 py-1.5' : 'px-4 py-2'
        }`}
      >
        {launcherDownloadState === 'downloading' ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{compact ? `${launcherProgress}%` : `Installing ${launcherProgress}%`}</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5 stroke-[2.2]" />
            <span>Install App</span>
          </>
        )}
      </button>
    );
  };

  const launcherGrid = (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-white">Kroma Launcher</h2>
          <p className="text-[11.5px] text-zinc-400 mt-0.5">
            Download apps into the Launcher and open any studio workspace.
          </p>
        </div>
        <span className="text-[11px] font-mono text-zinc-500">
          {Object.values(installedApps).filter(Boolean).length} / {STUDIO_APPS.length} installed
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {STUDIO_APPS.map((app) => {
          const isAppInstalled = Boolean(installedApps[app.id]);
          const isDownloadingThis = downloadingAppId === app.id;

          return (
            <div
              key={app.id}
              className="rounded-xl bg-[#161619] border border-white/[0.08] hover:border-white/20 p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${app.accent}`}
                  >
                    {app.icon}
                  </div>

                  {isAppInstalled ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
                      <CheckCircle2 className="w-3 h-3" />
                      Installed
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-zinc-500 bg-[#0B0B0D] border border-white/[0.06] px-2 py-0.5 rounded-md">
                      {app.sizeLabel}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-white">{app.name}</h3>
                  <span className="text-[10px] font-mono text-zinc-500 block mt-0.5">
                    {app.badge}
                  </span>
                </div>

                <p className="text-[11.5px] text-zinc-400 leading-relaxed">{app.tagline}</p>
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2">
                {isDownloadingThis ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] text-zinc-300">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                        Downloading...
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
                      className="flex-1 py-2 px-3 rounded-md bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-zinc-950" />
                      <span>Open</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveApp(app.id)}
                      className="p-2 rounded-md bg-[#111113] border border-white/[0.08] text-zinc-500 hover:text-red-400 transition-colors"
                      title={`Uninstall ${app.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDownloadApp(app)}
                    disabled={Boolean(downloadingAppId)}
                    className="w-full py-2 px-3 rounded-md bg-white hover:bg-zinc-200 disabled:opacity-50 text-zinc-950 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 stroke-[2.2]" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="w-screen h-screen bg-[#09090B] text-zinc-100 flex flex-col overflow-hidden select-none">
        {/* Clean Site Top Bar: Kroma + Download immediately at the top */}
        <header className="h-14 bg-[#0B0B0D] border-b border-white/[0.07] px-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-white shrink-0">
              <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="1.75" />
              <path
                d="M9 7V17M9 12L15.5 7M11.5 10.5L16 17"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-semibold tracking-tight text-white text-base">Kroma</span>
          </div>

          <div className="flex items-center gap-2.5">{renderDownloadButton(false)}</div>
        </header>

        {desktopNotice && (
          <div className="bg-[#141418] border-b border-white/[0.08] px-5 py-2 text-[11.5px] text-zinc-300 text-center">
            {desktopNotice}
          </div>
        )}

        {/* Main Kroma Launcher Workspace */}
        <main className="flex-1 overflow-y-auto flex items-center justify-center p-6">
          <div className="w-full max-w-4xl space-y-6">
            <div className="rounded-xl bg-[#111113] border border-white/[0.08] p-5 sm:p-6 shadow-2xl">
              {launcherGrid}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 select-none"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-[#111113] border border-white/[0.1] rounded-xl shadow-2xl overflow-hidden text-zinc-100 flex flex-col max-h-[90vh]"
      >
        <div className="h-12 bg-[#161619] border-b border-white/[0.06] px-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-white text-zinc-950 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-white">Kroma Launcher</span>
          </div>

          <div className="flex items-center gap-2">
            {renderDownloadButton(true)}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              title="Close launcher"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {desktopNotice && (
          <div className="bg-[#141418] border-b border-white/[0.08] px-4 py-2 text-[11px] text-zinc-300">
            {desktopNotice}
          </div>
        )}

        <div className="p-5 overflow-y-auto">{launcherGrid}</div>
      </div>
    </div>
  );
};
