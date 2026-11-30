import React, { useEffect, useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { useEscapeKey } from '../utils/useEscapeKey';
import BlurText from './reactbits/BlurText';
import GlareHover from './reactbits/GlareHover';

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
  useEscapeKey(showGuideModal, () => setShowGuideModal(false));
  const [mobileVisible, setMobileVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    // On mobile landing page (including while lazy-loaded Suspense fallback runs),
    // wait until the user scrolls past the hero CTA fold so it never covers hero buttons.
    const onLanding = window.location.pathname === '/' || window.location.pathname === '';
    return !onLanding || window.scrollY >= 260;
  });

  const ios = isIosDevice();

  useEffect(() => {
    const updateVisibility = () => {
      const hasLandingHero = Boolean(document.getElementById('top'));
      const isRootPath = window.location.pathname === '/' || window.location.pathname === '';
      const isRootBooting =
        isRootPath &&
        !hasLandingHero &&
        !document.querySelector('form') &&
        Boolean(document.querySelector('[aria-label="Loading content"], .animate-pulse'));
      const shouldDeferForHero = (hasLandingHero || isRootBooting) && window.scrollY < 260;
      setMobileVisible(!shouldDeferForHero);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    const observer = new MutationObserver(updateVisibility);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('scroll', updateVisibility);
      observer.disconnect();
    };
  }, []);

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
      {/* Floating Install App Bar (cleared above mobile bottom Dock / Tab bar) */}
      <div
        className={`fixed bottom-24 right-3 left-3 sm:left-auto sm:right-5 sm:bottom-6 z-30 flex items-center justify-between sm:justify-start gap-2 bg-[#FAF8F3]/95 backdrop-blur-md border border-[#E6E1D6] shadow-lg shadow-stone-900/10 rounded-2xl pl-2.5 pr-1.5 py-1.5 transition-all duration-300 ${
          mobileVisible
            ? 'opacity-100 translate-y-0'
            : 'max-sm:opacity-0 max-sm:invisible max-sm:pointer-events-none max-sm:translate-y-3'
        }`}
      >
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-2.5 min-h-[44px] pr-2 text-xs font-extrabold text-[#141820] hover:text-[#1D4ED8] transition cursor-pointer"
        >
          <span className="h-8 w-8 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-xs shrink-0">
            <Download className="h-4 w-4" />
          </span>
          <span className="text-left leading-tight">
            <span className="block text-xs font-extrabold text-[#141820]">Install BusPortal App</span>
            <span className="block text-[11px] font-medium text-slate-600 sm:hidden">
              Full-screen live transit tracker
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          title="Hide install button"
          aria-label="Hide install prompt"
          className="h-9 w-9 rounded-xl text-slate-400 hover:text-[#141820] hover:bg-[#F2EDE2] flex items-center justify-center transition shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Add-to-Home-Screen Guide Modal (for iOS Safari / browsers without native prompt) */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install BusPortal App"
          className="fixed inset-0 z-[1000] bg-[#141820]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FAF8F3] w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-2xl shadow-stone-900/20 border border-[#E6E1D6]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-2xl bg-[#1D4ED8] text-white flex items-center justify-center shadow-sm shrink-0">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-[#141820]">
                    <BlurText text="Install BusPortal App" trigger="load" delay={25} stepDuration={0.22} />
                  </h3>
                  <p className="text-xs text-[#475569]">
                    Add to your home screen for full-screen live tracking
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowGuideModal(false)}
                className="min-h-[44px] min-w-[44px] p-1.5 rounded-xl text-[#475569] hover:text-[#141820] hover:bg-[#F2EDE2] flex items-center justify-center transition cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {ios ? (
              <ol className="space-y-2.5 text-xs text-[#334155] bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-3.5">
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-[#DBEAFE] text-[#1D4ED8] font-extrabold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Tap the <Share className="inline h-3.5 w-3.5 text-[#1D4ED8] mx-0.5" />{' '}
                    <strong>Share</strong> button in Safari.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-[#DBEAFE] text-[#1D4ED8] font-extrabold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Scroll down and tap{' '}
                    <PlusSquare className="inline h-3.5 w-3.5 text-[#1D4ED8] mx-0.5" />{' '}
                    <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="h-6 w-6 rounded-full bg-[#DBEAFE] text-[#1D4ED8] font-extrabold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Tap <strong>Add</strong> in the top-right corner.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-2.5 text-xs text-[#334155] bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-3.5">
                <p>
                  <strong className="text-[#141820]">Android Chrome:</strong> Tap the{' '}
                  <strong>⋮ Menu</strong> (top-right) → <strong>Install app</strong> or{' '}
                  <strong>Add to Home screen</strong>.
                </p>
                <p>
                  <strong className="text-[#141820]">iPhone Safari:</strong> Tap{' '}
                  <strong>Share (↑)</strong> → <strong>Add to Home Screen</strong>.
                </p>
                <p>
                  <strong className="text-[#141820]">Desktop Chrome / Edge:</strong> Click the{' '}
                  <strong>Install icon</strong> on the right side of the address bar.
                </p>
                <p className="text-[11px] text-[#475569] pt-1 border-t border-[#F2EDE2]">
                  Note: 1-tap automatic install activates automatically on your deployed HTTPS
                  Vercel URL.
                </p>
              </div>
            )}

            <GlareHover
              width="100%"
              borderRadius="0.75rem"
              borderColor="transparent"
              background="transparent"
              glareColor="#FBBF24"
              glareOpacity={0.22}
            >
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#141820] hover:bg-[#1E293B] text-[#FAF8F3] text-xs font-bold transition cursor-pointer"
              >
                Got it
              </button>
            </GlareHover>
          </div>
        </div>
      )}
    </>
  );
};
