import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  BatteryCharging,
  Building2,
  Bus as BusIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Compass,
  Database,
  EyeOff,
  FileCheck2,
  FileEdit,
  FileJson,
  FileSpreadsheet,
  FileText,
  Gauge,
  GraduationCap,
  KeyRound,
  LocateFixed,
  Lock,
  LogIn,
  LogOut,
  Megaphone,
  Navigation,
  Play,
  Plus,
  Power,
  Radio,
  RotateCcw,
  School,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import AnimatedList, { type AnimatedListItem } from '../reactbits/AnimatedList';
import BlurText from '../reactbits/BlurText';
import ClickSpark from '../reactbits/ClickSpark';
import CountUp from '../reactbits/CountUp';
import DecryptedText from '../reactbits/DecryptedText';
import ElectricBorder from '../reactbits/ElectricBorder';
import GlareHover from '../reactbits/GlareHover';
import HoldButton from '../reactbits/HoldButton';
import SpotlightCard from '../reactbits/SpotlightCard';
import StatusMark from '../reactbits/StatusMark';
import Stepper, { Step } from '../reactbits/Stepper';

interface InteractivePortalDemoProps {
  onOpenLogin: () => void;
}

type PortalRole = 'super_admin' | 'school_admin' | 'driver' | 'parent';
type AdminSubTab = 'fleet' | 'watchdogs' | 'approvals' | 'broadcasts' | 'audit';
type DriverDutyPhase = 'off_duty' | 'tracking_notice' | 'pre_trip' | 'on_duty' | 'end_safety';
type SimStudentStatus = 'waiting' | 'boarded' | 'dropped' | 'absent';
type CapabilityCategory = 'all' | 'safety' | 'privacy' | 'security' | 'ops';

interface SimStudent {
  id: string;
  name: string;
  classLabel: string;
  stopName: string;
  distKm: number;
  status: SimStudentStatus;
}

interface SimAlert {
  id: string;
  type: 'overspeed' | 'off_route' | 'long_stop' | 'breakdown' | 'sos';
  busNumber: string;
  message: string;
  time: string;
  resolved: boolean;
}

interface SimPickupRequest {
  id: string;
  studentName: string;
  parentName: string;
  newAddress: string;
  newCoords: string;
  newPhone: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

interface SimAnnouncement {
  id: string;
  title: string;
  target: string;
  message: string;
  time: string;
}

interface SimAuditLog {
  id: string;
  action: string;
  actorRole: string;
  detail: string;
  time: string;
}

interface SimOrg {
  slug: string;
  name: string;
  address: string;
  adminEmail: string;
  status: 'active' | 'suspended';
  lastNotice?: string;
}

interface CapabilitySpec {
  id: string;
  category: Exclude<CapabilityCategory, 'all'>;
  categoryLabel: string;
  title: string;
  metric: string;
  summary: string;
  detail: string;
  sourceRef: string;
  icon: React.FC<{ className?: string }>;
  accent: 'amber' | 'cobalt' | 'emerald';
}

const PORTAL_TABS: {
  id: PortalRole;
  label: string;
  scope: string;
  tagline: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'driver',
    label: 'Driver Duty',
    scope: 'Assigned Bus Only',
    tagline: 'Pre-trip check, >10 km/h lock, walk-through & 2s SOS',
    icon: BusIcon,
  },
  {
    id: 'parent',
    label: 'Parent / Student',
    scope: 'Family Isolation',
    tagline: 'Siblings, DPDP consent gate, Near-Me & Off-Duty cutoff',
    icon: GraduationCap,
  },
  {
    id: 'school_admin',
    label: 'School Admin',
    scope: 'Single Tenant Ops',
    tagline: 'OSRM route, handover, watchdogs, approvals & audit',
    icon: School,
  },
  {
    id: 'super_admin',
    label: 'Super Admin',
    scope: 'Zero Child PII',
    tagline: '/<schoolslug> lifecycle, suspend & hashed auth reset',
    icon: ShieldCheck,
  },
];

const INITIAL_DRIVER_STUDENTS: SimStudent[] = [
  {
    id: 'stu-1',
    name: 'Aarav Sharma',
    classLabel: '5-A',
    stopName: 'Sector 45 Greenwood Gate',
    distKm: 0.11,
    status: 'waiting',
  },
  {
    id: 'stu-2',
    name: 'Ananya Sharma',
    classLabel: '2-B',
    stopName: 'Sector 45 Greenwood Gate',
    distKm: 0.13,
    status: 'waiting',
  },
  {
    id: 'stu-3',
    name: 'Rohan Verma',
    classLabel: '7-C',
    stopName: 'Sector 46 HUDA Market',
    distKm: 1.35,
    status: 'waiting',
  },
];

const SIBLINGS = [
  {
    id: 'aarav',
    name: 'Aarav Sharma',
    classSection: '5-A',
    admissionNo: 'DPSG-2024-0104',
    busNumber: 'BUS-01',
    plate: 'DL-1PC-9901',
    routeName: 'Route A • Sector 45–46',
    stopName: 'Sector 45 Greenwood Gate',
    distKm: 0.72,
    etaMin: 4,
    driverName: 'Suresh Yadav',
    driverPhone: '+91 98765 43210',
    attendantName: 'Sunita Devi',
    attendantPhone: '+91 98112 33445',
  },
  {
    id: 'ananya',
    name: 'Ananya Sharma',
    classSection: '2-B',
    admissionNo: 'DPSG-2025-0219',
    busNumber: 'BUS-02',
    plate: 'DL-1PC-9902',
    routeName: 'Route B • South City II',
    stopName: 'Block D Gate #2',
    distKm: 1.45,
    etaMin: 8,
    driverName: 'Ramesh Kumar',
    driverPhone: '+91 98180 22334',
    attendantName: 'Kavita Meena',
    attendantPhone: '+91 98114 77889',
  },
] as const;

const CAPABILITY_SPECS: CapabilitySpec[] = [
  {
    id: 'offline-queue',
    category: 'ops',
    categoryLabel: 'Offline & Sync',
    title: 'Offline Attendance Queueing & Sync',
    metric: 'waitForPendingWrites',
    summary:
      'Drivers in low-signal pickup zones can keep marking boarding and drop attendance offline; updates persist locally and auto-flush when connectivity returns.',
    detail:
      'DriverDutyPage tracks navigator.onLine and pendingOfflineCount, flushing queued Firestore writes via waitForPendingWrites(db) on online reconnect without dropping attendance events.',
    sourceRef: 'src/pages/DriverDutyPage.tsx',
    icon: WifiOff,
    accent: 'amber',
  },
  {
    id: 'csv-xss',
    category: 'security',
    categoryLabel: 'Security & Isolation',
    title: 'CSV Import / Export with XSS Neutralization',
    metric: '1 MB / 500 Rows Cap',
    summary:
      'RFC 4180 CSV parser with UTF-8 BOM stripping and formula-injection neutralization blocks Excel/Sheets payload execution on student exports.',
    detail:
      'neutralizeCsvCell() prepends a single quote before leading =, +, -, @, \\t, or \\r triggers while escaping embedded quotes. Bulk imports enforce a 1 MB file limit and 500-row ceiling.',
    sourceRef: 'src/utils/csv.ts & src/pages/StudentsPage.tsx',
    icon: FileSpreadsheet,
    accent: 'cobalt',
  },
  {
    id: 'dpdp-json',
    category: 'privacy',
    categoryLabel: 'Privacy & DPDP',
    title: 'DPDP Consent Gate & Portable JSON Export',
    metric: 'DPDP-2025-v1',
    summary:
      'Verifiable per-child parental consent (DPDP-2025-v1) plus one-click per-student JSON export packaging consent, pickup history, and trip logs.',
    detail:
      'ParentalConsentGate enforces per-child guardian consent before live GPS unlocks, while exportStudentDataJson scopes strictly to one student record and writes an immutable auditLogs entry.',
    sourceRef: 'src/components/ParentalConsentGate.tsx & StudentsPage.tsx',
    icon: FileJson,
    accent: 'emerald',
  },
  {
    id: 'voice-bilingual',
    category: 'safety',
    categoryLabel: 'Safety & Routing',
    title: 'Hindi / English Speech Synthesis & Chime',
    metric: 'en-IN · hi-IN (<1 km)',
    summary:
      'Automatically speaks approaching pickup or home-drop alerts in English or Hindi along with a two-tone Web Audio chime within 1 km.',
    detail:
      'usePortalLang() persists language preference across Driver and Parent views and dispatches SpeechSynthesisUtterance with lang="hi-IN" or "en-IN" once per stop entry inside 1.0 km.',
    sourceRef: 'src/utils/i18n.ts & src/pages/DriverDutyPage.tsx',
    icon: Volume2,
    accent: 'amber',
  },
  {
    id: 'gps-guard',
    category: 'security',
    categoryLabel: 'Security & Isolation',
    title: '4-Second Firestore GPS Cadence Guard',
    metric: 'updatedAt >= prev + 4000',
    summary:
      'Server-side Firestore Rules reject high-frequency GPS spam while client throttling adapts between 10s moving and 30s stationary pings.',
    detail:
      'firestore.rules enforces updatedAt >= resource.data.liveLocation.updatedAt + 4000, lat/lng bounds, and speedKmh <= 130. DriverDutyPage throttles to >=10s (>5 km/h or <1 km from stop) and >=30s when parked.',
    sourceRef: 'firestore.rules & src/pages/DriverDutyPage.tsx',
    icon: Radio,
    accent: 'cobalt',
  },
  {
    id: 'sos-hmac',
    category: 'security',
    categoryLabel: 'Security & Isolation',
    title: 'Signed SOS Webhooks & Token Revocation',
    metric: 'HMAC-SHA256',
    summary:
      'Admin API verifies Firebase ID tokens with revocation checks (verifyIdToken(token, true)) and signs outbound SOS webhooks with HMAC-SHA256.',
    detail:
      'api/admin.ts validates Bearer tokens with timingSafeEqual/revocation checks, signs HTTPS-only SOS webhook payloads via X-SOS-Signature (HMAC-SHA256), and appends immutable auditLogs.',
    sourceRef: 'api/admin.ts',
    icon: ShieldAlert,
    accent: 'cobalt',
  },
  {
    id: 'ttl-cron',
    category: 'privacy',
    categoryLabel: 'Privacy & DPDP',
    title: '30-Day TTL & Daily Cron Auto-Close',
    metric: '0 18 * * * (4h Cap)',
    summary:
      'Daily server cron auto-closes forgotten running trips older than 4 hours, turns off live GPS, and stamps 30-day TTL expiration on operational logs.',
    detail:
      'api/cron.ts authenticates via timing-safe Bearer CRON_SECRET, queries active organizations, closes >4h running trips with safetyConfirmed:false, syncs tripAttendance, and sets ttlExpiresAt (+30d).',
    sourceRef: 'api/cron.ts & vercel.json',
    icon: Clock,
    accent: 'emerald',
  },
  {
    id: 'osrm-routing',
    category: 'safety',
    categoryLabel: 'Safety & Routing',
    title: 'OSRM Road Optimization & Dwell ETAs',
    metric: '45s Stop Dwell',
    summary:
      'Computes true road-following polylines, curb-side approach alignment, and stop-by-stop ETAs with automatic offline corridor fallback.',
    detail:
      'routing.ts uses OSRM approaches=unrestricted;curb with bus heading bearings, optimizes multi-stop order via optimizeRoadTripOrder(), and adds 45 seconds of boarding/drop dwell per intermediate stop.',
    sourceRef: 'src/utils/routing.ts',
    icon: Compass,
    accent: 'cobalt',
  },
  {
    id: 'sec-04-cutoff',
    category: 'privacy',
    categoryLabel: 'Privacy & DPDP',
    title: 'SEC-04 Off-Duty Cutoff & SEC-08 Zero IDOR',
    metric: "status == 'running'",
    summary:
      'Parents can only read their own assigned bus while actively running, and can only mark waiting/absent on live trips—never other families.',
    detail:
      'firestore.rules checks custom claims (hasBusAccess, hasStudentAccess) plus resource.data.status == "running" on buses/{busId}. When a trip ends, live GPS and driver identity immediately drop to "Shown on Duty".',
    sourceRef: 'firestore.rules & src/pages/StudentPortalPage.tsx',
    icon: Lock,
    accent: 'emerald',
  },
  {
    id: 'compliance-gate',
    category: 'safety',
    categoryLabel: 'Safety & Routing',
    title: 'License & Vehicle Document Duty Block',
    metric: 'DL + 4 Bus Docs',
    summary:
      'Drivers cannot start duty if their driving license or any bus certificate (Fitness, Insurance, PUC, Permit) is expired.',
    detail:
      'firestore.rules driverCanStartDuty(slug) verifies active == true and licenseExpiryTs > request.time server-side; DriverDutyPage blocks START DUTY client-side if any of the 4 bus expiry dates are past due.',
    sourceRef: 'firestore.rules & src/pages/DriverDutyPage.tsx',
    icon: FileCheck2,
    accent: 'amber',
  },
  {
    id: 'wakelock-battery',
    category: 'ops',
    categoryLabel: 'Offline & Sync',
    title: 'WakeLock, Battery & Stale-GPS Diagnostics',
    metric: '±100m / >60s / <20%',
    summary:
      'Keeps driver screen awake on duty, warns on unplugged low battery (<20%), and flags poor GPS accuracy (>100m) or >60s stale pings.',
    detail:
      'Combines Screen Wake Lock API, navigator.getBattery() monitoring, visibilitychange immediate GPS re-ping after Google Maps navigation, and getGpsSignalStatus() thresholds (<=35s Live, <=120s Delayed).',
    sourceRef: 'src/pages/DriverDutyPage.tsx & src/utils/gpsStatus.ts',
    icon: BatteryCharging,
    accent: 'cobalt',
  },
  {
    id: 'empty-bus-lock',
    category: 'safety',
    categoryLabel: 'Safety & Routing',
    title: 'Empty-Bus Walk-Through & Speed Lock',
    metric: '>10 km/h · 0 On Bus',
    summary:
      'Locks student boarding taps above 10 km/h to prevent distracted tapping and blocks End Duty until 0 students remain onboard and back-row walk-through is attested.',
    detail:
      'DriverDutyPage activates Driving Mode Lock above 10 km/h (with an explicit "I am Stopped" override) and disables Confirm Safe & End Duty until rawBoarded.length === 0 and walkthroughChecked === true.',
    sourceRef: 'src/pages/DriverDutyPage.tsx',
    icon: ShieldCheck,
    accent: 'amber',
  },
];

