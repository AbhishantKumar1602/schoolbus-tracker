import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BatteryWarning,
  Bus as BusIcon,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FlaskConical,
  ListChecks,
  LocateFixed,
  Lock,
  LogIn,
  LogOut,
  Navigation,
  Phone,
  Play,
  RotateCcw,
  School,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { waitForPendingWrites } from 'firebase/firestore';
import { LeafletMap, type MapPinItem } from '../components/LeafletMap';
import BlurText from '../components/reactbits/BlurText';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import StatusMark from '../components/reactbits/StatusMark';
import { db } from '../services/firebase';
import { useTransport } from '../services/realtimeStore';
import type { AttendanceStatus, Driver, Student, TripType } from '../types/models';
import { formatDistance, getDistanceKm } from '../utils/geo';
import { getGpsSignalStatus } from '../utils/gpsStatus';
import type { IncidentReceipt } from '../utils/incidentDelivery';
import { usePortalLang, type PortalLang } from '../utils/i18n';
import { useEscapeKey } from '../utils/useEscapeKey';
import {
  fetchMultiStopRoadRoute,
  fetchRoadRoute,
  formatEtaMinutes,
  optimizeRoadTripOrder,
  orderStudentsForTrip,
  type RoadRouteResult,
} from '../utils/routing';

const DRIVER_SESSION_KEY = 'schoolbus_driver_session_v1';
const DRIVER_TRACKING_CONSENT_KEY = 'schoolbus_driver_tracking_consent_v1';
const IS_DEV = import.meta.env.DEV;
const SOS_HOLD_MS = 2000;

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

type BottomSheetTab = 'stops' | 'log';
type IncidentKind = 'sos' | 'breakdown' | 'delay';

interface DriverDutyPageProps {
  isStandalone?: boolean;
  lockedDriverId?: string;
  onExitDriverMode?: () => void;
  onSignOut?: () => void;
}

interface UndoAction {
  tripId: string;
  studentId: string;
  studentName: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
}

type NavTarget =
  | {
      kind: 'student';
      student: Student;
      name: string;
      subtitle: string;
      lat: number;
      lng: number;
    }
  | {
      kind: 'school';
      name: string;
      subtitle: string;
      lat: number;
      lng: number;
    };

function getDefaultShift(afternoonStart: string): TripType {
  const [hh, mm] = afternoonStart.split(':').map(Number);
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const afternoonMins = (Number.isFinite(hh) ? hh : 12) * 60 + (Number.isFinite(mm) ? mm : 0);
  return nowMins >= afternoonMins - 60 ? 'afternoon' : 'morning';
}

function playProximityChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.2);
    });
  } catch {
    // ignore audio autoplay restrictions
  }
}

function speakAnnouncement(text: string, lang: PortalLang = 'en') {
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 1.0;
      utter.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore speech synthesis restrictions
  }
}

