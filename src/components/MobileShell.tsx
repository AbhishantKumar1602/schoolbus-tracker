import React from 'react';
import {
  Bus,
  Globe,
  GraduationCap,
  LogOut,
  MapPin,
  Radio,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LegalFooterLinks } from './LegalModal';
import { useTransport } from '../services/realtimeStore';

export type AdminTab = 'monitor' | 'buses' | 'drivers' | 'routes' | 'students';

interface MobileShellProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'monitor', label: 'Live', icon: Radio },
  { id: 'buses', label: 'Buses', icon: Bus },
  { id: 'drivers', label: 'Drivers', icon: Users },
  { id: 'routes', label: 'Routes', icon: MapPin },
  { id: 'students', label: 'Students', icon: GraduationCap },
];

export const MobileShell: React.FC<MobileShellProps> = ({
  activeTab,
  onTabChange,
  children,
}) => {
  const { adminUser, logoutAdmin, isCloudSync, school, activeOrg, alerts, pickupRequests } =
    useTransport();
  const openAlertsCount = alerts.filter((a) => !a.resolved).length;
  const pendingPickupsCount = pickupRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Light Desktop Side Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 p-4">
        <div className="flex items-center gap-3 px-2 py-3 mb-4 border-b border-slate-100">
          <div className="h-10 w-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-slate-900 truncate">{school.name}</div>
            <div className="flex items-center gap-1 text-xs font-mono text-blue-600 truncate">
              <Globe className="h-3 w-3 shrink-0" />
              <span>/{activeOrg.slug}</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badge =
              item.id === 'monitor'
                ? openAlertsCount
                : item.id === 'students'
                ? pendingPickupsCount
                : 0;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {badge > 0 && (
                  <span
                    className={`text-xs font-bold px-1.5 py-0.5 rounded-full ${
                      item.id === 'monitor'
                        ? 'bg-rose-500 text-white'
                        : active
                        ? 'bg-white text-blue-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="px-2 text-xs text-slate-500 truncate">
            Signed in as <span className="text-slate-900 font-semibold">{adminUser?.name}</span>
          </div>
          <button
            onClick={logoutAdmin}
            className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-dvh">
        {/* Sticky Light Top Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center md:hidden shrink-0">
              <Bus className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 truncate">{school.name}</h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                {isCloudSync ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                    <Wifi className="h-3 w-3" /> Cloud Sync
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-medium">
                    <WifiOff className="h-3 w-3" /> Local Real-Time
                  </span>
                )}
                <span>•</span>
                <span className="truncate">{adminUser?.name}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={logoutAdmin}
              aria-label="Sign out"
              className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:pb-8 max-w-5xl w-full mx-auto">
          {children}
          <LegalFooterLinks
            schoolName={school.name}
            schoolAdminEmail={activeOrg.adminEmail}
            className="mt-8 pt-4 border-t border-slate-200/80"
          />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 safe-bottom shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center py-2 text-xs font-medium transition ${
                  active ? 'text-blue-600' : 'text-slate-500'
                }`}
              >
                <Icon className={`h-5 w-5 mb-0.5 ${active ? 'stroke-[2.4]' : ''}`} />
                <span>{item.label}</span>
                {item.id === 'monitor' && openAlertsCount > 0 && (
                  <span className="absolute top-1.5 right-4 h-2 w-2 rounded-full bg-rose-500" />
                )}
                {item.id === 'students' && pendingPickupsCount > 0 && (
                  <span className="absolute top-1.5 right-4 h-2 w-2 rounded-full bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
