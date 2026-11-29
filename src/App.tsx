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
  <div className="min-h-[40dvh] flex items-center justify-center text-slate-500 text-xs font-medium">
    Loading...
  </div>
);

const PortalAppContent: React.FC = () => {
  const { session, authLoading, logoutPortal, school, activeOrg } = useTransport();
  const [activeTab, setActiveTab] = useState<AdminTab>('monitor');

  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 text-slate-700 font-medium text-sm">
        Loading Portal...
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
