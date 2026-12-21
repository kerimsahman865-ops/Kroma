import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

declare global {
  interface Window {
    __kromaDeferredPrompt?: Event | null;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    window.__kromaDeferredPrompt = e;
    window.dispatchEvent(new CustomEvent('kroma-install-ready'));
  });

  window.addEventListener('appinstalled', () => {
    window.__kromaDeferredPrompt = null;
  });

  if ('serviceWorker' in navigator) {
    try {
      const isCapacitorNative = Boolean(
        (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
      );
      const isElectron =
        /Electron/i.test(navigator.userAgent) ||
        (window.location.hostname === '127.0.0.1' && window.location.port === '47123');

      if (isElectron || isCapacitorNative) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => {
            regs.forEach((r) => {
              r.unregister().catch(() => {});
            });
          })
          .catch(() => {});
        if ('caches' in window) {
          caches
            .keys()
            .then((keys) => {
              keys.forEach((k) => {
                if (k.includes('workbox')) {
                  caches.delete(k).catch(() => {});
                }
              });
            })
            .catch(() => {});
        }
      } else {
        const hadController = Boolean(navigator.serviceWorker.controller);
        let refreshed = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!hadController || refreshed) return;
          refreshed = true;
          window.location.reload();
        });
        registerSW({
          immediate: true,
          onRegisterError() {
            // Silently ignore in sandboxed iframes
          },
        });
      }
    } catch {
      // Ignore
    }
  }
}

createRoot(document.getElementById('root')!).render(<App />);
