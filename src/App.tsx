import React, { Suspense, lazy, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { InstallAppPrompt } from './components/InstallAppPrompt';
import { LegalFooterLinks } from './components/LegalModal';
import { MobileShell, type AdminTab } from './components/MobileShell';
import { TransportProvider, useTransport } from './services/realtimeStore';

// FUN-05: Code-split role portals & admin pages to shrink initial JS bundle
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

const PageLoader: React.FC = () => (
  <div className="space-y-4 py-2 animate-pulse" aria-label="Loading content">
    <div className="bg-white border border-slate-200 rounded-3xl p-4 space-y-3">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-2xl bg-slate-200 shrink-0" />
        <div className="space-y-2 flex-1">
          <div className="h-4 w-40 bg-slate-200 rounded-lg" />
          <div className="h-3 w-28 bg-slate-100 rounded-lg" />
        </div>
      </div>
      <div className="h-14 w-full bg-slate-100 rounded-2xl" />
    </div>
    <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
      <div className="h-4 w-32 bg-slate-200 rounded-lg" />
      <div className="h-48 w-full bg-slate-100 rounded-xl" />
    </div>
  </div>
);

const PortalAppContent: React.FC = () => {
  const { session, authLoading, logoutPortal, school, activeOrg } = useTransport();
  const [activeTab, setActiveTab] = useState<AdminTab>('monitor');

  if (authLoading) {
    return (
      <div
        className="min-h-dvh bg-slate-50 p-4 flex items-center justify-center"
        aria-label="Loading portal"
      >
        <div className="w-full max-w-md space-y-4 animate-pulse">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-slate-200 shrink-0" />
              <div className="space-y-2 flex-1">
                <div className="h-4 w-44 bg-slate-200 rounded-lg" />
                <div className="h-3 w-32 bg-slate-100 rounded-lg" />
              </div>
            </div>
            <div className="space-y-3 pt-2">
              <div className="h-11 w-full bg-slate-100 rounded-xl" />
              <div className="h-11 w-full bg-slate-100 rounded-xl" />
              <div className="h-12 w-full bg-slate-200 rounded-xl" />
            </div>
          </div>
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-sm">
            <div className="h-3.5 w-36 bg-slate-200 rounded-lg" />
            <div className="h-3 w-full bg-slate-100 rounded-lg" />
            <div className="h-3 w-4/5 bg-slate-100 rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  // Unified Login Screen (root "/" for Super Admin, "/<schoolslug>" for School Admin/Driver/Student)
  if (!session) {
    return <AuthScreen />;
  }

  // Super Admin (CEO / Organization Registry only — zero child school data)
  if (session.role === 'super_admin') {
    return (
      <div className="min-h-dvh bg-slate-50 flex flex-col">
        <div className="flex-1">
          <Suspense fallback={<PageLoader />}>
            <SuperAdminPage />
          </Suspense>
        </div>
        <LegalFooterLinks className="py-4 border-t border-slate-200/80" />
      </div>
    );
  }

  // School-scoped Driver Panel
  if (session.role === 'driver') {
    return (
      <div className="min-h-dvh bg-slate-50 p-4 max-w-2xl mx-auto pb-10">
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
          className="mt-6 pt-4 border-t border-slate-200/80"
        />
      </div>
    );
  }

  // School-scoped Student / Parent Panel
  if (session.role === 'student') {
    return (
      <div className="min-h-dvh bg-slate-50 p-4 max-w-2xl mx-auto pb-10">
        <Suspense fallback={<PageLoader />}>
          <StudentPortalPage
            lockedStudentId={session.studentId}
            onSignOut={logoutPortal}
          />
        </Suspense>
        <LegalFooterLinks
          schoolName={school.name}
          schoolAdminEmail={activeOrg.adminEmail}
          className="mt-6 pt-4 border-t border-slate-200/80"
        />
      </div>
    );
  }

  // School-scoped Admin Panel
  return (
    <MobileShell activeTab={activeTab} onTabChange={setActiveTab}>
      <Suspense fallback={<PageLoader />}>
        {activeTab === 'monitor' && <LiveMonitorPage onNavigate={setActiveTab} />}
        {activeTab === 'buses' && <BusesPage />}
        {activeTab === 'drivers' && <DriversPage />}
        {activeTab === 'routes' && <RoutesPage />}
        {activeTab === 'students' && <StudentsPage />}
      </Suspense>
    </MobileShell>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <TransportProvider>
        <PortalAppContent />
        <InstallAppPrompt />
      </TransportProvider>
    </ErrorBoundary>
  );
}

export default App;
