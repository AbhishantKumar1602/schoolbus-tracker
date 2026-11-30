import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Crosshair,
  ExternalLink,
  Eye,
  FileText,
  MapPin,
  Megaphone,
  Phone,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import BlurText from '../components/reactbits/BlurText';
import CountUp from '../components/reactbits/CountUp';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import { LeafletMap, type MapPinItem } from '../components/LeafletMap';
import type { AdminTab } from '../components/MobileShell';
import { useTransport } from '../services/realtimeStore';
import type { AlertItem, Bus } from '../types/models';
import { getGpsSignalStatus } from '../utils/gpsStatus';

function getAlertStyle(type: AlertItem['type']) {
  if (type === 'sos' || type === 'overspeed') {
    return {
      card: 'bg-rose-50 border-rose-300',
      badge: 'text-rose-700',
      text: 'text-rose-950',
      Icon: ShieldAlert,
    };
  }
  if (type === 'breakdown') {
    return {
      card: 'bg-amber-50 border-amber-300',
      badge: 'text-amber-800',
      text: 'text-amber-950',
      Icon: Wrench,
    };
  }
  if (type === 'delay') {
    return {
      card: 'bg-blue-50 border-blue-200',
      badge: 'text-blue-700',
      text: 'text-blue-950',
      Icon: Clock,
    };
  }
  return {
    card: 'bg-orange-50 border-orange-200',
    badge: 'text-orange-700',
    text: 'text-orange-950',
    Icon: AlertTriangle,
  };
}

interface LiveMonitorPageProps {
  onNavigate?: (tab: AdminTab) => void;
}

