import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bus,
  Compass,
  Layers,
  LogIn,
  PlayCircle,
  Radar,
  Repeat,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { HeroAndQuickLogin } from '../components/landing/HeroAndQuickLogin';
import { InteractivePortalDemo } from '../components/landing/InteractivePortalDemo';
import { LegalComplianceSection } from '../components/landing/LegalComplianceSection';
import { MemorableCommandDeck } from '../components/landing/MemorableCommandDeck';
import { LegalFooterLinks } from '../components/LegalModal';
import Dock, { type DockItemData } from '../components/reactbits/Dock';

interface LandingPageProps {
  onOpenLogin: () => void;
}

const scrollToSection = (hash: string) => {
  if (hash === '#top') {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const target = document.querySelector(hash);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else {
    window.location.hash = hash;
  }
};

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenLogin }) => {
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dockItems = useMemo<DockItemData[]>(
    () => [
      {
        icon: <Compass className="h-4 w-4 text-[#D97706]" />,
        label: 'Overview',
        onClick: () => scrollToSection('#top'),
      },
      {
        icon: <PlayCircle className="h-4 w-4 text-[#1D4ED8]" />,
        label: 'Simulator',
        onClick: () => scrollToSection('#demo'),
      },
      {
        icon: <Radar className="h-4 w-4 text-[#D97706]" />,
        label: 'Command',
        onClick: () => scrollToSection('#command-deck'),
      },
      {
        icon: <Repeat className="h-4 w-4 text-[#047857]" />,
        label: 'Lifecycle',
        onClick: () => scrollToSection('#lifecycle'),
      },
      {
        icon: <ShieldCheck className="h-4 w-4 text-[#D97706]" />,
        label: 'Safeguards',
        onClick: () => scrollToSection('#capabilities'),
      },
      {
        icon: <Layers className="h-4 w-4 text-[#1D4ED8]" />,
        label: 'Architecture',
        onClick: () => scrollToSection('#architecture'),
      },
      {
        icon: <Scale className="h-4 w-4 text-[#047857]" />,
        label: 'Legal',
        onClick: () => scrollToSection('#legal'),
      },
      { separator: true },
      {
        icon: <LogIn className="h-4 w-4 text-[#141820]" />,
        label: 'Login',
        onClick: onOpenLogin,
      },
    ],
    [onOpenLogin]
  );

  return (
    <div className="min-h-dvh bg-[#FAF8F3] text-[#141820] selection:bg-amber-200/80 selection:text-[#141820] overflow-x-hidden flex flex-col">
      <main className="flex-1">
        <HeroAndQuickLogin onOpenLogin={onOpenLogin} />
        <InteractivePortalDemo onOpenLogin={onOpenLogin} />
        <MemorableCommandDeck onOpenLogin={onOpenLogin} />
        <LegalComplianceSection onOpenLogin={onOpenLogin} />
      </main>

      <footer className="border-t border-[#E6E1D6] bg-[#F2EDE2]/80 pt-8 pb-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#D97706] text-white flex items-center justify-center shadow-2xs shrink-0">
              <Bus className="h-4 w-4" />
            </div>
            <div>
              <div className="font-extrabold text-[#141820]">SafeRide Control</div>
              <div className="text-xs text-slate-600">
                School Bus Tracking, Attendance &amp; Dispatch
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 font-semibold text-slate-700">
            <a href="#top" className="hover:text-[#D97706] transition">
              Overview
            </a>
            <a href="#demo" className="hover:text-[#D97706] transition">
              Simulator
            </a>
            <a href="#lifecycle" className="hover:text-[#D97706] transition">
              Lifecycle
            </a>
            <a href="#capabilities" className="hover:text-[#D97706] transition">
              Safeguards
            </a>
            <a href="#architecture" className="hover:text-[#D97706] transition">
              Architecture
            </a>
            <a href="#legal" className="hover:text-[#D97706] transition">
              Legal &amp; DPDP
            </a>
          </div>

          <LegalFooterLinks className="text-slate-600" />
        </div>
      </footer>

      {/* Floating Bottom Quick-Jump Dock */}
      <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none h-24">
        <Dock
          items={dockItems}
          theme="light"
          position="bottom"
          baseItemSize={isMobile ? 38 : 42}
          magnification={isMobile ? 48 : 56}
          panelHeight={isMobile ? 54 : 58}
          gap={isMobile ? 6 : 8}
          distance={140}
          accentColor="#D97706"
          showLabels={true}
          tiles={true}
          className="pointer-events-auto"
        />
      </div>
    </div>
  );
};

export const BackToOverviewButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 mb-3"
  >
    <ArrowLeft className="h-3.5 w-3.5" />
    Back to Overview
  </button>
);
