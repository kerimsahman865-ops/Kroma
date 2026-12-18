import React, { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function getStandaloneUrl(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.origin;
}

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'primary' }> = ({
  variant = 'primary',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 px-2 py-1">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Installed on Desktop</span>
      </div>
    );
  }

  const standaloneUrl = getStandaloneUrl();

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? 'flex items-center gap-1.5 px-2.5 py-1 rounded bg-white text-zinc-950 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0'
            : 'flex items-center justify-center gap-2 w-full py-2 px-3 rounded-md bg-white text-zinc-950 text-[12px] font-semibold transition-colors'
        }
      >
        <Download className="w-3.5 h-3.5" />
        <span>{variant === 'compact' ? 'Install App' : 'Install Desktop App'}</span>
      </button>

      {showGuide && (
        <div
          onMouseDown={() => setShowGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#141417] border border-white/[0.1] rounded-lg shadow-2xl overflow-hidden text-zinc-200"
          >
            <div className="h-10 bg-[#1B1B1F] border-b border-white/[0.06] px-4 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">
                Download & Desktop Installation
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 text-[12px] leading-relaxed">
              {isIOS ? (
                <p className="text-zinc-300">
                  1. Tap <strong className="text-white">Share</strong> in Safari.
                  <br />
                  2. Select <strong className="text-white">Add to Home Screen</strong>.
                </p>
              ) : (
                <>
                  <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-md p-3 space-y-2">
                    <div className="font-semibold text-white">
                      Install as Standalone Desktop App
                    </div>
                    <p className="text-[11.5px] text-zinc-400">
                      Open Kroma in its own tab, then click the Install icon in the Chrome or
                      Edge address bar (or Menu &gt; Save and share &gt; Install page as app).
                    </p>
                    <a
                      href={standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white hover:bg-zinc-200 text-zinc-950 font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open App to Install
                    </a>
                  </div>
                </>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-1.5 rounded bg-[#27272A] hover:bg-[#3F3F46] text-white font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded bg-amber-600 px-3 py-1.5 text-[11px] font-medium text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Offline mode — running locally from cache</span>
    </div>
  );
};