export const DriverDutyPage: React.FC<DriverDutyPageProps> = ({
  isStandalone = false,
  lockedDriverId,
  onExitDriverMode,
  onSignOut,
}) => {
  const {
    buses,
    drivers,
    routes,
    students,
    trips,
    alerts,
    school,
    startTrip,
    markStudentAttendance,
    endTripWithSafety,
    updateBusLiveLocation,
    setBusGpsActive,
    reportDriverIncident,
    watchIncidentAcknowledgement,
    recordDriverTrackingConsent,
  } = useTransport();

  const [loggedDriverId, setLoggedDriverId] = useState<string | null>(() => {
    if (lockedDriverId) return lockedDriverId;
    if (!isStandalone) return null;
    return localStorage.getItem(DRIVER_SESSION_KEY);
  });

  const effectiveDriverId = lockedDriverId ?? loggedDriverId;
  const [loginInput, setLoginInput] = useState('');
  const [loginError, setLoginError] = useState('');

  const [adminPreviewBusId, setAdminPreviewBusId] = useState<string>(buses[0]?.id || '');
  const [tripType, setTripType] = useState<TripType>(() =>
    getDefaultShift(school.afternoonWindowStart)
  );
  const [bottomTab, setBottomTab] = useState<BottomSheetTab>('stops');
  const [gpsStreamOn, setGpsStreamOn] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const { lang, toggleLang, t } = usePortalLang();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [testMode, setTestMode] = useState(false);
  const activeTestMode = IS_DEV && testMode;
  const [confirmFarDrop, setConfirmFarDrop] = useState(false);
  const [safetyModalOpen, setSafetyModalOpen] = useState(false);
  const [walkthroughChecked, setWalkthroughChecked] = useState(false);
  const [trackingConsentOpen, setTrackingConsentOpen] = useState(false);
  const [trackingConsentAccepted, setTrackingConsentAccepted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DRIVER_TRACKING_CONSENT_KEY) === 'accepted_v1';
    } catch {
      return false;
    }
  });
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [incidentKind, setIncidentKind] = useState<IncidentKind>('sos');
  const [incidentNote, setIncidentNote] = useState('');
  const [incidentBanner, setIncidentBanner] = useState<string | null>(null);
  const [incidentSending, setIncidentSending] = useState(false);
  const incidentSendingRef = useRef(false);
  const [sosReceipt, setSosReceipt] = useState<IncidentReceipt | null>(null);
  const [sosAcknowledged, setSosAcknowledged] = useState(false);

  useEffect(() => {
    if (!sosReceipt || sosReceipt.delivery === 'preview' || sosReceipt.delivery === 'unconfirmed') return;
    return watchIncidentAcknowledgement(sosReceipt.id, () => setSosAcknowledged(true));
  }, [sosReceipt, watchIncidentAcknowledgement]);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const [preTripModalOpen, setPreTripModalOpen] = useState(false);
  const [preTripChecks, setPreTripChecks] = useState({
    tyresBrakes: false,
    firstAid: false,
    fireExtinguisher: false,
    attendantPresent: false,
  });
  const [sosHoldProgress, setSosHoldProgress] = useState(0);
  const [sosHolding, setSosHolding] = useState(false);
  const [drivingModeOverridden, setDrivingModeOverridden] = useState(false);
  const [lowBatteryPct, setLowBatteryPct] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEscapeKey(incidentModalOpen && !incidentSending, () => setIncidentModalOpen(false));
  useEscapeKey(safetyModalOpen, () => setSafetyModalOpen(false));
  useEscapeKey(trackingConsentOpen, () => setTrackingConsentOpen(false));
  useEscapeKey(preTripModalOpen, () => setPreTripModalOpen(false));

  // Route optimization & manual stop-order state
  const [osrmOrderedIds, setOsrmOrderedIds] = useState<string[] | null>(null);
  const [manualOrderIds, setManualOrderIds] = useState<string[] | null>(null);
  const [optimizingOrder, setOptimizingOrder] = useState(false);

  const [manualNavTarget, setManualNavTarget] = useState<NavTarget | null>(null);
  const [roadRoute, setRoadRoute] = useState<RoadRouteResult | null>(null);
  const [upcomingRouteCoords, setUpcomingRouteCoords] = useState<[number, number][]>([]);
  const [routeLoading, setRouteLoading] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastGpsPushAtRef = useRef<number>(0);
  const lastOsrmFetchRef = useRef<{ at: number; lat: number; lng: number; targetKey: string } | null>(null);
  const alertedNearIdsRef = useRef<Set<string>>(new Set());
  const undoTimerRef = useRef<number | null>(null);
  const sosHoldTimerRef = useRef<number | null>(null);
  const sosHoldStartRef = useRef<number>(0);

  const loggedDriver: Driver | undefined = isStandalone
    ? drivers.find((d) => d.id === effectiveDriverId)
    : undefined;

  const bus = isStandalone
    ? buses.find((b) => b.driverId === loggedDriver?.id || b.id === loggedDriver?.assignedBusId)
    : buses.find((b) => b.id === adminPreviewBusId) || buses[0];

  const driver = isStandalone ? loggedDriver : drivers.find((d) => d.id === bus?.driverId);
  const isLicenseExpired = Boolean(
    driver?.licenseExpiry && new Date(`${driver.licenseExpiry}T23:59:59`).getTime() < Date.now()
  );
  const expiredBusDocs = useMemo(() => {
    if (!bus) return [];
    const docFields: Array<{ key: 'fitnessExpiry' | 'insuranceExpiry' | 'pucExpiry' | 'permitExpiry'; label: string }> = [
      { key: 'fitnessExpiry', label: 'Fitness Certificate' },
      { key: 'insuranceExpiry', label: 'Insurance' },
      { key: 'pucExpiry', label: 'PUC' },
      { key: 'permitExpiry', label: 'Permit' },
    ];
    const now = Date.now();
    return docFields
      .filter(({ key }) => {
        const val = bus[key];
        return Boolean(val && new Date(`${val}T23:59:59`).getTime() < now);
      })
      .map(({ key, label }) => ({ label, date: bus[key]! }));
  }, [bus]);
  const hasExpiredBusDocs = expiredBusDocs.length > 0;
  const isStartDutyBlocked = isLicenseExpired || hasExpiredBusDocs;

  const route = routes.find((r) => r.id === bus?.routeId);
  const runningBusTrip = trips.find(
    (t) => t.busId === bus?.id && t.status === 'running'
  );
  const lastAutoSyncedTripIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (runningBusTrip && lastAutoSyncedTripIdRef.current !== runningBusTrip.id) {
      lastAutoSyncedTripIdRef.current = runningBusTrip.id;
      if (runningBusTrip.type !== tripType) {
        setTripType(runningBusTrip.type);
      }
    }
  }, [runningBusTrip, tripType]);

  const activeTrip = trips.find(
    (t) => t.busId === bus?.id && t.type === tripType && t.status === 'running'
  );
  const isOnDuty = Boolean(activeTrip);
  const currentSpeedKmh = bus?.liveLocation?.speedKmh ?? 0;
  const isDrivingMode = isOnDuty && currentSpeedKmh > 10 && !drivingModeOverridden;

  const busRef = useRef(bus);
  const isOnDutyRef = useRef(isOnDuty);
  const updateLocRef = useRef(updateBusLiveLocation);
  const setGpsActiveRef = useRef(setBusGpsActive);
  busRef.current = bus;
  isOnDutyRef.current = isOnDuty;
  updateLocRef.current = updateBusLiveLocation;
  setGpsActiveRef.current = setBusGpsActive;

  const busLat = bus?.liveLocation?.lat ?? school.lat + 0.008;
  const busLng = bus?.liveLocation?.lng ?? school.lng - 0.006;
  const hasFreshDriverFix = isOnDuty && getGpsSignalStatus(bus?.liveLocation, nowMs).isLive;
  const liveDriverRoute = hasFreshDriverFix && roadRoute && !roadRoute.isFallback ? roadRoute : null;

  // A heartbeat must acquire a new fix, not refresh the timestamp on cached coordinates.
  const refreshLiveFix = () => {
    if (
      !isOnDutyRef.current || watchIdRef.current === null ||
      document.visibilityState !== 'visible' || !navigator.onLine || !('geolocation' in navigator)
    ) return;
    const requestedBusId = busRef.current?.id;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const currentBus = busRef.current;
        const now = Date.now();
        if (!currentBus || currentBus.id !== requestedBusId || !isOnDutyRef.current ||
          watchIdRef.current === null || document.visibilityState !== 'visible' || !navigator.onLine ||
          now - lastGpsPushAtRef.current < 5000 || now - pos.timestamp > 5000) return;
        lastGpsPushAtRef.current = now;
        void updateLocRef.current(
          currentBus.id,
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6)),
          'running',
          pos.coords.speed !== null && pos.coords.speed >= 0 ? Math.round(pos.coords.speed * 3.6) : undefined,
          Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : undefined,
          true
        ).catch(() => { /* A failed write must not refresh the remote GPS indicator. */ });
      },
      () => { /* The last known fix will age out naturally. */ },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }
    );
  };

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      refreshLiveFix();
      if (db) {
        waitForPendingWrites(db)
          .then(() => setPendingOfflineCount(0))
          .catch(() => {});
      } else {
        setPendingOfflineCount(0);
      }
    };
    const goOffline = () => setIsOnline(false);
    // FUN-01: Immediately re-ping GPS when driver returns from Google Maps / screen lock
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && isOnDutyRef.current && 'geolocation' in navigator) {
        if ('wakeLock' in navigator) {
          (
            navigator as unknown as {
              wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
            }
          ).wakeLock
            .request('screen')
            .catch(() => {});
        }
        refreshLiveFix();
      }
    };
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const routeStudentsWithCoords = useMemo(() => {
    if (!bus) return [];
    const list = students.filter(
      (s) => s.busId === bus.id || (bus.routeId && s.routeId === bus.routeId)
    );
    return list.map((st) => {
      const stop = route?.stops.find((sp) => sp.id === st.pickupStopId);
      const lat = st.pickupLat ?? stop?.lat ?? school.lat + 0.004;
      const lng = st.pickupLng ?? stop?.lng ?? school.lng - 0.004;
      const distKm = getDistanceKm(busLat, busLng, lat, lng);
      return {
        student: st,
        lat,
        lng,
        distKm,
        stopName: stop?.name,
      };
    });
  }, [students, bus, route, busLat, busLng, school.lat, school.lng]);

  const schoolDistKm = getDistanceKm(busLat, busLng, school.lat, school.lng);

  // Raw waiting & boarded lists
  const rawWaiting = useMemo(
    () =>
      routeStudentsWithCoords.filter(
        (item) => (activeTrip?.attendance[item.student.id]?.status || 'waiting') === 'waiting'
      ),
    [routeStudentsWithCoords, activeTrip?.attendance]
  );

  const rawBoarded = useMemo(
    () =>
      routeStudentsWithCoords.filter(
        (item) => activeTrip?.attendance[item.student.id]?.status === 'boarded'
      ),
    [routeStudentsWithCoords, activeTrip?.attendance]
  );

  const droppedCount = routeStudentsWithCoords.filter(
    (item) => activeTrip?.attendance[item.student.id]?.status === 'dropped'
  ).length;

  // Apply ordering priority: Manual Order -> OSRM Road-Optimized Order -> Corridor Fallback
  const applyOrder = <T extends { student: Student; lat: number; lng: number }>(
    items: T[],
    shift: TripType
  ): T[] => {
    const preferredIds = manualOrderIds ?? osrmOrderedIds;
    if (preferredIds && preferredIds.length > 0) {
      const rank = new Map<string, number>();
      preferredIds.forEach((id, idx) => rank.set(id, idx));
      return [...items].sort((a, b) => {
        const ra = rank.has(a.student.id) ? rank.get(a.student.id)! : 9999;
        const rb = rank.has(b.student.id) ? rank.get(b.student.id)! : 9999;
        return ra - rb;
      });
    }
    return orderStudentsForTrip(items, school.lat, school.lng, shift);
  };

  const waitingList = useMemo(
    () => applyOrder(rawWaiting, 'morning'),
    [rawWaiting, manualOrderIds, osrmOrderedIds, school.lat, school.lng]
  );

  const boardedList = useMemo(
    () => applyOrder(rawBoarded, tripType),
    [rawBoarded, manualOrderIds, osrmOrderedIds, school.lat, school.lng, tripType]
  );

  const roadTargetList = tripType === 'morning' ? waitingList : boardedList;
  const nearby1Km = roadTargetList.filter((item) => item.distKm <= 1.0);

  const nearestStopDistKm = useMemo(() => {
    if (roadTargetList.length > 0) {
      return Math.min(...roadTargetList.map((item) => item.distKm));
    }
    return tripType === 'morning' ? schoolDistKm : Infinity;
  }, [roadTargetList, tripType, schoolDistKm]);
  const nearestStopDistKmRef = useRef(nearestStopDistKm);
  nearestStopDistKmRef.current = nearestStopDistKm;

  // Stable key of student stops for OSRM real-road Trip Optimization (fixed Start = Bus, End = School)
  const stopsSetKey = useMemo(() => {
    const raw = tripType === 'morning' ? rawWaiting : rawBoarded;
    return `${bus?.id || ''}|${tripType}|${raw
      .map((x) => `${x.student.id}:${x.lat.toFixed(4)},${x.lng.toFixed(4)}`)
      .sort()
      .join('|')}`;
  }, [bus?.id, tripType, rawWaiting, rawBoarded]);

  const runRoadOptimization = (clearManual = false) => {
    if (clearManual) setManualOrderIds(null);
    const raw = tripType === 'morning' ? rawWaiting : rawBoarded;
    if (raw.length < 2) {
      setOsrmOrderedIds(raw.map((r) => r.student.id));
      return;
    }
    const controller = new AbortController();
    setOptimizingOrder(true);
    const startLat = tripType === 'morning' ? busLat : school.lat;
    const startLng = tripType === 'morning' ? busLng : school.lng;
    const endLat = tripType === 'morning' ? school.lat : null;
    const endLng = tripType === 'morning' ? school.lng : null;

    optimizeRoadTripOrder(
      startLat,
      startLng,
      endLat,
      endLng,
      raw.map((r) => ({ id: r.student.id, lat: r.lat, lng: r.lng })),
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          if (res) setOsrmOrderedIds(res.orderedIds);
          setOptimizingOrder(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setOptimizingOrder(false);
      });
  };

  // Auto-optimize stop order via real roads whenever the bus/shift/student set changes
  useEffect(() => {
    if (manualOrderIds) return;
    const raw = tripType === 'morning' ? rawWaiting : rawBoarded;
    if (raw.length < 2) {
      setOsrmOrderedIds(raw.map((r) => r.student.id));
      return;
    }
    const controller = new AbortController();
    setOptimizingOrder(true);
    const startLat = tripType === 'morning' ? busLat : school.lat;
    const startLng = tripType === 'morning' ? busLng : school.lng;
    const endLat = tripType === 'morning' ? school.lat : null;
    const endLng = tripType === 'morning' ? school.lng : null;

    optimizeRoadTripOrder(
      startLat,
      startLng,
      endLat,
      endLng,
      raw.map((r) => ({ id: r.student.id, lat: r.lat, lng: r.lng })),
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) {
          if (res) setOsrmOrderedIds(res.orderedIds);
          setOptimizingOrder(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setOptimizingOrder(false);
      });
    return () => controller.abort();
  }, [stopsSetKey]);

  const moveStopOrder = (studentId: string, direction: 'up' | 'down') => {
    const currentIds = roadTargetList.map((x) => x.student.id);
    const idx = currentIds.indexOf(studentId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= currentIds.length) return;
    const next = [...currentIds];
    [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
    setManualOrderIds(next);
  };

  // Active navigation target: manual focus if set, otherwise Stop #1, otherwise School
  const effectiveNavTarget: NavTarget | null = useMemo(() => {
    if (manualNavTarget) {
      if (manualNavTarget.kind === 'school') return manualNavTarget;
      const stillActive = roadTargetList.find((x) => x.student.id === manualNavTarget.student.id);
      if (stillActive) {
        return {
          kind: 'student',
          student: stillActive.student,
          name: stillActive.student.name,
          subtitle: stillActive.stopName || stillActive.student.homeAddress,
          lat: stillActive.lat,
          lng: stillActive.lng,
        };
      }
    }
    const nextStop = roadTargetList[0];
    if (nextStop) {
      return {
        kind: 'student',
        student: nextStop.student,
        name: nextStop.student.name,
        subtitle: nextStop.stopName || nextStop.student.homeAddress,
        lat: nextStop.lat,
        lng: nextStop.lng,
      };
    }
    if (tripType === 'morning') {
      return {
        kind: 'school',
        name: school.name,
        subtitle: school.address,
        lat: school.lat,
        lng: school.lng,
      };
    }
    return null;
  }, [manualNavTarget, roadTargetList, tripType, school.name, school.address, school.lat, school.lng]);

  const groupWaitingAtActiveStop = useMemo(() => {
    if (!isOnDuty || tripType !== 'morning' || effectiveNavTarget?.kind !== 'student') return [];
    return waitingList.filter(
      (item) => getDistanceKm(item.lat, item.lng, effectiveNavTarget.lat, effectiveNavTarget.lng) <= 0.15
    );
  }, [isOnDuty, tripType, effectiveNavTarget, waitingList]);

  // Stable key for upcoming road chain after the active leg
  const upcomingWaypointsKey = (() => {
    if (!effectiveNavTarget) return '';
    const pts: [number, number][] = [[effectiveNavTarget.lat, effectiveNavTarget.lng]];
    if (effectiveNavTarget.kind === 'student') {
      const remaining = roadTargetList.filter(
        (x) => x.student.id !== effectiveNavTarget.student.id
      );
      remaining.forEach((item) => pts.push([item.lat, item.lng]));
      if (tripType === 'morning') {
        pts.push([school.lat, school.lng]);
      }
    }
    return pts.map(([lat, lng]) => `${lat.toFixed(5)},${lng.toFixed(5)}`).join('|');
  })();

  // Fetch active leg road route (Bus -> Stop #1), debounced to avoid hammering OSRM on every GPS ping
  useEffect(() => {
    if (!effectiveNavTarget || !hasFreshDriverFix) {
      lastOsrmFetchRef.current = null;
      setRouteLoading(false);
      setRoadRoute(null);
      return;
    }
    const targetKey = `${effectiveNavTarget.lat.toFixed(4)},${effectiveNavTarget.lng.toFixed(4)}`;
    const prev = lastOsrmFetchRef.current;
    const now = Date.now();
    if (
      prev &&
      prev.targetKey === targetKey &&
      now - prev.at < 25_000 &&
      getDistanceKm(busLat, busLng, prev.lat, prev.lng) < 0.15
    ) {
      return;
    }
    lastOsrmFetchRef.current = { at: now, lat: busLat, lng: busLng, targetKey };
    const controller = new AbortController();
    setRouteLoading(true);
    fetchRoadRoute(busLat, busLng, effectiveNavTarget.lat, effectiveNavTarget.lng, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setRoadRoute(res);
          setRouteLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setRouteLoading(false);
      });
    return () => controller.abort();
  }, [busLat, busLng, effectiveNavTarget?.lat, effectiveNavTarget?.lng, hasFreshDriverFix]);

  // Fetch continuing road chain (Stop #1 -> Stop #2 -> ... -> School)
  useEffect(() => {
    if (!upcomingWaypointsKey) {
      setUpcomingRouteCoords([]);
      return;
    }
    const pts = upcomingWaypointsKey
      .split('|')
      .map((pair) => pair.split(',').map(Number) as [number, number]);
    if (pts.length < 2) {
      setUpcomingRouteCoords([]);
      return;
    }
    const controller = new AbortController();
    fetchMultiStopRoadRoute(pts, controller.signal)
      .then((coords) => {
        if (!controller.signal.aborted) setUpcomingRouteCoords(coords);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [upcomingWaypointsKey]);

  const markedHistoryList = routeStudentsWithCoords.filter((item) => {
    const st = activeTrip?.attendance[item.student.id]?.status || 'waiting';
    return st !== 'waiting';
  });

  // Voice + Chime alert when a student enters 1 km radius while On Duty
  useEffect(() => {
    if (!isOnDuty || !soundEnabled) return;
    const newlyEntered: typeof nearby1Km = [];
    nearby1Km.forEach((item) => {
      if (!alertedNearIdsRef.current.has(item.student.id)) {
        alertedNearIdsRef.current.add(item.student.id);
        newlyEntered.push(item);
      }
    });
    if (newlyEntered.length > 0) {
      playProximityChime();
      const first = newlyEntered[0];
      const announcement =
        tripType === 'morning'
          ? t.approachingPickup(first.student.name, formatDistance(first.distKm))
          : t.approachingDrop(first.student.name, formatDistance(first.distKm));
      speakAnnouncement(announcement, lang);
    }
  }, [nearby1Km, isOnDuty, soundEnabled, tripType, lang, t]);

  // Keep screen awake while On Duty
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    if (isOnDuty && 'wakeLock' in navigator) {
      (
        navigator as unknown as {
          wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
        }
      ).wakeLock
        .request('screen')
        .then((wl) => {
          lock = wl;
        })
        .catch(() => {});
    }
    return () => {
      lock?.release().catch(() => {});
    };
  }, [isOnDuty]);

  // LEG-05: Auto-stop GPS immediately whenever driver goes Off Duty
  useEffect(() => {
    if (!isOnDuty && gpsStreamOn) {
      disconnectLocationService();
    }
  }, [isOnDuty, gpsStreamOn]);

  // 15-second GPS heartbeat strictly while On Duty & Location Service is ON
  useEffect(() => {
    if (!gpsStreamOn || !isOnDuty) return;
    const timer = window.setInterval(refreshLiveFix, 15000);
    const handleUnload = () => {
      const currentBus = busRef.current;
      if (currentBus) setGpsActiveRef.current(currentBus.id, false);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [gpsStreamOn, isOnDuty]);

  useEffect(() => {
    if (!isOnDuty) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, [isOnDuty]);

  useEffect(() => {
    if (!isOnDuty || currentSpeedKmh <= 10) {
      setDrivingModeOverridden(false);
    }
  }, [isOnDuty, currentSpeedKmh]);

  useEffect(() => {
    const navWithBattery = navigator as Navigator & {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (typeof navWithBattery.getBattery !== 'function') return;
    let batteryRef: BatteryManagerLike | null = null;
    let cancelled = false;
    const syncBattery = () => {
      if (!batteryRef || cancelled) return;
      if (!batteryRef.charging && batteryRef.level < 0.2) {
        setLowBatteryPct(Math.round(batteryRef.level * 100));
      } else {
        setLowBatteryPct(null);
      }
    };
    navWithBattery
      .getBattery()
      .then((bat) => {
        if (cancelled) return;
        batteryRef = bat;
        syncBattery();
        bat.addEventListener?.('levelchange', syncBattery);
        bat.addEventListener?.('chargingchange', syncBattery);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      batteryRef?.removeEventListener?.('levelchange', syncBattery);
      batteryRef?.removeEventListener?.('chargingchange', syncBattery);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      if (sosHoldTimerRef.current) window.clearInterval(sosHoldTimerRef.current);
    };
  }, []);

  const cancelSosHold = () => {
    if (sosHoldTimerRef.current) {
      window.clearInterval(sosHoldTimerRef.current);
      sosHoldTimerRef.current = null;
    }
    setSosHolding(false);
    setSosHoldProgress(0);
  };

  const startSosHold = () => {
    cancelSosHold();
    setSosHolding(true);
    sosHoldStartRef.current = Date.now();
    sosHoldTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - sosHoldStartRef.current;
      const pct = Math.min(100, (elapsed / SOS_HOLD_MS) * 100);
      setSosHoldProgress(pct);
      if (elapsed >= SOS_HOLD_MS) {
        cancelSosHold();
        setIncidentKind('sos');
        setIncidentModalOpen(true);
      }
    }, 40);
  };

  const handleSosKey = (e: React.KeyboardEvent<HTMLButtonElement>, starting: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (!starting) cancelSosHold();
    else if (!e.repeat) startSosHold();
  };

  const handleDriverSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const q = loginInput.trim().toLowerCase();
    const normalizedPhone = q.replace(/\s+/g, '');
    const match = drivers.find(
      (d) =>
        d.active &&
        (d.phone.replace(/\s+/g, '').toLowerCase() === normalizedPhone ||
          d.username?.toLowerCase() === q)
    );
    if (!match) {
      setLoginError('No active driver found with that phone number or username.');
      return;
    }
    localStorage.setItem(DRIVER_SESSION_KEY, match.id);
    setLoggedDriverId(match.id);
  };

  const quickDriverLogin = (driverId: string) => {
    localStorage.setItem(DRIVER_SESSION_KEY, driverId);
    setLoggedDriverId(driverId);
  };

  const handleDriverSignOut = () => {
    disconnectLocationService();
    localStorage.removeItem(DRIVER_SESSION_KEY);
    setLoggedDriverId(null);
    onSignOut?.();
  };

  const connectLocationService = () => {
    setGpsError('');
    // LEG-05: Never transmit GPS while Off Duty
    if (!isOnDutyRef.current) {
      setGpsError('Start Duty first. Live GPS only runs while On Duty.');
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsError(
        IS_DEV
          ? 'Browser GPS unavailable. Turn on Test Mode to simulate movement.'
          : 'Browser GPS unavailable. Please enable device Location Services.'
      );
      return;
    }
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    setGpsStreamOn(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (!isOnDutyRef.current || document.visibilityState !== 'visible' ||
          !navigator.onLine || now - pos.timestamp > 5000) return;
        const speedKmh =
          pos.coords.speed !== null && pos.coords.speed >= 0
            ? Math.round(pos.coords.speed * 3.6)
            : undefined;
        // Adaptive GPS throttle: >=10s when moving (>5 km/h) or near a stop (<1km), >=30s when stationary
        const isMovingOrNearStop = (speedKmh ?? 0) > 5 || nearestStopDistKmRef.current < 1.0;
        const minIntervalMs = isMovingOrNearStop ? 10_000 : 30_000;
        if (now - lastGpsPushAtRef.current < minIntervalMs) return;
        const currentBus = busRef.current;
        if (currentBus) {
          lastGpsPushAtRef.current = now;
          const accuracyMeters = Number.isFinite(pos.coords.accuracy)
            ? Math.round(pos.coords.accuracy)
            : undefined;
          void updateLocRef.current(
            currentBus.id,
            Number(pos.coords.latitude.toFixed(6)),
            Number(pos.coords.longitude.toFixed(6)),
            'running',
            speedKmh,
            accuracyMeters,
            true
          ).catch(() => { /* Keep the last confirmed location rather than claiming a fresh update. */ });
        }
      },
      (err) => {
        setGpsError(err.message || 'Could not acquire GPS. Check location settings.');
        if (err.code === 1) disconnectLocationService();
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 10000 }
    );
  };

  const disconnectLocationService = (syncBusDoc = true) => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsStreamOn(false);
    if (syncBusDoc && busRef.current) setGpsActiveRef.current(busRef.current.id, false);
  };

  const startDutyConfirmed = async () => {
    if (!bus) return;
    try {
      const started = await startTrip(bus.id, tripType);
      if (!started) {
        setIncidentBanner('Duty did not start. Check the bus and driver assignment with dispatch.');
        return;
      }
      alertedNearIdsRef.current.clear();
      isOnDutyRef.current = true;
      if (!gpsStreamOn) connectLocationService();
    } catch {
      setIncidentBanner('Duty start could not be confirmed. Check with dispatch before departing.');
    }
  };

  const openPreTripChecklist = () => {
    setPreTripChecks({
      tyresBrakes: false,
      firstAid: false,
      fireExtinguisher: false,
      attendantPresent: false,
    });
    setPreTripModalOpen(true);
  };

  const handleStartDuty = async () => {
    if (!bus || isStartDutyBlocked) return;
    // LEG-05 / LEG-07: Prominent location tracking disclosure before OS prompt & duty start
    if (!trackingConsentAccepted) {
      setTrackingConsentOpen(true);
      return;
    }
    openPreTripChecklist();
  };

  const handleBoardGroupAtActiveStop = async () => {
    if (!activeTrip || isDrivingMode || groupWaitingAtActiveStop.length < 2) return;
    for (const item of groupWaitingAtActiveStop) {
      await markStudentAttendance(activeTrip.id, item.student.id, 'boarded', busLat, busLng);
    }
  };

  const handleMarkAttendance = async (
    student: Student,
    nextStatus: AttendanceStatus,
    recordUndo = true
  ) => {
    if (!activeTrip) return;
    const prevStatus: AttendanceStatus = activeTrip.attendance[student.id]?.status || 'waiting';
    if (!isOnline) setPendingOfflineCount((c) => c + 1);
    await markStudentAttendance(activeTrip.id, student.id, nextStatus, busLat, busLng);

    if (recordUndo) {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
      setUndoAction({
        tripId: activeTrip.id,
        studentId: student.id,
        studentName: student.name,
        previousStatus: prevStatus,
        newStatus: nextStatus,
      });
      undoTimerRef.current = window.setTimeout(() => setUndoAction(null), 5500);
    }
  };

  const handleUndo = async () => {
    if (!undoAction) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    await markStudentAttendance(
      undoAction.tripId,
      undoAction.studentId,
      undoAction.previousStatus,
      busLat,
      busLng
    );
    setUndoAction(null);
  };

  const simulateDriveStep = async () => {
    if (!activeTestMode || !bus) return;
    let nextLat: number;
    let nextLng: number;
    if (roadRoute && roadRoute.coordinates.length > 2) {
      const stepIdx = Math.min(
        roadRoute.coordinates.length - 1,
        Math.max(1, Math.floor(roadRoute.coordinates.length * 0.35))
      );
      nextLat = Number(roadRoute.coordinates[stepIdx][0].toFixed(6));
      nextLng = Number(roadRoute.coordinates[stepIdx][1].toFixed(6));
    } else {
      const target = effectiveNavTarget
        ? { lat: effectiveNavTarget.lat, lng: effectiveNavTarget.lng }
        : { lat: school.lat, lng: school.lng };
      nextLat = Number((busLat + (target.lat - busLat) * 0.45).toFixed(6));
      nextLng = Number((busLng + (target.lng - busLng) * 0.45).toFixed(6));
    }
    await updateBusLiveLocation(
      bus.id,
      nextLat,
      nextLng,
      isOnDuty ? 'running' : bus.status,
      28,
      8,
      true
    );
  };

  const handleMapTapMove = async (lat: number, lng: number) => {
    if (!activeTestMode || !bus) return;
    await updateBusLiveLocation(bus.id, lat, lng, isOnDuty ? 'running' : bus.status, 24, 6, true);
  };

  const handleBoardAllAtSchool = async () => {
    if (!activeTrip) return;
    for (const item of waitingList) {
      await markStudentAttendance(activeTrip.id, item.student.id, 'boarded', busLat, busLng);
    }
  };

  const handleDropAllBoarded = async () => {
    if (!activeTrip) return;
    if (schoolDistKm > 0.8 && !confirmFarDrop) {
      setConfirmFarDrop(true);
      return;
    }
    setConfirmFarDrop(false);
    for (const item of boardedList) {
      await markStudentAttendance(activeTrip.id, item.student.id, 'dropped', busLat, busLng);
    }
  };

  const schoolPhone = school.phone?.replace(/[^+\d]/g, '');
  const hasSosAcknowledgement = sosAcknowledged || Boolean(
    sosReceipt?.delivery === 'unconfirmed' &&
    alerts.some((alert) => alert.id === sosReceipt.id && alert.acknowledgedAt)
  );

  const handleSendIncident = async () => {
    if (!bus || incidentSendingRef.current) return;
    incidentSendingRef.current = true;
    setIncidentSending(true);
    setIncidentBanner(null);
    const kind = incidentKind;
    const defaultNote = kind === 'delay'
      ? 'Running behind schedule due to traffic'
      : kind === 'breakdown' ? 'Vehicle breakdown. Backup bus requested.' : 'Immediate assistance required';
    const fix = bus.liveLocation;
    const liveFix = fix && bus.status === 'running' && getGpsSignalStatus(fix, Date.now()).isLive
      ? { lat: fix.lat, lng: fix.lng }
      : undefined;

    try {
      const receipt = await reportDriverIncident(bus.id, driver?.name || 'Driver', kind, incidentNote.trim() || defaultNote, liveFix);
      setIncidentModalOpen(false);
      setIncidentNote('');
      if (kind === 'sos') {
        setSosAcknowledged(false);
        setSosReceipt(receipt);
      } else {
        setIncidentBanner(receipt.delivery === 'preview' ? 'Preview only: no real alert was sent.'
          : receipt.delivery === 'unconfirmed' ? 'Delivery not confirmed. The report may sync later. Call the school if urgent.'
          : 'Report recorded in the school dashboard.');
      }
    } catch {
      setIncidentBanner('Could not confirm the alert. If urgent, call the school or emergency services when safe.');
    } finally {
      incidentSendingRef.current = false;
      setIncidentSending(false);
    }
  };

  // LIGHT-THEMED DRIVER LOGIN GATE
  if (isStandalone && !loggedDriver) {
    const activeDrivers = drivers.filter((d) => d.active);
    return (
      <div className="min-h-[85dvh] flex flex-col justify-center max-w-md mx-auto">
        <div className="bg-white border border-slate-200 text-slate-900 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                <BusIcon className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-slate-900">Driver Sign In</h1>
                <p className="text-xs text-slate-500">{school.name}</p>
              </div>
            </div>
            {onExitDriverMode && (
              <button
                onClick={onExitDriverMode}
                className="text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition"
              >
                Admin Login
              </button>
            )}
          </div>

          <form onSubmit={handleDriverSignIn} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Registered Phone or Username
              </label>
              <input
                type="text"
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="+91 98765 43210 or suresh.driver"
                className="w-full bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white rounded-xl px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none transition"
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
              className="w-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-bold py-3.5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm transition"
            >
              <UserCheck className="h-4 w-4" />
              Sign In to Assigned Bus
            </button>
          </form>

          {IS_DEV && (
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quick Demo Sign-In (Dev Only)
              </div>
              <div className="grid grid-cols-1 gap-2">
                {activeDrivers.map((drv) => {
                  const assigned = buses.find((b) => b.driverId === drv.id);
                  return (
                    <button
                      key={drv.id}
                      type="button"
                      onClick={() => quickDriverLogin(drv.id)}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 text-left transition"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">{drv.name}</div>
                        <div className="text-[11px] text-slate-500">{drv.phone}</div>
                      </div>
                      <span className="text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 px-2.5 py-1 rounded-lg">
                        {assigned?.busNumber || 'No Bus'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (isStandalone && loggedDriver && !bus) {
    return (
      <div className="bg-white border border-slate-200 rounded-3xl p-6 text-center space-y-3 max-w-md mx-auto mt-10 shadow-sm">
        <AlertTriangle className="h-8 w-8 text-amber-500 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">No Bus Assigned Yet</h2>
        <p className="text-xs text-slate-500">
          Hi {loggedDriver.name}, School Admin has not assigned a bus to your account yet.
        </p>
        <button
          onClick={handleDriverSignOut}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
        >
          Sign Out
        </button>
      </div>
    );
  }

  const schoolStopNumber = tripType === 'morning' ? roadTargetList.length + 1 : undefined;
  const activeStopIndex =
    effectiveNavTarget?.kind === 'student'
      ? Math.max(
          1,
          roadTargetList.findIndex((x) => x.student.id === effectiveNavTarget.student.id) + 1
        )
      : schoolStopNumber ?? 1;

  const pins: MapPinItem[] = [
    {
      id: 'school',
      lat: school.lat,
      lng: school.lng,
      label: school.name,
      sublabel:
        schoolStopNumber !== undefined
          ? `Final Stop #${schoolStopNumber} (School) • ${formatDistance(schoolDistKm)} away`
          : `Start Point (School) • ${formatDistance(schoolDistKm)} away`,
      kind: 'school',
      order: schoolStopNumber,
    },
    ...(bus
      ? [
          {
            id: bus.id,
            lat: busLat,
            lng: busLng,
            label: bus.busNumber,
            sublabel: isOnDuty ? 'LIVE ON DUTY' : 'OFF DUTY',
            kind: isOnDuty ? ('bus_running' as const) : ('bus_idle' as const),
          },
        ]
      : []),
    ...roadTargetList.map((item, idx) => ({
      id: item.student.id,
      lat: item.lat,
      lng: item.lng,
      label: item.student.name,
      sublabel: `Stop #${idx + 1} • ${formatDistance(item.distKm)} away • ${item.student.homeAddress}`,
      kind: item.distKm <= 1.0 ? ('pickup_near' as const) : ('pickup' as const),
      order: idx + 1,
    })),
  ];

  const fitBoundsPoints: [number, number][] | undefined = effectiveNavTarget
    ? [
        [busLat, busLng],
        [effectiveNavTarget.lat, effectiveNavTarget.lng],
        ...roadTargetList.map((item) => [item.lat, item.lng] as [number, number]),
      ]
    : undefined;

  return (
    <div className="space-y-3 pb-16">
      {/* UBER / SHUTTLE COMPACT LIGHT HEADER BAR */}
      <SpotlightCard
        theme="light"
        spotlightColor={isOnDuty ? 'rgba(16, 185, 129, 0.14)' : 'rgba(217, 119, 6, 0.12)'}
        borderGlow={0.35}
        className="!rounded-3xl !p-3.5 border border-[#E6E1D6] shadow-sm"
      >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                isOnDuty
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              <StatusMark decorative status={isOnDuty ? 'running' : 'pending'} progress={1} color={isOnDuty ? '#047857' : '#D97706'} size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <BlurText
                  text={bus?.busNumber || 'NO BUS'}
                  animateBy="letters"
                  delay={25}
                  trigger="load"
                  className="text-sm font-extrabold text-[#141820]"
                />
                <span className="text-xs font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                  {bus?.plate}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold uppercase px-2 py-0.5 rounded-full border ${
                    isOnDuty
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isOnDuty ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'
                    }`}
                  />
                  {isOnDuty ? t.onDuty : t.offDuty}
                </span>
              </div>
              <div className="text-xs text-slate-500 truncate">
                {driver?.name || 'Driver'} • {waitingList.length} left • {boardedList.length} on bus
                • {droppedCount} dropped
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              title="Switch English / Hindi"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-extrabold text-slate-700"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? 'Mute voice alerts' : 'Enable voice alerts'}
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border ${
                soundEnabled
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            {IS_DEV && (
              <button
                type="button"
                onClick={() => setTestMode((v) => !v)}
                title="Toggle Simulation / Test Mode (Dev Only)"
                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border ${
                  activeTestMode
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-slate-50 border-slate-200 text-slate-500'
                }`}
              >
                <FlaskConical className="h-4 w-4" />
              </button>
            )}
            {isStandalone && (
              <button
                onClick={handleDriverSignOut}
                className="min-h-[44px] text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 px-3 py-2 rounded-xl"
              >
                Exit
              </button>
            )}
          </div>
        </div>

        {/* Shift Switcher + Start/End Duty + SOS + GPS in one sleek row */}
        {!isStandalone && (
          <select
            value={bus?.id || ''}
            onChange={(e) => setAdminPreviewBusId(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800"
          >
            {buses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.busNumber} ({b.plate})
              </option>
            ))}
          </select>
        )}

        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            disabled={isOnDuty && tripType !== 'morning'}
            onClick={() => setTripType('morning')}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              tripType === 'morning'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 disabled:opacity-40'
            }`}
          >
            Morning (Pickup → School)
          </button>
          <button
            type="button"
            disabled={isOnDuty && tripType !== 'afternoon'}
            onClick={() => setTripType('afternoon')}
            className={`py-2 rounded-lg text-xs font-bold transition ${
              tripType === 'afternoon'
                ? 'bg-white text-blue-700 shadow-sm'
                : 'text-slate-600 disabled:opacity-40'
            }`}
          >
            Afternoon (School → Home)
          </button>
        </div>

        {isLicenseExpired && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl px-3 py-2 text-xs font-bold">
            Duty Blocked: Driving license expired on {driver?.licenseExpiry}. Contact School Admin to renew.
          </div>
        )}

        {hasExpiredBusDocs && (
          <div className="bg-rose-50 border border-rose-300 text-rose-800 rounded-xl px-3 py-2 text-xs font-bold">
            Duty Blocked: Expired bus document(s):{' '}
            {expiredBusDocs.map((d) => `${d.label} (${d.date})`).join(', ')}. Contact School Admin to renew.
          </div>
        )}

        <div className="flex items-center gap-2">
          {!isOnDuty ? (
            <button
              type="button"
              disabled={isStartDutyBlocked}
              onClick={handleStartDuty}
              className="flex-1 min-h-[44px] py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <Play className="h-4 w-4 fill-current" />
              {t.startDuty}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setWalkthroughChecked(false);
                setSafetyModalOpen(true);
              }}
              className="flex-1 min-h-[44px] py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <ShieldCheck className="h-4 w-4" />
              {t.endDuty}
            </button>
          )}

          <button
            type="button"
            aria-label="Hold for 2 seconds to open SOS alert"
            title="Press and hold 2 seconds for SOS"
            onPointerDown={startSosHold}
            onPointerUp={cancelSosHold}
            onPointerLeave={cancelSosHold}
            onPointerCancel={cancelSosHold}
            onKeyDown={(e) => handleSosKey(e, true)}
            onKeyUp={(e) => handleSosKey(e, false)}
            onBlur={cancelSosHold}
            className="relative overflow-hidden select-none touch-none min-h-[44px] px-3.5 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-xs flex items-center gap-1"
          >
            <span
              className="absolute inset-y-0 left-0 bg-rose-500/30 pointer-events-none"
              style={{ width: `${sosHoldProgress}%` }}
            />
            <ShieldAlert className="h-4 w-4 relative z-10" />
            <span className="relative z-10">{sosHolding ? 'Hold...' : 'SOS'}</span>
          </button>

          <button
            type="button"
            disabled={!isOnDuty}
            title={isOnDuty ? 'Toggle live GPS stream' : 'Start Duty to share live GPS'}
            onClick={() => (gpsStreamOn ? disconnectLocationService(true) : connectLocationService())}
            className={`min-h-[44px] px-3 py-3 rounded-2xl text-xs font-bold flex items-center gap-1 border disabled:opacity-45 ${
              gpsStreamOn
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            {gpsStreamOn ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
            {gpsStreamOn ? 'GPS' : 'OFF'}
          </button>
        </div>
      </div>
      </SpotlightCard>

      {/* Keep Screen On + GPS Accuracy + Low Battery + GPS Signal Lost Banners */}
      {isOnDuty && (
        <div className="bg-slate-50 border border-slate-200 text-slate-700 rounded-2xl px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <LocateFixed className="h-3.5 w-3.5 text-blue-600 shrink-0" />
            Keep screen on for live GPS
          </span>
          {bus?.liveLocation?.accuracyMeters !== undefined && (
            <span className="font-mono text-xs text-slate-600 shrink-0">
              ±{bus.liveLocation.accuracyMeters}m
            </span>
          )}
        </div>
      )}

      {isOnDuty &&
        ((bus?.liveLocation?.accuracyMeters !== undefined &&
          bus.liveLocation.accuracyMeters > 100) ||
          (bus?.liveLocation?.updatedAt !== undefined &&
            nowMs - bus.liveLocation.updatedAt > 60_000)) && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>
                GPS Signal Lost / Poor Accuracy
                {bus?.liveLocation?.accuracyMeters !== undefined &&
                bus.liveLocation.accuracyMeters > 100
                  ? ` (±${bus.liveLocation.accuracyMeters}m)`
                  : ' (>60s since last ping)'}
              </span>
            </span>
            <button
              type="button"
              onClick={connectLocationService}
              className="shrink-0 min-h-[44px] px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
            >
              Reconnect
            </button>
          </div>
        )}

      {lowBatteryPct !== null && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2">
          <BatteryWarning className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            Low Battery ({lowBatteryPct}%) — Plug in charger to keep live GPS running.
          </span>
        </div>
      )}

      {/* Offline / Incident / GPS Alerts */}
      {!isOnline && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <WifiOff className="h-4 w-4 text-amber-600 shrink-0" />
            Offline Mode: Updates saved locally and will sync when signal returns.
          </span>
          {pendingOfflineCount > 0 && (
            <span className="shrink-0 bg-amber-200 text-amber-950 font-extrabold px-2 py-0.5 rounded-full text-xs">
              {pendingOfflineCount} Pending Sync
            </span>
          )}
        </div>
      )}

      {((incidentBanner && !incidentModalOpen) || sosReceipt) && (
        <div role="status" className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl p-3 text-xs font-bold space-y-2">
          {incidentBanner && !incidentModalOpen && <p>{incidentBanner}</p>}
          {sosReceipt && (
            <>
              <p>{sosReceipt.delivery === 'preview' ? 'SOS preview only. No real alert was sent.'
                : hasSosAcknowledgement ? 'School dispatcher acknowledged your SOS.'
                : sosReceipt.delivery === 'unconfirmed' ? 'SOS delivery not confirmed. It may sync later.'
                : sosReceipt.delivery === 'webhook-accepted' ? 'SOS recorded and accepted by the notification service. No dispatcher acknowledgement yet.'
                : 'SOS recorded in the school dashboard. No outside notification or dispatcher acknowledgement confirmed.'}</p>
              {!hasSosAcknowledgement && sosReceipt.delivery !== 'preview' && (
                <p>Do not wait for the app in an emergency. Call when it is safe.</p>
              )}
              <button type="button" className="underline" onClick={() => setSosReceipt(null)}>Dismiss status</button>
            </>
          )}
          {schoolPhone && <a className="block underline" href={`tel:${schoolPhone}`}>Call school transport desk</a>}
        </div>
      )}

      {isOnDuty && !gpsStreamOn && (
        <div className="bg-rose-50 border border-rose-300 rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-rose-900">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span className="font-bold">{gpsError || 'Live GPS disconnected'}</span>
          </div>
          <button
            type="button"
            onClick={connectLocationService}
            className="shrink-0 min-h-[44px] inline-flex items-center gap-1 bg-rose-600 text-white px-3 py-1.5 rounded-xl text-xs font-bold"
          >
            <LocateFixed className="h-3.5 w-3.5" />
            Connect
          </button>
        </div>
      )}

      {/* DRIVING MODE CARD (> 10 km/h) */}
      {isDrivingMode && (
        <div className="bg-slate-900 text-white border-2 border-slate-700 rounded-3xl p-4 shadow-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold uppercase">
                <Lock className="h-3.5 w-3.5" />
                Driving Mode • {currentSpeedKmh} km/h
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDrivingModeOverridden(true)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-extrabold"
            >
              I am Stopped
            </button>
          </div>

          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-3.5 space-y-1">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-300">
              {effectiveNavTarget
                ? effectiveNavTarget.kind === 'school'
                  ? `Final Stop #${activeStopIndex} • School`
                  : `Next Stop #${activeStopIndex}`
                : 'Route Complete'}
            </div>
            <div className="text-lg font-extrabold text-white truncate">
              {effectiveNavTarget ? effectiveNavTarget.name : 'All stops completed'}
            </div>
            {effectiveNavTarget && (
              <div className="text-xs font-semibold text-blue-300">
                {liveDriverRoute
                  ? `${formatDistance(liveDriverRoute.distanceMeters / 1000)} • ${formatEtaMinutes(liveDriverRoute.durationSeconds)}`
                  : 'Live route ETA unavailable'}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="text-xs text-slate-300 font-medium">
              Boarding taps locked while moving.
            </div>
            <button
              type="button"
              aria-label="Hold for 2 seconds to open SOS alert"
              onPointerDown={startSosHold}
              onPointerUp={cancelSosHold}
              onPointerLeave={cancelSosHold}
              onPointerCancel={cancelSosHold}
              onKeyDown={(e) => handleSosKey(e, true)}
              onKeyUp={(e) => handleSosKey(e, false)}
              onBlur={cancelSosHold}
              className="relative overflow-hidden select-none touch-none min-h-[44px] px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0"
            >
              <span
                className="absolute inset-y-0 left-0 bg-white/30 pointer-events-none"
                style={{ width: `${sosHoldProgress}%` }}
              />
              <ShieldAlert className="h-4 w-4 relative z-10" />
              <span className="relative z-10">
                {sosHolding ? 'Hold...' : 'Hold for SOS (2s)'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* UBER-STYLE TURN-BY-TURN TOP NAVIGATION BANNER */}
      {effectiveNavTarget && (
        <div className="bg-blue-600 text-white rounded-2xl px-4 py-3 shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0 font-extrabold text-sm">
              #{activeStopIndex}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-blue-100 flex items-center gap-1.5">
                <ShinyText
                  text={
                    effectiveNavTarget.kind === 'school'
                      ? 'FINAL STOP • SCHOOL'
                      : tripType === 'morning'
                      ? 'NEXT PICKUP'
                      : 'NEXT HOME DROP'
                  }
                  color="#dbeafe"
                  shineColor="#ffffff"
                  speed={3}
                  className="text-[11px] font-extrabold"
                />
                {liveDriverRoute && (
                  <>
                    <span>•</span>
                    <span className="font-extrabold text-white">
                      {formatDistance(liveDriverRoute.distanceMeters / 1000)} •{' '}
                      {formatEtaMinutes(liveDriverRoute.durationSeconds)}
                    </span>
                  </>
                )}
                {routeLoading && <span className="opacity-75">...</span>}
              </div>
              <div className="text-sm font-extrabold truncate">{effectiveNavTarget.name}</div>
              <div className="text-[11px] text-blue-100 truncate">
                {liveDriverRoute?.nextInstruction || effectiveNavTarget.subtitle}
              </div>
            </div>
          </div>

          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${effectiveNavTarget.lat},${effectiveNavTarget.lng}`}
            target="_blank"
            rel="noreferrer"
            title="Open in Google Maps"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white shrink-0"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      )}

      {/* MAP-FIRST LIVE VIEWPORT (ALWAYS VISIBLE LIKE UBER / SHUTTLE) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-2.5 shadow-sm space-y-2">
        <LeafletMap
          center={[busLat, busLng]}
          zoom={14}
          pins={pins}
          upcomingRoutePolyline={upcomingRouteCoords}
          activeRoutePolyline={liveDriverRoute?.coordinates}
          fitBoundsPoints={fitBoundsPoints}
          fitKey={`uber-${bus?.id || ''}-${effectiveNavTarget?.name || ''}-${
            manualOrderIds ? manualOrderIds.join(',') : osrmOrderedIds?.join(',') || ''
          }`}
          proximityCircle={{ lat: busLat, lng: busLng, radiusMeters: 1000 }}
          onMapClick={activeTestMode ? handleMapTapMove : undefined}
          className="h-[320px] sm:h-[380px] w-full rounded-2xl overflow-hidden border border-slate-200"
        />

        {activeTestMode && (
          <div className="flex items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3 py-2">
            <span className="text-[11px] font-semibold text-blue-900">
              Test Mode: Tap map or step along road
            </span>
            <button
              type="button"
              onClick={simulateDriveStep}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold shrink-0"
            >
              <Navigation className="h-3.5 w-3.5" />
              Drive Step
            </button>
          </div>
        )}
      </div>

      {/* UBER / SHUTTLE ACTIVE STOP ACTION CARD */}
      {effectiveNavTarget?.kind === 'student' && (
        <SpotlightCard
          theme="light"
          spotlightColor="rgba(29, 78, 216, 0.14)"
          borderGlow={0.35}
          className="!rounded-3xl !p-4 border-2 border-blue-200 shadow-sm"
        >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center h-6 px-2 rounded-full bg-blue-600 text-white text-[11px] font-extrabold">
                  Stop #{activeStopIndex}
                </span>
                <span className="font-extrabold text-base text-slate-900 truncate">
                  {effectiveNavTarget.student.name}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Class {effectiveNavTarget.student.className}-{effectiveNavTarget.student.section} •{' '}
                {effectiveNavTarget.subtitle}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Parent: {effectiveNavTarget.student.parentName}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={`tel:${effectiveNavTarget.student.parentPhone.replace(/\s+/g, '')}`}
                className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                <Phone className="h-3.5 w-3.5 text-emerald-600" />
                Call
              </a>
              {effectiveNavTarget.student.emergencyPhone && (
                <a
                  href={`tel:${effectiveNavTarget.student.emergencyPhone.replace(/\s+/g, '')}`}
                  title="Emergency Contact"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                >
                  <ShieldAlert className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>

          {isOnDuty && activeTrip ? (
            isDrivingMode ? (
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 rounded-2xl py-3 px-3">
                <Lock className="h-4 w-4 text-slate-600 shrink-0" />
                Boarding locked while driving (&gt;10 km/h). Tap &ldquo;I am Stopped&rdquo; to unlock.
              </div>
            ) : tripType === 'morning' ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleMarkAttendance(effectiveNavTarget.student, 'boarded')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-extrabold shadow-sm active:scale-[0.98]"
                  >
                    <LogIn className="h-4 w-4" />
                    {t.boardStudent}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkAttendance(effectiveNavTarget.student, 'absent')}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold active:scale-[0.98]"
                  >
                    <UserX className="h-4 w-4" />
                    {t.absent}
                  </button>
                </div>
                {groupWaitingAtActiveStop.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleBoardGroupAtActiveStop}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold shadow-sm active:scale-[0.98]"
                  >
                    <UserCheck className="h-4 w-4" />
                    Board Group ({groupWaitingAtActiveStop.length})
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleMarkAttendance(effectiveNavTarget.student, 'dropped')}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow-sm active:scale-[0.98]"
              >
                <LogOut className="h-4 w-4" />
                {t.droppedHome}
              </button>
            )
          ) : (
            <div className="text-center text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl py-2">
              {t.tapStartDuty}
            </div>
          )}
        </div>
        </SpotlightCard>
      )}

      {/* AFTERNOON BOARDING AT SCHOOL GATE */}
      {isOnDuty && tripType === 'afternoon' && waitingList.length > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-blue-950">
                Boarding at School Gate ({waitingList.length})
              </div>
              <div className="text-[11px] text-blue-700">Confirm students before leaving campus</div>
            </div>
            <button
              type="button"
              disabled={isDrivingMode}
              onClick={handleBoardAllAtSchool}
              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-blue-600 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-bold shrink-0"
            >
              Board All ({waitingList.length})
            </button>
          </div>
        </div>
      )}

      {/* MORNING SCHOOL DROP CARD (WITH GEOFENCE GUARD) */}
      {isOnDuty && tripType === 'morning' && boardedList.length > 0 && (
        <div
          className={`rounded-2xl p-3.5 border space-y-2.5 ${
            schoolDistKm <= 0.8 ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <School className="h-5 w-5 text-emerald-700 shrink-0" />
              <div>
                <div className="text-xs font-extrabold text-slate-900">
                  On Bus: {boardedList.length} • School Drop
                </div>
                <div className="text-[11px] text-slate-500">
                  {school.name} ({formatDistance(schoolDistKm)} away)
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={isDrivingMode}
              onClick={handleDropAllBoarded}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-bold shrink-0"
            >
              All Left to School
            </button>
          </div>
          {confirmFarDrop && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-2.5 text-xs text-amber-950 flex items-center justify-between gap-2">
              <span>Still {formatDistance(schoolDistKm)} from school. Drop all now?</span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmFarDrop(false)}
                  className="px-2 py-1 rounded-lg bg-white border border-amber-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDropAllBoarded}
                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                >
                  Confirm
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SHUTTLE BOTTOM SHEET: ROUTE TIMELINE vs COMPLETED LOG */}
      <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setBottomTab('stops')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                bottomTab === 'stops'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              Shuttle Stops ({roadTargetList.length})
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('log')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                bottomTab === 'log'
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Completed ({markedHistoryList.length})
            </button>
          </div>

          {bottomTab === 'stops' && roadTargetList.length > 1 && (
            <button
              type="button"
              onClick={() => runRoadOptimization(true)}
              disabled={optimizingOrder}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-bold disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {optimizingOrder
                ? 'Optimizing...'
                : manualOrderIds
                ? 'Reset Auto-Order'
                : 'Auto-Optimize Road'}
            </button>
          )}
        </div>

        {/* SHUTTLE VERTICAL ROUTE TIMELINE WITH ↑ / ↓ REORDER */}
        {bottomTab === 'stops' && (
          <div className="relative pl-3 space-y-2">
            {/* Vertical connecting line */}
            <div className="absolute left-[22px] top-4 bottom-4 w-0.5 bg-slate-200" />

            {roadTargetList.map((item, idx) => {
              const isSelected =
                effectiveNavTarget?.kind === 'student' &&
                effectiveNavTarget.student.id === item.student.id;
              return (
                <div
                  key={item.student.id}
                  onClick={() =>
                    setManualNavTarget({
                      kind: 'student',
                      student: item.student,
                      name: item.student.name,
                      subtitle: item.stopName || item.student.homeAddress,
                      lat: item.lat,
                      lng: item.lng,
                    })
                  }
                  className={`relative flex items-center justify-between gap-2 p-2.5 rounded-2xl border cursor-pointer transition ${
                    isSelected
                      ? 'bg-blue-50/80 border-blue-300'
                      : 'bg-slate-50/70 hover:bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`relative z-10 inline-flex items-center justify-center h-6 w-6 rounded-full text-[11px] font-extrabold shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : item.distKm <= 1.0
                          ? 'bg-amber-400 text-amber-950'
                          : 'bg-white border-2 border-indigo-500 text-indigo-700'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {item.student.name}{' '}
                        <span className="font-semibold text-slate-500">
                          • {formatDistance(item.distKm)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {item.stopName || item.student.homeAddress}
                      </div>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveStopOrder(item.student.id, 'up')}
                      title="Move stop earlier"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === roadTargetList.length - 1}
                      onClick={() => moveStopOrder(item.student.id, 'down')}
                      title="Move stop later"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {/* Final Stop: School */}
            {tripType === 'morning' && (
              <div
                onClick={() =>
                  setManualNavTarget({
                    kind: 'school',
                    name: school.name,
                    subtitle: school.address,
                    lat: school.lat,
                    lng: school.lng,
                  })
                }
                className="relative flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="relative z-10 inline-flex items-center justify-center h-6 w-6 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shrink-0">
                    {roadTargetList.length + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-emerald-950 truncate">
                      {school.name} (Final Stop)
                    </div>
                    <div className="text-[11px] text-emerald-700 truncate">
                      {formatDistance(schoolDistKm)} away
                    </div>
                  </div>
                </div>
                <School className="h-4 w-4 text-emerald-700 shrink-0" />
              </div>
            )}
          </div>
        )}

        {/* COMPLETED LOG WITH UNDO */}
        {bottomTab === 'log' && (
          <div className="space-y-2">
            {markedHistoryList.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-5">
                No students marked yet for this shift.
              </div>
            ) : (
              markedHistoryList.map(({ student }) => {
                const att = activeTrip?.attendance[student.id];
                const revertTarget: AttendanceStatus =
                  att?.status === 'dropped' ? 'boarded' : 'waiting';
                return (
                  <div
                    key={student.id}
                    className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{student.name}</span>
                        <span
                          className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${
                            att?.status === 'dropped'
                              ? 'bg-emerald-100 text-emerald-700'
                              : att?.status === 'boarded'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {att?.status}
                        </span>
                      </div>
                      {att?.inTime && (
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          In {new Date(att.inTime).toLocaleTimeString()}
                          {att.outTime ? ` • Out ${new Date(att.outTime).toLocaleTimeString()}` : ''}
                        </div>
                      )}
                    </div>
                    {isOnDuty && (
                      <button
                        type="button"
                        onClick={() => handleMarkAttendance(student, revertTarget, false)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-semibold"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Undo
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Floating Light Undo Toast */}
      {undoAction && (
        <div className="fixed bottom-6 inset-x-4 max-w-md mx-auto z-40 bg-white border border-slate-300 shadow-lg rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-800">
            Marked <strong>{undoAction.studentName}</strong> as{' '}
            <span className="font-bold capitalize text-blue-700">{undoAction.newStatus}</span>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Undo
          </button>
        </div>
      )}

      {/* Incident & SOS Modal */}
      {incidentModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Report Alert to School Admin</h3>
                <p className="text-xs text-slate-500">
                  Sends the bus number and includes GPS only if a current fix is available.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setIncidentKind('sos')}
                className={`p-3 rounded-2xl border text-center space-y-1 transition ${
                  incidentKind === 'sos'
                    ? 'bg-rose-50 border-rose-400 text-rose-800'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <ShieldAlert className="h-5 w-5 mx-auto text-rose-600" />
                <div className="text-xs font-bold">Emergency SOS</div>
              </button>
              <button
                type="button"
                onClick={() => setIncidentKind('breakdown')}
                className={`p-3 rounded-2xl border text-center space-y-1 transition ${
                  incidentKind === 'breakdown'
                    ? 'bg-amber-50 border-amber-400 text-amber-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <Wrench className="h-5 w-5 mx-auto text-amber-600" />
                <div className="text-xs font-bold">Breakdown</div>
              </button>
              <button
                type="button"
                onClick={() => setIncidentKind('delay')}
                className={`p-3 rounded-2xl border text-center space-y-1 transition ${
                  incidentKind === 'delay'
                    ? 'bg-blue-50 border-blue-400 text-blue-900'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                <Clock className="h-5 w-5 mx-auto text-blue-600" />
                <div className="text-xs font-bold">Traffic Delay</div>
              </button>
            </div>

            <input
              type="text"
              value={incidentNote}
              onChange={(e) => setIncidentNote(e.target.value)}
              placeholder="Optional note (e.g. Heavy traffic jam +15 min)"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900"
            />

            {incidentBanner && <p role="alert" className="text-xs font-bold text-rose-800">{incidentBanner}</p>}
            {incidentKind === 'sos' && (
              <div className="text-xs text-rose-900">
                In an emergency, call emergency services when safe. Do not wait for app confirmation.
                {schoolPhone && <a className="block mt-2 font-bold underline" href={`tel:${schoolPhone}`}>Call school transport desk</a>}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={incidentSending}
                onClick={() => setIncidentModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSendIncident}
                disabled={incidentSending}
                className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold"
              >
                {incidentSending ? 'Checking delivery…' : 'Send Alert Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* End Duty & Hard Safety Check Modal */}
      {safetyModalOpen && activeTrip && (
        <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Finish Duty & Safety Check</h3>
                <p className="text-xs text-slate-500">
                  Every student must be off the bus before ending duty.
                </p>
              </div>
            </div>

            {boardedList.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs text-rose-800 font-bold">
                  Blocked: {boardedList.length} student(s) still marked On Bus!
                </div>
                {boardedList.map((item) => (
                  <div
                    key={item.student.id}
                    className="bg-white border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-slate-900">{item.student.name}</span>
                    <button
                      type="button"
                      onClick={() => handleMarkAttendance(item.student, 'dropped', false)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      Mark Dropped
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-blue-50/70 border border-blue-200 cursor-pointer">
              <input
                type="checkbox"
                checked={walkthroughChecked}
                onChange={(e) => setWalkthroughChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <span className="text-xs text-slate-800 leading-relaxed">
                <strong>Empty-Bus Walk-Through:</strong> I walked to the back row and checked all
                seats. No student is left on the bus.
              </span>
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSafetyModalOpen(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Back
              </button>
              <button
                type="button"
                disabled={boardedList.length > 0 || !walkthroughChecked}
                onClick={async () => {
                  isOnDutyRef.current = false;
                  await endTripWithSafety(activeTrip.id);
                  disconnectLocationService(false);
                  setSafetyModalOpen(false);
                }}
                className="flex-1 min-h-[44px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-bold"
              >
                Confirm Safe & End Duty
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LEG-05 / LEG-07: One-Time Driver Location Tracking Notice & Disclosure Modal */}
      {trackingConsentOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                <LocateFixed className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Driver Location Tracking Notice
                </h3>
                <p className="text-xs text-slate-500">{school.name}</p>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-700 leading-relaxed space-y-2">
              <p>
                When you tap <strong>START DUTY</strong>, this app collects your bus&apos;s live
                GPS location to share arrival times with authorized parents and school transport
                staff.
              </p>
              <p>
                <strong>Off-Duty Privacy Guarantee:</strong> GPS sharing runs{' '}
                <strong>strictly while On Duty</strong> and stops automatically when you tap{' '}
                <strong>END DUTY</strong>. Your location is never tracked off-duty.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTrackingConsentOpen(false)}
                className="flex-1 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    localStorage.setItem(DRIVER_TRACKING_CONSENT_KEY, 'accepted_v1');
                  } catch {
                    // ignore storage errors
                  }
                  setTrackingConsentAccepted(true);
                  setTrackingConsentOpen(false);
                  if (driver?.id) {
                    recordDriverTrackingConsent(driver.id).catch(() => {});
                  }
                  openPreTripChecklist();
                }}
                className="flex-1 min-h-[44px] py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold"
              >
                I Consent &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Trip Safety Checklist Modal */}
      {preTripModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4 shadow-xl border border-slate-200 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <ClipboardCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Pre-Trip Safety Checklist
                </h3>
                <p className="text-xs text-slate-500">
                  Confirm all 4 safety items before starting duty.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {(
                [
                  { key: 'tyresBrakes', label: 'Tyres & Brakes', desc: 'Tyre pressure, tread, and brake response checked' },
                  { key: 'firstAid', label: 'First-Aid Kit', desc: 'Stocked and accessible inside bus' },
                  { key: 'fireExtinguisher', label: 'Fire Extinguisher', desc: 'Mounted, gauge in green, seal intact' },
                  {
                    key: 'attendantPresent',
                    label: bus?.attendantName
                      ? `Attendant Present (${bus.attendantName})`
                      : 'Attendant Present',
                    desc: 'Lady/bus attendant on board for student safety',
                  },
                ] as const
              ).map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-slate-100/70"
                >
                  <input
                    type="checkbox"
                    checked={preTripChecks[item.key]}
                    onChange={(e) =>
                      setPreTripChecks((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="mt-0.5 h-5 w-5 rounded border-slate-300 text-emerald-600 shrink-0"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500">{item.desc}</div>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPreTripModalOpen(false)}
                className="flex-1 min-h-[44px] py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!Object.values(preTripChecks).every(Boolean)}
                onClick={async () => {
                  setPreTripModalOpen(false);
                  await startDutyConfirmed();
                }}
                className="flex-1 min-h-[44px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-bold"
              >
                Confirm &amp; Start Duty
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
