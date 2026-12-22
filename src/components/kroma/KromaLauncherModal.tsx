import React, { useEffect, useState } from 'react';
import kromaIconUrl from '../../assets/kroma-icon.png';
import { APP_VERSION } from '../../version';
import { DIRECT_ANDROID_APK_URL, PWAInstallButton } from '../PWAInstallBanner';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  ArrowUpRight,
  Check,
  Download,
  Film,
  Home,
  Image,
  Layers,
  Loader2,
  Trash2,
  Wand2,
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
  role: string;
  description: string;
  sizeLabel: string;
  icon: React.ReactNode;
  specs: string[];
  cacheAssets: string[];
}

const INSTALLED_APPS_KEY = 'kroma_launcher_installed_apps_v1';

const STUDIO_APPS: LauncherAppDef[] = [
  {
    id: 'video',
    name: 'Kroma Video',
    role: 'Non-Linear Sequence Editor',
    description: 'Cut multi-track video and audio, trim clips on the timeline, resize frames, and export sequences.',
    sizeLabel: '42 MB',
    icon: <Film className="w-4 h-4 text-[#B9B9B9]" />,
    specs: ['Tracks: T1 / V2 / V1 / A1', 'Razor split, snap & drag trim', 'WebM VP9 export'],
    cacheAssets: ['./', './manifest.webmanifest'],
  },
  {
    id: 'effect',
    name: 'Kroma Effects',
    role: 'Motion & Compositing',
    description: 'Build keyframe animations, easing curves, kinetic typography, halation, and optical lens looks.',
    sizeLabel: '36 MB',
    icon: <Wand2 className="w-4 h-4 text-[#B9B9B9]" />,
    specs: ['Keyframe lanes & easing', '102 fonts & kinetic titles', 'Bloom, halation & RGB split'],
    cacheAssets: ['./'],
  },
  {
    id: 'photo',
    name: 'Kroma Photo',
    role: 'Image & Color Workstation',
    description: 'Layered photo editor with AI background removal, touch-up brush, blend modes, and film LUTs.',
    sizeLabel: '28 MB',
    icon: <Image className="w-4 h-4 text-[#B9B9B9]" />,
    specs: ['AI cutout & refine brush', 'Layer stack & blend modes', 'Transparent PNG / JPEG'],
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

const WorkspaceDiagram: React.FC<{ appId: StudioAppId }> = ({ appId }) => {
  if (appId === 'video') {
    return (
      <div className="h-[116px] w-full bg-[#181818] border border-[#353535] rounded-[2px] p-2 flex flex-col gap-1.5">
        <div className="flex-1 flex gap-1.5 min-h-0">
          <div className="w-10 bg-[#232323] border border-[#303030] p-1 flex flex-col gap-1">
            <div className="h-1.5 w-full bg-[#3A3A3A]" />
            <div className="h-1.5 w-3/4 bg-[#333333]" />
            <div className="h-1.5 w-full bg-[#333333]" />
          </div>
          <div className="relative flex-1 bg-[#111111] border border-[#303030] flex items-center justify-center">
            <div className="w-14 h-9 border border-[#1473E6] relative">
              <span className="absolute -top-0.5 -left-0.5 w-1.5 h-1.5 bg-[#EBEBEB] border border-[#1473E6]" />
              <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-[#EBEBEB] border border-[#1473E6]" />
              <span className="absolute -bottom-0.5 -left-0.5 w-1.5 h-1.5 bg-[#EBEBEB] border border-[#1473E6]" />
              <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 bg-[#EBEBEB] border border-[#1473E6]" />
            </div>
          </div>
          <div className="w-10 bg-[#232323] border border-[#303030] p-1 flex flex-col justify-end gap-0.5">
            <div className="h-1 w-full bg-[#3E7D65]" />
            <div className="h-1 w-full bg-[#3E7D65]" />
            <div className="h-1 w-full bg-[#4B8A55]" />
            <div className="h-1 w-full bg-[#9E8B42]" />
          </div>
        </div>
        <div className="relative space-y-[3px] pt-1 border-t border-[#2E2E2E]">
          <div className="flex gap-[2px] h-2">
            <div className="w-12 bg-[#6A3D61] border border-[#8A5280]" />
            <div className="w-16 bg-[#6A3D61]/80 border border-[#8A5280]" />
          </div>
          <div className="flex gap-[2px] h-2.5">
            <div className="w-20 bg-[#2A4D6E] border border-[#3E6F9E]" />
            <div className="flex-1 bg-[#2A4D6E]/80 border border-[#3E6F9E]" />
          </div>
          <div className="flex gap-[2px] h-2">
            <div className="w-full bg-[#2A5847] border border-[#3E7D65]" />
          </div>
          <div className="absolute top-0 bottom-0 left-[46%] w-[1.5px] bg-[#1473E6]" />
        </div>
      </div>
    );
  }

  if (appId === 'effect') {
    return (
      <div className="h-[116px] w-full bg-[#181818] border border-[#353535] rounded-[2px] p-2 flex flex-col gap-1.5">
        <div className="relative flex-1 bg-[#111111] border border-[#303030] overflow-hidden">
          <svg viewBox="0 0 220 68" className="w-full h-full">
            <path d="M0 51 H220 M0 34 H220 M0 17 H220 M55 0 V68 M110 0 V68 M165 0 V68" stroke="#262626" strokeWidth="1" />
            <path
              d="M12 56 C 64 56, 76 16, 122 22 C 166 28, 174 12, 208 12"
              fill="none"
              stroke="#1473E6"
              strokeWidth="1.8"
            />
            <polygon points="12,52 16,56 12,60 8,56" fill="#EBEBEB" stroke="#1473E6" strokeWidth="1" />
            <polygon points="122,18 126,22 122,26 118,22" fill="#1473E6" />
            <polygon points="208,8 212,12 208,16 204,12" fill="#EBEBEB" stroke="#1473E6" strokeWidth="1" />
          </svg>
          <span className="absolute top-1 right-1.5 text-[9px] font-mono text-[#8A8A8A]">
            BEZIER
          </span>
        </div>
        <div className="space-y-1.5 pt-1 border-t border-[#2E2E2E] px-1">
          <div className="relative h-2 flex items-center">
            <div className="w-full h-px bg-[#383838]" />
            <span className="absolute left-[14%] w-2 h-2 rotate-45 bg-[#1473E6] border border-[#141414]" />
            <span className="absolute left-[48%] w-2 h-2 rotate-45 bg-[#EBEBEB] border border-[#141414]" />
            <span className="absolute left-[84%] w-2 h-2 rotate-45 bg-[#1473E6] border border-[#141414]" />
          </div>
          <div className="relative h-2 flex items-center">
            <div className="w-full h-px bg-[#383838]" />
            <span className="absolute left-[28%] w-2 h-2 rotate-45 bg-[#8E8E8E] border border-[#141414]" />
            <span className="absolute left-[68%] w-2 h-2 rotate-45 bg-[#1473E6] border border-[#141414]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[116px] w-full bg-[#181818] border border-[#353535] rounded-[2px] p-2 flex gap-1.5">
      <div
        className="relative flex-1 border border-[#303030] flex items-center justify-center"
        style={{
          backgroundColor: '#1E1E1E',
          backgroundImage:
            'linear-gradient(45deg, #272727 25%, transparent 25%), linear-gradient(-45deg, #272727 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #272727 75%), linear-gradient(-45deg, transparent 75%, #272727 75%)',
          backgroundSize: '12px 12px',
          backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
        }}
      >
        <div className="w-10 h-14 bg-[#2A4D6E] border border-[#EBEBEB]/60" />
        <span className="absolute bottom-1 left-1 px-1 py-0.5 bg-[#181818] border border-[#353535] text-[8px] font-mono text-[#CCCCCC]">
          ALPHA
        </span>
      </div>
      <div className="w-[82px] bg-[#232323] border border-[#303030] p-1 flex flex-col gap-1">
        <span className="text-[8px] font-mono text-[#8A8A8A] uppercase px-0.5 border-b border-[#303030] pb-0.5">
          Layers
        </span>
        {[
          { label: 'Title', active: false, bg: 'bg-[#6A3D61]' },
          { label: 'Cutout', active: true, bg: 'bg-[#2A4D6E]' },
          { label: 'Base', active: false, bg: 'bg-[#424242]' },
        ].map((layer) => (
          <div
            key={layer.label}
            className={`flex items-center gap-1 px-1 py-0.5 rounded-[2px] text-[9px] ${
              layer.active
                ? 'bg-[#1473E6]/25 border border-[#1473E6] text-[#FFFFFF]'
                : 'bg-[#1C1C1C] border border-transparent text-[#A8A8A8]'
            }`}
          >
            <span className={`w-2 h-2 rounded-[1px] shrink-0 ${layer.bg}`} />
            <span className="truncate">{layer.label}</span>
          </div>
        ))}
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
  const { isMobile, isAndroid, isInstalled, isNativeApp } = usePWAInstall();
  const [installedApps, setInstalledApps] = useState<Record<string, boolean>>(loadInstalledApps);
  const [downloadingAppId, setDownloadingAppId] = useState<string | null>(null);
  const [appProgress, setAppProgress] = useState<number>(0);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<
    'idle' | 'checking' | 'latest' | 'available' | 'offline'
  >('idle');

  useEffect(() => {
    const onStatus = (e: Event) => {
      const detail = (e as CustomEvent<{ status?: string }>).detail;
      if (!detail?.status) return;
      if (
        detail.status === 'latest' ||
        detail.status === 'available' ||
        detail.status === 'offline'
      ) {
        setUpdateCheckStatus(detail.status);
        if (detail.status !== 'available') {
          window.setTimeout(() => setUpdateCheckStatus('idle'), 3000);
        }
      }
    };
    window.addEventListener('kroma-update-status', onStatus);
    return () => window.removeEventListener('kroma-update-status', onStatus);
  }, []);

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

  const renderDesktopDownload = (fullWidth = false) => {
    if (runningDesktopApp) {
      return (
        <div
          className={`flex items-center gap-1.5 rounded-[3px] bg-[#2C2C2C] border border-[#3E3E3E] text-[#D4D4D4] text-[11px] font-medium px-2.5 py-1.5 ${
            fullWidth ? 'w-full justify-center' : ''
          }`}
        >
          <Check className="w-3.5 h-3.5 text-[#378EF0]" />
          <span>Desktop App</span>
        </div>
      );
    }

    if (isNativeApp) {
      return (
        <div
          className={`flex items-center gap-1.5 rounded-[3px] bg-[#2C2C2C] border border-[#3E3E3E] text-[#D4D4D4] text-[11px] font-medium px-2.5 py-1.5 ${
            fullWidth ? 'w-full justify-center' : ''
          }`}
        >
          <Check className="w-3.5 h-3.5 text-[#378EF0]" />
          <span>Android App</span>
        </div>
      );
    }

    if (isMobile) {
      if (isAndroid) {
        return (
          <div className={fullWidth ? 'space-y-1.5 w-full' : 'flex items-center gap-1.5'}>
            <a
              href={DIRECT_ANDROID_APK_URL}
              download="Kroma-Studio.apk"
              target="_blank"
              rel="noopener noreferrer"
              className={`flex items-center justify-center gap-1.5 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[11.5px] font-medium px-3 py-1.5 transition-colors whitespace-nowrap ${
                fullWidth ? 'w-full' : ''
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{fullWidth ? 'Download Android App (.apk)' : 'Get APK'}</span>
            </a>
          </div>
        );
      }
      if (isInstalled) {
        return (
          <div
            className={`flex items-center gap-1.5 rounded-[3px] bg-[#2C2C2C] border border-[#3E3E3E] text-[#D4D4D4] text-[11px] font-medium px-2.5 py-1.5 ${
              fullWidth ? 'w-full justify-center' : ''
            }`}
          >
            <Check className="w-3.5 h-3.5 text-[#378EF0]" />
            <span>Installed</span>
          </div>
        );
      }
      return <PWAInstallButton variant={fullWidth ? 'primary' : 'compact'} />;
    }

    return (
      <div className={fullWidth ? 'space-y-1.5 w-full' : 'flex items-center gap-1.5'}>
        {!isInstalled && <PWAInstallButton variant={fullWidth ? 'primary' : 'compact'} />}
        <a
          href={DIRECT_SETUP_ZIP_URL}
          download="Kroma-Studio-Setup.zip"
          target="_blank"
          rel="noopener noreferrer"
          className={`flex items-center justify-center gap-1.5 rounded-[3px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#454545] text-[#EBEBEB] text-[11.5px] font-medium px-3 py-1.5 transition-colors whitespace-nowrap ${
            fullWidth ? 'w-full' : ''
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Desktop</span>
        </a>
      </div>
    );
  };

  const renderWorkspaceCard = (app: LauncherAppDef) => {
    const isAppInstalled = isInstalledForApp(app.id);
    const isDownloadingThis = downloadingAppId === app.id;

    return (
      <div
        key={app.id}
        className="bg-[#1D1D1D] border border-[#353535] hover:border-[#525252] rounded-[3px] p-3.5 flex flex-col justify-between gap-3.5 transition-colors"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-[2px] bg-[#2C2C2C] border border-[#3E3E3E] flex items-center justify-center shrink-0">
                {app.icon}
              </div>
              <div className="min-w-0">
                <h3 className="text-[13px] font-semibold text-[#EBEBEB] truncate leading-tight">
                  {app.name}
                </h3>
                <span className="text-[10.5px] text-[#9A9A9A] block leading-tight mt-0.5">
                  {app.role}
                </span>
              </div>
            </div>

            {isAppInstalled ? (
              <span className="text-[10px] font-mono text-[#378EF0] shrink-0">READY</span>
            ) : (
              <span className="text-[10px] font-mono text-[#7E7E7E] shrink-0">{app.sizeLabel}</span>
            )}
          </div>

          <WorkspaceDiagram appId={app.id} />

          <p className="text-[11.5px] text-[#A8A8A8] leading-relaxed">{app.description}</p>

          <ul className="space-y-1 border-t border-[#2E2E2E] pt-2.5">
            {app.specs.map((item) => (
              <li key={item} className="text-[11px] text-[#C4C4C4] flex items-center gap-2">
                <span className="w-1 h-1 bg-[#7A7A7A] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-2.5 border-t border-[#2E2E2E]">
          {isDownloadingThis ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#CFCFCF]">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1473E6]" />
                  Preparing workspace...
                </span>
                <span className="font-mono tabular-nums">{appProgress}%</span>
              </div>
              <div className="w-full h-1 bg-[#353535] overflow-hidden">
                <div
                  className="h-full bg-[#1473E6] transition-all duration-150"
                  style={{ width: `${appProgress}%` }}
                />
              </div>
            </div>
          ) : isAppInstalled ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onLaunchApp(app.id);
                  if (!standalone) onClose();
                }}
                className="flex-1 py-1.5 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-medium transition-colors cursor-pointer"
              >
                Open
              </button>
              {!runningDesktopApp && (
                <button
                  type="button"
                  onClick={() => handleRemoveApp(app.id)}
                  className="p-1.5 rounded-[3px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#3E3E3E] text-[#A8A8A8] hover:text-[#EBEBEB] transition-colors cursor-pointer"
                  title={`Remove ${app.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleDownloadApp(app)}
                disabled={Boolean(downloadingAppId)}
                className="flex-1 py-1.5 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] disabled:opacity-50 text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onLaunchApp(app.id);
                  if (!standalone) onClose();
                }}
                className="p-1.5 rounded-[3px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#3E3E3E] text-[#C4C4C4] hover:text-white transition-colors cursor-pointer"
                title={`Open ${app.name} now`}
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
      <div className="w-screen h-[100dvh] bg-[#232323] text-[#EBEBEB] flex flex-col md:flex-row overflow-hidden select-none">
        {/* Compact Mobile Top Bar */}
        <header className="md:hidden h-12 px-3 bg-[#1C1C1C] border-b border-[#353535] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <img src={kromaIconUrl} alt="Kroma" className="w-6 h-6 rounded-[3px] shrink-0" />
            <span className="font-semibold tracking-tight text-[#EBEBEB] text-[14px] truncate">
              Kroma Studio
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!runningDesktopApp && !isInstalled && <PWAInstallButton variant="compact" />}
            <button
              type="button"
              onClick={() => onLaunchApp('photo')}
              className="py-1 px-2.5 rounded-[3px] bg-[#2C2C2C] border border-[#424242] text-[#EBEBEB] text-[11px] font-medium cursor-pointer"
            >
              Photo
            </button>
            <button
              type="button"
              onClick={() => onLaunchApp('video')}
              className="py-1 px-2.5 rounded-[3px] bg-[#2C2C2C] border border-[#424242] text-[#EBEBEB] text-[11px] font-medium cursor-pointer"
            >
              Video
            </button>
          </div>
        </header>

        {/* Adobe Premiere Pro Style Left Sidebar (Desktop) */}
        <aside className="hidden md:flex w-[224px] bg-[#1C1C1C] border-r border-[#353535] flex-col justify-between shrink-0">
          <div>
            <div className="h-12 px-4 flex items-center gap-2.5 border-b border-[#2E2E2E]">
              <img
                src={kromaIconUrl}
                alt="Kroma"
                className="w-6 h-6 rounded-[3px] shrink-0"
              />
              <span className="font-semibold tracking-tight text-[#EBEBEB] text-[14px]">
                Kroma Studio
              </span>
            </div>

            <div className="p-2.5 space-y-2">
              <button
                type="button"
                onClick={() => onLaunchApp('video')}
                className="w-full py-1.5 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-medium text-center transition-colors cursor-pointer"
              >
                New Project
              </button>
              <button
                type="button"
                onClick={() => onLaunchApp('photo')}
                className="w-full py-1.5 px-3 rounded-[3px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#424242] text-[#EBEBEB] text-[12px] font-medium text-center transition-colors cursor-pointer"
              >
                Open Photo Lab
              </button>
            </div>

            <nav className="mt-2 px-2 space-y-0.5 text-[12px]">
              <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[3px] bg-[#2B2B2B] text-white font-medium border-l-2 border-[#1473E6]">
                <Home className="w-3.5 h-3.5 text-[#EBEBEB]" />
                <span>Home</span>
              </div>
              {STUDIO_APPS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onLaunchApp(app.id)}
                  className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[3px] text-[#B0B0B0] hover:text-white hover:bg-[#2A2A2A] transition-colors cursor-pointer text-left"
                >
                  {app.icon}
                  <span className="truncate">{app.name}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="p-3 border-t border-[#2E2E2E] space-y-2">
            {renderDesktopDownload(true)}
            <div className="text-[10px] font-mono text-[#7E7E7E] flex items-center justify-between px-0.5">
              <button
                type="button"
                onClick={() => {
                  setUpdateCheckStatus('checking');
                  window.dispatchEvent(new CustomEvent('kroma-check-update'));
                }}
                title="Click to check for updates"
                className="hover:text-[#EBEBEB] transition-colors cursor-pointer"
              >
                {updateCheckStatus === 'checking'
                  ? 'Checking...'
                  : updateCheckStatus === 'latest'
                  ? `v${APP_VERSION} · Up to date`
                  : updateCheckStatus === 'offline'
                  ? `v${APP_VERSION} · Offline`
                  : updateCheckStatus === 'available'
                  ? 'Update found'
                  : `v${APP_VERSION} · Check`}
              </button>
              <span>{installedCount} / {STUDIO_APPS.length} READY</span>
            </div>
          </div>
        </aside>

        {/* Main Flat Workspace Area */}
        <main className="flex-1 bg-[#232323] overflow-y-auto flex flex-col">
          <div className="hidden md:flex h-12 px-7 border-b border-[#353535] bg-[#202020] items-center justify-between shrink-0">
            <h1 className="text-[14px] font-semibold text-[#EBEBEB]">Workspaces</h1>
            <span className="text-[11px] font-mono text-[#8A8A8A]">
              KROMA SUITE · {installedCount}/{STUDIO_APPS.length} READY
            </span>
          </div>

          <div className="flex-1 p-4 md:p-7 max-w-5xl w-full space-y-4 md:space-y-6 pb-8">
            <div className="space-y-1">
              <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[#EBEBEB]">
                Start a project
              </h2>
              <p className="text-[12px] md:text-[12.5px] text-[#9E9E9E]">
                Open a dedicated workspace for video editing, keyframe effects, or layered photo retouching.
              </p>
            </div>

            {!runningDesktopApp && !isNativeApp && (isAndroid || !isInstalled) && (
              <div className="md:hidden bg-[#1C1C1C] border border-[#353535] rounded-[3px] p-3 flex flex-col gap-2">
                <div className="text-[12px] text-[#D4D4D4]">
                  {isAndroid ? (
                    <>
                      Download the real <strong className="text-white">Kroma Studio (.apk)</strong>{' '}
                      app for your Android phone.
                    </>
                  ) : (
                    <>
                      Install <strong className="text-white">Kroma Studio</strong> on your phone for
                      full-screen offline access.
                    </>
                  )}
                </div>
                {renderDesktopDownload(true)}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {STUDIO_APPS.map((app) => renderWorkspaceCard(app))}
            </div>

            <div className="md:hidden pt-2 text-[10.5px] font-mono text-[#7E7E7E] flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setUpdateCheckStatus('checking');
                  window.dispatchEvent(new CustomEvent('kroma-check-update'));
                }}
                className="hover:text-[#EBEBEB] transition-colors cursor-pointer"
              >
                {updateCheckStatus === 'checking'
                  ? 'Checking...'
                  : updateCheckStatus === 'latest'
                  ? `v${APP_VERSION} · Up to date`
                  : updateCheckStatus === 'offline'
                  ? `v${APP_VERSION} · Offline`
                  : updateCheckStatus === 'available'
                  ? 'Update found'
                  : `v${APP_VERSION} · Check`}
              </button>
              <span>{installedCount} / {STUDIO_APPS.length} READY</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div
      onMouseDown={onClose}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 select-none"
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-[#232323] border border-[#3E3E3E] rounded-[3px] shadow-2xl overflow-hidden text-[#EBEBEB] flex flex-col max-h-[90vh]"
      >
        <div className="h-10 bg-[#1C1C1C] border-b border-[#353535] px-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-[#CCCCCC]" />
            <span className="text-[12.5px] font-semibold text-[#EBEBEB]">Kroma Workspaces</span>
            <span className="text-[10.5px] font-mono text-[#7E7E7E] hidden sm:inline ml-1">
              {installedCount}/{STUDIO_APPS.length} ready
            </span>
          </div>

          <div className="flex items-center gap-2">
            {renderDesktopDownload(false)}
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-[2px] text-[#A8A8A8] hover:text-white hover:bg-[#323232] transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-3">
          {STUDIO_APPS.map((app) => renderWorkspaceCard(app))}
        </div>
      </div>
    </div>
  );
};
