import React, { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'schoolbus_install_dismissed_v1';

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

function isIosDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  return /iphone|ipad|ipod/i.test(ua);
}

export const InstallAppPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isRunningStandalone());
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showGuideModal, setShowGuideModal] = useState(false);

  const ios = isIosDevice();

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowGuideModal(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (installed || dismissed) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowGuideModal(true);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Floating Install App Pill */}
      <div className="fixed bottom-20 sm:bottom-5 right-4 z-[900] flex items-center gap-1 bg-white border border-blue-200 shadow-lg rounded-full pl-3.5 pr-1.5 py-1.5">
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2 text-xs font-extrabold text-blue-700 hover:text-blue-800 transition"
        >
          <span className="h-7 w-7 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Download className="h-3.5 w-3.5" />
          </span>
          <span>Install App</span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          title="Hide install button"
          className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Add-to-Home-Screen Guide Modal (for iOS Safari / browsers without native prompt) */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-[1000] bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Install BusPortal App</h3>
                  <p className="text-xs text-slate-500">
                    Add to your home screen for full-screen live tracking
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {ios ? (
              <ol className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-blue-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Tap the <Share className="inline h-3.5 w-3.5 text-blue-600 mx-0.5" />{' '}
                    <strong>Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-blue-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Scroll down and tap{' '}
                    <PlusSquare className="inline h-3.5 w-3.5 text-blue-600 mx-0.5" />{' '}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-blue-100 text-blue-700 font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> in the top-right corner.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <p>
                  <strong>Android Chrome:</strong> Tap the <strong>⋮ Menu</strong> (top-right) →{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </p>
                <p>
                  <strong>iPhone Safari:</strong> Tap <strong>Share (↑)</strong> →{' '}
                  <strong>Add to Home Screen</strong>.
                </p>
                <p>
                  <strong>Desktop Chrome / Edge:</strong> Click the{' '}
                  <strong>Install icon</strong> on the right side of the address bar.
                </p>
                <p className="text-[11px] text-slate-500 pt-1">
                  Note: 1-tap automatic install activates automatically on your deployed HTTPS
                  Vercel URL.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
