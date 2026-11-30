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
import ShinyText from './reactbits/ShinyText';
import StatusMark from './reactbits/StatusMark';
import { ShowcaseBottomNav } from './showcase/ShowcaseBottomNav';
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
    <div className="min-h-dvh flex flex-col md:flex-row bg-[#FAF8F3]/75 text-[#141820]">
      {/* Daylight Editorial Desktop Side Rail */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-[#FAF8F3]/95 backdrop-blur-md border-r border-[#E6E1D6] p-4">
        <div className="flex items-center gap-3 px-2 py-3 mb-4 border-b border-[#E6E1D6]">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#D97706] to-[#B45309] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Bus className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-[#141820] truncate">{school.name}</div>
            <div className="flex items-center gap-1 text-xs font-mono text-[#1D4ED8] truncate">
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
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-[#141820] text-[#FAF8F3] shadow-sm'
                    : 'text-[#475569] hover:bg-[#F2EDE2] hover:text-[#141820]'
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
              <h1 className="text-sm font-extrabold text-[#141820] truncate">
                <ShinyText text={school.name} color="#141820" shineColor="#D97706" speed={4} className="text-sm font-extrabold" />
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                {isCloudSync ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <StatusMark decorative status="running" progress={1} color="#047857" size={10} />
                    <Wifi className="h-3 w-3" /> Cloud Workspace
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                    <StatusMark decorative status="pending" color="#D97706" size={10} />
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
      <ShowcaseBottomNav
        className="md:hidden pb-1"
        activeId={activeTab}
        onSelect={(id) => onTabChange(id as AdminTab)}
        accentColor="#D97706"
        items={NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const badge =
            item.id === 'monitor'
              ? openAlertsCount
              : item.id === 'students'
              ? pendingPickupsCount
              : undefined;
          return {
            id: item.id,
            label: item.label,
            icon: <Icon className="h-4 w-4" />,
            badge: badge && badge > 0 ? badge : undefined,
            badgeLabel: badge
              ? `${badge} ${item.id === 'monitor' ? 'open alerts' : 'pending requests'}`
              : undefined,
          };
        })}
      />
    </div>
  );
};
