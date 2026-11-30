import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bus as BusIcon,
  CalendarX2,
  CheckCircle2,
  Clock,
  FileEdit,
  GraduationCap,
  History,
  Lock,
  Map as MapIcon,
  Megaphone,
  Navigation,
  Phone,
  RotateCcw,
  School,
  Send,
  ShieldCheck,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { LeafletMap, type MapPinItem } from '../components/LeafletMap';
import { ParentalConsentGate } from '../components/ParentalConsentGate';
import BlurText from '../components/reactbits/BlurText';
import ClickSpark from '../components/reactbits/ClickSpark';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { useTransport } from '../services/realtimeStore';
import type { Student } from '../types/models';
import { formatDistance, getDistanceKm, getIstDateIso } from '../utils/geo';
import { getGpsSignalStatus } from '../utils/gpsStatus';
import { usePortalLang } from '../utils/i18n';
import { isValidPhone, sanitizePhoneInput } from '../utils/validation';
import {
  fetchMultiStopRouteSummary,
  formatEtaMinutes,
  optimizeRoadTripOrder,
  orderStudentsForTrip,
  type RoadRouteResult,
} from '../utils/routing';

const STUDENT_SESSION_KEY = 'schoolbus_student_session_v1';
const NEAR_ME_DISTANCE_KEY = 'schoolbus_near_me_km_v1';
const NEAR_ME_OPTIONS: { value: number; label: string }[] = [
  { value: 0.5, label: '500m' },
  { value: 1, label: '1km' },
  { value: 2, label: '2km' },
];

type StudentTab = 'track' | 'requests' | 'info';

interface StudentPortalPageProps {
  lockedStudentId?: string;
  onExitStudentMode?: () => void;
  onOpenDriverMode?: () => void;
  onSignOut?: () => void;
}