const LIFECYCLE_DOCS = [
  { id: 'dl', label: 'Driver License (DL)', owner: 'Suresh Yadav', expiry: '2028-09-14' },
  { id: 'fitness', label: 'Fitness Certificate', owner: 'BUS-01', expiry: '2027-03-30' },
  { id: 'insurance', label: 'Vehicle Insurance', owner: 'BUS-01', expiry: '2027-01-19' },
  { id: 'puc', label: 'PUC Certificate', owner: 'BUS-01', expiry: '2026-12-15' },
  { id: 'permit', label: 'Route Permit', owner: 'Sector 45 Express', expiry: '2028-06-01' },
] as const;

export const InteractivePortalDemo: React.FC<InteractivePortalDemoProps> = ({ onOpenLogin }) => {
  const [activePortal, setActivePortal] = useState<PortalRole>('driver');

  // ---------------- 0. 5-STEP TRIP LIFECYCLE STEPPER STATE ----------------
  const [lifecycleStep, setLifecycleStep] = useState(1);
  const [lifecycleExpiredPuc, setLifecycleExpiredPuc] = useState(false);
  const [lifecycleChecks, setLifecycleChecks] = useState({
    tyresBrakes: true,
    firstAid: true,
    fireExtinguisher: true,
    attendantPresent: false,
  });
  const [lifecycleSpeedLocked, setLifecycleSpeedLocked] = useState(true);
  const [lifecycleVoiceLang, setLifecycleVoiceLang] = useState<'en' | 'hi'>('en');
  const [lifecycleGroupBoarded, setLifecycleGroupBoarded] = useState(false);
  const [lifecycleChildId, setLifecycleChildId] = useState<'aarav' | 'ananya'>('aarav');
  const [lifecycleNearMeKm, setLifecycleNearMeKm] = useState<0.5 | 1 | 2>(1);
  const [lifecycleOnBusCount, setLifecycleOnBusCount] = useState<0 | 1>(1);
  const [lifecycleWalkthroughDone, setLifecycleWalkthroughDone] = useState(false);

  // ---------------- 1. DRIVER DUTY SIMULATOR STATE ----------------
  const [driverShift, setDriverShift] = useState<'morning' | 'afternoon'>('morning');
  const [driverPhase, setDriverPhase] = useState<DriverDutyPhase>('off_duty');
  const [driverLang, setDriverLang] = useState<'en' | 'hi'>('en');
  const [voiceOn, setVoiceOn] = useState(true);
  const [simulateExpiredPuc, setSimulateExpiredPuc] = useState(false);
  const [trackingConsentGiven, setTrackingConsentGiven] = useState(false);
  const [preTripChecks, setPreTripChecks] = useState({
    tyresBrakes: false,
    firstAid: false,
    fireExtinguisher: false,
    attendantPresent: false,
  });
  const [simSpeedKmh, setSimSpeedKmh] = useState<number>(0);
  const [drivingModeOverridden, setDrivingModeOverridden] = useState(false);
  const [simOffline, setSimOffline] = useState(false);
  const [pendingOfflineWrites, setPendingOfflineWrites] = useState(0);
  const [driverStudents, setDriverStudents] = useState<SimStudent[]>(INITIAL_DRIVER_STUDENTS);
  const [lastUndo, setLastUndo] = useState<{
    id: string;
    name: string;
    prev: SimStudentStatus;
    next: SimStudentStatus;
  } | null>(null);
  const [walkthroughChecked, setWalkthroughChecked] = useState(false);
  const [sosNotice, setSosNotice] = useState<string | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  // ---------------- 2. PARENT PORTAL SIMULATOR STATE ----------------
  const [selectedSiblingId, setSelectedSiblingId] = useState<'aarav' | 'ananya'>('aarav');
  const [siblingConsent, setSiblingConsent] = useState<Record<'aarav' | 'ananya', boolean>>({
    aarav: true,
    ananya: false,
  });
  const [nearMeKm, setNearMeKm] = useState<0.5 | 1 | 2>(1);
  const [parentBusOnDuty, setParentBusOnDuty] = useState(true);
  const [parentAbsentMap, setParentAbsentMap] = useState<Record<'aarav' | 'ananya', boolean>>({
    aarav: false,
    ananya: false,
  });

  // ---------------- 3. SCHOOL ADMIN SIMULATOR STATE ----------------
  const [adminTab, setAdminTab] = useState<AdminSubTab>('fleet');
  const [showRouteStops, setShowRouteStops] = useState(true);
  const [routeAssignedBus, setRouteAssignedBus] = useState('BUS-01 (Primary)');
  const [backupCandidate, setBackupCandidate] = useState('BUS-04 (Backup • DL-1PC-9904)');
  const [handoverDone, setHandoverDone] = useState(false);
  const [adminAlerts, setAdminAlerts] = useState<SimAlert[]>([
    {
      id: 'alt-1',
      type: 'breakdown',
      busNumber: 'BUS-01',
      message: 'Vehicle breakdown reported near Sector 45 Gate — backup bus requested',
      time: '07:24 AM',
      resolved: false,
    },
    {
      id: 'alt-2',
      type: 'overspeed',
      busNumber: 'BUS-03',
      message: 'OVERSPEED (46 km/h > 40 km/h CBSE limit for >15s) on Sohna Road',
      time: '07:19 AM',
      resolved: false,
    },
  ]);
  const [pickupQueue, setPickupQueue] = useState<SimPickupRequest[]>([
    {
      id: 'req-1',
      studentName: 'Rohan Verma (7-C)',
      parentName: 'Deepak Verma',
      newAddress: 'Plot 14, Sector 47, Gurugram',
      newCoords: '28.4272, 77.0445',
      newPhone: '+91 98100 55443',
      reason: 'Shifted residence near Sector 47 Main Gate',
      status: 'pending',
    },
    {
      id: 'req-2',
      studentName: 'Meera Nair (4-A)',
      parentName: 'Priya Nair',
      newAddress: 'Tower C, Emerald Floors',
      newCoords: '28.4148, 77.0511',
      newPhone: '+91 98111 40229',
      reason: 'Updated secondary guardian phone',
      status: 'pending',
    },
  ]);
  const [broadcasts, setBroadcasts] = useState<SimAnnouncement[]>([
    {
      id: 'ann-1',
      title: 'Fog Advisory: 10-min Buffer',
      target: 'All Buses',
      message: 'Morning pickups may run 10 minutes slower due to dense Sector 45 fog.',
      time: 'Today, 06:35 AM',
    },
  ]);
  const [annTitle, setAnnTitle] = useState('');
  const [annTarget, setAnnTarget] = useState('All Buses');
  const [annBody, setAnnBody] = useState('');
  const [auditLogs, setAuditLogs] = useState<SimAuditLog[]>([
    {
      id: 'log-1',
      action: 'exportStudentDataJson',
      actorRole: 'admin',
      detail: 'Exported DPDP portable JSON for DPSG-2024-0104',
      time: '07:10 AM',
    },
    {
      id: 'log-2',
      action: 'updateBusCompliance',
      actorRole: 'admin',
      detail: 'Updated PUC & Insurance expiry for BUS-01',
      time: 'Yesterday',
    },
  ]);

  // ---------------- 4. SUPER ADMIN SIMULATOR STATE ----------------
  const [orgs, setOrgs] = useState<SimOrg[]>([
    {
      slug: 'dps-gurugram',
      name: 'Delhi Public School, Sector 45',
      address: 'Sector 45, Gurugram, Haryana',
      adminEmail: 'transport@dpsgurugram.edu.in',
      status: 'active',
    },
    {
      slug: 'st-xaviers',
      name: "St. Xavier's High School",
      address: 'Sector 49, Sohna Road',
      adminEmail: 'fleet@stxaviers49.edu.in',
      status: 'active',
    },
    {
      slug: 'oakridge-east',
      name: 'Oakridge International East',
      address: 'DLF Phase IV, Gurugram',
      adminEmail: 'admin@oakridgeeast.edu.in',
      status: 'suspended',
    },
  ]);
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolSlug, setNewSchoolSlug] = useState('');
  const [newSchoolEmail, setNewSchoolEmail] = useState('');
  const [resetSlug, setResetSlug] = useState<string | null>(null);
  const [deleteConfirmSlug, setDeleteConfirmSlug] = useState<string | null>(null);
  const [superNotice, setSuperNotice] = useState<string | null>(null);

  // ---------------- 5. CAPABILITIES MATRIX STATE ----------------
  const [capFilter, setCapFilter] = useState<CapabilityCategory>('all');
  const [expandedCapIds, setExpandedCapIds] = useState<Record<string, boolean>>({
    'gps-guard': true,
  });

  // Helper: Append Admin Audit Log entry
  const pushAudit = (action: string, detail: string) => {
    setAuditLogs((prev) => [
      {
        id: `log-${Date.now()}`,
        action,
        actorRole: 'admin',
        detail,
        time: 'Just now',
      },
      ...prev,
    ]);
  };

  // ---------------- DRIVER HANDLERS ----------------
  const isDrivingMode = driverPhase === 'on_duty' && simSpeedKmh > 10 && !drivingModeOverridden;
  const waitingStudents = driverStudents.filter((s) => s.status === 'waiting');
  const boardedStudents = driverStudents.filter((s) => s.status === 'boarded');
  const groupEligible =
    driverPhase === 'on_duty' &&
    driverShift === 'morning' &&
    waitingStudents.filter((s) => s.distKm <= 0.15);

  const handleDriverStartClick = () => {
    if (simulateExpiredPuc) return;
    if (!trackingConsentGiven) {
      setDriverPhase('tracking_notice');
      return;
    }
    setPreTripChecks({
      tyresBrakes: false,
      firstAid: false,
      fireExtinguisher: false,
      attendantPresent: false,
    });
    setDriverPhase('pre_trip');
  };

  const handleDriverShiftSwitch = (shift: 'morning' | 'afternoon') => {
    if (driverPhase === 'on_duty') return;
    setDriverShift(shift);
    setDriverStudents(
      INITIAL_DRIVER_STUDENTS.map((st) => ({
        ...st,
        status: shift === 'morning' ? 'waiting' : 'boarded',
      }))
    );
    setLastUndo(null);
  };

  const handleMarkDriverStudent = (id: string, nextStatus: SimStudentStatus) => {
    if (isDrivingMode) return;
    const target = driverStudents.find((s) => s.id === id);
    if (!target) return;
    setDriverStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s))
    );
    setLastUndo({ id: target.id, name: target.name, prev: target.status, next: nextStatus });
    if (simOffline) {
      setPendingOfflineWrites((c) => c + 1);
    }
  };

  const handleBoardGroup = () => {
    if (isDrivingMode || !groupEligible || groupEligible.length < 2) return;
    const ids = new Set(groupEligible.map((s) => s.id));
    setDriverStudents((prev) =>
      prev.map((s) => (ids.has(s.id) ? { ...s, status: 'boarded' } : s))
    );
    if (simOffline) {
      setPendingOfflineWrites((c) => c + ids.size);
    }
    setLastUndo(null);
  };

  const handleDropAllAtSchool = () => {
    if (isDrivingMode) return;
    const count = boardedStudents.length;
    setDriverStudents((prev) =>
      prev.map((s) => (s.status === 'boarded' ? { ...s, status: 'dropped' } : s))
    );
    if (simOffline && count > 0) {
      setPendingOfflineWrites((c) => c + count);
    }
  };

  const handleUndoDriverAction = () => {
    if (!lastUndo) return;
    setDriverStudents((prev) =>
      prev.map((s) => (s.id === lastUndo.id ? { ...s, status: lastUndo.prev } : s))
    );
    setLastUndo(null);
  };

  const handleToggleSimOffline = () => {
    setSimOffline((prev) => {
      const next = !prev;
      if (!next) setPendingOfflineWrites(0);
      return next;
    });
  };

  const triggerVoicePreview = () => {
    const phrase =
      driverLang === 'hi'
        ? 'अगला पिकअप आ रहा है: आरव शर्मा, 110 मीटर'
        : 'Pickup approaching: Aarav Sharma, 110 meters';
    setVoiceNotice(phrase);
    try {
      if (voiceOn && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(phrase);
        utter.lang = driverLang === 'hi' ? 'hi-IN' : 'en-IN';
        window.speechSynthesis.speak(utter);
      }
    } catch {
      // ignore speech synthesis sandbox blocks
    }
  };

  const resetDriverDemo = () => {
    setDriverPhase('off_duty');
    setDriverShift('morning');
    setDriverStudents(INITIAL_DRIVER_STUDENTS);
    setSimSpeedKmh(0);
    setDrivingModeOverridden(false);
    setWalkthroughChecked(false);
    setLastUndo(null);
    setSosNotice(null);
    setVoiceNotice(null);
  };

  // ---------------- PARENT DATA ----------------
  const activeSibling = SIBLINGS.find((s) => s.id === selectedSiblingId) || SIBLINGS[0];
  const hasConsent = siblingConsent[activeSibling.id];
  const isSiblingAbsent = parentAbsentMap[activeSibling.id];
  const isApproachingStop =
    parentBusOnDuty && hasConsent && !isSiblingAbsent && activeSibling.distKm <= nearMeKm;

  // ---------------- ADMIN HANDLERS ----------------
  const handleAdminHandover = () => {
    setRouteAssignedBus(backupCandidate);
    setHandoverDone(true);
    setAdminAlerts((prev) =>
      prev.map((a) => (a.type === 'breakdown' ? { ...a, resolved: true } : a))
    );
    pushAudit('reassignRouteToBackupBus', `Switched Route A to ${backupCandidate}`);
  };

  const handleResetHandover = () => {
    setRouteAssignedBus('BUS-01 (Primary)');
    setHandoverDone(false);
    setAdminAlerts((prev) =>
      prev.map((a) => (a.id === 'alt-1' ? { ...a, resolved: false } : a))
    );
  };

  const triggerWatchdogAlert = (kind: 'overspeed' | 'off_route' | 'long_stop') => {
    const map = {
      overspeed: {
        busNumber: 'BUS-02',
        message: 'OVERSPEED (45 km/h > 40 km/h CBSE limit for >15s) at Golf Course Ext Rd',
      },
      off_route: {
        busNumber: 'BUS-01',
        message: 'ROUTE DEVIATION (0.64 km > 500m corridor for >30s) near Subhash Chowk',
      },
      long_stop: {
        busNumber: 'BUS-02',
        message: 'LONG STOP (>5 min stationary within 40m radius away from campus)',
      },
    };
    const item = map[kind];
    setAdminAlerts((prev) => [
      {
        id: `alt-${Date.now()}`,
        type: kind,
        busNumber: item.busNumber,
        message: item.message,
        time: 'Just now',
        resolved: false,
      },
      ...prev,
    ]);
  };

  const handleResolveAdminAlert = (id: string) => {
    setAdminAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, resolved: true } : a)));
    pushAudit('resolveAlert', `Resolved watchdog alert ${id}`);
  };

  const handleRequestDecision = (id: string, status: 'approved' | 'rejected') => {
    const req = pickupQueue.find((r) => r.id === id);
    setPickupQueue((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    if (req) {
      pushAudit(
        status === 'approved' ? 'approvePickupRequest' : 'rejectPickupRequest',
        `${status.toUpperCase()} profile/pin update for ${req.studentName}`
      );
    }
  };

  const handlePublishBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setBroadcasts((prev) => [
      {
        id: `ann-${Date.now()}`,
        title: annTitle.trim(),
        target: annTarget,
        message: annBody.trim(),
        time: 'Just now',
      },
      ...prev,
    ]);
    pushAudit('publishAnnouncement', `Broadcast "${annTitle.trim()}" to ${annTarget}`);
    setAnnTitle('');
    setAnnBody('');
  };

  // ---------------- SUPER ADMIN HANDLERS ----------------
  const handleAddOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName.trim()) return;
    const cleanSlug = (newSchoolSlug || newSchoolName)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (!cleanSlug || orgs.some((o) => o.slug === cleanSlug)) {
      setSuperNotice(`Slug /${cleanSlug || 'invalid'} already exists or is invalid.`);
      return;
    }
    const email = newSchoolEmail.trim() || `admin@${cleanSlug}.edu.in`;
    setOrgs((prev) => [
      {
        slug: cleanSlug,
        name: newSchoolName.trim(),
        address: 'Provisioned via Super Admin Registry',
        adminEmail: email,
        status: 'active',
      },
      ...prev,
    ]);
    setSuperNotice(
      `Provisioned /${cleanSlug} (${email}). Password hashed in Firebase Auth — never stored in plaintext.`
    );
    setNewSchoolName('');
    setNewSchoolSlug('');
    setNewSchoolEmail('');
    setShowAddSchool(false);
  };

  const handleToggleOrgStatus = (slug: string) => {
    setOrgs((prev) =>
      prev.map((o) =>
        o.slug === slug
          ? { ...o, status: o.status === 'active' ? 'suspended' : 'active' }
          : o
      )
    );
    const target = orgs.find((o) => o.slug === slug);
    const nextState = target?.status === 'active' ? 'suspended' : 'active';
    setSuperNotice(
      nextState === 'suspended'
        ? `/${slug} suspended — SEC-03 isOrgActive(slug) blocks all tenant reads/writes immediately.`
        : `/${slug} reactivated.`
    );
  };

  const handleDeleteOrg = (slug: string) => {
    setOrgs((prev) => prev.filter((o) => o.slug !== slug));
    setDeleteConfirmSlug(null);
    setSuperNotice(`Removed organization /${slug} from registry.`);
  };

  const filteredCapabilities = useMemo(
    () =>
      capFilter === 'all'
        ? CAPABILITY_SPECS
        : CAPABILITY_SPECS.filter((c) => c.category === capFilter),
    [capFilter]
  );

  const toggleCapability = (id: string) => {
    setExpandedCapIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const allPreTripChecked = Object.values(preTripChecks).every(Boolean);
  const allLifecycleChecksDone = Object.values(lifecycleChecks).every(Boolean);
  const lifecycleChild = SIBLINGS.find((s) => s.id === lifecycleChildId) || SIBLINGS[0];
  const lifecycleIsNearMe = lifecycleChild.distKm <= lifecycleNearMeKm;

  const approvalListItems: AnimatedListItem[] = useMemo(
    () =>
      pickupQueue.map((req) => ({
        id: req.id,
        title: req.studentName,
        description: `${req.newAddress} • ${req.newPhone}`,
        meta: req.status.toUpperCase(),
      })),
    [pickupQueue]
  );

  const broadcastListItems: AnimatedListItem[] = useMemo(
    () =>
      broadcasts.map((ann) => ({
        id: ann.id,
        title: ann.title,
        description: ann.message,
        meta: `${ann.target} · ${ann.time}`,
      })),
    [broadcasts]
  );

  const auditListItems: AnimatedListItem[] = useMemo(
    () =>
      auditLogs.map((log) => ({
        id: log.id,
        title: log.action,
        description: log.detail,
        meta: `${log.actorRole} · ${log.time}`,
      })),
    [auditLogs]
  );

  const handleResetLifecycle = () => {
    setLifecycleStep(1);
    setLifecycleExpiredPuc(false);
    setLifecycleChecks({
      tyresBrakes: true,
      firstAid: true,
      fireExtinguisher: true,
      attendantPresent: false,
    });
    setLifecycleSpeedLocked(true);
    setLifecycleGroupBoarded(false);
    setLifecycleOnBusCount(1);
    setLifecycleWalkthroughDone(false);
  };

  return (
    <div className="bg-[#FAF8F3] text-[#141820]">
      {/* ===================================================================== */}
      {/* SECTION 0: INTERACTIVE 5-STEP END-TO-END TRIP LIFECYCLE (id="lifecycle") */}
      {/* ===================================================================== */}
      <section id="lifecycle" className="py-14 sm:py-20 px-4 sm:px-6 border-t border-[#E6E1D6]">
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#D97706]/30 text-[#92400E] text-xs font-bold uppercase tracking-wider">
                <BusIcon className="h-3.5 w-3.5 text-[#D97706]" />
                5-Stage Shift Lifecycle Walkthrough
              </div>
              <BlurText
                text="From morning compliance gate to empty-bus off-duty cutoff"
                animateBy="words"
                delay={35}
                trigger="load"
                className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#141820] leading-tight"
              />
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Step through a real morning run on <strong className="text-[#141820]">Sector 45 Express</strong>{' '}
                (BUS-01) and see how document gates, &gt;10 km/h locks, DPDP consent, and SEC-04
                privacy cutoffs work together.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetLifecycle}
              className="inline-flex items-center gap-1.5 self-start lg:self-auto px-3.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#F2EDE2] text-xs font-bold text-[#475569] transition shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Lifecycle
            </button>
          </div>

          <Stepper
            theme="light"
            accentColor="#d97706"
            indicator="numbers"
            width="100%"
            radius={24}
            step={lifecycleStep}
            onStepChange={setLifecycleStep}
            onFinalStepCompleted={() => setLifecycleStep(6)}
            backButtonText="Back"
            nextButtonText="Next Stage"
            completeButtonText="Finish Shift"
            completedContent={
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <StatusMark status="done" doneColor="#047857" size={28} />
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                        Shift Lifecycle Verified
                      </div>
                      <h3 className="text-lg font-extrabold text-[#141820]">
                        Sector 45 Express safely ended &amp; parent telemetry cut off
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetLifecycle}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-extrabold transition"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Replay 5 Steps
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3 flex items-center gap-2">
                    <StatusMark status="done" doneColor="#047857" size={16} />
                    <span>DL + 4 Bus Docs &amp; 4-Point Pre-Trip Logged</span>
                  </div>
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3 flex items-center gap-2">
                    <StatusMark status="done" doneColor="#047857" size={16} />
                    <span>0 On Bus &amp; Walk-Through Attested</span>
                  </div>
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3 flex items-center gap-2">
                    <StatusMark status="done" doneColor="#047857" size={16} />
                    <span>GPS Stopped · 30d TTL Stamped</span>
                  </div>
                </div>
              </div>
            }
          >
            {/* STEP 1: ADMIN ROUTE & COMPLIANCE SETUP */}
            <Step
              title="Admin Setup"
              description="Sector 45 Express"
              icon={<FileCheck2 className="h-3.5 w-3.5" />}
            >
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                      Step 1 of 5 • Admin Route &amp; Compliance Setup
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#141820]">
                      Route A: Sector 45 Express • BUS-01 (DL-1PC-9901)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLifecycleExpiredPuc((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                      lifecycleExpiredPuc
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-[#FAF8F3] border-[#E6E1D6] text-[#475569] hover:bg-[#F2EDE2]'
                    }`}
                  >
                    {lifecycleExpiredPuc ? 'Restore Valid PUC' : 'Test Expired PUC Gate'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {LIFECYCLE_DOCS.map((doc) => {
                    const isFailed = lifecycleExpiredPuc && doc.id === 'puc';
                    return (
                      <div
                        key={doc.id}
                        className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                          isFailed
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-[#FAF8F3] border-[#E6E1D6] text-[#141820]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold">{doc.label}</span>
                          <StatusMark
                            status={isFailed ? 'failed' : 'done'}
                            doneColor="#047857"
                            errorColor="#e11d48"
                            size={18}
                          />
                        </div>
                        <div className="text-[11px] text-[#64748B]">{doc.owner}</div>
                        <div className="font-mono text-[11px] font-bold">
                          {isFailed ? 'EXP 2025-11-01' : `Valid ${doc.expiry}`}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 border ${
                    lifecycleExpiredPuc
                      ? 'bg-rose-50 border-rose-300 text-rose-900'
                      : 'bg-[#ECFDF5] border-[#047857]/25 text-[#065F46]'
                  }`}
                >
                  {lifecycleExpiredPuc ? (
                    <>
                      <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                      <span>
                        <strong>Duty Blocked:</strong> <code>driverCanStartDuty(slug)</code> and
                        client doc expiry guards refuse START DUTY until PUC is renewed.
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4 text-[#047857] shrink-0" />
                      <span>
                        All 5 compliance gates verified (DL + Fitness, Insurance, PUC, Permit).
                        Driver Suresh Yadav is cleared for morning dispatch.
                      </span>
                    </>
                  )}
                </div>
              </div>
            </Step>

            {/* STEP 2: DRIVER TRACKING NOTICE & 4-POINT PRE-TRIP */}
            <Step
              title="Pre-Trip & GPS"
              description="4-Point + WakeLock"
              icon={<ClipboardCheck className="h-3.5 w-3.5" />}
            >
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Step 2 of 5 • Tracking Notice &amp; 4-Point Pre-Trip
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#141820]">
                      WakeLock + Adaptive 10s/30s GPS &amp; Attendant Verification
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLifecycleChecks({
                        tyresBrakes: true,
                        firstAid: true,
                        fireExtinguisher: true,
                        attendantPresent: true,
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#047857]/30 text-[#047857] text-xs font-bold"
                  >
                    Verify All 4
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { key: 'tyresBrakes', label: 'Tyres & Brakes', sub: 'Pressure & brake check passed' },
                      { key: 'firstAid', label: 'First-Aid Kit', sub: 'Stocked & reachable in cabin' },
                      { key: 'fireExtinguisher', label: 'Fire Extinguisher', sub: 'Gauge green & pin sealed' },
                      { key: 'attendantPresent', label: 'Attendant: Sunita Devi', sub: 'Tap to confirm on board' },
                    ] as const
                  ).map((item) => {
                    const checked = lifecycleChecks[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setLifecycleChecks((p) => ({ ...p, [item.key]: !p[item.key] }))
                        }
                        className={`text-left rounded-xl p-3 border flex items-center justify-between gap-3 transition ${
                          checked
                            ? 'bg-[#ECFDF5]/60 border-[#047857]/35'
                            : 'bg-[#FAF8F3] border-[#E6E1D6] hover:border-[#D97706]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold text-[#141820]">{item.label}</div>
                          <div className="text-[11px] text-[#64748B]">{item.sub}</div>
                        </div>
                        <StatusMark
                          status={checked ? 'done' : 'pending'}
                          doneColor="#047857"
                          color="#94a3b8"
                          size={20}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-[#EFF6FF] border border-[#1D4ED8]/20 rounded-xl p-3">
                    <div className="font-extrabold text-[#1D4ED8]">Screen WakeLock</div>
                    <div className="text-[#475569] mt-0.5">
                      Keeps screen awake &amp; re-pings GPS on visibility resume.
                    </div>
                  </div>
                  <div className="bg-[#EFF6FF] border border-[#1D4ED8]/20 rounded-xl p-3">
                    <div className="font-extrabold text-[#1D4ED8]">Adaptive 10s / 30s GPS</div>
                    <div className="text-[#475569] mt-0.5">
                      10s moving (&gt;5 km/h or &lt;1 km), 30s stationary, 4s rule floor.
                    </div>
                  </div>
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3">
                    <div className="font-extrabold text-[#141820]">Pre-Trip Gate</div>
                    <div className="text-[#475569] mt-0.5">
                      {allLifecycleChecksDone
                        ? '4/4 verified — START DUTY unlocked.'
                        : 'Verify Attendant Sunita Devi to unlock.'}
                    </div>
                  </div>
                </div>
              </div>
            </Step>

            {/* STEP 3: DRIVING LOCK (>10 KM/H) & STOP BOARDING */}
            <Step
              title="Driving Lock"
              description=">10 km/h & Boarding"
              icon={<Lock className="h-3.5 w-3.5" />}
            >
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                      Step 3 of 5 • Driving Mode Lock (&gt;10 km/h) &amp; Stop Boarding
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#141820]">
                      Prevent distracted tapping while moving — unlock at the curb
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLifecycleSpeedLocked(true)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        lifecycleSpeedLocked
                          ? 'bg-[#141820] text-white border-[#141820]'
                          : 'bg-[#FAF8F3] text-[#475569] border-[#E6E1D6]'
                      }`}
                    >
                      28 km/h Moving
                    </button>
                    <button
                      type="button"
                      onClick={() => setLifecycleSpeedLocked(false)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        !lifecycleSpeedLocked
                          ? 'bg-[#047857] text-white border-[#047857]'
                          : 'bg-[#FAF8F3] text-[#475569] border-[#E6E1D6]'
                      }`}
                    >
                      0 km/h Stopped
                    </button>
                  </div>
                </div>

                {lifecycleSpeedLocked ? (
                  <div className="p-1">
                    <ElectricBorder
                      theme="light"
                      color="#e11d48"
                      glowColor="#f59e0b"
                      borderRadius={16}
                      active
                    >
                      <div className="bg-[#141820] text-white rounded-2xl p-4 sm:p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-extrabold uppercase">
                            <Lock className="h-3.5 w-3.5" />
                            Speed Lock Active • 28 km/h (&gt;10 km/h)
                          </span>
                          <button
                            type="button"
                            onClick={() => setLifecycleSpeedLocked(false)}
                            className="px-4 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#FAF8F3] text-[#141820] text-xs font-extrabold shadow-sm"
                          >
                            I am Stopped
                          </button>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          Student boarding buttons are automatically locked above 10 km/h. Only the
                          next stop banner (Sector 45 Greenwood Gate • 110m) and{' '}
                          <strong className="text-amber-300">I am Stopped</strong> override remain
                          active.
                        </p>
                      </div>
                    </ElectricBorder>
                  </div>
                ) : (
                  <div className="bg-[#ECFDF5]/60 border border-[#047857]/30 rounded-2xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#047857]">
                        <StatusMark status="done" doneColor="#047857" size={18} />
                        Bus Stopped at Sector 45 Greenwood Gate • Boarding Unlocked
                      </div>
                      <div className="inline-flex bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-0.5 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setLifecycleVoiceLang('en')}
                          className={`px-2.5 py-1 rounded-lg ${
                            lifecycleVoiceLang === 'en'
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-[#475569]'
                          }`}
                        >
                          EN Voice
                        </button>
                        <button
                          type="button"
                          onClick={() => setLifecycleVoiceLang('hi')}
                          className={`px-2.5 py-1 rounded-lg ${
                            lifecycleVoiceLang === 'hi'
                              ? 'bg-[#1D4ED8] text-white'
                              : 'text-[#475569]'
                          }`}
                        >
                          हिंदी Voice
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4 text-[#D97706] shrink-0" />
                        <span>
                          <strong>&lt;1 km Chime ({lifecycleVoiceLang === 'hi' ? 'hi-IN' : 'en-IN'}):</strong>{' '}
                          {lifecycleVoiceLang === 'hi'
                            ? '“अगला पिकअप आ रहा है: आरव व अनन्या शर्मा, 110 मीटर”'
                            : '“Pickup approaching: Aarav & Ananya Sharma, 110 meters”'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLifecycleGroupBoarded((v) => !v)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 ${
                          lifecycleGroupBoarded
                            ? 'bg-[#047857] text-white'
                            : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
                        }`}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        {lifecycleGroupBoarded
                          ? 'Group Boarded (2/2)'
                          : 'Board Group (2 within 150m)'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </Step>

            {/* STEP 4: PARENT DPDP CONSENT & LIVE ROAD ETA */}
            <Step
              title="Parent ETA"
              description="DPDP & OSRM Route"
              icon={<Navigation className="h-3.5 w-3.5" />}
            >
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#047857]">
                      Step 4 of 5 • Parent DPDP Consent &amp; Live Road ETA
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#141820]">
                      Multi-Child Isolation, OSRM Polyline &amp; Near-Me Threshold
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#047857]/30">
                    DPDP-2025-v1 Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5 bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3.5 space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Multi-Child Switcher
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SIBLINGS.map((sib) => (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => setLifecycleChildId(sib.id)}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                            lifecycleChildId === sib.id
                              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                              : 'bg-[#FFFFFF] text-[#141820] border-[#E6E1D6]'
                          }`}
                        >
                          {sib.name.split(' ')[0]} ({sib.classSection})
                        </button>
                      ))}
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Near-Me Alert Radius
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { val: 0.5, label: '500m' },
                          { val: 1, label: '1km' },
                          { val: 2, label: '2km' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => setLifecycleNearMeKm(opt.val)}
                          className={`py-1.5 rounded-lg text-xs font-bold border ${
                            lifecycleNearMeKm === opt.val
                              ? 'bg-[#D97706] text-white border-[#D97706]'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="md:col-span-7 bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-[#141820]">
                        {lifecycleChild.busNumber} • {lifecycleChild.routeName}
                      </div>
                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          lifecycleIsNearMe
                            ? 'bg-[#D97706] text-white'
                            : 'bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {lifecycleIsNearMe
                          ? `Near-Me Badge (<${lifecycleNearMeKm === 0.5 ? '500m' : `${lifecycleNearMeKm}km`})`
                          : 'En Route (OSRM)'}
                      </span>
                    </div>
                    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>
                        OSRM Road Polyline ETA: <strong>~{lifecycleChild.etaMin} min</strong> (
                        {lifecycleChild.distKm.toFixed(2)} km + 45s dwell/stop)
                      </span>
                      <span className="font-mono text-[11px] text-[#047857] font-bold">
                        SEC-04 Live Read OK
                      </span>
                    </div>
                    <div className="text-[11px] text-[#475569]">
                      Stop: <strong>{lifecycleChild.stopName}</strong> • Attendant:{' '}
                      <strong>{lifecycleChild.attendantName}</strong>
                    </div>
                  </div>
                </div>
              </div>
            </Step>

            {/* STEP 5: EMPTY-BUS WALK-THROUGH & OFF-DUTY CUTOFF */}
            <Step
              title="Off-Duty Cutoff"
              description="Walk-Through & 30d TTL"
              icon={<ShieldCheck className="h-3.5 w-3.5" />}
            >
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                      Step 5 of 5 • Empty-Bus Walk-Through &amp; Off-Duty Cutoff
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#141820]">
                      0 Students On Bus + Back-Row Walk-Through → Instant PII &amp; GPS Cutoff
                    </h3>
                  </div>
                  <StatusMark
                    status={
                      lifecycleOnBusCount === 0 && lifecycleWalkthroughDone ? 'done' : 'failed'
                    }
                    doneColor="#047857"
                    errorColor="#e11d48"
                    label={
                      lifecycleOnBusCount === 0 && lifecycleWalkthroughDone
                        ? 'Ready to End Duty'
                        : 'End Duty Blocked'
                    }
                    size={18}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-[#141820]">
                        1. On-Bus Count: {lifecycleOnBusCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLifecycleOnBusCount((c) => (c === 1 ? 0 : 1))}
                        className={`px-3 py-1.5 rounded-lg font-bold ${
                          lifecycleOnBusCount === 0
                            ? 'bg-[#ECFDF5] text-[#047857] border border-[#047857]/30'
                            : 'bg-[#1D4ED8] text-white'
                        }`}
                      >
                        {lifecycleOnBusCount === 0
                          ? '0 On Bus (Verified)'
                          : 'Drop Last Student (1 → 0)'}
                      </button>
                    </div>
                    <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lifecycleWalkthroughDone}
                        onChange={(e) => setLifecycleWalkthroughDone(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#047857]"
                      />
                      <span className="text-[#141820]">
                        <strong>2. Walk-Through Attestation:</strong> I walked to the back row and
                        checked all seats. No student is left on the bus.
                      </span>
                    </label>
                  </div>

                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3.5 space-y-2">
                    <div className="font-extrabold text-[#141820]">
                      Instant Off-Duty Privacy Cutoff &amp; 30d TTL
                    </div>
                    <div className="flex items-center gap-2 text-[#475569]">
                      <EyeOff className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                      <span>
                        Parent GPS reads stop immediately (<code>status == &apos;running&apos;</code>{' '}
                        fails) and driver name/phone revert to <strong>&ldquo;Shown on Duty&rdquo;</strong>.
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[#475569]">
                      <Clock className="h-4 w-4 text-[#047857] shrink-0" />
                      <span>
                        <code>ttlExpiresAt</code> (+30 days) stamped; daily <code>0 18 * * *</code>{' '}
                        cron auto-closes &gt;4h trips.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Step>
          </Stepper>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 1: INTERACTIVE 4-PORTAL LIVE SIMULATOR (id="demo")            */}
      {/* ===================================================================== */}
      <section id="demo" className="py-16 sm:py-24 px-4 sm:px-6 border-t border-[#E6E1D6]">
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Editorial Section Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] border border-[#D97706]/30 text-[#92400E] text-xs font-bold uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5 text-[#D97706]" />
                Interactive 4-Portal Demo · Sample Data
              </div>
              <BlurText
                as="h2"
                text="Explore driver, parent, and dispatch workflows"
                animateBy="words"
                delay={35}
                trigger="load"
                className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#141820] leading-tight"
              />
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Try the workflows with sample data. Actions in this demo do not change school records
                or send alerts. It does not verify the deployed app or Firestore rules.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141820] hover:bg-[#1E2532] text-white text-xs font-bold shadow-sm transition"
              >
                Open Live Portal
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 4-Portal Switcher Bar */}
          <ClickSpark sparkColor={['#d97706', '#1d4ed8', '#047857']} sparkCount={7}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {PORTAL_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activePortal === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePortal(tab.id)}
                    className={`text-left rounded-2xl p-3.5 border transition ${
                      isActive
                        ? 'bg-[#FFFFFF] border-[#141820] ring-2 ring-[#D97706]/30 shadow-sm'
                        : 'bg-[#F2EDE2]/75 border-[#E6E1D6] hover:bg-[#FFFFFF] hover:border-[#D6CFC0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-8 w-8 rounded-xl flex items-center justify-center border ${
                            isActive
                              ? 'bg-[#FEF3C7] text-[#B45309] border-[#D97706]/30'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-extrabold text-[#141820]">{tab.label}</span>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                          isActive
                            ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/20'
                            : 'bg-[#FFFFFF] text-[#64748B] border-[#E6E1D6]'
                        }`}
                      >
                        {tab.scope}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-2 leading-snug">{tab.tagline}</p>
                  </button>
                );
              })}
            </div>

            {/* Simulator Frame */}
            <div className="mt-4 bg-[#FFFFFF] border border-[#E6E1D6] rounded-3xl shadow-sm overflow-hidden">
              {/* Top Emulator Chrome Bar */}
              <div className="bg-[#F2EDE2]/80 border-b border-[#E6E1D6] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[#141820]">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#047857]" />
                  <span className="font-mono text-[#1D4ED8]">
                    {activePortal === 'super_admin'
                      ? 'saferide.app / (Super Admin Registry)'
                      : `saferide.app/dps-gurugram (${PORTAL_TABS.find((t) => t.id === activePortal)?.label})`}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-semibold text-[#64748B]">
                  <span>Interactive Sandbox • Real App Thresholds</span>
                </div>
              </div>

              {/* ========================================================= */}
              {/* PORTAL A: DRIVER DUTY SIMULATOR                           */}
              {/* ========================================================= */}
              {activePortal === 'driver' && (
                <div className="p-4 sm:p-6 space-y-5">
                  {/* Top Bus & Compliance Strip */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-11 w-11 rounded-2xl flex items-center justify-center border shrink-0 ${
                          driverPhase === 'on_duty'
                            ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/30'
                            : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/25'
                        }`}
                      >
                        <BusIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-[#141820]">
                            BUS-01 • DL-1PC-9901
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                              driverPhase === 'on_duty'
                                ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/30'
                                : 'bg-[#F2EDE2] text-[#475569] border-[#E6E1D6]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                driverPhase === 'on_duty'
                                  ? 'bg-[#047857] animate-pulse'
                                  : 'bg-[#64748B]'
                              }`}
                            />
                            {driverPhase === 'on_duty'
                              ? driverLang === 'hi'
                                ? 'ड्यूटी पर (On Duty)'
                                : 'On Duty'
                              : driverLang === 'hi'
                              ? 'ऑफ ड्यूटी (Off Duty)'
                              : 'Off Duty'}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#D97706]/30">
                            Attendant: Sunita Devi
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                              simulateExpiredPuc
                                ? 'bg-rose-50 text-rose-800 border-rose-300'
                                : 'bg-[#ECFDF5] text-[#047857] border-[#047857]/25'
                            }`}
                          >
                            <StatusMark
                              status={simulateExpiredPuc ? 'failed' : 'done'}
                              doneColor="#047857"
                              errorColor="#e11d48"
                              size={14}
                            />
                            {simulateExpiredPuc ? 'PUC Expired' : 'DL + 4 Docs Valid'}
                          </span>
                        </div>
                        <div className="text-xs text-[#475569] mt-1">
                          Driver: Suresh Yadav • {waitingStudents.length} waiting •{' '}
                          {boardedStudents.length} on bus •{' '}
                          {driverStudents.filter((s) => s.status === 'dropped').length} dropped
                        </div>
                      </div>
                    </div>

                    {/* Bilingual, Voice, Offline & Doc Expiry Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDriverLang((l) => (l === 'en' ? 'hi' : 'en'))}
                        className="px-3 py-2 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#F2EDE2] text-xs font-extrabold text-[#141820]"
                      >
                        {driverLang === 'en' ? 'हिंदी / EN' : 'EN / हिंदी'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoiceOn((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                          voiceOn
                            ? 'bg-[#EFF6FF] border-[#1D4ED8]/30 text-[#1D4ED8]'
                            : 'bg-[#FFFFFF] border-[#E6E1D6] text-[#64748B]'
                        }`}
                      >
                        {voiceOn ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5" />
                        )}
                        Voice {voiceOn ? 'On' : 'Muted'}
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleSimOffline}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                          simOffline
                            ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                            : 'bg-[#FFFFFF] border-[#E6E1D6] text-[#475569]'
                        }`}
                      >
                        {simOffline ? (
                          <WifiOff className="h-3.5 w-3.5" />
                        ) : (
                          <Wifi className="h-3.5 w-3.5 text-[#047857]" />
                        )}
                        {simOffline ? `Offline (${pendingOfflineWrites} queued)` : 'Network Online'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimulateExpiredPuc((v) => !v)}
                        disabled={driverPhase === 'on_duty'}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold disabled:opacity-45 ${
                          simulateExpiredPuc
                            ? 'bg-rose-50 border-rose-300 text-rose-800'
                            : 'bg-[#FFFFFF] border-[#E6E1D6] text-[#475569]'
                        }`}
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        {simulateExpiredPuc ? 'PUC Expired (Blocked)' : 'Simulate Expired PUC'}
                      </button>
                      <button
                        type="button"
                        onClick={resetDriverDemo}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#F2EDE2] text-xs font-semibold text-[#475569]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Shift Selector + Duty Primary Buttons + 2s Hold SOS */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                    <div className="lg:col-span-5 grid grid-cols-2 gap-1 bg-[#F2EDE2] p-1 rounded-xl border border-[#E6E1D6]">
                      <button
                        type="button"
                        disabled={driverPhase === 'on_duty'}
                        onClick={() => handleDriverShiftSwitch('morning')}
                        className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                          driverShift === 'morning'
                            ? 'bg-[#FFFFFF] text-[#1D4ED8] shadow-sm'
                            : 'text-[#475569] disabled:opacity-45'
                        }`}
                      >
                        {driverLang === 'hi'
                          ? 'सुबह (पिकअप → स्कूल)'
                          : 'Morning (Pickup → School)'}
                      </button>
                      <button
                        type="button"
                        disabled={driverPhase === 'on_duty'}
                        onClick={() => handleDriverShiftSwitch('afternoon')}
                        className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                          driverShift === 'afternoon'
                            ? 'bg-[#FFFFFF] text-[#1D4ED8] shadow-sm'
                            : 'text-[#475569] disabled:opacity-45'
                        }`}
                      >
                        {driverLang === 'hi'
                          ? 'दोपहर (स्कूल → घर)'
                          : 'Afternoon (School → Home)'}
                      </button>
                    </div>

                    <div className="lg:col-span-7 flex flex-wrap items-center gap-2.5">
                      {driverPhase !== 'on_duty' ? (
                        <button
                          type="button"
                          disabled={simulateExpiredPuc || driverPhase !== 'off_duty'}
                          onClick={handleDriverStartClick}
                          className="flex-1 min-w-[180px] min-h-[44px] py-2.5 px-4 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:bg-[#E6E1D6] disabled:text-[#64748B] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
                        >
                          <Play className="h-4 w-4 fill-current" />
                          {driverLang === 'hi' ? 'ड्यूटी शुरू करें' : 'START DUTY'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setWalkthroughChecked(false);
                            setDriverPhase('end_safety');
                          }}
                          className="flex-1 min-w-[180px] min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {driverLang === 'hi' ? 'ड्यूटी समाप्त करें' : 'END DUTY'}
                        </button>
                      )}

                      {/* Real 2-Second Press-and-Hold SOS */}
                      <HoldButton
                        holdTime={2000}
                        size="md"
                        radius={12}
                        backgroundColor="#fff1f2"
                        fillColor="#e11d48"
                        textColor="#9f1239"
                        fillTextColor="#ffffff"
                        icon={<ShieldAlert className="h-4 w-4" />}
                        doneIcon={<CheckCircle2 className="h-4 w-4" />}
                        doneLabel="SOS Dispatched!"
                        resetAfter={2500}
                        onHold={() =>
                          setSosNotice(
                            'SOS Emergency Alert dispatched to School Admin with BUS-01 live coordinates (28.4192, 77.0418).'
                          )
                        }
                        onTap={() =>
                          setSosNotice(
                            'Released early — hold full 2.0s to prevent pocket-bump SOS triggers.'
                          )
                        }
                        className="border border-rose-300 font-extrabold text-xs"
                      >
                        Hold for SOS (2s)
                      </HoldButton>

                      <button
                        type="button"
                        onClick={triggerVoicePreview}
                        className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] border border-[#D97706]/30 text-[#92400E] text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="h-4 w-4 text-[#D97706]" />
                        Test {driverLang === 'hi' ? 'Hindi' : 'English'} Voice
                      </button>
                    </div>
                  </div>

                  {/* Compliance Block Banner */}
                  {simulateExpiredPuc && (
                    <ElectricBorder
                      theme="light"
                      color="#e11d48"
                      glowColor="#fb7185"
                      borderRadius={16}
                      active
                    >
                      <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                        Duty Blocked: Expired bus document(s): PUC (2025-11-01). Driver License
                        &amp; Fitness/Insurance/PUC/Permit must all be valid before Start Duty
                        unlocks.
                      </div>
                    </ElectricBorder>
                  )}

                  {/* SOS / Voice Feedback */}
                  {sosNotice && (
                    <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl px-4 py-3 text-xs font-bold flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                        {sosNotice}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSosNotice(null)}
                        className="text-rose-700 hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {voiceNotice && (
                    <div className="bg-[#EFF6FF] border border-[#1D4ED8]/25 text-[#1E3A8A] rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Volume2 className="h-4 w-4 text-[#1D4ED8] shrink-0" />
                        <span>
                          <strong>1 km Proximity Chime + Speech ({driverLang === 'hi' ? 'hi-IN' : 'en-IN'}):</strong>{' '}
                          &ldquo;{voiceNotice}&rdquo;
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setVoiceNotice(null)}
                        className="text-[#1D4ED8] font-bold hover:underline shrink-0"
                      >
                        Close
                      </button>
                    </div>
                  )}

                  {/* STEP 1: TRACKING NOTICE MODAL CARD */}
                  {driverPhase === 'tracking_notice' && (
                    <div className="bg-[#EFF6FF]/70 border-2 border-[#1D4ED8]/30 rounded-2xl p-5 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
                          <LocateFixed className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                            Step 1 of 2 • LEG-05 / LEG-07 Disclosure
                          </div>
                          <h3 className="text-base font-extrabold text-[#141820]">
                            Driver Location Tracking Notice
                          </h3>
                        </div>
                      </div>
                      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3.5 text-xs text-[#475569] space-y-1.5 leading-relaxed">
                        <p>
                          When you tap <strong>START DUTY</strong>, the bus&apos;s live GPS runs
                          with an adaptive cadence (<strong>10s moving / 30s stationary</strong>)
                          and server-enforced <strong>4s minimum interval</strong>.
                        </p>
                        <p>
                          <strong className="text-[#047857]">Off-Duty Privacy Guarantee:</strong>{' '}
                          GPS streaming stops automatically when you confirm{' '}
                          <strong>END DUTY</strong>. Drivers are never tracked off-duty.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setDriverPhase('off_duty')}
                          className="px-4 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] text-xs font-bold text-[#475569]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTrackingConsentGiven(true);
                            setDriverPhase('pre_trip');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold"
                        >
                          I Consent &amp; Continue to Pre-Trip Checklist
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 2: 4-ITEM PRE-TRIP SAFETY CHECKLIST */}
                  {driverPhase === 'pre_trip' && (
                    <div className="bg-[#ECFDF5]/65 border-2 border-[#047857]/30 rounded-2xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-[#047857] text-white flex items-center justify-center shrink-0">
                            <ClipboardCheck className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-xs font-bold uppercase tracking-wider text-[#047857]">
                              Step 2 of 2 • Mandatory Pre-Trip Inspection
                            </div>
                            <h3 className="text-base font-extrabold text-[#141820]">
                              4-Item Pre-Trip Safety Checklist
                            </h3>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPreTripChecks({
                              tyresBrakes: true,
                              firstAid: true,
                              fireExtinguisher: true,
                              attendantPresent: true,
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#047857]/30 text-[#047857] text-xs font-bold"
                        >
                          Check All 4
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(
                          [
                            {
                              key: 'tyresBrakes',
                              label: 'Tyres & Brakes',
                              desc: 'Tyre pressure, tread, and brake response checked',
                            },
                            {
                              key: 'firstAid',
                              label: 'First-Aid Kit',
                              desc: 'Stocked and accessible inside bus',
                            },
                            {
                              key: 'fireExtinguisher',
                              label: 'Fire Extinguisher',
                              desc: 'Mounted, gauge in green, seal intact',
                            },
                            {
                              key: 'attendantPresent',
                              label: 'Attendant Present (Sunita Devi)',
                              desc: 'Bus attendant on board for student safety',
                            },
                          ] as const
                        ).map((item) => (
                          <label
                            key={item.key}
                            className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] cursor-pointer hover:border-[#047857]/50"
                          >
                            <div className="flex items-start gap-3">
                              <input
                                type="checkbox"
                                checked={preTripChecks[item.key]}
                                onChange={(e) =>
                                  setPreTripChecks((prev) => ({
                                    ...prev,
                                    [item.key]: e.target.checked,
                                  }))
                                }
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#047857]"
                              />
                              <div>
                                <div className="text-xs font-extrabold text-[#141820]">
                                  {item.label}
                                </div>
                                <div className="text-[11px] text-[#64748B]">{item.desc}</div>
                              </div>
                            </div>
                            <StatusMark
                              status={preTripChecks[item.key] ? 'done' : 'pending'}
                              doneColor="#047857"
                              color="#94a3b8"
                              size={18}
                            />
                          </label>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setDriverPhase('off_duty')}
                          className="px-4 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] text-xs font-bold text-[#475569]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={!allPreTripChecked}
                          onClick={() => setDriverPhase('on_duty')}
                          className="px-5 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:bg-[#E6E1D6] disabled:text-[#64748B] text-white text-xs font-extrabold"
                        >
                          Confirm &amp; Start Duty
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STEP 3: ON-DUTY LIVE WORKSPACE */}
                  {(driverPhase === 'on_duty' || driverPhase === 'end_safety') && (
                    <div className="space-y-4">
                      {/* Speed / Driving Mode Simulator Bar */}
                      <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Gauge className="h-4 w-4 text-[#D97706] shrink-0" />
                          <div className="text-xs">
                            <span className="font-extrabold text-[#141820]">
                              Simulate Bus Speed:{' '}
                            </span>
                            <span className="font-mono font-bold text-[#1D4ED8]">
                              {simSpeedKmh} km/h
                            </span>
                            <span className="text-[#64748B] ml-1.5">
                              (&gt;10 km/h locks boarding; &gt;40 km/h triggers CBSE overspeed)
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            { speed: 0, label: '0 km/h Parked' },
                            { speed: 28, label: '28 km/h Driving Lock' },
                            { speed: 44, label: '44 km/h Overspeed' },
                          ].map((preset) => (
                            <button
                              key={preset.speed}
                              type="button"
                              onClick={() => {
                                setSimSpeedKmh(preset.speed);
                                if (preset.speed <= 10) setDrivingModeOverridden(false);
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                                simSpeedKmh === preset.speed
                                  ? 'bg-[#141820] text-white border-[#141820]'
                                  : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6] hover:bg-[#F2EDE2]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {simSpeedKmh > 40 && (
                        <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-2xl px-4 py-2.5 text-xs font-bold flex items-center gap-2">
                          <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                          SAF-02 Watchdog: Speed {simSpeedKmh} km/h exceeds 40 km/h CBSE threshold
                          — sustained &gt;15s dispatches OVERSPEED alert to School Admin.
                        </div>
                      )}

                      {/* High-Contrast Driving Mode Card (>10 km/h) */}
                      {isDrivingMode && (
                        <ElectricBorder
                          theme="light"
                          color="#e11d48"
                          glowColor="#f59e0b"
                          borderRadius={16}
                          active
                        >
                          <div className="bg-[#141820] text-white rounded-2xl p-4 border-2 border-[#D97706] space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-xs font-extrabold uppercase">
                                <Lock className="h-3.5 w-3.5" />
                                Driving Mode Active • {simSpeedKmh} km/h
                              </span>
                              <button
                                type="button"
                                onClick={() => setDrivingModeOverridden(true)}
                                className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] hover:bg-[#FAF8F3] text-[#141820] text-xs font-extrabold"
                              >
                                I am Stopped (Unlock Boarding)
                              </button>
                            </div>
                            <div className="bg-white/10 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <div className="text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                                  Next Stop • 110 m away (~1 min OSRM ETA)
                                </div>
                                <div className="text-sm font-extrabold">
                                  Sector 45 Greenwood Gate — Aarav &amp; Ananya
                                </div>
                              </div>
                              <span className="text-xs text-slate-300 font-semibold">
                                Boarding taps locked while moving
                              </span>
                            </div>
                          </div>
                        </ElectricBorder>
                      )}

                      {/* Group Boarding Banner + Student Stop Cards */}
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                            Active Route Stops ({driverShift} shift)
                          </div>
                          <div className="flex items-center gap-2">
                            {driverShift === 'morning' &&
                              groupEligible &&
                              groupEligible.length >= 2 && (
                                <button
                                  type="button"
                                  disabled={isDrivingMode}
                                  onClick={handleBoardGroup}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#E6E1D6] disabled:text-[#64748B] text-white text-xs font-extrabold"
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Board Group ({groupEligible.length})
                                </button>
                              )}
                            {driverShift === 'morning' && boardedStudents.length > 0 && (
                              <button
                                type="button"
                                disabled={isDrivingMode}
                                onClick={handleDropAllAtSchool}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:bg-[#E6E1D6] disabled:text-[#64748B] text-white text-xs font-extrabold"
                              >
                                <School className="h-3.5 w-3.5" />
                                All Left to School ({boardedStudents.length})
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          {driverStudents.map((st, idx) => (
                            <div
                              key={st.id}
                              className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5 flex flex-col justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-extrabold text-[#141820]">
                                    #{idx + 1} {st.name}
                                  </span>
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                      st.status === 'dropped'
                                        ? 'bg-[#ECFDF5] text-[#047857]'
                                        : st.status === 'boarded'
                                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                        : st.status === 'absent'
                                        ? 'bg-[#F2EDE2] text-[#64748B]'
                                        : 'bg-[#FEF3C7] text-[#92400E]'
                                    }`}
                                  >
                                    {st.status}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#475569] mt-0.5">
                                  Class {st.classLabel} • {st.stopName} ({st.distKm.toFixed(2)} km)
                                </div>
                              </div>

                              {isDrivingMode ? (
                                <div className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F2EDE2] text-[#64748B] text-[11px] font-bold">
                                  <Lock className="h-3 w-3" />
                                  Locked (&gt;10 km/h)
                                </div>
                              ) : driverShift === 'morning' ? (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <button
                                    type="button"
                                    disabled={st.status === 'boarded' || st.status === 'dropped'}
                                    onClick={() => handleMarkDriverStudent(st.id, 'boarded')}
                                    className="py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-35 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                                  >
                                    <LogIn className="h-3.5 w-3.5" />
                                    {driverLang === 'hi' ? 'चढ़ाया' : 'Board'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={st.status !== 'waiting'}
                                    onClick={() => handleMarkDriverStudent(st.id, 'absent')}
                                    className="py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:bg-[#F2EDE2] disabled:opacity-35 text-[#475569] text-xs font-bold inline-flex items-center justify-center gap-1"
                                  >
                                    <UserX className="h-3.5 w-3.5" />
                                    {driverLang === 'hi' ? 'अनुपस्थित' : 'Absent'}
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={st.status === 'dropped'}
                                  onClick={() => handleMarkDriverStudent(st.id, 'dropped')}
                                  className="w-full py-2 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:opacity-35 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
                                >
                                  <LogOut className="h-3.5 w-3.5" />
                                  {driverLang === 'hi' ? 'घर छोड़ा' : 'Dropped at Home'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        {lastUndo && (
                          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                            <span>
                              Marked <strong>{lastUndo.name}</strong> as{' '}
                              <span className="font-bold text-[#1D4ED8] capitalize">
                                {lastUndo.next}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={handleUndoDriverAction}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] font-bold"
                            >
                              <RotateCcw className="h-3 w-3" />
                              Undo
                            </button>
                          </div>
                        )}
                      </div>

                      {/* STEP 4: END DUTY & EMPTY-BUS SAFETY LOCK */}
                      {driverPhase === 'end_safety' && (
                        <div className="bg-[#FAF8F3] border-2 border-[#1D4ED8]/35 rounded-2xl p-5 space-y-4">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-[#ECFDF5] border border-[#047857]/30 text-[#047857] flex items-center justify-center shrink-0">
                              <ShieldCheck className="h-5 w-5" />
                            </div>
                            <div>
                              <h3 className="text-base font-extrabold text-[#141820]">
                                Finish Duty &amp; Empty-Bus Safety Lock
                              </h3>
                              <p className="text-xs text-[#475569]">
                                End Duty stays locked until 0 students remain On Bus and the
                                back-row walk-through is confirmed.
                              </p>
                            </div>
                          </div>

                          {boardedStudents.length > 0 && (
                            <ElectricBorder
                              theme="light"
                              color="#e11d48"
                              glowColor="#fb7185"
                              borderRadius={12}
                              active
                            >
                              <div className="bg-rose-50 border border-rose-300 rounded-xl p-3.5 space-y-2">
                                <div className="text-xs font-extrabold text-rose-900 flex items-center gap-1.5">
                                  <Lock className="h-3.5 w-3.5 text-rose-600" />
                                  Empty-Bus Safety Lock: {boardedStudents.length} student(s) still
                                  marked On Bus!
                                </div>
                                <div className="space-y-1.5">
                                  {boardedStudents.map((st) => (
                                    <div
                                      key={st.id}
                                      className="bg-[#FFFFFF] border border-rose-200 rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                                    >
                                      <span className="font-bold text-[#141820]">{st.name}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleMarkDriverStudent(st.id, 'dropped')}
                                        className="px-3 py-1 rounded-lg bg-[#047857] text-white font-bold text-[11px]"
                                      >
                                        Mark Dropped
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </ElectricBorder>
                          )}

                          <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EFF6FF]/70 border border-[#1D4ED8]/25 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={walkthroughChecked}
                              onChange={(e) => setWalkthroughChecked(e.target.checked)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1D4ED8]"
                            />
                            <span className="text-xs text-[#141820] leading-relaxed">
                              <strong>Empty-Bus Walk-Through:</strong> I walked to the back row and
                              checked all seats. No student is left on the bus.
                            </span>
                          </label>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setDriverPhase('on_duty')}
                              className="px-4 py-2.5 rounded-xl border border-[#E6E1D6] bg-[#FFFFFF] text-xs font-bold text-[#475569]"
                            >
                              Back to Route
                            </button>
                            <button
                              type="button"
                              disabled={boardedStudents.length > 0 || !walkthroughChecked}
                              onClick={() => {
                                setDriverPhase('off_duty');
                                setSimSpeedKmh(0);
                                setDrivingModeOverridden(false);
                                setWalkthroughChecked(false);
                              }}
                              className="px-5 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] disabled:bg-[#E6E1D6] disabled:text-[#64748B] text-white text-xs font-extrabold"
                            >
                              Confirm Safe &amp; End Duty (Stops GPS)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {driverPhase === 'off_duty' && (
                    <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        Tap <strong className="text-[#047857]">START DUTY</strong> above to step
                        through the Tracking Notice → 4-Item Pre-Trip Checklist → Driving Mode Lock
                        → Empty-Bus Walk-Through.
                      </span>
                      <span className="font-mono text-[11px] bg-[#FFFFFF] border border-[#E6E1D6] px-2.5 py-1 rounded-lg">
                        WakeLock + Adaptive 10s/30s GPS Standby
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================= */}
              {/* PORTAL B: PARENT PORTAL & PRIVACY CUTOFF SIMULATOR        */}
              {/* ========================================================= */}
              {activePortal === 'parent' && (
                <div className="p-4 sm:p-6 space-y-5">
                  {/* Simulator Controls Strip */}
                  <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Sibling Switcher */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        1. Family Sibling Switcher
                      </div>
                      <div className="flex gap-1.5">
                        {SIBLINGS.map((sib) => (
                          <button
                            key={sib.id}
                            type="button"
                            onClick={() => setSelectedSiblingId(sib.id)}
                            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold border transition ${
                              selectedSiblingId === sib.id
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-[#FFFFFF] text-[#141820] border-[#E6E1D6] hover:bg-[#F2EDE2]'
                            }`}
                          >
                            {sib.name.split(' ')[0]} ({sib.classSection})
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Per-Child DPDP Consent Toggle */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        2. Per-Child DPDP Consent ({activeSibling.name.split(' ')[0]})
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setSiblingConsent((p) => ({ ...p, [activeSibling.id]: true }))
                          }
                          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold border ${
                            hasConsent
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/40'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          Granted
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSiblingConsent((p) => ({ ...p, [activeSibling.id]: false }))
                          }
                          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold border ${
                            !hasConsent
                              ? 'bg-[#FEF3C7] text-[#92400E] border-[#D97706]'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          Pending
                        </button>
                      </div>
                    </div>

                    {/* Driver On Duty vs Off Duty Cutoff */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                        3. SEC-04 Bus Shift State
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setParentBusOnDuty(true)}
                          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold border ${
                            parentBusOnDuty
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/40'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          Driver On Duty
                        </button>
                        <button
                          type="button"
                          onClick={() => setParentBusOnDuty(false)}
                          className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold border ${
                            !parentBusOnDuty
                              ? 'bg-[#141820] text-white border-[#141820]'
                              : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6]'
                          }`}
                        >
                          Ended (Off Duty)
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* DPDP CONSENT GATE WHEN PENDING */}
                  {!hasConsent ? (
                    <div className="bg-[#FEF3C7]/45 border-2 border-[#D97706]/40 rounded-2xl p-5 sm:p-6 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="h-11 w-11 rounded-2xl bg-[#FEF3C7] border border-[#D97706]/30 text-[#B45309] flex items-center justify-center shrink-0">
                          <Lock className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
                            DPDP Act 2023 • Notice Version DPDP-2025-v1
                          </span>
                          <h3 className="text-base font-extrabold text-[#141820] mt-0.5">
                            Verifiable Parental Consent Required for {activeSibling.name}
                          </h3>
                          <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                            Live GPS tracking, bus ETA, and driver contact remain locked for{' '}
                            <strong>{activeSibling.name}</strong> (Class{' '}
                            {activeSibling.classSection}) until verifiable guardian consent is
                            granted. Notice how switching back to{' '}
                            <strong>
                              {activeSibling.id === 'ananya' ? 'Aarav (5-A)' : 'Ananya (2-B)'}
                            </strong>{' '}
                            preserves independent per-child consent state.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3.5 text-xs">
                        <div>
                          <div className="font-bold text-[#141820]">
                            Purpose: Student Commute Safety Only
                          </div>
                          <div className="text-[#64748B]">
                            Zero third-party sharing • Automatic 30-day TTL purge • Instant
                            withdrawal anytime
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSiblingConsent((p) => ({ ...p, [activeSibling.id]: true }))
                          }
                          className="px-4 py-2.5 rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-xs font-extrabold shrink-0"
                        >
                          Grant Verifiable Consent
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* CONSENT GRANTED -> SHOW PORTAL + SEC-04 CUTOFF BEHAVIOR */
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      {/* Left Column: Status, Near-Me Radius, Map Cutoff Preview */}
                      <div className="lg:col-span-7 space-y-3.5">
                        {/* Status Banner */}
                        {!parentBusOnDuty ? (
                          <div className="bg-[#F2EDE2] border border-[#E6E1D6] rounded-2xl p-4 flex items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-extrabold text-[#141820]">
                                {activeSibling.busNumber} is Currently Off Duty
                              </div>
                              <div className="text-xs text-[#475569] mt-0.5">
                                Morning 05:00–08:00 • Afternoon 13:30–16:30
                              </div>
                            </div>
                            <span className="text-xs font-bold uppercase px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E1D6] text-[#475569]">
                              Standby
                            </span>
                          </div>
                        ) : isSiblingAbsent ? (
                          <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 flex items-center justify-between gap-3">
                            <div>
                              <div className="text-sm font-extrabold text-[#141820]">
                                Marked Absent for Morning Shift
                              </div>
                              <div className="text-xs text-[#475569] mt-0.5">
                                Driver has been notified to skip {activeSibling.stopName}.
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setParentAbsentMap((p) => ({ ...p, [activeSibling.id]: false }))
                              }
                              className="px-3 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-bold text-[#141820]"
                            >
                              Undo Absent
                            </button>
                          </div>
                        ) : (
                          <div
                            className={`rounded-2xl p-4 border flex items-center justify-between gap-3 ${
                              isApproachingStop
                                ? 'bg-[#FEF3C7] border-[#D97706]'
                                : 'bg-[#EFF6FF] border-[#1D4ED8]/30'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <Navigation
                                className={`h-5 w-5 shrink-0 ${
                                  isApproachingStop ? 'text-[#B45309]' : 'text-[#1D4ED8]'
                                }`}
                              />
                              <div>
                                <div className="text-sm font-extrabold text-[#141820]">
                                  {activeSibling.busNumber} reaches you in ~{activeSibling.etaMin}{' '}
                                  min
                                </div>
                                <div className="text-xs text-[#475569] mt-0.5">
                                  {activeSibling.distKm.toFixed(2)} km along {activeSibling.routeName}
                                  {isApproachingStop ? ' • Please be ready at your stop!' : ''}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-extrabold uppercase px-2.5 py-1 rounded-full shrink-0 ${
                                isApproachingStop
                                  ? 'bg-[#D97706] text-white'
                                  : 'bg-[#1D4ED8] text-white'
                              }`}
                            >
                              {isApproachingStop
                                ? `Near (<${nearMeKm === 0.5 ? '500m' : `${nearMeKm} km`})`
                                : 'En Route'}
                            </span>
                          </div>
                        )}

                        {/* Live Map vs SEC-04 Off-Duty Privacy Cutoff Viewport */}
                        <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#141820]">
                              {parentBusOnDuty
                                ? `Live Bus Map • ${activeSibling.busNumber} (GPS Live 4s ago)`
                                : 'Live Map Privacy Cutoff Active (SEC-04)'}
                            </span>
                            {parentBusOnDuty ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#047857] border border-[#047857]/25">
                                <Wifi className="h-3 w-3" />
                                Live GPS • 28.4192, 77.0418
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                                <EyeOff className="h-3 w-3" />
                                Coordinates Blocked Off-Duty
                              </span>
                            )}
                          </div>

                          <div className="relative h-48 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] overflow-hidden flex items-center justify-center">
                            {parentBusOnDuty ? (
                              <svg
                                viewBox="0 0 500 180"
                                className="w-full h-full"
                                aria-label="Parent live bus route preview"
                              >
                                <rect width="500" height="180" fill="#FAF8F3" />
                                <path
                                  d="M 40 135 Q 160 120, 235 88 T 445 42"
                                  fill="none"
                                  stroke="#1D4ED8"
                                  strokeWidth="4"
                                  strokeDasharray="7 5"
                                />
                                {/* Bus marker */}
                                <circle cx="155" cy="112" r="14" fill="#D97706" opacity="0.2" />
                                <circle cx="155" cy="112" r="8" fill="#D97706" />
                                <text
                                  x="155"
                                  y="142"
                                  textAnchor="middle"
                                  fontSize="11"
                                  fontWeight="700"
                                  fill="#141820"
                                >
                                  {activeSibling.busNumber} ({activeSibling.distKm} km)
                                </text>
                                {/* Pickup Stop */}
                                <circle cx="290" cy="74" r="7" fill="#1D4ED8" />
                                <text
                                  x="290"
                                  y="58"
                                  textAnchor="middle"
                                  fontSize="10"
                                  fontWeight="700"
                                  fill="#1D4ED8"
                                >
                                  {activeSibling.stopName}
                                </text>
                                {/* School */}
                                <circle cx="445" cy="42" r="8" fill="#047857" />
                                <text
                                  x="430"
                                  y="25"
                                  textAnchor="middle"
                                  fontSize="10"
                                  fontWeight="700"
                                  fill="#047857"
                                >
                                  DPS Campus
                                </text>
                              </svg>
                            ) : (
                              <div className="text-center px-6 space-y-2">
                                <div className="h-10 w-10 rounded-full bg-[#F2EDE2] border border-[#E6E1D6] text-[#141820] flex items-center justify-center mx-auto">
                                  <Lock className="h-5 w-5" />
                                </div>
                                <div className="text-xs font-extrabold text-[#141820]">
                                  Live Bus Telemetry Cut Off
                                </div>
                                <p className="text-[11px] text-[#475569] max-w-md">
                                  Firestore Rule{' '}
                                  <code className="font-mono bg-[#F2EDE2] px-1.5 py-0.5 rounded">
                                    resource.data.status == &apos;running&apos;
                                  </code>{' '}
                                  blocks parent reads to bus GPS and driver contact the instant a
                                  shift ends.
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Near-Me Radius Selector */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="text-xs font-bold text-[#475569]">
                              &ldquo;Near Me&rdquo; Approach Radius (Bus is {activeSibling.distKm} km
                              away):
                            </span>
                            <div className="inline-flex bg-[#FFFFFF] border border-[#E6E1D6] p-1 rounded-xl gap-1">
                              {(
                                [
                                  { value: 0.5, label: '500m' },
                                  { value: 1, label: '1km' },
                                  { value: 2, label: '2km' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setNearMeKm(opt.value)}
                                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                                    nearMeKm === opt.value
                                      ? 'bg-[#1D4ED8] text-white'
                                      : 'text-[#475569] hover:bg-[#F2EDE2]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Right Column: SEC-04 Identity Cutoff Trust Card & Quick Actions */}
                      <div className="lg:col-span-5 space-y-3.5">
                        <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-[#475569]">
                              Assigned Transport Trust Card
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#E6E1D6] text-[#1D4ED8]">
                              {parentBusOnDuty ? 'Active Shift' : 'SEC-04 Cutoff'}
                            </span>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3">
                              <div className="text-[10px] uppercase font-bold text-[#64748B]">
                                Bus Plate
                              </div>
                              <div className="font-extrabold text-[#141820] mt-0.5">
                                {parentBusOnDuty
                                  ? `${activeSibling.busNumber} • ${activeSibling.plate}`
                                  : 'Shown on Duty'}
                              </div>
                            </div>
                            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3">
                              <div className="text-[10px] uppercase font-bold text-[#64748B]">
                                Driver Identity &amp; Phone
                              </div>
                              <div className="font-extrabold text-[#141820] mt-0.5">
                                {parentBusOnDuty
                                  ? `${activeSibling.driverName} • ${activeSibling.driverPhone}`
                                  : 'Shown on Duty'}
                              </div>
                            </div>
                            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-3">
                              <div className="text-[10px] uppercase font-bold text-[#64748B]">
                                Bus Attendant
                              </div>
                              <div className="font-extrabold text-[#141820] mt-0.5">
                                {parentBusOnDuty
                                  ? `${activeSibling.attendantName} • ${activeSibling.attendantPhone}`
                                  : 'Shown on Duty'}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <button
                              type="button"
                              disabled={!parentBusOnDuty}
                              onClick={() =>
                                setParentAbsentMap((p) => ({
                                  ...p,
                                  [activeSibling.id]: !p[activeSibling.id],
                                }))
                              }
                              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition disabled:opacity-45 ${
                                isSiblingAbsent
                                  ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                                  : 'bg-[#FFFFFF] border-[#E6E1D6] text-rose-700 hover:bg-rose-50'
                              }`}
                            >
                              {isSiblingAbsent ? 'Undo Absent' : 'Mark Absent Today'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSiblingConsent((p) => ({ ...p, [activeSibling.id]: false }))
                              }
                              className="py-2.5 px-3 rounded-xl text-xs font-bold border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#F2EDE2] text-[#475569]"
                            >
                              Withdraw Consent
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================= */}
              {/* PORTAL C: SCHOOL ADMIN OPERATIONS PREVIEW                 */}
              {/* ========================================================= */}
              {activePortal === 'school_admin' && (
                <div className="p-4 sm:p-6 space-y-5">
                  {/* School Admin Sub-Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF8F3] border border-[#E6E1D6] p-1.5 rounded-2xl">
                    {(
                      [
                        { id: 'fleet', label: 'Route Pinning & Handover', icon: ArrowRightLeft },
                        { id: 'watchdogs', label: 'Safety Watchdogs', icon: ShieldAlert },
                        { id: 'approvals', label: `Change Queue (${pickupQueue.filter((r) => r.status === 'pending').length})`, icon: FileEdit },
                        { id: 'broadcasts', label: `Broadcast Inbox (${broadcasts.length})`, icon: Megaphone },
                        { id: 'audit', label: `Audit Logs (${auditLogs.length})`, icon: FileText },
                      ] as const
                    ).map((sub) => {
                      const Icon = sub.icon;
                      const active = adminTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setAdminTab(sub.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                            active
                              ? 'bg-[#141820] text-white shadow-sm'
                              : 'text-[#475569] hover:bg-[#FFFFFF]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {sub.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* SUBTAB 1: ROUTE PINNING, OSRM POLYLINE & BREAKDOWN HANDOVER */}
                  {adminTab === 'fleet' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-7 bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-[#141820]">
                              OSRM Road Polyline &amp; Route Pinning
                            </div>
                            <div className="text-[11px] text-[#475569]">
                              Active Vehicle: <strong>{routeAssignedBus}</strong> • 6.4 km • 18 min
                              ETA (45s dwell/stop)
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowRouteStops((v) => !v)}
                            className="px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-bold text-[#1D4ED8]"
                          >
                            {showRouteStops ? 'Hide Stops' : 'Show Stops'}
                          </button>
                        </div>

                        <div className="h-52 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] overflow-hidden">
                          <svg viewBox="0 0 540 200" className="w-full h-full">
                            <rect width="540" height="200" fill="#FAF8F3" />
                            <path
                              d="M 55 155 L 145 140 L 210 105 L 315 95 L 395 60 L 475 45"
                              fill="none"
                              stroke="#1D4ED8"
                              strokeWidth="4.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            {showRouteStops && (
                              <>
                                <circle cx="55" cy="155" r="7" fill="#1D4ED8" />
                                <text x="65" y="174" fontSize="10" fontWeight="700" fill="#141820">
                                  #1 Sector 45 (07:12)
                                </text>
                                <circle cx="210" cy="105" r="7" fill="#1D4ED8" />
                                <text x="210" y="90" textAnchor="middle" fontSize="10" fontWeight="700" fill="#141820">
                                  #2 HUDA Market (07:18)
                                </text>
                                <circle cx="315" cy="95" r="7" fill="#1D4ED8" />
                                <text x="320" y="114" fontSize="10" fontWeight="700" fill="#141820">
                                  #3 Unitech Gate (07:24)
                                </text>
                              </>
                            )}
                            {/* Active Bus */}
                            <circle cx="170" cy="126" r="14" fill="#D97706" opacity="0.2" />
                            <circle cx="170" cy="126" r="8" fill="#D97706" />
                            <text x="165" y="154" fontSize="10" fontWeight="800" fill="#B45309">
                              {routeAssignedBus.split(' ')[0]}
                            </text>
                            {/* Campus */}
                            <circle cx="475" cy="45" r="9" fill="#047857" />
                            <text x="462" y="28" textAnchor="middle" fontSize="10" fontWeight="800" fill="#047857">
                              Campus Pin
                            </text>
                          </svg>
                        </div>
                      </div>

                      <div className="lg:col-span-5 bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 space-y-3.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-[#B45309] flex items-center gap-1.5">
                            <Wrench className="h-4 w-4 text-[#D97706]" />
                            Breakdown Bus Handover
                          </span>
                          {handoverDone && (
                            <button
                              type="button"
                              onClick={handleResetHandover}
                              className="text-[11px] font-bold text-[#1D4ED8] hover:underline"
                            >
                              Reset Demo
                            </button>
                          )}
                        </div>

                        {!handoverDone ? (
                          <div className="space-y-3">
                            <div className="bg-[#FEF3C7] border border-[#D97706]/40 rounded-xl p-3 text-xs text-[#92400E]">
                              <strong>BREAKDOWN:</strong> BUS-01 reported mechanical issue on Route
                              A. Switch route to a backup bus so all 28 assigned students &amp;
                              parents follow the replacement bus immediately.
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-[#475569] mb-1">
                                Select Backup Bus
                              </label>
                              <select
                                value={backupCandidate}
                                onChange={(e) => setBackupCandidate(e.target.value)}
                                className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs font-bold text-[#141820]"
                              >
                                <option value="BUS-04 (Backup • DL-1PC-9904)">
                                  BUS-04 (Backup • DL-1PC-9904)
                                </option>
                                <option value="BUS-05 (Spare • DL-1PC-9905)">
                                  BUS-05 (Spare • DL-1PC-9905)
                                </option>
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={handleAdminHandover}
                              className="w-full py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                            >
                              <ArrowRightLeft className="h-4 w-4" />
                              Switch Route to Backup Bus
                            </button>
                          </div>
                        ) : (
                          <div className="bg-[#ECFDF5] border border-[#047857]/30 rounded-xl p-3.5 text-xs text-[#065F46] space-y-1.5">
                            <div className="font-extrabold flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-[#047857]" />
                              Route Handover Complete
                            </div>
                            <p>
                              Route A &amp; parent tracking tokens moved to{' '}
                              <strong>{routeAssignedBus}</strong>. Breakdown alert resolved and
                              recorded in Audit Logs.
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 2: AUTOMATED SAFETY WATCHDOGS & DOC EXPIRY */}
                  {adminTab === 'watchdogs' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        {[
                          {
                            title: 'CBSE Overspeed',
                            rule: '>40 km/h sustained >15s',
                            action: () => triggerWatchdogAlert('overspeed'),
                            btn: 'Simulate Overspeed',
                          },
                          {
                            title: 'Route Deviation',
                            rule: '>500m off corridor >30s',
                            action: () => triggerWatchdogAlert('off_route'),
                            btn: 'Simulate Off-Route',
                          },
                          {
                            title: 'Unscheduled Stop',
                            rule: '>5 min within 40m radius',
                            action: () => triggerWatchdogAlert('long_stop'),
                            btn: 'Simulate Long Stop',
                          },
                          {
                            title: 'Compliance Blocks',
                            rule: 'License, Fitness, PUC, Ins, Permit',
                            action: null,
                            btn: 'Auto-Enforced on Start Duty',
                          },
                        ].map((w) => (
                          <div
                            key={w.title}
                            className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5 flex flex-col justify-between gap-2.5"
                          >
                            <div>
                              <div className="text-xs font-extrabold text-[#141820]">{w.title}</div>
                              <div className="text-[11px] font-mono text-[#1D4ED8] mt-1">
                                {w.rule}
                              </div>
                            </div>
                            {w.action ? (
                              <button
                                type="button"
                                onClick={w.action}
                                className="py-1.5 px-2.5 rounded-lg bg-[#FFFFFF] hover:bg-[#FEF3C7] border border-[#E6E1D6] text-[11px] font-bold text-[#141820]"
                              >
                                {w.btn}
                              </button>
                            ) : (
                              <div className="text-[11px] font-bold text-[#047857] bg-[#ECFDF5] border border-[#047857]/25 px-2.5 py-1.5 rounded-lg text-center">
                                {w.btn}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="space-y-2">
                        {adminAlerts.map((alt) => (
                          <div
                            key={alt.id}
                            className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                              alt.resolved
                                ? 'bg-[#FAF8F3] border-[#E6E1D6] opacity-75'
                                : 'bg-rose-50/70 border-rose-200'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <StatusMark
                                status={alt.resolved ? 'done' : 'failed'}
                                doneColor="#047857"
                                errorColor="#e11d48"
                                size={18}
                                className="mt-0.5 shrink-0"
                              />
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-extrabold uppercase text-rose-700">
                                    {alt.type.replace('_', ' ')}
                                  </span>
                                  <span className="font-bold text-[#141820]">{alt.busNumber}</span>
                                  <span className="text-[#64748B]">{alt.time}</span>
                                </div>
                                <div className="text-[#141820]">{alt.message}</div>
                              </div>
                            </div>
                            {!alt.resolved ? (
                              <button
                                type="button"
                                onClick={() => handleResolveAdminAlert(alt.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-bold text-[#047857]"
                              >
                                Resolve
                              </button>
                            ) : (
                              <span className="text-[11px] font-bold text-[#047857]">Resolved</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 3: PARENT PROFILE CHANGE APPROVAL QUEUE */}
                  {adminTab === 'approvals' && (
                    <div className="space-y-3">
                      <div className="text-xs text-[#475569]">
                        Students have <code className="font-mono bg-[#F2EDE2] px-1 rounded">pickupLocked: true</code>.
                        Parent-requested address, phone, or pickup pin edits stay queued until School
                        Admin approves.
                      </div>
                      <AnimatedList
                        theme="light"
                        accentColor="#d97706"
                        frame={false}
                        width="100%"
                        maxHeight={340}
                        gap={10}
                        animation="pop"
                        showGradients={false}
                        items={approvalListItems}
                        itemClassName="!p-3.5 !rounded-2xl"
                        renderItem={(_item, idx) => {
                          const req = pickupQueue[idx];
                          if (!req) return null;
                          return (
                            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                              <div className="space-y-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusMark
                                    status={
                                      req.status === 'approved'
                                        ? 'done'
                                        : req.status === 'rejected'
                                        ? 'cancelled'
                                        : 'pending'
                                    }
                                    doneColor="#047857"
                                    color="#d97706"
                                    size={16}
                                  />
                                  <span className="font-extrabold text-sm text-[#141820]">
                                    {req.studentName}
                                  </span>
                                  <span className="text-[#64748B]">• Requested by {req.parentName}</span>
                                  <span
                                    className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                      req.status === 'approved'
                                        ? 'bg-[#ECFDF5] text-[#047857]'
                                        : req.status === 'rejected'
                                        ? 'bg-rose-100 text-rose-700'
                                        : 'bg-[#FEF3C7] text-[#92400E]'
                                    }`}
                                  >
                                    {req.status}
                                  </span>
                                </div>
                                <div className="text-[#141820]">
                                  Address → <strong>{req.newAddress}</strong> • Pin{' '}
                                  <span className="font-mono text-[#1D4ED8]">({req.newCoords})</span> •
                                  Phone {req.newPhone}
                                </div>
                                <div className="text-[#64748B]">Reason: {req.reason}</div>
                              </div>
                              {req.status === 'pending' && (
                                <div className="flex gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRequestDecision(req.id, 'approved');
                                    }}
                                    className="px-3.5 py-2 rounded-xl bg-[#047857] text-white font-bold"
                                  >
                                    Approve &amp; Apply
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRequestDecision(req.id, 'rejected');
                                    }}
                                    className="px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] text-[#475569] font-bold"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        }}
                      />
                    </div>
                  )}

                  {/* SUBTAB 4: BROADCAST ANNOUNCEMENT INBOX */}
                  {adminTab === 'broadcasts' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <form
                        onSubmit={handlePublishBroadcast}
                        className="lg:col-span-5 bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 space-y-3"
                      >
                        <div className="text-xs font-extrabold text-[#141820]">
                          Publish Targeted Announcement
                        </div>
                        <input
                          type="text"
                          value={annTitle}
                          onChange={(e) => setAnnTitle(e.target.value)}
                          placeholder="Title (e.g. Early Dispersal Friday)"
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs text-[#141820]"
                        />
                        <select
                          value={annTarget}
                          onChange={(e) => setAnnTarget(e.target.value)}
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs font-semibold text-[#141820]"
                        >
                          <option value="All Buses">All Buses</option>
                          <option value="BUS-01">BUS-01 only</option>
                          <option value="BUS-02">BUS-02 only</option>
                        </select>
                        <textarea
                          rows={2}
                          value={annBody}
                          onChange={(e) => setAnnBody(e.target.value)}
                          placeholder="Message delivered to Parents & Drivers..."
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs text-[#141820]"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Publish Broadcast
                        </button>
                      </form>
                      <div className="lg:col-span-7">
                        <AnimatedList
                          theme="light"
                          accentColor="#1d4ed8"
                          frame={false}
                          width="100%"
                          maxHeight={310}
                          gap={8}
                          animation="slide"
                          showGradients={false}
                          items={broadcastListItems}
                          itemClassName="!p-3.5 !rounded-xl"
                          renderItem={(_item, idx) => {
                            const ann = broadcasts[idx];
                            if (!ann) return null;
                            return (
                              <div className="w-full flex items-start justify-between gap-2 text-xs">
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-extrabold text-[#141820]">{ann.title}</span>
                                    <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-bold text-[10px]">
                                      {ann.target}
                                    </span>
                                    <span className="text-[#64748B]">{ann.time}</span>
                                  </div>
                                  <p className="text-[#475569] mt-1">{ann.message}</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setBroadcasts((prev) => prev.filter((b) => b.id !== ann.id));
                                  }}
                                  aria-label="Delete broadcast"
                                  className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* SUBTAB 5: IMMUTABLE AUDIT LOG VIEWER */}
                  {adminTab === 'audit' && (
                    <div className="space-y-2.5">
                      <div className="bg-[#EFF6FF] border border-[#1D4ED8]/25 rounded-xl px-3.5 py-2.5 text-xs text-[#1E3A8A] flex items-center justify-between gap-2">
                        <span>
                          <strong>Append-Only Audit Trail:</strong> Client writes are denied in{' '}
                          <code className="font-mono">firestore.rules</code> (
                          <code className="font-mono">allow write: if false</code>) — entries are
                          written exclusively by verified Admin API handlers.
                        </span>
                      </div>
                      <AnimatedList
                        theme="light"
                        accentColor="#1d4ed8"
                        frame={false}
                        width="100%"
                        maxHeight={300}
                        gap={8}
                        animation="slide"
                        showGradients={false}
                        items={auditListItems}
                        itemClassName="!px-3.5 !py-2.5 !rounded-xl"
                        renderItem={(_item, idx) => {
                          const log = auditLogs[idx];
                          if (!log) return null;
                          return (
                            <div className="w-full flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <StatusMark status="done" doneColor="#047857" size={14} />
                                  <span className="font-mono font-bold text-[#141820]">
                                    {log.action}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1D4ED8] text-[10px] font-bold">
                                    {log.actorRole}
                                  </span>
                                </div>
                                <div className="text-[#475569] mt-0.5">{log.detail}</div>
                              </div>
                              <span className="text-[#64748B] shrink-0">{log.time}</span>
                            </div>
                          );
                        }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================= */}
              {/* PORTAL D: SUPER ADMIN REGISTRY PREVIEW                    */}
              {/* ========================================================= */}
              {activePortal === 'super_admin' && (
                <div className="p-4 sm:p-6 space-y-5">
                  {/* Tenant Isolation Banner */}
                  <div className="bg-[#EFF6FF] border border-[#1D4ED8]/25 rounded-2xl px-4 py-3 text-xs text-[#1E3A8A] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <span>
                      <strong>Zero Child PII Visibility:</strong> Super Admin provisions{' '}
                      <span className="font-mono">/&lt;schoolslug&gt;</span> portals and resets
                      School Admin passwords. <span className="font-mono">firestore.rules</span>{' '}
                      explicitly denies Super Admin from reading{' '}
                      <span className="font-mono">tenants/{'{slug}'}/students</span>, drivers,
                      trips, or live bus maps.
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddSchool((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add School
                    </button>
                  </div>

                  {superNotice && (
                    <div className="bg-[#ECFDF5] border border-[#047857]/30 text-[#065F46] rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
                      <span>{superNotice}</span>
                      <button
                        type="button"
                        onClick={() => setSuperNotice(null)}
                        className="font-bold hover:underline shrink-0"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  {/* KPI Row with CountUp */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5">
                      <div className="text-xs text-[#64748B] font-semibold">Registered Schools</div>
                      <div className="text-2xl font-extrabold text-[#141820] mt-1">
                        <CountUp to={orgs.length} trigger="load" duration={0.6} />
                      </div>
                    </div>
                    <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5">
                      <div className="text-xs text-[#64748B] font-semibold">Active Portals</div>
                      <div className="text-2xl font-extrabold text-[#047857] mt-1">
                        <CountUp
                          to={orgs.filter((o) => o.status === 'active').length}
                          trigger="load"
                          duration={0.6}
                        />
                      </div>
                    </div>
                    <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-3.5">
                      <div className="text-xs text-[#64748B] font-semibold">Suspended</div>
                      <div className="text-2xl font-extrabold text-[#D97706] mt-1">
                        <CountUp
                          to={orgs.filter((o) => o.status === 'suspended').length}
                          trigger="load"
                          duration={0.6}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Inline Create School Form */}
                  {showAddSchool && (
                    <form
                      onSubmit={handleAddOrg}
                      className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                    >
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569] mb-1">
                          School Name
                        </label>
                        <input
                          type="text"
                          required
                          value={newSchoolName}
                          onChange={(e) => setNewSchoolName(e.target.value)}
                          placeholder="Heritage Xperiential"
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569] mb-1">
                          Portal Slug (/slug)
                        </label>
                        <input
                          type="text"
                          value={newSchoolSlug}
                          onChange={(e) => setNewSchoolSlug(e.target.value)}
                          placeholder="heritage-ggn"
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#475569] mb-1">
                          School Admin Email
                        </label>
                        <input
                          type="email"
                          value={newSchoolEmail}
                          onChange={(e) => setNewSchoolEmail(e.target.value)}
                          placeholder="admin@heritage.edu.in"
                          className="w-full bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="py-2 px-4 rounded-xl bg-[#047857] text-white text-xs font-extrabold"
                      >
                        Provision Tenant
                      </button>
                    </form>
                  )}

                  {/* Organization Registry Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {orgs.map((org) => {
                      const isActive = org.status === 'active';
                      return (
                        <div
                          key={org.slug}
                          className={`rounded-2xl p-4 border space-y-3 transition ${
                            isActive
                              ? 'bg-[#FFFFFF] border-[#E6E1D6]'
                              : 'bg-[#FEF3C7]/35 border-[#D97706]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="h-9 w-9 rounded-xl bg-[#EFF6FF] border border-[#1D4ED8]/20 text-[#1D4ED8] flex items-center justify-center shrink-0">
                                <Building2 className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold text-[#141820] truncate">
                                  {org.name}
                                </div>
                                <div className="text-xs font-mono text-[#1D4ED8]">/{org.slug}</div>
                              </div>
                            </div>
                            <span
                              className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                isActive
                                  ? 'bg-[#ECFDF5] text-[#047857]'
                                  : 'bg-[#FEF3C7] text-[#92400E]'
                              }`}
                            >
                              {org.status}
                            </span>
                          </div>

                          <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-2.5 text-[11px] space-y-1">
                            <div className="font-mono text-[#141820] truncate">
                              ID: {org.adminEmail}
                            </div>
                            <div className="text-[#64748B]">
                              Password hashed in Firebase Auth (zero plaintext)
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#475569] bg-[#F2EDE2]/70 px-2.5 py-1.5 rounded-lg">
                            <EyeOff className="h-3.5 w-3.5 text-[#141820] shrink-0" />
                            <span>Child PII &amp; Live Maps: Isolated</span>
                          </div>

                          {resetSlug === org.slug ? (
                            <div className="bg-[#EFF6FF] border border-[#1D4ED8]/25 rounded-xl p-2.5 text-[11px] space-y-2">
                              <div className="font-bold text-[#1D4ED8]">
                                Reset Admin Password (Revokes Active Sessions)
                              </div>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetSlug(null);
                                    setSuperNotice(
                                      `Password reset for ${org.adminEmail} (/${org.slug}). All existing ID tokens revoked.`
                                    );
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] text-white font-bold"
                                >
                                  Confirm Reset
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setResetSlug(null)}
                                  className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] font-semibold"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : deleteConfirmSlug === org.slug ? (
                            <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 text-[11px] flex items-center justify-between gap-2">
                              <span className="font-bold text-rose-900">Delete /{org.slug}?</span>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOrg(org.slug)}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteConfirmSlug(null)}
                                  className="px-2 py-1 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setResetSlug(org.slug)}
                                className="flex-1 py-1.5 px-2 rounded-xl bg-[#FAF8F3] hover:bg-[#EFF6FF] border border-[#E6E1D6] text-[11px] font-bold text-[#1D4ED8] inline-flex items-center justify-center gap-1"
                              >
                                <KeyRound className="h-3 w-3" />
                                Reset PW
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleOrgStatus(org.slug)}
                                className="py-1.5 px-2.5 rounded-xl bg-[#FAF8F3] hover:bg-[#FEF3C7] border border-[#E6E1D6] text-[11px] font-bold text-[#92400E] inline-flex items-center gap-1"
                              >
                                <Power className="h-3 w-3" />
                                {isActive ? 'Suspend' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteConfirmSlug(org.slug)}
                                aria-label={`Delete ${org.slug}`}
                                className="p-1.5 rounded-xl bg-[#FAF8F3] hover:bg-rose-50 border border-[#E6E1D6] text-[#64748B] hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </ClickSpark>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SECTION 2: COMPLETE REAL PLATFORM CAPABILITY MATRIX (id="capabilities") */}
      {/* ===================================================================== */}
      <section
        id="capabilities"
        className="py-16 sm:py-24 px-4 sm:px-6 bg-[#F2EDE2]/55 border-t border-[#E6E1D6]"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#ECFDF5] border border-[#047857]/25 text-[#047857] text-xs font-bold uppercase tracking-wider">
                <Database className="h-3.5 w-3.5" />
                Verified Engineering &amp; Safety Architecture
              </div>
              <BlurText
                text="Every real safeguard built into the platform"
                animateBy="words"
                delay={35}
                trigger="load"
                className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#141820] leading-tight"
              />
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Filter by domain, hover any security badge to scramble-inspect its spec, and expand
                cards to view the production rules and serverless controls.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${CAPABILITY_SPECS.length})` },
                  { id: 'safety', label: 'Safety & Routing' },
                  { id: 'privacy', label: 'Privacy & DPDP' },
                  { id: 'security', label: 'Security & Isolation' },
                  { id: 'ops', label: 'Offline & Ops' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setCapFilter(pill.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold border transition ${
                    capFilter === pill.id
                      ? 'bg-[#141820] text-white border-[#141820]'
                      : 'bg-[#FFFFFF] text-[#475569] border-[#E6E1D6] hover:bg-[#FAF8F3]'
                  }`}
                >
                  {pill.id === 'all' && <SlidersHorizontal className="h-3.5 w-3.5" />}
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Expandable GlareHover + Spotlight Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCapabilities.map((spec) => {
              const Icon = spec.icon;
              const isExpanded = Boolean(expandedCapIds[spec.id]);
              const glareHex =
                spec.accent === 'amber'
                  ? '#d97706'
                  : spec.accent === 'emerald'
                  ? '#047857'
                  : '#1d4ed8';
              const spotlight =
                spec.accent === 'amber'
                  ? 'rgba(217, 119, 6, 0.14)'
                  : spec.accent === 'emerald'
                  ? 'rgba(4, 120, 87, 0.14)'
                  : 'rgba(29, 78, 216, 0.14)';
              const iconBg =
                spec.accent === 'amber'
                  ? 'bg-[#FEF3C7] text-[#B45309] border-[#D97706]/30'
                  : spec.accent === 'emerald'
                  ? 'bg-[#ECFDF5] text-[#047857] border-[#047857]/30'
                  : 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]/25';

              return (
                <GlareHover
                  key={spec.id}
                  width="100%"
                  height="100%"
                  borderRadius="1rem"
                  background="transparent"
                  borderColor="transparent"
                  glareColor={glareHex}
                  glareOpacity={0.14}
                  blendMode="normal"
                  mode="hover"
                  className="w-full h-full"
                >
                  <SpotlightCard
                    theme="light"
                    spotlightColor={spotlight}
                    borderGlow={0.35}
                    className="w-full h-full !rounded-2xl !p-5 border border-[#E6E1D6] !bg-[#FFFFFF]"
                  >
                    <div className="space-y-3 h-full flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div
                              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                                  {spec.categoryLabel}
                                </span>
                                <DecryptedText
                                  text={spec.metric}
                                  animateOn="hover"
                                  speed={38}
                                  maxIterations={8}
                                  scrambleColor={glareHex}
                                  className="text-[10px] font-mono font-bold text-[#141820]"
                                  parentClassName="px-2 py-0.5 rounded-full bg-[#FAF8F3] border border-[#E6E1D6]"
                                />
                              </div>
                              <h3 className="text-sm sm:text-base font-extrabold text-[#141820] mt-0.5">
                                {spec.title}
                              </h3>
                            </div>
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                          {spec.summary}
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <div className="pt-2 border-t border-[#E6E1D6]/80 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-[#64748B] truncate">
                            {spec.sourceRef}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleCapability(spec.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4ED8] hover:underline shrink-0"
                          >
                            {isExpanded ? 'Hide Spec' : 'Inspect Spec'}
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="bg-[#FAF8F3] border border-[#E6E1D6] rounded-xl p-3 text-xs text-[#141820] leading-relaxed">
                            {spec.detail}
                          </div>
                        )}
                      </div>
                    </div>
                  </SpotlightCard>
                </GlareHover>
              );
            })}
          </div>

          {/* Interactive CTA Banner */}
          <SpotlightCard
            theme="light"
            spotlightColor="rgba(217, 119, 6, 0.16)"
            borderGlow={0.4}
            className="!rounded-3xl !p-6 sm:!p-8 border border-[#E6E1D6] !bg-[#FFFFFF]"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  <Check className="h-3.5 w-3.5 text-[#047857]" />
                  Ready for Production Multi-School Rollout
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-[#141820]">
                  Launch your school&apos;s isolated transport portal in minutes
                </h3>
                <p className="text-xs sm:text-sm text-[#475569]">
                  Sign in as Super Admin to provision a new <span className="font-mono">/schoolslug</span>{' '}
                  portal, or open your existing school credentials for Admin, Driver, or Parent
                  access.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <ClickSpark sparkColor="#d97706" sparkCount={8} className="!w-auto !h-auto">
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#D97706] hover:bg-[#B45309] text-white text-sm font-extrabold shadow-sm transition"
                  >
                    Sign In to SafeRide Portal
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </ClickSpark>
              </div>
            </div>
          </SpotlightCard>
        </div>
      </section>
    </div>
  );
};
