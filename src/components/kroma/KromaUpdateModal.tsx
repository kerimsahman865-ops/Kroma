import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, AlertCircle } from 'lucide-react';
import {
  APP_VERSION,
  DEFAULT_WINDOWS_DOWNLOAD_URL,
  REMOTE_VERSION_URL,
  RemoteVersionInfo,
  compareSemver,
} from '../../version';

export const KromaUpdateModal: React.FC = () => {
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'downloading' | 'installing' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isElectron =
    typeof navigator !== 'undefined' &&
    (/Electron/i.test(navigator.userAgent) ||
      (window.location.hostname === '127.0.0.1' && window.location.port === '47123'));

  const isCapacitorNative =
    typeof window !== 'undefined' &&
    Boolean(
      (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const host = window.location.hostname;
    const isPreviewHost =
      host.includes('ais-dev-') ||
      host.includes('ais-pre-') ||
      host === 'localhost';

    const RAW_VERSION_URL =
      'https://raw.githubusercontent.com/kerimsahman865-ops/Kroma/main/public/version.json';

    let cancelled = false;

    const fetchVersionFrom = async (baseUrl: string): Promise<RemoteVersionInfo | null> => {
      try {
        const res = await fetch(`${baseUrl}?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return null;
        const data = (await res.json()) as RemoteVersionInfo;
        if (!data || typeof data.version !== 'string') return null;
        return data;
      } catch {
        return null;
      }
    };

    const fetchViaElectron = async (): Promise<{
      remote: RemoteVersionInfo | null;
      isWindowsStore: boolean;
    }> => {
      if (!isElectron) return { remote: null, isWindowsStore: false };
      try {
        const res = await fetch(`/__kroma/check-update?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok) return { remote: null, isWindowsStore: false };
        const payload = (await res.json()) as {
          ok?: boolean;
          isWindowsStore?: boolean;
          remote?: RemoteVersionInfo | null;
        };
        if (payload?.isWindowsStore) {
          return { remote: null, isWindowsStore: true };
        }
        if (!payload?.ok || !payload.remote || typeof payload.remote.version !== 'string') {
          return { remote: null, isWindowsStore: false };
        }
        return { remote: payload.remote, isWindowsStore: false };
      } catch {
        return { remote: null, isWindowsStore: false };
      }
    };

    const checkForUpdate = async (manual = false) => {
      if (!manual && isPreviewHost && !isElectron) return;

      const electronCheck = await fetchViaElectron();
      if (electronCheck.isWindowsStore) {
        if (manual) {
          window.dispatchEvent(
            new CustomEvent('kroma-update-status', {
              detail: { status: 'latest', version: APP_VERSION },
            })
          );
        }
        return;
      }

      const [pagesInfo, rawInfo] = await Promise.all([
        fetchVersionFrom(REMOTE_VERSION_URL),
        fetchVersionFrom(RAW_VERSION_URL),
      ]);
      const candidates = [electronCheck.remote, pagesInfo, rawInfo].filter(
        (info): info is RemoteVersionInfo => info !== null
      );

      if (candidates.length === 0) {
        if (manual) {
          window.dispatchEvent(
            new CustomEvent('kroma-update-status', {
              detail: { status: 'offline' },
            })
          );
        }
        return;
      }

      const latest = candidates.reduce((best, curr) =>
        compareSemver(curr.version, best.version) > 0 ? curr : best
      );

      if (compareSemver(latest.version, APP_VERSION) > 0) {
        if (!cancelled) setUpdateInfo(latest);
        if (manual) {
          window.dispatchEvent(
            new CustomEvent('kroma-update-status', {
              detail: { status: 'available', version: latest.version },
            })
          );
        }
      } else if (manual) {
        window.dispatchEvent(
          new CustomEvent('kroma-update-status', {
            detail: { status: 'latest', version: APP_VERSION },
          })
        );
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate(false);
      }
    };

    const onManualCheck = () => {
      checkForUpdate(true);
    };

    checkForUpdate(false);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    window.addEventListener('kroma-check-update', onManualCheck);
    const interval = window.setInterval(() => checkForUpdate(false), 1000 * 60);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.removeEventListener('kroma-check-update', onManualCheck);
      window.clearInterval(interval);
    };
  }, [isElectron]);

  if (!updateInfo) return null;

  const startElectronSelfUpdate = async () => {
    setIsUpdating(true);
    setErrorMsg(null);
    setPhase('downloading');
    setProgressPct(0);

    try {
      const startRes = await fetch('/__kroma/install-update', {
        method: 'POST',
        cache: 'no-store',
      });
      if (!startRes.ok) {
        throw new Error('Could not start update');
      }

      const poll = async () => {
        try {
          const res = await fetch(`/__kroma/update-progress?t=${Date.now()}`, {
            cache: 'no-store',
          });
          if (!res.ok) return;
          const data = (await res.json()) as {
            phase?: 'idle' | 'downloading' | 'installing' | 'error';
            percent?: number;
            error?: string | null;
          };
          if (typeof data.percent === 'number') {
            setProgressPct(data.percent);
          }
          if (data.phase === 'installing') {
            setPhase('installing');
            return;
          }
          if (data.phase === 'error') {
            setPhase('error');
            setErrorMsg(data.error || 'Automatic update failed.');
            setIsUpdating(false);
            return;
          }
        } catch {
          // App may be closing to finish install
          return;
        }
        window.setTimeout(poll, 300);
      };

      window.setTimeout(poll, 250);
    } catch {
      setPhase('error');
      setErrorMsg('Automatic update could not start.');
      setIsUpdating(false);
    }
  };

  const handleUpdateNow = async () => {
    if (isElectron) {
      await startElectronSelfUpdate();
      return;
    }

    if (isCapacitorNative) {
      window.location.href =
        'https://github.com/kerimsahman865-ops/Kroma/releases/latest/download/Kroma-Studio.apk';
      return;
    }

    setIsUpdating(true);
    setPhase('downloading');
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cache clear failures
    }
    const url = new URL(window.location.href);
    url.searchParams.set('v', updateInfo.version);
    window.location.replace(url.toString());
  };

  const handleFallbackDownload = async () => {
    const targetUrl = updateInfo.downloadUrl || DEFAULT_WINDOWS_DOWNLOAD_URL;
    try {
      const res = await fetch(
        `/__kroma/open-download?url=${encodeURIComponent(targetUrl)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        window.location.href = targetUrl;
      }
    } catch {
      window.location.href = targetUrl;
    }
  };

  return (
    <div className="fixed inset-0 z-[999] bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-4 select-none">
      <div className="w-full max-w-[420px] bg-[#232323] border border-[#454545] shadow-2xl rounded-[3px] overflow-hidden">
        <div className="h-[34px] px-3.5 bg-[#1C1C1C] border-b border-[#353535] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[#1473E6]" />
          <span className="text-[12px] font-semibold text-[#EBEBEB]">
            Update Required
          </span>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <h3 className="text-[15px] font-semibold text-white">
              {updateInfo.title || `Kroma Studio ${updateInfo.version} is available`}
            </h3>
            <div className="flex items-center gap-2 font-mono text-[10.5px] text-[#9E9E9E]">
              <span>v{APP_VERSION}</span>
              <span>→</span>
              <span className="text-[#378EF0] font-semibold">v{updateInfo.version}</span>
            </div>
          </div>

          <p className="text-[12px] text-[#C6C6C6] leading-relaxed bg-[#181818] border border-[#323232] rounded-[2px] p-3">
            {updateInfo.notes ||
              'A major new update is required to continue using Kroma Studio with the latest features and fixes.'}
          </p>

          {(phase === 'downloading' || phase === 'installing') && isElectron && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono text-[#B9B9B9]">
                <span>
                  {phase === 'installing'
                    ? 'Installing & restarting...'
                    : 'Downloading update...'}
                </span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-2 w-full bg-[#151515] border border-[#353535] rounded-[2px] overflow-hidden">
                <div
                  className="h-full bg-[#1473E6] transition-all duration-200"
                  style={{ width: `${phase === 'installing' ? 100 : Math.max(4, progressPct)}%` }}
                />
              </div>
            </div>
          )}

          {phase === 'error' && errorMsg && (
            <p className="text-[11px] text-[#F2A0A0] bg-[#2D1A1A] border border-[#5A2B2B] rounded-[2px] px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="button"
            onClick={handleUpdateNow}
            disabled={isUpdating}
            className="w-full py-2.5 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
          >
            <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
            <span>
              {phase === 'installing'
                ? 'Restarting...'
                : phase === 'downloading'
                ? isElectron
                  ? `Updating... ${progressPct}%`
                  : 'Updating...'
                : 'Update Now'}
            </span>
          </button>

          {phase === 'error' && isElectron && (
            <button
              type="button"
              onClick={handleFallbackDownload}
              className="w-full py-2 rounded-[2px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#454545] text-[#D8D8D8] text-[11.5px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Setup Manually</span>
            </button>
          )}

          {!updateInfo.mandatory && !isUpdating && (
            <button
              type="button"
              onClick={() => setUpdateInfo(null)}
              className="w-full py-1.5 text-[11px] text-[#8E8E8E] hover:text-white transition-colors cursor-pointer"
            >
              Later
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
