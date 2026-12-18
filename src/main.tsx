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
      registerSW({
        immediate: true,
        onRegisterError() {
          // Silently ignore in sandboxed iframes
        },
      });
    } catch {
      // Ignore
    }
  }
}

createRoot(document.getElementById('root')!).render(<App />);
