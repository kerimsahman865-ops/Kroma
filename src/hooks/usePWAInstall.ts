import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined' && window.__kromaDeferredPrompt) {
      return window.__kromaDeferredPrompt as BeforeInstallPromptEvent;
    }
    return null;
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isElectron, setIsElectron] = useState(false);
  const [isNativeApp, setIsNativeApp] = useState(false);
  const [inIframe, setInIframe] = useState(false);

  useEffect(() => {
    const nativeCap = Boolean(
      (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    );
    setIsNativeApp(nativeCap);

    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const checkStandalone = () =>
      nativeCap ||
      standaloneMedia.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(checkStandalone());

    try {
      setInIframe(window.self !== window.top);
    } catch {
      setInIframe(true);
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const androidDevice = /android/.test(userAgent);
    const electronApp = /electron/.test(userAgent);
    const mobileDevice =
      iosDevice ||
      androidDevice ||
      /mobile/.test(userAgent) ||
      (window.navigator.maxTouchPoints > 1 && window.matchMedia('(pointer: coarse)').matches);

    setIsIOS(iosDevice);
    setIsAndroid(androidDevice);
    setIsElectron(electronApp);
    setIsMobile(mobileDevice);

    if (window.__kromaDeferredPrompt) {
      setDeferredPrompt(window.__kromaDeferredPrompt as BeforeInstallPromptEvent);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      window.__kromaDeferredPrompt = e;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleReady = () => {
      if (window.__kromaDeferredPrompt) {
        setDeferredPrompt(window.__kromaDeferredPrompt as BeforeInstallPromptEvent);
      }
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      window.__kromaDeferredPrompt = null;
    };

    const handleDisplayModeChange = () => {
      setIsInstalled(checkStandalone());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('kroma-install-ready', handleReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    if (typeof standaloneMedia.addEventListener === 'function') {
      standaloneMedia.addEventListener('change', handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('kroma-install-ready', handleReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (typeof standaloneMedia.removeEventListener === 'function') {
        standaloneMedia.removeEventListener('change', handleDisplayModeChange);
      }
    };
  }, []);

  const install = async () => {
    const activePrompt =
      deferredPrompt || (window.__kromaDeferredPrompt as BeforeInstallPromptEvent | null);
    if (!activePrompt) return false;
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      window.__kromaDeferredPrompt = null;
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    isMobile,
    isElectron,
    isNativeApp,
    inIframe,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