export const StudentPortalPage: React.FC<StudentPortalPageProps> = ({
  lockedStudentId,
  onExitStudentMode,
  onOpenDriverMode,
  onSignOut,
}) => {
  const {
    students,
    buses,
    drivers,
    routes,
    trips,
    alerts,
    announcements,
    pickupRequests,
    school,
    activeOrg,
    markStudentAttendance,
    submitPickupChangeRequest,
    recordParentalConsent,
  } = useTransport();

  const [loggedStudentId, setLoggedStudentId] = useState<string | null>(() =>
    lockedStudentId ?? localStorage.getItem(STUDENT_SESSION_KEY)
  );
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const effectiveStudentId = selectedChildId ?? lockedStudentId ?? loggedStudentId;
  const [loginInput, setLoginInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const { lang, toggleLang, t } = usePortalLang();
  const [activeTab, setActiveTab] = useState<StudentTab>('track');
  const [nearMeKm, setNearMeKm] = useState<number>(() => {
    const saved = Number(localStorage.getItem(NEAR_ME_DISTANCE_KEY));
    return saved === 0.5 || saved === 1 || saved === 2 ? saved : 1;
  });
  const [roadRoute, setRoadRoute] = useState<RoadRouteResult | null>(null);
  const [osrmOrderedIds, setOsrmOrderedIds] = useState<string[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const lastOsrmFetchRef = useRef<{ at: number; lat: number; lng: number; destKey: string } | null>(null);

  const handleNearMeChange = (km: number) => {
    setNearMeKm(km);
    localStorage.setItem(NEAR_ME_DISTANCE_KEY, String(km));
  };

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, []);

  // Full profile + pickup change request form state (all require Admin approval)
  const [reqStudentName, setReqStudentName] = useState('');
  const [reqParentName, setReqParentName] = useState('');
  const [reqParentPhone, setReqParentPhone] = useState('');
  const [reqEmergencyPhone, setReqEmergencyPhone] = useState('');
  const [reqAddress, setReqAddress] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqPin, setReqPin] = useState<{ lat: number; lng: number } | null>(null);
  const [reqError, setReqError] = useState('');
  const [reqSubmittedBanner, setReqSubmittedBanner] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);

  const student: Student | undefined =
    students.find((s) => s.id === effectiveStudentId) || students[0];
  const todayIso = getIstDateIso(new Date(now));
  const isHolidayToday = Boolean(school.holidays?.includes(todayIso));
  const bus = buses.find((b) => b.id === student?.busId);
  const driver = drivers.find((d) => d.id === bus?.driverId);
  const route = routes.find((r) => r.id === (student?.routeId || bus?.routeId));
  const pickupStop = route?.stops.find((sp) => sp.id === student?.pickupStopId);

  const pickupLat = student?.pickupLat ?? pickupStop?.lat ?? school.lat + 0.004;
  const pickupLng = student?.pickupLng ?? pickupStop?.lng ?? school.lng - 0.004;

  const activeTrip = trips.find((t) => t.busId === bus?.id && t.status === 'running');
  const myAttendance = activeTrip && student ? activeTrip.attendance[student.id] : undefined;
  const myStatus = myAttendance?.status || 'waiting';

  // SEC-04 Core Rule: Parent sees ONLY own assigned bus, ONLY while trip is active (running)
  const isBusActive = Boolean(bus && activeTrip?.status === 'running' && bus.status === 'running');
  const busLat = isBusActive ? bus?.liveLocation?.lat : undefined;
  const busLng = isBusActive ? bus?.liveLocation?.lng : undefined;
  const busGps = getGpsSignalStatus(isBusActive ? bus?.liveLocation : undefined, now);
  const hasLiveFix = student?.parentalConsent?.status === 'granted' &&
    busGps.isLive && busLat !== undefined && busLng !== undefined;
  const liveEtaRoute = hasLiveFix && roadRoute && !roadRoute.isFallback ? roadRoute : null;

  const busOpenAlerts = alerts.filter((a) => !a.resolved && a.busId === bus?.id);
  const myRequests = pickupRequests.filter((r) => r.studentId === student?.id);
  const pastTrips = trips
    .filter((t) => t.status === 'ended' && student && t.attendance[student.id])
    .sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));

  // Determine the live route destination for the student's map
  const liveDestination = useMemo(() => {
    if (!activeTrip) return { lat: pickupLat, lng: pickupLng, label: 'Your Pickup Stop' };
    if (activeTrip.type === 'morning') {
      if (myStatus === 'boarded') {
        return { lat: school.lat, lng: school.lng, label: school.name };
      }
      return { lat: pickupLat, lng: pickupLng, label: pickupStop?.name || 'Your Pickup' };
    }
    return { lat: pickupLat, lng: pickupLng, label: 'Home Drop' };
  }, [activeTrip, myStatus, pickupLat, pickupLng, pickupStop?.name, school.lat, school.lng, school.name]);

  // Mirror the Driver's exact active stop list so Student sees the true stop-by-stop route & ETA
  const busTargetStopsRaw = useMemo(() => {
    if (!bus || !activeTrip) return [];
    const targetStatus = activeTrip.type === 'morning' ? 'waiting' : 'boarded';
    return students
      .filter((s) => s.busId === bus.id || (bus.routeId && s.routeId === bus.routeId))
      .filter((s) => (activeTrip.attendance[s.id]?.status || 'waiting') === targetStatus)
      .map((s) => {
        const sp = route?.stops.find((x) => x.id === s.pickupStopId);
        return {
          id: s.id,
          lat: s.pickupLat ?? sp?.lat ?? school.lat + 0.004,
          lng: s.pickupLng ?? sp?.lng ?? school.lng - 0.004,
        };
      });
  }, [bus, activeTrip, students, route, school.lat, school.lng]);

  const busStopsSetKey = useMemo(
    () =>
      `${bus?.id || ''}|${activeTrip?.type || ''}|${busTargetStopsRaw
        .map((x) => `${x.id}:${x.lat.toFixed(4)},${x.lng.toFixed(4)}`)
        .sort()
        .join('|')}`,
    [bus?.id, activeTrip?.type, busTargetStopsRaw]
  );

  // Run the same OSRM Trip Optimizer as the Driver so stop order matches Driver's pathway
  useEffect(() => {
    if (!hasLiveFix || !activeTrip || busLat === undefined || busLng === undefined || busTargetStopsRaw.length < 2) {
      setOsrmOrderedIds(busTargetStopsRaw.map((x) => x.id));
      return;
    }
    const controller = new AbortController();
    const startLat = activeTrip.type === 'morning' ? busLat : school.lat;
    const startLng = activeTrip.type === 'morning' ? busLng : school.lng;
    const endLat = activeTrip.type === 'morning' ? school.lat : null;
    const endLng = activeTrip.type === 'morning' ? school.lng : null;
    optimizeRoadTripOrder(startLat, startLng, endLat, endLng, busTargetStopsRaw, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted && res) {
          setOsrmOrderedIds(res.orderedIds);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [busStopsSetKey, hasLiveFix]);

  const orderedBusStops = useMemo(() => {
    if (!activeTrip || busTargetStopsRaw.length <= 1) return busTargetStopsRaw;
    if (osrmOrderedIds && osrmOrderedIds.length > 0) {
      const rank = new Map<string, number>();
      osrmOrderedIds.forEach((id, idx) => rank.set(id, idx));
      return [...busTargetStopsRaw].sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id)! : 9999;
        const rb = rank.has(b.id) ? rank.get(b.id)! : 9999;
        return ra - rb;
      });
    }
    return orderStudentsForTrip(busTargetStopsRaw, school.lat, school.lng, activeTrip.type);
  }, [activeTrip, busTargetStopsRaw, osrmOrderedIds, school.lat, school.lng]);

  // Build the exact ordered stop-by-stop waypoints from Bus -> intermediate stops -> Student's destination
  const routeWaypoints = useMemo<[number, number][]>(() => {
    if (busLat === undefined || busLng === undefined) return [];
    const pts: [number, number][] = [[busLat, busLng]];

    if (!activeTrip || !student) {
      pts.push([liveDestination.lat, liveDestination.lng]);
      return pts;
    }

    if (activeTrip.type === 'morning') {
      if (myStatus === 'boarded') {
        orderedBusStops.forEach((st) => pts.push([st.lat, st.lng]));
        pts.push([school.lat, school.lng]);
        return pts;
      }
      const myIdx = orderedBusStops.findIndex((st) => st.id === student.id);
      if (myIdx >= 0) {
        orderedBusStops.slice(0, myIdx + 1).forEach((st) => pts.push([st.lat, st.lng]));
        return pts;
      }
    } else if (myStatus === 'boarded') {
      const myIdx = orderedBusStops.findIndex((st) => st.id === student.id);
      if (myIdx >= 0) {
        orderedBusStops.slice(0, myIdx + 1).forEach((st) => pts.push([st.lat, st.lng]));
        return pts;
      }
    }

    pts.push([liveDestination.lat, liveDestination.lng]);
    return pts;
  }, [
    busLat,
    busLng,
    activeTrip,
    student,
    myStatus,
    orderedBusStops,
    liveDestination.lat,
    liveDestination.lng,
    school.lat,
    school.lng,
  ]);

  const routeWaypointsKey = routeWaypoints
    .map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`)
    .join('|');

  // Fetch true stop-by-stop road-following route + accurate ETA (debounced >=25s or >150m move)
  useEffect(() => {
    if (!hasLiveFix || routeWaypoints.length < 2) {
      lastOsrmFetchRef.current = null;
      setRoadRoute(null);
      return;
    }
    if (busLat !== undefined && busLng !== undefined) {
      const destKey = routeWaypoints
        .slice(1)
        .map(([lt, lg]) => `${lt.toFixed(4)},${lg.toFixed(4)}`)
        .join('|');
      const prev = lastOsrmFetchRef.current;
      const curNow = Date.now();
      if (
        prev &&
        prev.destKey === destKey &&
        curNow - prev.at < 25_000 &&
        getDistanceKm(busLat, busLng, prev.lat, prev.lng) < 0.15
      ) {
        return;
      }
      lastOsrmFetchRef.current = { at: curNow, lat: busLat, lng: busLng, destKey };
    }
    const controller = new AbortController();
    fetchMultiStopRouteSummary(routeWaypoints, 45, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setRoadRoute(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [routeWaypointsKey, hasLiveFix]);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const q = loginInput.trim().toLowerCase();
    const compact = q.replace(/\s+/g, '');
    const match = students.find(
      (s) =>
        s.admissionNo.toLowerCase() === q ||
        s.parentPhone.replace(/\s+/g, '').toLowerCase() === compact ||
        s.name.toLowerCase() === q
    );
    if (!match) {
      setLoginError('No student found with that Admission No. or Parent Phone.');
      return;
    }
    localStorage.setItem(STUDENT_SESSION_KEY, match.id);
    setLoggedStudentId(match.id);
  };

  const quickSignIn = (studentId: string) => {
    localStorage.setItem(STUDENT_SESSION_KEY, studentId);
    setLoggedStudentId(studentId);
  };

  const handleSignOut = () => {
    localStorage.removeItem(STUDENT_SESSION_KEY);
    setLoggedStudentId(null);
    onSignOut?.();
  };

  const handleToggleAbsent = async () => {
    if (!activeTrip || !student) return;
    if (myStatus === 'waiting') {
      await markStudentAttendance(activeTrip.id, student.id, 'absent');
    } else if (myStatus === 'absent') {
      await markStudentAttendance(activeTrip.id, student.id, 'waiting');
    }
  };

  const hasAnyUpdateField = Boolean(
    reqStudentName.trim() ||
      reqParentName.trim() ||
      reqParentPhone.trim() ||
      reqEmergencyPhone.trim() ||
      reqAddress.trim() ||
      reqPin
  );

  const handleSubmitUpdateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError('');
    if (!student || !hasAnyUpdateField) return;
    const cleanReqParentPhone = reqParentPhone ? sanitizePhoneInput(reqParentPhone).trim() : '';
    if (cleanReqParentPhone && !isValidPhone(cleanReqParentPhone)) {
      setReqError('Parent Phone must contain 10–15 digits (no letters).');
      return;
    }
    const cleanReqEmergencyPhone = reqEmergencyPhone
      ? sanitizePhoneInput(reqEmergencyPhone).trim()
      : '';
    if (cleanReqEmergencyPhone && !isValidPhone(cleanReqEmergencyPhone)) {
      setReqError('Emergency Phone must contain 10–15 digits (no letters).');
      return;
    }
    await submitPickupChangeRequest({
      studentId: student.id,
      studentName: student.name,
      requestedBy: `${student.parentName} (Parent)`,
      reason: reqReason.trim() || 'Student profile / pickup update requested',
      ...(reqStudentName.trim() ? { newStudentName: reqStudentName.trim() } : {}),
      ...(reqParentName.trim() ? { newParentName: reqParentName.trim() } : {}),
      ...(cleanReqParentPhone ? { newParentPhone: cleanReqParentPhone } : {}),
      ...(cleanReqEmergencyPhone ? { newEmergencyPhone: cleanReqEmergencyPhone } : {}),
      ...(reqAddress.trim() ? { newAddress: reqAddress.trim() } : {}),
      ...(reqPin ? { newLat: reqPin.lat, newLng: reqPin.lng } : {}),
    });
    setReqStudentName('');
    setReqParentName('');
    setReqParentPhone('');
    setReqEmergencyPhone('');
    setReqAddress('');
    setReqReason('');
    setReqPin(null);
    setReqSubmittedBanner(true);
    window.setTimeout(() => setReqSubmittedBanner(false), 5000);
  };

  // LIGHT-THEMED STUDENT / PARENT LOGIN GATE
  if (!student) {
    return (
      <div className="min-h-[85dvh] flex flex-col justify-center max-w-md mx-auto">
        <div className="bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">Student & Parent Portal</h1>
                <p className="text-xs text-slate-500">{school.name}</p>
              </div>
            </div>
            {onExitStudentMode && (
              <button
                onClick={onExitStudentMode}
                className="min-h-[44px] text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition"
              >
                Admin
              </button>
            )}
          </div>

          <form onSubmit={handleSignIn} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admission No. or Registered Parent Phone
              </label>
              <input
                type="text"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="SDAV-2024-0101 or +91 99001 11223"
                className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition"
                required
              />
            </div>

            {loginError && (
              <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                {loginError}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white font-bold py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm transition"
            >
              <UserCheck className="h-4 w-4" />
              Track My School Bus
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick Demo Sign-In (Dev Only)
              </div>
              <div className="grid grid-cols-1 gap-2">
                {students.map((st) => {
                  const stBus = buses.find((b) => b.id === st.busId);
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => quickSignIn(st.id)}
                      className="min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-indigo-50/60 border border-slate-200 hover:border-indigo-200 text-left transition"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {st.name}{' '}
                          <span className="font-normal text-slate-500">
                            (Class {st.className}-{st.section})
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 font-mono">{st.admissionNo}</div>
                      </div>
                      <span className="text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-lg">
                        {stBus?.busNumber || 'No Bus'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {onOpenDriverMode && (
                <button
                  type="button"
                  onClick={onOpenDriverMode}
                  className="w-full min-h-[44px] mt-2 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                >
                  Switch to Driver Login
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // LEG-01: Require DPDP Notice & Verifiable Parental Consent before tracking portal access
  if (student.parentalConsent?.status !== 'granted') {
    return (
      <ParentalConsentGate
        student={student}
        school={school}
        adminEmail={activeOrg.adminEmail}
        onGrantConsent={(record) => recordParentalConsent(student.id, record)}
        onSignOut={handleSignOut}
      />
    );
  }

  const distToPickupKm =
    hasLiveFix && busLat !== undefined && busLng !== undefined
      ? getDistanceKm(busLat, busLng, pickupLat, pickupLng)
      : null;

  const isApproaching =
    Boolean(activeTrip) &&
    myStatus === 'waiting' &&
    distToPickupKm !== null &&
    distToPickupKm <= nearMeKm;

  const nearMeBadgeLabel =
    nearMeKm === 0.5 ? 'Near (<500m)' : nearMeKm === 2 ? 'Near (<2 km)' : 'Near (<1 km)';

  const relevantAnnouncements = announcements
    .filter((a) => !a.busId || a.busId === bus?.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  // SEC-04: Render ONLY the student's assigned bus, and ONLY while the trip is actively running
  const mapPins: MapPinItem[] = [
    {
      id: 'school',
      lat: school.lat,
      lng: school.lng,
      label: school.name,
      sublabel: 'School Campus',
      kind: 'school',
    },
    {
      id: 'my-pickup',
      lat: pickupLat,
      lng: pickupLng,
      label: pickupStop?.name || 'My Pickup',
      sublabel: student.homeAddress,
      kind: isApproaching ? 'pickup_near' : 'pickup',
    },
    ...(isBusActive && bus && bus.liveLocation?.gpsActive === true
      ? [
          {
            id: bus.id,
            lat: bus.liveLocation.lat,
            lng: bus.liveLocation.lng,
            label: hasLiveFix ? `MY BUS • ${bus.busNumber}` : `LAST KNOWN • ${bus.busNumber}`,
            sublabel: hasLiveFix
              ? `Assigned Bus • ${driver?.name || 'Driver'}${liveEtaRoute ? ` • ETA ~${formatEtaMinutes(liveEtaRoute.durationSeconds)}` : ''}`
              : `Location last updated ${busGps.ageText}. Not live.`,
            kind: 'bus_assigned' as const,
          },
        ]
      : []),
  ];

  const fitBoundsPoints: [number, number][] | undefined =
    busLat !== undefined && busLng !== undefined
      ? [
          [busLat, busLng],
          [liveDestination.lat, liveDestination.lng],
        ]
      : undefined;

  return (
    <div className="space-y-3.5 pb-12">
      {/* FUN-04: Multi-Child Parent Switcher (appears automatically when 2+ siblings share login) */}
      {students.length > 1 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-sm flex items-center gap-1.5 overflow-x-auto">
          <span className="text-xs font-bold text-slate-600 px-2 shrink-0">Children:</span>
          {students.map((child) => (
            <button
              key={child.id}
              type="button"
              onClick={() => setSelectedChildId(child.id)}
              className={`min-h-[44px] shrink-0 px-3 py-2 rounded-xl text-xs font-bold transition ${
                student.id === child.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {child.name} ({child.className}-{child.section})
            </button>
          ))}
        </div>
      )}

      {isHolidayToday && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-3.5 py-2.5 text-xs font-bold">
          School Holiday Today ({todayIso}) — Regular bus shifts are paused.
        </div>
      )}

      {/* Top Student Header Card */}
      <SpotlightCard
        theme="light"
        spotlightColor="rgba(79, 70, 229, 0.12)"
        borderGlow={0.35}
        className="!rounded-3xl !p-4 border border-slate-200"
      >
        <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <BlurText
                  text={student.name}
                  animateBy="words"
                  delay={30}
                  trigger="load"
                  className="text-base font-extrabold text-[#141820] truncate"
                />
                <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                  Class {student.className}-{student.section}
                </span>
              </div>
              <div className="text-xs text-slate-500 truncate mt-0.5">
                {bus
                  ? `${bus.busNumber} (${bus.plate})`
                  : student.busId
                  ? 'Bus Assigned (Off Duty)'
                  : 'No bus assigned'}{' '}
                • {route?.name || 'No route'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              title="Switch English / Hindi"
              className="min-h-[44px] min-w-[44px] text-xs font-extrabold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <button
              onClick={handleSignOut}
              className="min-h-[44px] text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl transition"
            >
              {t.signOut}
            </button>
          </div>
        </div>

        {/* Live Attendance & ETA Status Banner */}
        {!student.busId ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-600">
            No school bus is assigned yet. Please contact the School Transport Desk.
          </div>
        ) : !bus || !activeTrip ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-800">
                {bus ? `${bus.busNumber} is Currently Off Duty` : 'School Bus is Currently Off Duty'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Morning {school.morningWindowStart}–{school.morningWindowEnd} • Afternoon{' '}
                {school.afternoonWindowStart}–{school.afternoonWindowEnd}
              </div>
            </div>
            <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 shrink-0">
              Standby
            </span>
          </div>
        ) : myStatus === 'dropped' ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <div className="text-xs font-extrabold text-emerald-950">
                  Safely Dropped {activeTrip.type === 'morning' ? `at ${school.name}` : 'at Home'}
                </div>
                <div className="text-xs text-emerald-700 mt-0.5">
                  {myAttendance?.outTime
                    ? `Confirmed at ${new Date(myAttendance.outTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Confirmed by driver'}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-emerald-600 text-white shrink-0">
              Safe
            </span>
          </div>
        ) : myStatus === 'boarded' ? (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <BusIcon className="h-5 w-5 text-blue-600 shrink-0" />
              <div>
                <div className="text-xs font-extrabold text-blue-950">
                  On Board {bus.busNumber}
                  {liveEtaRoute ? ` • ETA to ${liveDestination.label}: ~${formatEtaMinutes(liveEtaRoute.durationSeconds)}` : ''}
                </div>
                <div className="text-xs text-blue-700 mt-0.5">
                  {myAttendance?.inTime
                    ? `Boarded at ${new Date(myAttendance.inTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'On bus'}
                  {liveEtaRoute ? ` • ${formatDistance(liveEtaRoute.distanceMeters / 1000)} by route` : ' • Live ETA unavailable'}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-full bg-blue-600 text-white shrink-0">
              On Bus
            </span>
          </div>
        ) : myStatus === 'absent' ? (
          <div className="bg-slate-100 border border-slate-300 rounded-2xl p-3.5 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                Marked Absent for {activeTrip.type} shift
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Driver has been notified to skip this pickup stop.
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleAbsent}
              className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        ) : (
          <div
            className={`rounded-2xl p-3.5 border flex items-center justify-between gap-2 ${
              isApproaching
                ? 'bg-amber-50 border-amber-300'
                : 'bg-indigo-50/70 border-indigo-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Navigation
                className={`h-5 w-5 shrink-0 ${
                  isApproaching ? 'text-amber-600' : 'text-indigo-600'
                }`}
              />
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  {liveEtaRoute
                    ? `${bus.busNumber} reaches you in ~${formatEtaMinutes(liveEtaRoute.durationSeconds)}`
                    : hasLiveFix
                    ? `${bus.busNumber} is on the way`
                    : 'Trip in progress · live location unavailable'}
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {liveEtaRoute
                    ? `${formatDistance(liveEtaRoute.distanceMeters / 1000)} along bus route`
                    : distToPickupKm !== null
                    ? `${formatDistance(distToPickupKm)} away`
                    : 'Waiting for live GPS'}
                  {isApproaching ? ' • Please be ready at your stop!' : ''}
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full shrink-0 ${
                isApproaching
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-indigo-600 text-white'
              }`}
            >
              {isApproaching ? nearMeBadgeLabel : hasLiveFix ? 'En Route' : 'No Live ETA'}
            </span>
          </div>
        )}
        </div>
      </SpotlightCard>

      {/* Bus Delay / Breakdown Alerts for Parent */}
      {busOpenAlerts.length > 0 && (
        <div className="space-y-2">
          {busOpenAlerts.map((alt) => (
            <div
              key={alt.id}
              className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-xs text-amber-950 flex items-start gap-2.5"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-extrabold uppercase text-xs text-amber-800">
                  {alt.type.replace('_', ' ')} Notice
                </div>
                <div className="mt-0.5">{alt.message}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* School Announcements Inbox */}
      {relevantAnnouncements.length > 0 && (
        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5 space-y-2 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-950">
              <Megaphone className="h-4 w-4 text-indigo-600 shrink-0" />
              School Announcements
            </div>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
              {relevantAnnouncements.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {relevantAnnouncements.slice(0, 3).map((ann) => (
              <div
                key={ann.id}
                className="bg-white/90 border border-indigo-100 rounded-xl px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">{ann.title}</span>
                  <span className="text-xs text-slate-500 shrink-0">
                    {new Date(ann.createdAt).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
                <p className="text-slate-600 mt-0.5">{ann.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-Tab Switcher */}
      <div className="grid grid-cols-3 gap-1.5 bg-white border border-slate-200 p-1.5 rounded-2xl shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('track')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'track'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <MapIcon className="h-4 w-4" />
          {t.liveTrack}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'requests'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileEdit className="h-4 w-4" />
          {t.updateReq}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition ${
            activeTab === 'info'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <History className="h-4 w-4" />
          {t.busAndLog}
        </button>
      </div>

      {/* TAB 1: TRACKING MAP (ASSIGNED BUS ONLY) */}
      {activeTab === 'track' && (
        <div className="space-y-3">
          <SpotlightCard
            theme="light"
            spotlightColor="rgba(79, 70, 229, 0.11)"
            borderGlow={0.3}
            className="!rounded-2xl !p-3 border border-[#E6E1D6] shadow-sm"
          >
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#141820]">
                  <StatusMark decorative status={hasLiveFix ? 'running' : 'pending'} progress={1} color={hasLiveFix ? '#047857' : '#D97706'} size={14} />
                  <ShinyText text="Live Bus Tracking" color="#141820" shineColor="#4f46e5" speed={3.2} className="text-xs font-extrabold" />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />{' '}
                    {isBusActive && bus
                      ? `Your Bus (${bus.busNumber})`
                      : 'Live bus location appears only while trip is active'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isBusActive && bus && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-xl border ${
                      busGps.state === 'live'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : busGps.state === 'delayed'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {busGps.isLive ? (
                      <Wifi className="h-3 w-3" />
                    ) : (
                      <WifiOff className="h-3 w-3" />
                    )}
                    {busGps.label} • {busGps.ageText}
                  </span>
                )}
                {liveEtaRoute && (
                  <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-xl">
                    ~{formatEtaMinutes(liveEtaRoute.durationSeconds)}
                  </span>
                )}
              </div>
            </div>

            <LeafletMap
              center={[busLat ?? pickupLat, busLng ?? pickupLng]}
              zoom={14}
              pins={mapPins}
              activeRoutePolyline={liveEtaRoute?.coordinates}
              fitBoundsPoints={fitBoundsPoints}
              fitKey={`student-${bus?.id || ''}-${liveDestination.label}`}
              className="h-[340px] sm:h-[400px] w-full rounded-xl overflow-hidden border border-slate-200"
            />

            {/* Near Me Alert Distance Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
              <span className="text-xs font-semibold text-slate-600">
                &ldquo;Near Me&rdquo; alert distance
              </span>
              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {NEAR_ME_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleNearMeChange(opt.value)}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-bold transition ${
                      nearMeKm === opt.value
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          </SpotlightCard>

          {/* Assigned Bus, Driver & Attendant Trust Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Bus Plate</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {bus
                    ? `${bus.busNumber} • ${bus.plate}`
                    : student.busId
                    ? 'Shown on Duty'
                    : 'Unassigned'}
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Driver</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {driver?.name || (student.busId ? 'Shown on Duty' : 'Unassigned')}
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Attendant</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {bus?.attendantName || (student.busId && !bus ? 'Shown on Duty' : 'Not listed')}
                </div>
                {bus?.attendantPhone && (
                  <a
                    href={`tel:${bus.attendantPhone.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800 mt-0.5"
                  >
                    <Phone className="h-3 w-3" />
                    {bus.attendantPhone}
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Parent Quick Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            {driver ? (
              <a
                href={`tel:${driver.phone.replace(/\s+/g, '')}`}
                className="min-h-[44px] flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold shadow-sm transition"
              >
                <Phone className="h-4 w-4 text-emerald-600 shrink-0" />
                {t.callDriver} ({driver.name.split(' ')[0]})
              </a>
            ) : (
              <div className="min-h-[44px] flex items-center justify-center py-3.5 px-3 rounded-2xl bg-slate-100 text-slate-500 text-xs font-semibold">
                {student.busId ? 'Bus Currently Off Duty' : 'No Driver Assigned'}
              </div>
            )}

            <ClickSpark sparkColor="#e11d48" sparkRadius={14}>
              <button
                type="button"
                disabled={!activeTrip || (myStatus !== 'waiting' && myStatus !== 'absent')}
                onClick={handleToggleAbsent}
                className={`w-full min-h-[44px] flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl text-xs font-bold border shadow-sm transition disabled:opacity-45 cursor-pointer ${
                  myStatus === 'absent'
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-white hover:bg-rose-50 border-slate-200 text-rose-700'
                }`}
              >
                <CalendarX2 className="h-4 w-4 shrink-0" />
                {myStatus === 'absent' ? t.undoAbsent : t.markAbsentToday}
              </button>
            </ClickSpark>

            {school.phone && (
              <a
                href={`tel:${school.phone.replace(/\s+/g, '')}`}
                className="col-span-2 min-h-[44px] flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-900 text-xs font-bold shadow-sm transition"
              >
                <School className="h-4 w-4 text-blue-600 shrink-0" />
                Call School ({school.phone})
              </a>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: PROFILE & PICKUP UPDATE REQUEST (ADMIN APPROVAL REQUIRED) */}
      {activeTab === 'requests' && (
        <div className="space-y-3">
          {reqSubmittedBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl p-3.5 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              Update request sent! Changes will apply only after School Admin approves.
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Request Profile or Pickup Change
                </h2>
                <p className="text-[11px] text-slate-500">
                  Fill only the fields you want to change. Admin must approve before updating.
                </p>
              </div>
              <Lock className="h-4 w-4 text-amber-600 shrink-0" />
            </div>

            <form onSubmit={handleSubmitUpdateRequest} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Student Name (current: {student.name})
                  </label>
                  <input
                    type="text"
                    value={reqStudentName}
                    onChange={(e) => setReqStudentName(e.target.value)}
                    placeholder="Leave blank if unchanged"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Parent Name (current: {student.parentName})
                  </label>
                  <input
                    type="text"
                    value={reqParentName}
                    onChange={(e) => setReqParentName(e.target.value)}
                    placeholder="Leave blank if unchanged"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Parent Phone (current: {student.parentPhone})
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={reqParentPhone}
                    onChange={(e) => setReqParentPhone(sanitizePhoneInput(e.target.value))}
                    placeholder="+91 ..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Emergency Phone (current: {student.emergencyPhone || 'None'})
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={reqEmergencyPhone}
                    onChange={(e) => setReqEmergencyPhone(sanitizePhoneInput(e.target.value))}
                    placeholder="+91 ..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  New Home Address (current: {student.homeAddress})
                </label>
                <input
                  type="text"
                  value={reqAddress}
                  onChange={(e) => setReqAddress(e.target.value)}
                  placeholder="Leave blank if address is unchanged"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-600">
                    Optional: Tap map to request a new pickup pin
                  </span>
                  {reqPin && (
                    <button
                      type="button"
                      onClick={() => setReqPin(null)}
                      className="min-h-[44px] inline-flex items-center px-2 text-rose-600 font-semibold"
                    >
                      Clear Pin
                    </button>
                  )}
                </div>
                <LeafletMap
                  center={[reqPin?.lat ?? pickupLat, reqPin?.lng ?? pickupLng]}
                  zoom={14}
                  pins={[
                    {
                      id: 'current-pin',
                      lat: pickupLat,
                      lng: pickupLng,
                      label: 'Current Pickup',
                      kind: 'pickup',
                    },
                    ...(reqPin
                      ? [
                          {
                            id: 'new-pin',
                            lat: reqPin.lat,
                            lng: reqPin.lng,
                            label: 'Requested New Pin',
                            kind: 'pickup_near' as const,
                          },
                        ]
                      : []),
                  ]}
                  onMapClick={(lat, lng) => setReqPin({ lat, lng })}
                  className="h-44 w-full rounded-xl overflow-hidden border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Reason for Update
                </label>
                <input
                  type="text"
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="e.g. Changed phone number / shifted house"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {reqError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {reqError}
                </div>
              )}

              <button
                type="submit"
                disabled={!hasAnyUpdateField}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-bold transition"
              >
                <Send className="h-3.5 w-3.5" />
                Send Request for Admin Approval
              </button>
            </form>
          </div>

          {/* Request History */}
          {myRequests.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-sm">
              <h3 className="text-xs font-extrabold text-slate-900">Your Submitted Requests</h3>
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs flex items-start justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    {req.newStudentName && (
                      <div className="font-semibold text-slate-800">
                        Name → {req.newStudentName}
                      </div>
                    )}
                    {req.newParentPhone && (
                      <div className="font-semibold text-slate-800">
                        Phone → {req.newParentPhone}
                      </div>
                    )}
                    {req.newAddress && (
                      <div className="font-semibold text-slate-800">
                        Address → {req.newAddress}
                      </div>
                    )}
                    {req.newLat !== undefined && req.newLng !== undefined && (
                      <div className="text-[11px] text-blue-700 font-mono">
                        New Pickup Pin ({req.newLat.toFixed(4)}, {req.newLng.toFixed(4)})
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500">{req.reason}</div>
                  </div>
                  <span
                    className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                      req.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : req.status === 'rejected'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: BUS DETAILS & TRIP HISTORY */}
      {activeTab === 'info' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
            <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <BusIcon className="h-4 w-4 text-indigo-600" />
              Assigned Transport Details
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Bus</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {bus ? `${bus.busNumber} • ${bus.plate}` : 'Unassigned'}
                </div>
                <div className="text-xs text-slate-500">{bus?.model}</div>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Driver</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {driver?.name || 'Unassigned'}
                </div>
                <div className="text-xs text-slate-500">{driver?.phone}</div>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Pickup Stop</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {pickupStop?.name || 'Custom Pin'}
                </div>
                <div className="text-xs text-slate-500">
                  {pickupStop ? `ETA ${pickupStop.expectedTime}` : student.homeAddress}
                </div>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5">
                <div className="text-xs uppercase text-slate-500 font-semibold">Campus</div>
                <div className="font-bold text-slate-900 mt-0.5 flex items-center gap-1">
                  <School className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span className="truncate">{school.name}</span>
                </div>
                <div className="text-xs text-slate-500 truncate">{school.address}</div>
              </div>
            </div>
          </div>

          {/* Privacy & Parental Consent (DPDP Act 2023) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Parental Consent &amp; Data Privacy
              </h3>
              <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                Granted
              </span>
            </div>
            <div className="text-xs text-slate-600 space-y-0.5">
              <div>
                Guardian: <strong className="text-slate-900">{student.parentalConsent.guardianName}</strong>{' '}
                • Notice <span className="font-mono">{student.parentalConsent.noticeVersion}</span>
              </div>
              {student.parentalConsent.grantedAt && (
                <div className="text-xs text-slate-500">
                  Recorded on {new Date(student.parentalConsent.grantedAt).toLocaleDateString()}
                </div>
              )}
            </div>
            {!confirmWithdraw ? (
              <button
                type="button"
                onClick={() => setConfirmWithdraw(true)}
                className="min-h-[44px] inline-flex items-center text-xs font-semibold text-rose-700 hover:text-rose-800 underline"
              >
                Withdraw Parental Consent
              </button>
            ) : (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 space-y-2 text-xs text-rose-900">
                <div>
                  Withdrawing consent immediately pauses live bus tracking for{' '}
                  <strong>{student.name}</strong>. Continue?
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmWithdraw(false)}
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setConfirmWithdraw(false);
                      await recordParentalConsent(student.id, {
                        ...student.parentalConsent!,
                        status: 'withdrawn',
                        withdrawnAt: Date.now(),
                      });
                    }}
                    className="min-h-[44px] px-3 py-2 rounded-lg bg-rose-600 text-white font-bold"
                  >
                    Confirm Withdrawal
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Past Trips Log */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5 shadow-sm">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600" />
              Completed Trips ({pastTrips.length})
            </h3>
            {pastTrips.length === 0 ? (
              <p className="text-xs text-slate-500 py-3 text-center">
                Completed trip logs will appear here once trips finish.
              </p>
            ) : (
              <div className="space-y-2">
                {pastTrips.map((trp) => {
                  const att = trp.attendance[student.id];
                  return (
                    <div
                      key={trp.id}
                      className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-slate-900 capitalize">
                          {trp.type} Shift
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {att?.inTime
                            ? `In ${new Date(att.inTime).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : 'Not boarded'}
                          {att?.outTime
                            ? ` • Out ${new Date(att.outTime).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}`
                            : ''}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <ShieldCheck className="h-3 w-3" />
                        {att?.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