export const LiveMonitorPage: React.FC<LiveMonitorPageProps> = ({ onNavigate }) => {
  const {
    buses,
    drivers,
    routes,
    students,
    trips,
    alerts,
    announcements,
    auditLogs,
    pickupRequests,
    school,
    resolveAlert,
    acknowledgeSos,
    reassignRouteToBackupBus,
    publishAnnouncement,
    deleteAnnouncement,
  } = useTransport();

  const [alertActionError, setAlertActionError] = useState('');
  const [focusedBusId, setFocusedBusId] = useState<string | null>(null);
  const [showStopsOnMap, setShowStopsOnMap] = useState(false);
  const [expandedRosterBusId, setExpandedRosterBusId] = useState<string | null>(null);
  const [handoverBusId, setHandoverBusId] = useState<string | null>(null);
  const [backupBusId, setBackupBusId] = useState<string>('');
  const [fleetFilter, setFleetFilter] = useState<'all' | 'running' | 'not_started' | 'ended'>('all');
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annBusId, setAnnBusId] = useState('');
  const [annSending, setAnnSending] = useState(false);
  const [showCompletedTrips, setShowCompletedTrips] = useState(false);
  const [showAuditLogs, setShowAuditLogs] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const seenSosIdsRef = React.useRef<Set<string>>(new Set());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, []);

  const runningCount = buses.filter((b) => b.status === 'running').length;
  const liveGpsCount = buses.filter((b) => getGpsSignalStatus(b.liveLocation, now).isLive).length;
  const openAlerts = alerts.filter((a) => !a.resolved);

  // SAF-01: Play audible emergency alarm when a new unresolved SOS alert arrives
  useEffect(() => {
    const openSos = openAlerts.filter((a) => a.type === 'sos');
    const fresh = openSos.filter((a) => !seenSosIdsRef.current.has(a.id));
    openSos.forEach((a) => seenSosIdsRef.current.add(a.id));
    if (fresh.length === 0) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        [0, 0.25, 0.5].forEach((offset) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = 880;
          gain.gain.setValueAtTime(0.14, ctx.currentTime + offset);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + offset);
          osc.stop(ctx.currentTime + offset + 0.2);
        });
      }
    } catch {
      // ignore browser autoplay restriction
    }
  }, [openAlerts]);
  const pendingPickups = pickupRequests.filter((r) => r.status === 'pending').length;
  const completedTrips = trips
    .filter((t) => t.status === 'ended')
    .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));

  const focusedBus = buses.find((b) => b.id === focusedBusId);
  const focusedRoute = routes.find((r) => r.id === focusedBus?.routeId);

  const mapCenter: [number, number] = focusedBus?.liveLocation
    ? [focusedBus.liveLocation.lat, focusedBus.liveLocation.lng]
    : [school.lat, school.lng];

  // Only draw a route polyline when Admin explicitly focuses a bus
  const activeRoutePolyline = useMemo<[number, number][] | undefined>(() => {
    if (!focusedRoute || focusedRoute.stops.length === 0) return undefined;
    return [
      ...focusedRoute.stops
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((s) => [s.lat, s.lng] as [number, number]),
      ...(focusedRoute.dropAtSchool ? [[school.lat, school.lng] as [number, number]] : []),
    ];
  }, [focusedRoute, school.lat, school.lng]);

  // Clean fleet map: School + Live Buses only by default (no cluttered 1,2,3 stop dots)
  const pins: MapPinItem[] = [
    {
      id: 'school',
      lat: school.lat,
      lng: school.lng,
      label: school.name,
      sublabel: 'School Campus',
      kind: 'school',
    },
    ...(showStopsOnMap && focusedRoute
      ? focusedRoute.stops.map((s) => ({
          id: `${focusedRoute.id}-${s.id}`,
          lat: s.lat,
          lng: s.lng,
          label: s.name,
          sublabel: `${focusedRoute.name} • ETA ${s.expectedTime}`,
          kind: 'stop' as const,
          order: s.order,
        }))
      : []),
    ...buses
      .filter((b) => b.liveLocation)
      .map((b) => {
        const drv = drivers.find((d) => d.id === b.driverId);
        const gps = getGpsSignalStatus(b.liveLocation, now);
        return {
          id: b.id,
          lat: b.liveLocation!.lat,
          lng: b.liveLocation!.lng,
          label: b.busNumber,
          sublabel: `${gps.label.toUpperCase()} (${gps.ageText}) • ${drv?.name || 'No driver'}${
            b.liveLocation?.speedKmh !== undefined ? ` • ${b.liveLocation.speedKmh} km/h` : ''
          }`,
          kind: b.status === 'running' && gps.isLive ? ('bus_running' as const) : ('bus_idle' as const),
        };
      }),
  ];

  const handleHandover = async (failedBus: Bus) => {
    if (!failedBus.routeId || !backupBusId) return;
    await reassignRouteToBackupBus(failedBus.routeId, backupBusId);
    const breakdownAlert = openAlerts.find(
      (a) => a.busId === failedBus.id && a.type === 'breakdown'
    );
    if (breakdownAlert) {
      await resolveAlert(breakdownAlert.id);
    }
    setHandoverBusId(null);
    setBackupBusId('');
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMessage.trim()) return;
    setAnnSending(true);
    try {
      await publishAnnouncement(annTitle.trim(), annMessage.trim(), annBusId || undefined);
      setAnnTitle('');
      setAnnMessage('');
      setAnnBusId('');
    } finally {
      setAnnSending(false);
    }
  };

  const setupItems: { id: string; label: string; done: boolean; tab: AdminTab }[] = [
    {
      id: 'campus',
      label: 'Campus pinned',
      done: Boolean(school.lat && school.lng && school.name),
      tab: 'routes',
    },
    { id: 'buses', label: 'Buses added', done: buses.length > 0, tab: 'buses' },
    { id: 'drivers', label: 'Drivers added', done: drivers.length > 0, tab: 'drivers' },
    { id: 'routes', label: 'Routes & stops', done: routes.some((r) => r.stops.length > 0), tab: 'routes' },
    { id: 'students', label: 'Students enrolled', done: students.length > 0, tab: 'students' },
  ];
  const setupDoneCount = setupItems.filter((i) => i.done).length;
  const filteredBuses = buses.filter((b) => (fleetFilter === 'all' ? true : b.status === fleetFilter));

  return (
    <div className="space-y-4">
      {/* School Header & Quick Create Actions (Light Theme) */}
      <div className="bg-white border border-slate-200 text-slate-900 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-blue-600 font-bold">
            School Transport Dashboard
          </div>
          <BlurText
            text={school.name}
            animateBy="words"
            delay={35}
            trigger="load"
            className="text-base font-extrabold text-slate-900"
          />
          <div className="text-xs text-slate-500">{school.address}</div>
        </div>
        {onNavigate && (
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => onNavigate('routes')}
              className="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
            >
              + Route / School Pin
            </button>
            <button
              onClick={() => onNavigate('buses')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              + Bus
            </button>
            <button
              onClick={() => onNavigate('drivers')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              + Driver
            </button>
            <button
              onClick={() => onNavigate('students')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
            >
              + Student
            </button>
          </div>
        )}
      </div>

      {/* Setup Checklist Card (shown until all 5 are complete) */}
      {setupDoneCount < setupItems.length && (
        <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">School Transport Setup</h3>
              <p className="text-xs text-slate-600">
                Complete these steps to go live ({setupDoneCount}/{setupItems.length} done)
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">
              {Math.round((setupDoneCount / setupItems.length) * 100)}%
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {setupItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate?.(item.tab)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left text-xs font-semibold transition ${
                  item.done
                    ? 'bg-white border-emerald-200 text-emerald-800'
                    : 'bg-white border-blue-200 text-slate-800 hover:bg-blue-50'
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(16, 185, 129, 0.14)"
          borderGlow={0.35}
          className="!rounded-2xl !p-3 border border-slate-200"
        >
          <div className="text-xs text-slate-500 font-medium">Live GPS Buses</div>
          <div className="text-xl font-extrabold text-emerald-600 mt-0.5">
            <CountUp to={liveGpsCount} trigger="load" duration={0.6} />{' '}
            <span className="text-xs font-normal text-slate-500">
              / {buses.length} ({runningCount} on duty)
            </span>
          </div>
        </SpotlightCard>
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(59, 130, 246, 0.14)"
          borderGlow={0.35}
          className="!rounded-2xl !p-3 border border-slate-200"
        >
          <div className="text-[11px] text-slate-500 font-medium">Total Students</div>
          <div className="text-xl font-extrabold text-slate-900 mt-0.5">
            <CountUp to={students.length} trigger="load" duration={0.6} />
          </div>
        </SpotlightCard>
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(244, 63, 94, 0.14)"
          borderGlow={0.35}
          className="!rounded-2xl !p-3 border border-slate-200"
        >
          <div className="text-[11px] text-slate-500 font-medium">Open Alerts</div>
          <div
            className={`text-xl font-extrabold mt-0.5 ${
              openAlerts.length > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            <CountUp to={openAlerts.length} trigger="load" duration={0.6} />
          </div>
        </SpotlightCard>
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(245, 158, 11, 0.14)"
          borderGlow={0.35}
          className="!rounded-2xl !p-3 border border-slate-200"
        >
          <div className="text-[11px] text-slate-500 font-medium">Pickup Requests</div>
          <div
            className={`text-xl font-extrabold mt-0.5 ${
              pendingPickups > 0 ? 'text-amber-600' : 'text-slate-900'
            }`}
          >
            <CountUp to={pendingPickups} trigger="load" duration={0.6} />
          </div>
        </SpotlightCard>
      </div>

      {/* Clean Live Fleet Map */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 space-y-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Real-Time Fleet Map</h2>
            <p className="text-[11px] text-slate-500">
              {focusedBus
                ? `Tracking ${focusedBus.busNumber} (${focusedRoute?.name || 'No route'})`
                : 'Live locations of campus and active buses'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {focusedBus && focusedRoute && (
              <button
                type="button"
                onClick={() => setShowStopsOnMap((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                  showStopsOnMap
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {showStopsOnMap ? 'Hide Stops' : 'Show Stops'}
              </button>
            )}
            {focusedBusId && (
              <button
                type="button"
                onClick={() => {
                  setFocusedBusId(null);
                  setShowStopsOnMap(false);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                All Buses
              </button>
            )}
          </div>
        </div>
        <LeafletMap
          center={mapCenter}
          zoom={focusedBus ? 15 : 14}
          pins={pins}
          polyline={activeRoutePolyline}
          fitKey={`admin-${focusedBusId || 'all'}`}
          className="h-72 sm:h-80 w-full rounded-xl overflow-hidden border border-slate-200"
        />
      </div>

      {/* Active Alerts (Severity-Coded) */}
      {openAlerts.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            Live Alerts ({openAlerts.length})
          </h3>
          {alertActionError && <p role="alert" className="text-xs font-semibold text-rose-800">{alertActionError}</p>}
          {openAlerts.map((alert) => {
            const style = getAlertStyle(alert.type);
            const Icon = style.Icon;
            const alertBus = buses.find((b) => b.id === alert.busId);
            const backupCandidates = buses.filter((b) => b.id !== alert.busId);
            return (
              <div
                key={alert.id}
                className={`${style.card} border rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div className={`text-xs ${style.text} flex items-start gap-2.5`}>
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${style.badge}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-extrabold uppercase text-xs tracking-wider ${style.badge}`}
                      >
                        {alert.type.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(alert.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 font-medium">{alert.message}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {alert.type === 'sos' && (() => {
                    const sosDriver = drivers.find((d) => d.id === alertBus?.driverId);
                    return (
                      <>
                        {sosDriver?.phone && (
                          <a
                            href={`tel:${sosDriver.phone.replace(/\s+/g, '')}`}
                            className="inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1.5 rounded-xl text-xs font-bold"
                          >
                            <Phone className="h-3.5 w-3.5" />
                            Call Driver
                          </a>
                        )}
                        {alertBus?.liveLocation?.gpsActive === true && (
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${alertBus.liveLocation.lat},${alertBus.liveLocation.lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 px-2.5 py-1.5 rounded-xl text-xs font-bold"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            {getGpsSignalStatus(alertBus.liveLocation, now).isLive ? 'Open bus location' : 'Open last known bus location'}
                          </a>
                        )}
                      </>
                    );
                  })()}
                  {alert.type === 'breakdown' &&
                    alertBus?.routeId &&
                    backupCandidates.length > 0 && (
                      <button
                        onClick={() => {
                          setHandoverBusId(alertBus.id);
                          setBackupBusId(backupCandidates[0].id);
                        }}
                        className="inline-flex items-center gap-1 bg-amber-600 text-white px-2.5 py-1.5 rounded-xl text-xs font-bold"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        Switch Bus
                      </button>
                    )}
                  {alert.type === 'sos' && alert.acknowledgedAt && (
                    <span className="text-xs font-semibold text-emerald-800">Acknowledged</span>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      setAlertActionError('');
                      try {
                        if (alert.type === 'sos' && !alert.acknowledgedAt) await acknowledgeSos(alert.id);
                        else await resolveAlert(alert.id);
                      } catch {
                        setAlertActionError('Could not confirm the alert update. Check your connection.');
                      }
                    }}
                    className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 px-2.5 py-1.5 rounded-xl text-xs font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {alert.type === 'sos' && !alert.acknowledgedAt ? 'Acknowledge SOS' : 'Resolve'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Read-Only Fleet Status, Live Headcounts & Breakdown Handover */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            Live Fleet Status & Breakdown Handover
          </h3>
          <span className="text-xs text-slate-500">Read-only • Drivers control duty</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `All (${buses.length})` },
              { id: 'running', label: `Active (${runningCount})` },
              {
                id: 'not_started',
                label: `Not Started Yet (${buses.filter((b) => b.status === 'not_started').length})`,
              },
              {
                id: 'ended',
                label: `Ended (${buses.filter((b) => b.status === 'ended').length})`,
              },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFleetFilter(chip.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                fleetFilter === chip.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredBuses.map((bus) => {
            const drv = drivers.find((d) => d.id === bus.driverId);
            const route = routes.find((r) => r.id === bus.routeId);
            const activeTrip = trips.find((t) => t.busId === bus.id && t.status === 'running');
            const attList = activeTrip ? Object.values(activeTrip.attendance) : [];
            const boarded = attList.filter((a) => a.status === 'boarded').length;
            const dropped = attList.filter((a) => a.status === 'dropped').length;
            const waiting = attList.filter((a) => a.status === 'waiting').length;
            const absent = attList.filter((a) => a.status === 'absent').length;
            const busStudents = students.filter(
              (s) => s.busId === bus.id || (bus.routeId && s.routeId === bus.routeId)
            );
            const otherBuses = buses.filter((b) => b.id !== bus.id);
            const rosterExpanded = expandedRosterBusId === bus.id;
            const gps = getGpsSignalStatus(bus.liveLocation, now);

            return (
              <div
                key={bus.id}
                className={`bg-white border rounded-2xl p-3.5 space-y-2.5 shadow-sm transition ${
                  focusedBusId === bus.id
                    ? 'border-blue-400 ring-1 ring-blue-200'
                    : bus.status === 'running' && !gps.isLive
                    ? 'border-rose-200'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-extrabold text-sm text-slate-900">{bus.busNumber}</span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full uppercase border ${
                          gps.state === 'live'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : gps.state === 'delayed'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {gps.state === 'live' ? (
                          <>
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            <Wifi className="h-3 w-3" />
                          </>
                        ) : gps.state === 'delayed' ? (
                          <Wifi className="h-3 w-3" />
                        ) : (
                          <WifiOff className="h-3 w-3" />
                        )}
                        {gps.label}
                      </span>
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase ${
                          bus.status === 'running'
                            ? 'bg-blue-50 text-blue-700'
                            : bus.status === 'ended'
                            ? 'bg-slate-200 text-slate-600'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {bus.status === 'running' ? 'Trip Active' : bus.status.replace('_', ' ')}
                      </span>
                      {activeTrip && (
                        <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {activeTrip.type}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">
                      {drv?.name || 'No driver'} • {route?.name || 'No route'} •{' '}
                      {busStudents.length} students
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {gps.isLive ? (
                        <span className="text-emerald-700 font-semibold">
                          Sharing live • {gps.ageText}
                          {bus.liveLocation?.speedKmh !== undefined
                            ? ` • ${bus.liveLocation.speedKmh} km/h`
                            : ''}
                          {bus.liveLocation?.accuracyMeters !== undefined
                            ? ` • ±${bus.liveLocation.accuracyMeters}m`
                            : ''}
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          Last GPS ping: {gps.ageText}
                          {bus.liveLocation?.updatedAt
                            ? ` (${new Date(bus.liveLocation.updatedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })})`
                            : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {bus.liveLocation && (
                      <button
                        onClick={() =>
                          setFocusedBusId((prev) => (prev === bus.id ? null : bus.id))
                        }
                        title="Track bus on map"
                        className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold border ${
                          focusedBusId === bus.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        Track
                      </button>
                    )}
                  </div>
                </div>

                {bus.status === 'running' && !gps.isLive && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-2.5 py-2 text-[11px] font-semibold flex items-center gap-1.5">
                    <WifiOff className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                    <span>
                      Driver is not sharing live GPS right now (last ping {gps.ageText}).
                    </span>
                  </div>
                )}

                {activeTrip && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-1 text-center text-xs bg-slate-50 border border-slate-100 rounded-xl px-2 py-2">
                      <div>
                        <span className="text-amber-600 font-bold block">{waiting}</span>
                        <span className="text-xs text-slate-500">Wait</span>
                      </div>
                      <div>
                        <span className="text-blue-700 font-bold block">{boarded}</span>
                        <span className="text-xs text-slate-500">On Bus</span>
                      </div>
                      <div>
                        <span className="text-emerald-700 font-bold block">{dropped}</span>
                        <span className="text-xs text-slate-500">Dropped</span>
                      </div>
                      <div>
                        <span className="text-slate-600 font-bold block">{absent}</span>
                        <span className="text-xs text-slate-500">Absent</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRosterBusId((prev) => (prev === bus.id ? null : bus.id))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {rosterExpanded ? 'Hide Live Attendance' : 'View Live Attendance (Read-Only)'}
                    </button>

                    {rosterExpanded && (
                      <div className="space-y-1.5 pt-1">
                        {busStudents.map((st) => {
                          const att = activeTrip.attendance[st.id];
                          const status = att?.status || 'waiting';
                          return (
                            <div
                              key={st.id}
                              className="flex items-center justify-between bg-slate-50 border border-slate-200/70 rounded-xl px-2.5 py-2 text-xs"
                            >
                              <div>
                                <div className="font-semibold text-slate-900">{st.name}</div>
                                <div className="text-xs text-slate-500">
                                  Class {st.className}-{st.section}
                                  {att?.inTime
                                    ? ` • In ${new Date(att.inTime).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`
                                    : ''}
                                  {att?.outTime
                                    ? ` • Out ${new Date(att.outTime).toLocaleTimeString([], {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`
                                    : ''}
                                </div>
                              </div>
                              <span
                                className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${
                                  status === 'dropped'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : status === 'boarded'
                                    ? 'bg-blue-100 text-blue-700'
                                    : status === 'absent'
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {bus.routeId && otherBuses.length > 0 && (
                  <div className="pt-1 border-t border-slate-100">
                    {handoverBusId === bus.id ? (
                      <div className="flex gap-1.5 pt-1">
                        <select
                          value={backupBusId}
                          onChange={(e) => setBackupBusId(e.target.value)}
                          className="flex-1 border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white"
                        >
                          <option value="">Select backup bus...</option>
                          {otherBuses.map((ob) => (
                            <option key={ob.id} value={ob.id}>
                              {ob.busNumber} ({ob.plate})
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => handleHandover(bus)}
                          className="bg-amber-500 text-slate-950 font-bold px-2.5 py-1.5 rounded-lg text-xs"
                        >
                          Switch
                        </button>
                        <button
                          onClick={() => setHandoverBusId(null)}
                          className="text-xs text-slate-500 px-2"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setHandoverBusId(bus.id);
                          setBackupBusId(otherBuses[0]?.id || '');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline"
                      >
                        <ArrowRightLeft className="h-3 w-3" />
                        Bus Breakdown? Switch Route to Backup Bus
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Completed Trips & Safety Confirmation Log */}
      {completedTrips.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <button
            type="button"
            onClick={() => setShowCompletedTrips((v) => !v)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-extrabold text-slate-800 hover:bg-slate-50"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Completed Trips & Safety Log ({completedTrips.length})
            </span>
            {showCompletedTrips ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          {showCompletedTrips && (
            <div className="px-3.5 pb-3.5 space-y-2">
              {completedTrips.map((trp) => {
                const bus = buses.find((b) => b.id === trp.busId);
                const att = Object.values(trp.attendance);
                const dropped = att.filter((a) => a.status === 'dropped').length;
                return (
                  <div
                    key={trp.id}
                    className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {bus?.busNumber || 'Bus'} •{' '}
                        <span className="capitalize">{trp.type} Shift</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Ended{' '}
                        {trp.endedAt ? new Date(trp.endedAt).toLocaleTimeString() : '—'} • Dropped:{' '}
                        {dropped}/{att.length}
                      </div>
                    </div>
                    {trp.safetyConfirmed && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="h-3 w-3" /> Safe Check
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Broadcast Announcement Composer + List */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
            <Megaphone className="h-4 w-4 text-blue-600" />
            Broadcast Announcement
          </h3>
          <span className="text-xs text-slate-500">{announcements.length} active</span>
        </div>
        <form onSubmit={handlePublishAnnouncement} className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement title (e.g. Rain Delay)"
              className="sm:col-span-2 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <select
              value={annBusId}
              onChange={(e) => setAnnBusId(e.target.value)}
              className="border border-slate-200 rounded-xl px-3 py-2 text-xs bg-white text-slate-800"
            >
              <option value="">All Buses</option>
              {buses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.busNumber} only
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              value={annMessage}
              onChange={(e) => setAnnMessage(e.target.value)}
              placeholder="Message to parents and drivers..."
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
            />
            <button
              type="submit"
              disabled={annSending}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold shrink-0"
            >
              <Send className="h-3.5 w-3.5" />
              {annSending ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>

        {announcements.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            {announcements.map((ann) => {
              const targetBus = ann.busId ? buses.find((b) => b.id === ann.busId) : null;
              return (
                <div
                  key={ann.id}
                  className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2.5 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">{ann.title}</span>
                      {targetBus && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                          {targetBus.busNumber}
                        </span>
                      )}
                      <span className="text-xs text-slate-500">
                        {new Date(ann.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-slate-700 mt-0.5">{ann.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(ann.id)}
                    aria-label={`Delete announcement ${ann.title}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Collapsible Audit Log Viewer */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <button
          type="button"
          onClick={() => setShowAuditLogs((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-extrabold text-slate-800 hover:bg-slate-50"
        >
          <span className="inline-flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-indigo-600" />
            Audit Log Viewer ({auditLogs.length})
          </span>
          {showAuditLogs ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showAuditLogs && (
          <div className="px-3.5 pb-3.5 space-y-2">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-1">No audit log entries yet.</p>
            ) : (
              auditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-slate-900">{entry.action}</span>
                      {entry.actorRole && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {entry.actorRole}
                        </span>
                      )}
                    </div>
                    {entry.detail && <div className="text-slate-600 mt-0.5">{entry.detail}</div>}
                  </div>
                  <span className="text-xs text-slate-500 shrink-0">
                    {entry.createdAtMs
                      ? new Date(entry.createdAtMs).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '—'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
