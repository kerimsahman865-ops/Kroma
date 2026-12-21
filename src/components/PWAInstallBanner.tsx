import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const DIRECT_ANDROID_APK_URL =
  'https://github.com/kerimsahman865-ops/Kroma/releases/latest/download/Kroma-Studio.apk';

export function getStandaloneUrl(): string {
  if (typeof window === 'undefined') return './';
  return `${window.location.origin}${window.location.pathname}`;
}

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'primary' }> = ({
  variant = 'primary',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isMobile,
    isElectron,
    isNativeApp,
    inIframe,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || isElectron || isNativeApp) {
    return null;
  }

  const standaloneUrl = getStandaloneUrl();

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const label =
    variant === 'compact'
      ? 'Install'
      : isMobile
      ? 'Install on Phone'
      : 'Install App';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          variant === 'compact'
            ? 'flex items-center gap-1 px-2 py-1 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'flex items-center justify-center gap-1.5 w-full py-1.5 px-3 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[11.5px] font-medium transition-colors cursor-pointer'
        }
        title={isMobile ? 'Add Kroma Studio to your Home Screen' : 'Install Kroma Studio as an app'}
      >
        {isMobile ? <Smartphone className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          onMouseDown={() => setShowGuide(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#1C1C1C] border border-[#3E3E3E] rounded-[4px] shadow-2xl overflow-hidden text-[#EBEBEB]"
          >
            <div className="h-10 bg-[#141414] border-b border-[#353535] px-4 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">
                {isIOS
                  ? 'Install on iPhone / iPad'
                  : isAndroid
                  ? 'Install on Android'
                  : 'Install Kroma Studio'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-[#9E9E9E] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 text-[12px] leading-relaxed">
              {isIOS ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 bg-[#141414] border border-[#303030] rounded-[3px] p-3">
                    <Share className="w-4 h-4 text-[#378EF0] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-white">1. Tap Share</div>
                      <p className="text-[11.5px] text-[#A8A8A8]">
                        In Safari, tap the <strong className="text-white">Share</strong> icon at the
                        bottom (or top on iPad).
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 bg-[#141414] border border-[#303030] rounded-[3px] p-3">
                    <PlusSquare className="w-4 h-4 text-[#378EF0] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-white">2. Add to Home Screen</div>
                      <p className="text-[11.5px] text-[#A8A8A8]">
                        Scroll down and tap{' '}
                        <strong className="text-white">Add to Home Screen</strong>, then tap{' '}
                        <strong className="text-white">Add</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              ) : isAndroid ? (
                <div className="space-y-3">
                  <a
                    href={DIRECT_ANDROID_APK_URL}
                    download="Kroma-Studio.apk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-semibold"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Android App (.apk)</span>
                  </a>
                  <p className="text-[11px] text-[#9E9E9E] text-center">
                    Or install quickly from the browser:
                  </p>
                  <div className="flex items-start gap-2.5 bg-[#141414] border border-[#303030] rounded-[3px] p-3">
                    <MoreVertical className="w-4 h-4 text-[#378EF0] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-white">1. Open browser menu</div>
                      <p className="text-[11.5px] text-[#A8A8A8]">
                        In Chrome or Edge, tap <strong className="text-white">⋮</strong> in the
                        top-right corner.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 bg-[#141414] border border-[#303030] rounded-[3px] p-3">
                    <Download className="w-4 h-4 text-[#378EF0] shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-white">2. Tap Install app</div>
                      <p className="text-[11.5px] text-[#A8A8A8]">
                        Choose <strong className="text-white">Install app</strong> or{' '}
                        <strong className="text-white">Add to Home screen</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#141414] border border-[#303030] rounded-[3px] p-3 space-y-2">
                  <div className="font-semibold text-white">Install as Standalone App</div>
                  <p className="text-[11.5px] text-[#A8A8A8]">
                    Click the Install icon in the Chrome or Edge address bar (or Menu &gt; Save and
                    share &gt; Install page as app).
                  </p>
                </div>
              )}

              {inIframe && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Browser to Install</span>
                </a>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-1.5 rounded-[3px] bg-[#2C2C2C] hover:bg-[#383838] border border-[#424242] text-white font-medium cursor-pointer"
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
