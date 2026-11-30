import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Eye, LogOut } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { LegalFooterLinks } from './components/LegalModal';
import { MobileShell, type AdminTab } from './components/MobileShell';
import BlurText from './components/reactbits/BlurText';
import StatusMark from './components/reactbits/StatusMark';
import {
  ShowcaseEffects,
  type ShowcaseBackdropVariant,
} from './components/showcase/ShowcaseEffects';
import { TransportProvider, useTransport } from './services/realtimeStore';
import type { ShowcaseMode } from './services/showcaseData';

// FUN-05: Code-split role portals & admin pages to shrink initial JS bundle
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const SuperAdminPage = lazy(() =>
  import('./pages/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage }))
);
const DriverDutyPage = lazy(() =>
  import('./pages/DriverDutyPage').then((m) => ({ default: m.DriverDutyPage }))
);
const StudentPortalPage = lazy(() =>
  import('./pages/StudentPortalPage').then((m) => ({ default: m.StudentPortalPage }))
);
const LiveMonitorPage = lazy(() =>
  import('./pages/LiveMonitorPage').then((m) => ({ default: m.LiveMonitorPage }))
);
const BusesPage = lazy(() =>
  import('./pages/BusesPage').then((m) => ({ default: m.BusesPage }))
);
const DriversPage = lazy(() =>
  import('./pages/DriversPage').then((m) => ({ default: m.DriversPage }))
);
const RoutesPage = lazy(() =>
  import('./pages/RoutesPage').then((m) => ({ default: m.RoutesPage }))
);
const StudentsPage = lazy(() =>
  import('./pages/StudentsPage').then((m) => ({ default: m.StudentsPage }))
);

const VALID_ADMIN_TABS: readonly AdminTab[] = [
  'monitor',
  'buses',
  'drivers',
  'routes',
  'students',
];

function parseAdminTabFromSearch(search: string): AdminTab | null {
  try {
    const raw = (new URLSearchParams(search).get('tab') || '').trim().toLowerCase();
    return VALID_ADMIN_TABS.includes(raw as AdminTab) ? (raw as AdminTab) : null;
  } catch {
    return null;
  }
}

const PageLoader: React.FC = () => (
  <div className="space-y-4 py-2" aria-label="Loading content">
    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-3xl p-4 sm:p-5 space-y-3 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
          <StatusMark status="running" color="#D97706" size={22} />
        </div>
        <div className="space-y-1 min-w-0 flex-1">
          <div className="text-sm font-extrabold text-[#141820]">
            <BlurText
              text="Loading SafeRide Control"
              trigger="load"
              delay={20}
              stepDuration={0.2}
            />
          </div>
          <div className="text-[11px] text-[#475569]">
            Synchronizing portal workspace…
          </div>
        </div>
      </div>
      <div className="h-14 w-full bg-[#F2EDE2] rounded-2xl animate-pulse" />
    </div>
    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 space-y-3 shadow-sm">
      <div className="h-4 w-32 bg-[#F2EDE2] rounded-lg animate-pulse" />
      <div className="h-48 w-full bg-[#F2EDE2]/80 rounded-xl animate-pulse" />
    </div>
  </div>
);

interface ShowcaseChip {
  id: string;
  label: string;
  mode: ShowcaseMode;
  tab?: AdminTab;
}

const SHOWCASE_CHIPS: readonly ShowcaseChip[] = [
  { id: 'super_admin', label: 'Super Admin', mode: 'super_admin' },
  { id: 'admin_monitor', label: 'Admin: Live', mode: 'admin', tab: 'monitor' },
  { id: 'admin_buses', label: 'Buses', mode: 'admin', tab: 'buses' },
  { id: 'admin_drivers', label: 'Drivers', mode: 'admin', tab: 'drivers' },
  { id: 'admin_routes', label: 'Routes', mode: 'admin', tab: 'routes' },
  { id: 'admin_students', label: 'Students', mode: 'admin', tab: 'students' },
  { id: 'student', label: 'Student', mode: 'student' },
  { id: 'consent', label: 'Consent Gate', mode: 'consent' },
  { id: 'driver', label: 'Driver Off-Duty', mode: 'driver' },
  { id: 'driver_driving', label: 'Driver Driving', mode: 'driver_driving' },
  { id: 'school_login', label: 'School Login', mode: 'school_login' },
  { id: 'suspended', label: 'Suspended', mode: 'suspended' },
  { id: 'not_found', label: 'Not Found', mode: 'not_found' },
];

const ShowcaseModeBanner: React.FC<{
  mode: ShowcaseMode;
  activeTab: AdminTab;
  onSelect: (mode: ShowcaseMode, tab?: AdminTab) => void;
  onExit: () => void;
}> = ({ mode, activeTab, onSelect, onExit }) => (
  <div
    role="region"
    aria-label="Interactive showcase preview controls"
    className="relative z-20 bg-[#FAF8F3]/95 backdrop-blur-md border-b border-[#E6E1D6] text-[#141820] px-3 py-2"
  >
    <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-[#B45309] text-[11px] font-extrabold tracking-wide shrink-0">
          <Eye className="h-3.5 w-3.5" />
          Showcase Preview
        </span>
        <span className="text-[11px] text-[#475569] hidden md:inline truncate">
          Isolated local sample data — Firebase Auth &amp; Firestore untouched
        </span>
      </div>

      <div className="flex items-center gap-1.5 max-w-full overflow-x-auto pb-0.5">
        {SHOWCASE_CHIPS.map((chip) => {
          const isActive =
            chip.mode === mode &&
            (chip.mode !== 'admin' || chip.tab === activeTab);
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => onSelect(chip.mode, chip.tab)}
              className={`px-2.5 py-1 min-h-[32px] rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? 'bg-[#141820] text-[#FAF8F3] shadow-xs'
                  : 'bg-[#F2EDE2] text-[#475569] hover:text-[#141820] hover:bg-[#E6E1D6]'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[#DC2626] text-[11px] font-bold whitespace-nowrap transition cursor-pointer shrink-0"
        >
          <LogOut className="h-3 w-3" />
          Exit Showcase
        </button>
      </div>
    </div>
  </div>
);

const PortalWorkspace: React.FC = () => {
  const {
    session,
    authLoading,
    logoutPortal,
    school,
    activeOrg,
    isRootPortal,
    showcaseMode,
    enterShowcaseMode,
    exitShowcaseMode,
  } = useTransport();

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (typeof window === 'undefined') return 'monitor';
    return parseAdminTabFromSearch(window.location.search) || 'monitor';
  });

  const [showRootLogin, setShowRootLogin] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('login') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPopState = () => {
      const nextTab = parseAdminTabFromSearch(window.location.search);
      if (nextTab) setActiveTab(nextTab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectShowcase = (mode: ShowcaseMode, tab?: AdminTab) => {
    if (tab) setActiveTab(tab);
    enterShowcaseMode(mode, tab);
  };

  // Determine global animated backdrop & pointer spark profile
  let backdropVariant: ShowcaseBackdropVariant = 'editorial-mesh';
  let cursorIntensity: 'full' | 'subtle' = 'full';

  if (authLoading) {
    backdropVariant = 'editorial-mesh';
    cursorIntensity = 'subtle';
  } else if (!session) {
    if (isRootPortal && !showRootLogin) {
      // Keep HeroAndQuickLogin's Topography as the single WebGL2 canvas on "/"
      backdropVariant = 'editorial-mesh';
      cursorIntensity = 'full';
    } else {
      backdropVariant = isRootPortal ? 'topography' : 'dotgrid';
      cursorIntensity = 'full';
    }
  } else if (session.role === 'super_admin') {
    backdropVariant = 'aurora';
    cursorIntensity = 'full';
  } else if (session.role === 'driver') {
    backdropVariant = 'editorial-mesh';
    cursorIntensity = 'subtle';
  } else if (session.role === 'student') {
    backdropVariant = 'waves';
    cursorIntensity = 'full';
  } else {
    // School admin portal: use lightweight zero-WebGL2 mesh on Leaflet map tabs
    backdropVariant =
      activeTab === 'monitor' || activeTab === 'routes'
        ? 'editorial-mesh'
        : 'dotgrid';
    cursorIntensity = 'full';
  }

  return (
    <>
      <ShowcaseEffects
        variant={backdropVariant}
        cursorIntensity={cursorIntensity}
      />

      <div className="relative z-[1] min-h-dvh overflow-x-clip flex flex-col">
        {showcaseMode && (
          <ShowcaseModeBanner
            mode={showcaseMode}
            activeTab={activeTab}
            onSelect={handleSelectShowcase}
            onExit={() => {
              setShowRootLogin(false);
              exitShowcaseMode();
            }}
          />
        )}

        <div className="flex-1">
          {authLoading ? (
            <div
              className="min-h-dvh bg-transparent p-4 flex items-center justify-center"
              aria-label="Loading portal"
            >
              <div className="w-full max-w-md space-y-4">
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-3xl p-6 space-y-4 shadow-xl shadow-stone-900/5">
                  <div className="flex items-center gap-3">
                    <div className="h-11 w-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <StatusMark status="running" color="#D97706" size={22} />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0">
                      <div className="text-sm font-extrabold text-[#141820]">
                        <BlurText
                          text="Loading SafeRide Control"
                          trigger="load"
                          delay={20}
                          stepDuration={0.2}
                        />
                      </div>
                      <div className="text-xs text-[#475569]">
                        Verifying secure portal session…
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3 pt-2 animate-pulse">
                    <div className="h-11 w-full bg-[#F2EDE2] rounded-xl" />
                    <div className="h-11 w-full bg-[#F2EDE2] rounded-xl" />
                    <div className="h-12 w-full bg-[#E6E1D6] rounded-xl" />
                  </div>
                </div>
                <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 space-y-2.5 shadow-sm animate-pulse">
                  <div className="h-3.5 w-36 bg-[#E6E1D6] rounded-lg" />
                  <div className="h-3 w-full bg-[#F2EDE2] rounded-lg" />
                  <div className="h-3 w-4/5 bg-[#F2EDE2] rounded-lg" />
                </div>
              </div>
            </div>
          ) : !session ? (
            isRootPortal && !showRootLogin ? (
              <Suspense fallback={<PageLoader />}>
                <LandingPage onOpenLogin={() => setShowRootLogin(true)} />
              </Suspense>
            ) : (
              <AuthScreen
                onBackToLanding={
                  isRootPortal ? () => setShowRootLogin(false) : undefined
                }
              />
            )
          ) : session.role === 'super_admin' ? (
            <div className="min-h-dvh bg-transparent text-[#141820] flex flex-col">
              <div className="flex-1">
                <Suspense fallback={<PageLoader />}>
                  <SuperAdminPage />
                </Suspense>
              </div>
              <LegalFooterLinks className="py-4 border-t border-[#E6E1D6]" />
            </div>
          ) : session.role === 'driver' ? (
            <div className="min-h-dvh bg-transparent text-[#141820] p-4 max-w-2xl mx-auto pb-10">
              <Suspense fallback={<PageLoader />}>
                <DriverDutyPage
                  isStandalone
                  lockedDriverId={session.driverId}
                  onSignOut={logoutPortal}
                />
              </Suspense>
              <LegalFooterLinks
                schoolName={school.name}
                schoolAdminEmail={activeOrg.adminEmail}
                className="mt-6 pt-4 border-t border-[#E6E1D6]"
              />
            </div>
          ) : session.role === 'student' ? (
            <div className="min-h-dvh bg-transparent text-[#141820] p-4 max-w-2xl mx-auto pb-24 sm:pb-10">
              <Suspense fallback={<PageLoader />}>
                <StudentPortalPage
                  lockedStudentId={session.studentId}
                  onSignOut={logoutPortal}
                />
              </Suspense>
              <LegalFooterLinks
                schoolName={school.name}
                schoolAdminEmail={activeOrg.adminEmail}
                className="mt-6 pt-4 border-t border-[#E6E1D6]"
              />
            </div>
          ) : (
            <MobileShell activeTab={activeTab} onTabChange={setActiveTab}>
              <Suspense fallback={<PageLoader />}>
                {activeTab === 'monitor' && (
                  <LiveMonitorPage onNavigate={setActiveTab} />
                )}
                {activeTab === 'buses' && <BusesPage />}
                {activeTab === 'drivers' && <DriversPage />}
                {activeTab === 'routes' && <RoutesPage />}
                {activeTab === 'students' && <StudentsPage />}
              </Suspense>
            </MobileShell>
          )}
        </div>
      </div>
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <TransportProvider>
        <PortalWorkspace />
        <InstallAppPrompt />
      </TransportProvider>
    </ErrorBoundary>
  );
}

export default App;
