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

  const isElectron =
    typeof navigator !== 'undefined' &&
    (/Electron/i.test(navigator.userAgent) ||
      (window.location.hostname === '127.0.0.1' && window.location.port === '47123'));

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Never block local dev / AI Studio preview iframes
    const host = window.location.hostname;
    const isPreviewHost =
      host.includes('ais-dev-') ||
      host.includes('ais-pre-') ||
      host === 'localhost';
    if (isPreviewHost && !isElectron) return;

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

    const checkForUpdate = async () => {
      const [pagesInfo, rawInfo] = await Promise.all([
        fetchVersionFrom(REMOTE_VERSION_URL),
        fetchVersionFrom(RAW_VERSION_URL),
      ]);
      const candidates = [pagesInfo, rawInfo].filter(
        (info): info is RemoteVersionInfo => info !== null
      );
      if (candidates.length === 0) return;

      const latest = candidates.reduce((best, curr) =>
        compareSemver(curr.version, best.version) > 0 ? curr : best
      );

      if (!cancelled && compareSemver(latest.version, APP_VERSION) > 0) {
        setUpdateInfo(latest);
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    };

    checkForUpdate();
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    // Re-check every minute while open
    const interval = window.setInterval(checkForUpdate, 1000 * 60);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.clearInterval(interval);
    };
  }, [isElectron]);

  if (!updateInfo) return null;

  const handleUpdateNow = async () => {
    setIsUpdating(true);
    if (isElectron) {
      const targetUrl = updateInfo.downloadUrl || DEFAULT_WINDOWS_DOWNLOAD_URL;
      window.location.href = targetUrl;
      setTimeout(() => setIsUpdating(false), 1800);
      return;
    }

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

          <button
            type="button"
            onClick={handleUpdateNow}
            disabled={isUpdating}
            className="w-full py-2.5 rounded-[2px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-70"
          >
            {isElectron ? (
              <>
                <Download className="w-4 h-4" />
                <span>{isUpdating ? 'Opening Download...' : 'Download Latest Setup'}</span>
              </>
            ) : (
              <>
                <RefreshCw className={`w-4 h-4 ${isUpdating ? 'animate-spin' : ''}`} />
                <span>{isUpdating ? 'Updating...' : 'Update Now'}</span>
              </>
            )}
          </button>

          {!updateInfo.mandatory && (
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
