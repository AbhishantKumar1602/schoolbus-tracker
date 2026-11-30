import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Cpu,
  Database,
  FileText,
  Globe,
  HardDriveDownload,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  Route,
  Scale,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TimerReset,
  UserCheck,
  X,
} from 'lucide-react';
import BlurText from '../reactbits/BlurText';
import DecryptedText from '../reactbits/DecryptedText';
import ElectricBorder from '../reactbits/ElectricBorder';
import GlareHover from '../reactbits/GlareHover';
import LogoLoop, { type LogoItem } from '../reactbits/LogoLoop';
import SpotlightCard from '../reactbits/SpotlightCard';
import StarBorder from '../reactbits/StarBorder';
import StatusMark from '../reactbits/StatusMark';

export interface LegalComplianceSectionProps {
  onOpenLogin: () => void;
}

type DocPillarId = 'overview' | 'privacy' | 'terms' | 'grievance';

interface DocClause {
  id: string;
  title: string;
  tag: string;
  tone: 'amber' | 'cobalt' | 'emerald' | 'rose';
  summary: string;
  bullets?: { label: string; detail: string }[];
  table?: {
    headers: string[];
    rows: string[][];
  };
  callout?: {
    tone: 'amber' | 'cobalt' | 'emerald' | 'rose';
    title: string;
    body: string;
  };
}

interface DocPillar {
  id: DocPillarId;
  shortLabel: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  clauses: DocClause[];
}

const GRIEVANCE_NAME =
  import.meta.env.VITE_GRIEVANCE_OFFICER_NAME || 'SliceCode';
const GRIEVANCE_EMAIL =
  import.meta.env.VITE_GRIEVANCE_OFFICER_EMAIL || 'connect.slicecode@gmail.com';
const GRIEVANCE_PHONE =
  import.meta.env.VITE_GRIEVANCE_OFFICER_PHONE || '9929321602';

interface ArchitectureSpec {
  prefix: string;
  token?: string;
  suffix?: string;
}

interface ArchitectureLayer {
  step: string;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'cobalt' | 'amber' | 'emerald' | 'slate';
  spotlight: string;
  badge: string;
  specs: ArchitectureSpec[];
  codeRef: string;
}

const VERIFIED_STACK_ITEMS: LogoItem[] = [
  {
    title: 'React 18 + PWA',
    ariaLabel: 'React 18 + PWA Offline-first client',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#1D4ED8]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <Globe className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
        <span>React 18 + PWA</span>
        <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#FAF8F3] px-1.5 py-0.5 rounded border border-[#E6E1D6]">
          Offline Cache
        </span>
      </span>
    ),
  },
  {
    title: 'Cloud Firestore asia-south1',
    ariaLabel: 'Cloud Firestore Mumbai asia-south1',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#047857]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <Database className="h-3.5 w-3.5 text-[#047857] shrink-0" />
        <span>Cloud Firestore asia-south1</span>
        <span className="text-[10px] font-mono font-semibold text-[#047857] bg-[#ECFDF5] px-1.5 py-0.5 rounded border border-[#A7F3D0]">
          Mumbai
        </span>
      </span>
    ),
  },
  {
    title: 'OSRM Road Engine',
    ariaLabel: 'OSRM Road Engine routing and corridor fallback',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#D97706]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <Route className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
        <span>OSRM Road Engine</span>
        <span className="text-[10px] font-mono font-semibold text-[#B45309] bg-[#FFFBEB] px-1.5 py-0.5 rounded border border-[#FDE68A]">
          Trip ETA
        </span>
      </span>
    ),
  },
  {
    title: 'Leaflet Maps',
    ariaLabel: 'Leaflet Maps interactive fleet view',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#1D4ED8]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <MapPin className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
        <span>Leaflet Maps</span>
        <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#FAF8F3] px-1.5 py-0.5 rounded border border-[#E6E1D6]">
          Live Pins
        </span>
      </span>
    ),
  },
  {
    title: 'Firebase Admin Claims',
    ariaLabel: 'Firebase Admin server-minted Custom Claims',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#D97706]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <KeyRound className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
        <span>Firebase Admin Claims</span>
        <span className="text-[10px] font-mono font-semibold text-[#B45309] bg-[#FFFBEB] px-1.5 py-0.5 rounded border border-[#FDE68A]">
          Zero-Trust JWT
        </span>
      </span>
    ),
  },
  {
    title: 'Vercel bom1 Serverless',
    ariaLabel: 'Vercel Mumbai bom1 Serverless API and Cron',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#141820]/40 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <Server className="h-3.5 w-3.5 text-[#141820] shrink-0" />
        <span>Vercel bom1 Serverless</span>
        <span className="text-[10px] font-mono font-semibold text-[#475569] bg-[#F2EDE2] px-1.5 py-0.5 rounded border border-[#D6D0C4]">
          Node API
        </span>
      </span>
    ),
  },
  {
    title: 'India DPDP Act 2023/2025',
    ariaLabel: 'India DPDP Act 2023 and 2025 compliance',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#047857]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <ShieldCheck className="h-3.5 w-3.5 text-[#047857] shrink-0" />
        <span>India DPDP Act 2023/2025</span>
        <span className="text-[10px] font-mono font-semibold text-[#047857] bg-[#ECFDF5] px-1.5 py-0.5 rounded border border-[#A7F3D0]">
          DPDP-2025-v1
        </span>
      </span>
    ),
  },
  {
    title: 'RFC 4180 CSV Shield',
    ariaLabel: 'RFC 4180 CSV formula injection defense',
    node: (
      <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#D97706]/50 shadow-xs text-xs font-extrabold text-[#141820] transition-colors">
        <Lock className="h-3.5 w-3.5 text-[#D97706] shrink-0" />
        <span>RFC 4180 CSV Shield</span>
        <span className="text-[10px] font-mono font-semibold text-[#64748B] bg-[#FAF8F3] px-1.5 py-0.5 rounded border border-[#E6E1D6]">
          Formula Safe
        </span>
      </span>
    ),
  },
];

const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    step: '01',
    title: 'Frontend Client',
    subtitle: 'React · Leaflet · OSRM',
    icon: Globe,
    tone: 'cobalt',
    spotlight: 'rgba(29, 78, 216, 0.12)',
    badge: 'PWA + Offline Cache',
    specs: [
      {
        prefix:
          'React 18 + Tailwind PWA with Leaflet interactive maps and OSRM road-polyline & trip optimization',
      },
      {
        prefix: 'Firestore ',
        token: 'persistentLocalCache',
        suffix: ' + multi-tab sync and offline localStorage attendance queueing',
      },
      {
        prefix:
          'Adaptive GPS throttle (>=10s moving or <1km from stop; >=30s idle) & 10 km/h Driving Mode lock',
      },
      {
        prefix: 'Strict CSP, HSTS, X-Frame-Options: DENY, & ',
        token: 'geolocation=(self)',
        suffix: ' permissions policy',
      },
    ],
    codeRef: 'src/services/firebase.ts · src/utils/routing.ts',
  },
  {
    step: '02',
    title: 'Vercel /api/admin',
    subtitle: 'Custom Claims & Audit',
    icon: Server,
    tone: 'amber',
    spotlight: 'rgba(217, 119, 6, 0.14)',
    badge: 'Node Serverless (bom1)',
    specs: [
      {
        prefix: 'Verifies Firebase ID tokens with revocation check via ',
        token: 'verifyIdToken(token, true)',
        suffix: ' & timingSafeEqual',
      },
      {
        prefix:
          'Mints server-only Custom Claims (role, orgSlug, driverId, busId/busIds, studentId/studentIds)',
      },
      {
        prefix:
          'Sliding-window rate limits (120/min IP, 60/min UID, 15/min AIS-140 bus) & 128 KB payload cap',
      },
      {
        prefix: 'Appends immutable auditLogs, revokes tokens on suspension, & signs SOS webhooks with ',
        token: 'HMAC-SHA256',
      },
    ],
    codeRef: 'api/admin.ts · vercel.json',
  },
  {
    step: '03',
    title: 'Cloud Firestore',
    subtitle: '/tenants/{slug} Rules & 4s Guard',
    icon: Database,
    tone: 'emerald',
    spotlight: 'rgba(4, 120, 87, 0.12)',
    badge: 'asia-south1 · Default Deny',
    specs: [
      {
        prefix:
          'Strict tenant path isolation under /tenants/{slug}/...; super_admin explicitly blocked from school PII',
      },
      {
        prefix: 'Rule guard ',
        token: 'isOrgActive(slug)',
        suffix: ' blocks suspended schools; driverCanStartDuty checks active & valid license',
      },
      {
        prefix:
          '4s monotonic GPS guard (updatedAt >= prev + 4000), valid lat/lng bounds, & 0–130 km/h speed clamp',
      },
      {
        prefix: 'Parents read assigned bus coordinates ONLY while ',
        token: 'status == "running"',
        suffix: ' & only own studentIds',
      },
    ],
    codeRef: 'firestore.rules',
  },
  {
    step: '04',
    title: 'Daily /api/cron',
    subtitle: '30-Day TTL & Watchdog',
    icon: TimerReset,
    tone: 'slate',
    spotlight: 'rgba(20, 24, 32, 0.10)',
    badge: '0 18 * * * UTC Cron',
    specs: [
      {
        prefix: 'Fail-closed Bearer ',
        token: 'CRON_SECRET',
        suffix: ' verification using constant-time timingSafeEqual',
      },
      {
        prefix:
          'Scans active organizations and auto-ends any running trip exceeding 4 hours (safetyConfirmed: false)',
      },
      {
        prefix:
          'Flips bus status to "ended" with gpsActive: false, syncs tripAttendance, & raises auto-close alerts',
      },
      {
        prefix: 'Stamps ',
        token: 'ttlExpiresAt',
        suffix: ' (+30 days) on trips, tripAttendance, and alerts alongside holiday calendars',
      },
    ],
    codeRef: 'api/cron.ts · vercel.json',
  },
];

const DOC_PILLARS: DocPillar[] = [
  {
    id: 'overview',
    shortLabel: 'Overview & Scope',
    title: 'Application Overview & Operational Scope',
    subtitle:
      'Multi-tenant /<schoolslug> architecture, four isolated role capabilities, offline resilience, and zero-bloat Free Tier engineering.',
    badge: 'Architecture & Roles',
    icon: Cpu,
    accentClass: 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]',
    clauses: [
      {
        id: 'ov-multitenant',
        title: 'Multi-Tenant /<schoolname> Isolation Model',
        tag: 'Tenant Architecture',
        tone: 'cobalt',
        summary:
          'Every onboarded school operates under its own dedicated portal route (/<schoolslug>, e.g., /dps-gurugram). All operational records live strictly beneath /tenants/{slug}/... in Cloud Firestore.',
        bullets: [
          {
            label: 'Minimal Public Lookup (orgPublic/{slug})',
            detail:
              'Stores only { id, slug, name, status } so the login screen can brand the portal prior to sign-in. Collection listing is disabled (allow list: if false) to prevent school enumeration.',
          },
          {
            label: 'Tenant Subcollections',
            detail:
              'Isolated per-school collections: school, transportLevels, routes, buses, drivers, driverPublic, students, trips, tripAttendance, pickupRequests, alerts, auditLogs, and announcements.',
          },
          {
            label: 'Instant Suspension & Full Deletion',
            detail:
              'Suspending a school disables all Admin, Driver, and Parent Firebase Auth accounts, revokes refresh tokens, and enforces isOrgActive(slug) in Firestore Rules immediately.',
          },
        ],
      },
      {
        id: 'ov-roles',
        title: 'Role Capabilities & Least-Privilege Matrix',
        tag: '4 Isolated Roles',
        tone: 'amber',
        summary:
          'Authorization relies exclusively on server-minted Firebase Custom Claims set by /api/admin—client requests can never self-assign or escalate roles.',
        table: {
          headers: ['Role Claim', 'Primary Scope', 'Key Capabilities', 'Explicit Restrictions'],
          rows: [
            [
              'super_admin',
              'organizations/{slug}',
              'Register/suspend/activate/delete schools; reset School Admin passwords.',
              'Explicitly blocked by Firestore Rules from all /tenants/{slug}/* PII, students, drivers, and live maps.',
            ],
            [
              'admin',
              'tenants/{slug}/*',
              'Pin campus & routes, manage buses/expiries, import/export students, approve Update Req, view auditLogs & broadcasts.',
              'Locked to single orgSlug; cannot read or mutate other schools or platform bootstrap config.',
            ],
            [
              'driver',
              'Assigned busId & roster',
              'Pre-trip 4-item checklist, Driving Mode, board/drop students, group boarding, 2s Hold SOS, empty-bus walk-through.',
              'Cannot start duty if license/bus docs expired; GPS writes guarded at >=4s intervals.',
            ],
            [
              'student (Parent)',
              'Own studentIds (max 10)',
              'DPDP consent gate, live bus map while running, Near-Me alert (500m/1km/2km), absence toggle, Update Req.',
              'Zero cross-family IDOR; live bus & driverPublic hidden immediately when trip status != running.',
            ],
          ],
        },
      },
      {
        id: 'ov-offline',
        title: 'Offline Resilience, Attendance Sync Conflict Policy & Road-Routing Fallback',
        tag: 'Field Reliability',
        tone: 'emerald',
        summary:
          'Designed for suburban corridors and basement pickup bays where mobile data fluctuates between 4G and zero signal, with deterministic attendance reconciliation.',
        bullets: [
          {
            label: 'Firestore Persistent Local Cache',
            detail:
              'Initialized with persistentLocalCache({ tabManager: persistentMultipleTabManager() }) so schedules, rosters, and pending writes survive brief connectivity drops.',
          },
          {
            label: 'Offline Attendance Queueing & Sync Conflict Policy',
            detail:
              'Driver boarding/drop actions queue locally in offline storage and flush chronologically upon reconnect. If a parent toggled "Absent" before reconnect while the driver physically marked "Boarded", physical driver custody ("boarded" / "dropped") takes operational precedence for child-safety accounting, while both timestamps and any School Admin reconciliation override are logged in auditLogs.',
          },
          {
            label: 'OSRM + Haversine Corridor Fallback',
            detail:
              'Uses OSRM /route/v1/driving and /trip/v1/driving when reachable, and seamlessly degrades to orderStudentsForTrip() Haversine corridor ordering offline.',
          },
          {
            label: 'Breakdown & Relief-Bus Handover Traceability',
            detail:
              'When a vehicle transfers students mid-route due to breakdown, the School Admin reassigns the relief vehicle and closes/opens the running shift so offline-cached parent views reconcile cleanly without orphan "on-board" states.',
          },
        ],
      },
      {
        id: 'ov-freetier',
        title: 'Free Tier (Firebase Spark + Vercel Free) Engineering Posture',
        tag: 'Cost-Free Scale',
        tone: 'amber',
        summary:
          'Engineered from day one to run cleanly within Firebase Spark and Vercel Hobby quotas without sacrificing security or real-time responsiveness.',
        bullets: [
          {
            label: 'Adaptive GPS Throttling',
            detail:
              'Driver telemetry throttles to >=10s while moving (>5 km/h or within 1km of next stop) and >=30s when stationary—cutting Firestore write volume dramatically.',
          },
          {
            label: 'Projection Docs Over Cloud Functions',
            detail:
              'Sanitized driverPublic and per-student tripAttendance projections eliminate paid Cloud Functions triggers while enforcing zero cross-family leaks in Firestore Rules.',
          },
          {
            label: 'Single Daily Hobby Cron + 30-Day TTL',
            detail:
              'One daily /api/cron sweep (0 18 * * *) closes stale >4h trips and tags ttlExpiresAt (+30 days) so storage remains compact within free limits.',
          },
        ],
      },
    ],
  },
  {
    id: 'privacy',
    shortLabel: 'DPDP Privacy Policy',
    title: 'Privacy Policy & India DPDP Act 2023/2025 Compliance',
    subtitle:
      'Data minimization, verifiable per-child parental consent (DPDP-2025-v1), live-shift-only GPS disclosure, and statutory Data Principal rights.',
    badge: 'Notice DPDP-2025-v1',
    icon: ShieldCheck,
    accentClass: 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]',
    clauses: [
      {
        id: 'priv-roles',
        title: '1. Data Fiduciary & Data Processor Roles (DPDP Act, 2023)',
        tag: 'Statutory Roles',
        tone: 'emerald',
        summary:
          'For every onboarded institution, the School is the Data Fiduciary determining purpose and lawful basis, while SafeRide Control operates strictly as a Data Processor on the School’s documented instructions.',
        bullets: [
          {
            label: 'India-Region Hosting',
            detail:
              'Configured for Google Cloud / Firebase (asia-south1, Mumbai) and Vercel Serverless (bom1, Mumbai) for low-latency regional processing.',
          },
          {
            label: 'Zero Cross-Tenant Access',
            detail:
              'Platform operators using super_admin credentials cannot inspect child rosters, parent phone numbers, driver licenses, or live bus maps.',
          },
        ],
      },
      {
        id: 'priv-data-collected',
        title: '2. Exact Data Collected Per Role & Strict Purpose Limitation',
        tag: 'Zero Ads / Tracking',
        tone: 'cobalt',
        summary:
          'Only data strictly necessary for child commute safety, attendance verification, and statutory fleet compliance is processed. No third-party advertising, social, or behavioural analytics SDKs are bundled.',
        table: {
          headers: ['User Role', 'Exact Fields Collected', 'Purpose Limitation', 'Visibility Boundary'],
          rows: [
            [
              'Students & Parents',
              'Name, admission no., class/section, pickup stop & lat/lng, boarding/drop timestamps, parent/emergency phone, login email, parentalConsent record.',
              'Child commute safety, approach alerts, boarding/drop logs, and parent-admin Update Req.',
              'School Admin, assigned Driver (active route roster), and verified Parent (own child/siblings only).',
            ],
            [
              'Drivers',
              'Name, phone, license number & expiry, address (drivers/); live lat/lng, speedKmh, accuracyMeters during active trips.',
              'Driver verification, live shift routing, ETA calculation, and safety watchdogs.',
              'Full profile: Admin & self only. Parents see sanitized driverPublic (name, phone, busId) ONLY while bus is running.',
            ],
            [
              'School & Super Admins',
              'Display name, institutional email, Firebase Auth UID, and server-recorded auditLogs actions.',
              'Tenant administration, accountability, and security incident forensics.',
              'auditLogs readable only by that school’s Admin; Super Admin sees organization status only.',
            ],
          ],
        },
      },
      {
        id: 'priv-consent',
        title: '3. Per-Child Verifiable Parental Consent (DPDP-2025-v1)',
        tag: 'Hard Consent Gate',
        tone: 'emerald',
        summary:
          'Before any live bus map or tracking screen unlocks for a student, ParentalConsentGate requires an explicit, timestamped declaration per child.',
        bullets: [
          {
            label: 'Verifiable Adult Guardian Declaration',
            detail:
              'Parents confirm age 18+, lawful guardianship against the child’s name and admission number, registered guardian phone, and commute-safety purpose (noticeVersion: DPDP-2025-v1).',
          },
          {
            label: 'Bilingual Notice & Audit Trail',
            detail:
              'Available in English and Hindi (हिंदी). Granting or withdrawing consent writes an immutable event (grantParentalConsent / withdrawParentalConsent) to auditLogs via /api/admin.',
          },
        ],
      },
      {
        id: 'priv-cutoff',
        title: '4. Live-Shift-Only GPS Disclosure & Off-Duty Cutoff',
        tag: 'Off-Duty Privacy',
        tone: 'amber',
        summary:
          'Location visibility is strictly bound to active school trips. Drivers are never tracked off-duty, and parents never receive coordinates outside an active shift.',
        bullets: [
          {
            label: 'Firestore Rule Enforcement',
            detail:
              'Parent reads on tenants/{slug}/buses/{busId} require resource.data.status == "running". The moment a driver completes the empty-bus check or /api/cron closes the shift, GPS reads stop.',
          },
          {
            label: 'Driver Tracking Notice',
            detail:
              'Drivers confirm on-duty GPS disclosure before starting a shift, and gpsActive flips to false immediately upon duty completion.',
          },
        ],
      },
      {
        id: 'priv-rights',
        title: '5. Data Principal Rights: Access, Correction, Withdrawal & 30-Day TTL',
        tag: 'DPDP Rights & TTL',
        tone: 'cobalt',
        summary:
          'Parents and drivers can exercise statutory DPDP rights directly inside the portal or via the School Transport Desk.',
        bullets: [
          {
            label: 'Right of Access (Per-Student Portable JSON Export)',
            detail:
              'School Admins can generate a single-student JSON export (exportStudentDataJson) containing only that child’s profile, pickupRequests, and tripAttendance—never sibling or peer data.',
          },
          {
            label: 'Right to Correction (Admin-Gated Update Req)',
            detail:
              'Parents submit stop coordinate or profile correction requests via Update Req (pickupRequests with status: "pending"); School Admins review and approve before records mutate.',
          },
          {
            label: 'Consent Withdrawal',
            detail:
              'Parents can withdraw consent anytime inside Bus & Log (parentalConsent.status = "withdrawn"), immediately pausing live tracking for that child.',
          },
          {
            label: '30-Day Automatic TTL Purge (ttlExpiresAt)',
            detail:
              'Completed trips, tripAttendance projections, and alerts are stamped with ttlExpiresAt = now + 30 days (client completion, /api/admin overspeed alerts, and daily /api/cron sweep) for automatic Firestore TTL deletion.',
          },
        ],
      },
    ],
  },
  {
    id: 'terms',
    shortLabel: 'Terms & Safety',
    title: 'Terms of Use & Institutional Safety Disclaimers',
    subtitle:
      'School compliance duties, AIS-140 regulatory notice, driver stationary-interaction rules, and emergency SOS limitations.',
    badge: 'Safety & Liability',
    icon: Scale,
    accentClass: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
    clauses: [
      {
        id: 'term-school-accountability',
        title: '1. Institutional Accountability & Fleet Document Verification',
        tag: 'School Obligations',
        tone: 'amber',
        summary:
          'Each onboarded School Data Fiduciary assumes full operational and statutory responsibility for its vehicles, staff, and student onboarding.',
        bullets: [
          {
            label: 'Driver Licensing & Police Clearance (PCC)',
            detail:
              'Schools must verify valid commercial driving licenses, badge credentials, and Police Clearance Certificates (PCC) prior to assigning drivers. Expired driver licenses are blocked server-side by driverCanStartDuty(slug).',
          },
          {
            label: 'Vehicle Fitness, Insurance, PUC & Permit Gates',
            detail:
              'Admins maintain fitnessExpiry, insuranceExpiry, pucExpiry, and permitExpiry per bus. If any compliance document is expired, DriverDutyPage blocks START DUTY with an explicit compliance banner.',
          },
          {
            label: 'Attendant & DPA Execution',
            detail:
              'Schools remain responsible for deploying trained/female bus attendants per state/CBSE norms and executing a Data Processing Agreement before onboarding minors.',
          },
        ],
        callout: {
          tone: 'amber',
          title: 'AIS-140 & Statutory Hardware Notice',
          body: 'This software supplements and does NOT replace legally mandated MoRTH AIS-140 ARAI-certified GPS trackers, physical SOS panic buttons, speed governors, CCTV cameras, or bus attendants. Schools may optionally connect AIS-140 hardware feeds via the authenticated /api/admin x-telemetry-key webhook.',
        },
      },
      {
        id: 'term-driver-safety',
        title: '2. Driver Distraction-Free Duty Protocol & Driving Mode Lock',
        tag: 'Zero Distraction',
        tone: 'rose',
        summary:
          'Road safety takes absolute precedence over software interaction. Drivers must follow a strict distraction-free, stationary-only duty protocol whenever operating a school vehicle.',
        bullets: [
          {
            label: 'Stationary-Only Interaction & Driving Mode (>10 km/h)',
            detail:
              'When vehicle speed exceeds 10 km/h, Driving Mode automatically locks student boarding/drop taps and presents only high-contrast Next Stop, ETA, and 2-second Hold SOS. Drivers must keep the device secured in a fixed dashboard cradle and never handle, text, or call while driving.',
          },
          {
            label: 'Attendant Delegation & "I am Stopped" Override',
            detail:
              'During pickup/drop stops, the bus attendant manages physical child escort while the driver taps "I am Stopped" ONLY after bringing the bus to a complete, safe halt with parking brake and hazard lights engaged—never while rolling in traffic.',
          },
          {
            label: 'Mandatory Pre-Trip & Empty-Bus Walk-Through Checks',
            detail:
              'Drivers must physically inspect Tyres & Brakes, First-Aid Kit, Fire Extinguisher, and Attendant Presence before starting, and perform a physical cabin walk-through to the last seat row to confirm zero sleeping or left-behind children before ending duty.',
          },
        ],
      },
      {
        id: 'term-sos-disclaimer',
        title: '3. Student Emergency 112 / 100 Non-Replacement Clause & SOS Limits',
        tag: 'Emergency Notice',
        tone: 'rose',
        summary:
          'Digital SOS escalations are assistive school-desk notifications subject to cellular, GPS, and battery conditions—never a substitute for statutory emergency services.',
        bullets: [
          {
            label: 'Explicit 112 / 100 / 108 / 1098 Non-Replacement Clause',
            detail:
              'Holding SOS opens the incident form. Once submitted and recorded, the alert appears on the school dashboard. The app can also attempt delivery to a configured webhook, but delivery does not mean a dispatcher has acknowledged it. The app does not dial emergency services.',
          },
          {
            label: 'Connectivity & Battery Dependencies',
            detail:
              'Live GPS, map tiles, and push/webhook escalations require active cellular data, device location permission, and sufficient battery (warned below 20% when unplugged; carry a vehicle USB charger).',
          },
        ],
        callout: {
          tone: 'rose',
          title: 'Mandatory First-Responder Rule (112 / 100)',
          body: 'Do not wait for app confirmation. Contact emergency services when safe and follow your school’s emergency procedure.',
        },
      },
      {
        id: 'term-breakdown-handover',
        title: '4. Vehicle Breakdown & Spare-Bus Handover Accountability',
        tag: 'Handover Protocol',
        tone: 'amber',
        summary:
          'Mechanical failures or route interruptions follow a strict zero-orphan-student handover protocol between the primary crew, relief crew, and School Admin.',
        bullets: [
          {
            label: 'Safe Containment Before Transfer',
            detail:
              'On breakdown, the driver engages hazard lights, deploys warning triangles, and logs a Breakdown/SOS alert. Unless there is fire, smoke, or traffic-lane danger, the attendant keeps all children seated inside until the relief vehicle arrives alongside a safe curb.',
          },
          {
            label: 'Physical & Digital Custody Handover',
            detail:
              'The School Admin assigns the relief busId in the portal; the primary driver and relief driver jointly reconcile the active onboard student headcount against the live boarding roster before closing the disabled shift and starting the relief shift.',
          },
          {
            label: 'Audit Trail & Parent Visibility',
            detail:
              'All vehicle reassignments and shift closures write immutable entries to auditLogs, ensuring parents receive accurate live coordinates of the relief vehicle once it enters running status.',
          },
        ],
      },
      {
        id: 'term-acceptable-use',
        title: '5. Acceptable Use, Credential Integrity & 4h Watchdog',
        tag: 'Authorized Access',
        tone: 'cobalt',
        summary:
          'Access to /<schoolslug> portals is restricted strictly to authorized School Admins, assigned Drivers, and verified Parents/Guardians.',
        bullets: [
          {
            label: 'No Account Sharing or Cross-Family Scraping',
            detail:
              'Sharing parent credentials across households, probing other tenant slugs, replaying telemetry timestamps, or attempting to bypass Driving Mode/compliance blocks is prohibited and subject to immediate account revocation.',
          },
          {
            label: 'Holiday & Auto-Close Enforcement',
            detail:
              'The scheduled job checks for trips open longer than four hours when it runs. It is not a four-hour closure guarantee and does not replace closing duty or completing the physical safety check.',
          },
        ],
      },
    ],
  },
  {
    id: 'grievance',
    shortLabel: 'Grievance & Trust',
    title: 'Grievance Redressal, SLA & Security Controls',
    subtitle:
      'Platform Grievance Officer contact, 24h/72h breach notification SLA, Firestore Security Rules summary, and XSS/CSV injection defenses.',
    badge: 'Trust & Redressal',
    icon: ShieldAlert,
    accentClass: 'text-[#141820] bg-[#F2EDE2] border-[#D6D0C4]',
    clauses: [
      {
        id: 'grv-sla',
        title: '1. Data Breach Notification & Grievance SLA',
        tag: '24h / 72h SLA',
        tone: 'emerald',
        summary:
          'Clear escalation timelines support both statutory DPDP reporting obligations and day-to-day parent or driver concerns.',
        bullets: [
          {
            label: '24-Hour Platform-to-School Breach Notice',
            detail:
              'Upon confirming any personal data breach affecting a tenant, the Platform notifies the School’s designated Data Fiduciary contact within 24 hours with scope, affected categories, and containment steps.',
          },
          {
            label: '72-Hour Regulatory Readiness',
            detail:
              'Early 24-hour processor escalation enables the School Data Fiduciary to meet its 72-hour notification duties to the Data Protection Board of India and affected parents.',
          },
          {
            label: 'Grievance Resolution Workflow',
            detail:
              'Contact your School Transport Desk first for student/route changes, or escalate privacy/security grievances directly to the Platform Grievance Officer listed below for statutory-timeline handling.',
          },
        ],
      },
      {
        id: 'grv-rules',
        title: '2. Firestore Security Rules Summary (Zero-Trust Tenant Enforcement)',
        tag: 'firestore.rules',
        tone: 'cobalt',
        summary:
          'Database access is enforced server-side in Cloud Firestore Security Rules regardless of client UI state.',
        bullets: [
          {
            label: 'Strict Default-Deny & Super-Admin Boundary',
            detail:
              'Catch-all match /{document=**} denies all reads and writes. super_admin has read access to organizations/{slug} only and zero access to /tenants/{slug}/... collections.',
          },
          {
            label: 'Active-Org & License Guards',
            detail:
              'Every tenant rule checks isOrgActive(slug). Starting a trip requires driverCanStartDuty(slug) verifying the driver is active and licenseExpiryTs > request.time.',
          },
          {
            label: 'Monotonic 4-Second GPS & Limited Parent Mutations',
            detail:
              'Drivers may only mutate liveLocation and status on their assigned busId at >=4000ms intervals. Parents can update only parentalConsent on their own studentIds or waiting/absent on running tripAttendance.',
          },
          {
            label: 'Immutable Admin Audit Trail',
            detail:
              'tenants/{slug}/auditLogs allows read only by the school’s admin and denies all client writes (allow write: if false)—entries are written solely by Firebase Admin SDK in /api/admin.',
          },
        ],
      },
      {
        id: 'grv-xss-csv',
        title: '3. XSS, CSV Formula-Injection & API Transport Protections',
        tag: 'SEC-01 – SEC-09',
        tone: 'amber',
        summary:
          'Defense-in-depth protections guard spreadsheets, browsers, webhooks, and administrative endpoints against tampering.',
        bullets: [
          {
            label: 'CSV Formula-Injection Neutralization (neutralizeCsvCell)',
            detail:
              'All exported CSV cells matching leading =, +, -, @, tab, or CR triggers are prefixed with a single quote (\') and RFC 4180 quote-escaped; CSV uploads are capped at 1 MB.',
          },
          {
            label: 'Browser CSP, Frame-Busting & React Auto-Escaping',
            detail:
              'vercel.json enforces Strict-Transport-Security (2 years + preload), X-Frame-Options: DENY, X-Content-Type-Options: nosniff, and strict Content-Security-Policy (frame-ancestors "none", object-src "none").',
          },
          {
            label: 'Constant-Time Secrets, Rate Limits & HTTPS Webhooks',
            detail:
              'Both /api/admin and /api/cron use crypto.timingSafeEqual, no-store cache headers, sliding-window rate limits, and HTTPS-only SOS webhooks signed with X-SOS-Signature (HMAC-SHA256).',
          },
        ],
      },
    ],
  },
];

const LAYER_TONE_STYLES: Record<
  ArchitectureLayer['tone'],
  { badge: string; iconBox: string; step: string; glareColor: string }
> = {
  cobalt: {
    badge: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    iconBox: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
    step: 'text-[#1D4ED8]',
    glareColor: '#1D4ED8',
  },
  amber: {
    badge: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    iconBox: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
    step: 'text-[#D97706]',
    glareColor: '#D97706',
  },
  emerald: {
    badge: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    iconBox: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    step: 'text-[#047857]',
    glareColor: '#047857',
  },
  slate: {
    badge: 'bg-[#F2EDE2] text-[#141820] border-[#D6D0C4]',
    iconBox: 'bg-[#F2EDE2] text-[#141820] border-[#D6D0C4]',
    step: 'text-[#141820]',
    glareColor: '#475569',
  },
};

const CLAUSE_TAG_STYLES: Record<DocClause['tone'], string> = {
  amber: 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]',
  cobalt: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  emerald: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
  rose: 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]',
};

function clauseMatchesQuery(clause: DocClause, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  if (
    clause.title.toLowerCase().includes(q) ||
    clause.tag.toLowerCase().includes(q) ||
    clause.summary.toLowerCase().includes(q)
  ) {
    return true;
  }
  if (
    clause.bullets?.some(
      (b) => b.label.toLowerCase().includes(q) || b.detail.toLowerCase().includes(q)
    )
  ) {
    return true;
  }
  if (
    clause.table?.headers.some((h) => h.toLowerCase().includes(q)) ||
    clause.table?.rows.some((row) => row.some((cell) => cell.toLowerCase().includes(q)))
  ) {
    return true;
  }
  if (
    clause.callout &&
    (clause.callout.title.toLowerCase().includes(q) ||
      clause.callout.body.toLowerCase().includes(q))
  ) {
    return true;
  }
  return false;
}

export const LegalComplianceSection: React.FC<LegalComplianceSectionProps> = ({
  onOpenLogin,
}) => {
  const [activePillar, setActivePillar] = useState<DocPillarId>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedItem, setCopiedItem] = useState<'summary' | 'email' | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'ov-multitenant': true,
    'ov-roles': true,
    'priv-roles': true,
    'priv-data-collected': true,
    'term-school-accountability': true,
    'term-driver-safety': true,
    'grv-sla': true,
    'grv-rules': true,
  });

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyText = async (text: string, key: 'summary' | 'email') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedItem(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedItem(null);
      }, 2200);
    } catch {
      setCopiedItem(null);
    }
  };

  const normalizedQuery = searchQuery.trim();

  const matchCountsByPillar = useMemo(() => {
    const counts: Record<DocPillarId, number> = {
      overview: 0,
      privacy: 0,
      terms: 0,
      grievance: 0,
    };
    for (const pillar of DOC_PILLARS) {
      counts[pillar.id] = pillar.clauses.filter((c) =>
        clauseMatchesQuery(c, normalizedQuery)
      ).length;
    }
    return counts;
  }, [normalizedQuery]);

  const currentPillar = useMemo(
    () => DOC_PILLARS.find((p) => p.id === activePillar) || DOC_PILLARS[0],
    [activePillar]
  );

  const visibleClauses = useMemo(() => {
    if (!normalizedQuery) return currentPillar.clauses;
    return currentPillar.clauses.filter((c) => clauseMatchesQuery(c, normalizedQuery));
  }, [currentPillar, normalizedQuery]);

  const totalMatches =
    matchCountsByPillar.overview +
    matchCountsByPillar.privacy +
    matchCountsByPillar.terms +
    matchCountsByPillar.grievance;

  const isClauseOpen = (id: string) => {
    if (normalizedQuery.length > 0) return true;
    return Boolean(expandedIds[id]);
  };

  const toggleClause = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllInPillar = (open: boolean) => {
    setExpandedIds((prev) => {
      const next = { ...prev };
      for (const c of currentPillar.clauses) {
        next[c.id] = open;
      }
      return next;
    });
  };

  return (
    <div className="bg-[#FAF8F3] text-[#141820]">
      {/* ================================================================= */}
      {/* SECTION 1: TECHNICAL & SECURITY ARCHITECTURE OVERVIEW             */}
      {/* ================================================================= */}
      <section
        id="architecture"
        className="py-16 sm:py-24 border-t border-[#E6E1D6] bg-gradient-to-b from-[#FAF8F3] to-[#F5F1E8]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          {/* Editorial Section Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3 min-w-0 flex-1 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-bold text-[#1D4ED8] shadow-xs">
                <Server className="h-3.5 w-3.5 text-[#D97706]" />
                <span>Data &amp; Security Architecture</span>
              </div>
              <BlurText
                text="Technical & Security Architecture"
                animateBy="words"
                delay={35}
                trigger="load"
                className="text-2xl sm:text-4xl font-black tracking-tight text-[#141820]"
              />
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Every location ping, attendance update, and administrative mutation flows through
                four defense-in-depth layers—from offline-resilient client caching to custom-claim
                API signing, strict Firestore tenant rules, and automated daily TTL cleanup.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] text-[#141820]">
                <Lock className="h-3.5 w-3.5 text-[#047857]" />
                Server-Minted Custom Claims
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] text-[#141820]">
                <Clock className="h-3.5 w-3.5 text-[#D97706]" />
                4s GPS Cadence Guard
              </span>
            </div>
          </div>

          {/* Verified Tech & Compliance Marquee */}
          <div className="rounded-2xl bg-[#FAF8F3] border border-[#E6E1D6] px-3 sm:px-4 py-3 shadow-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#475569]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
                Platform Stack &amp; Privacy References
              </span>
              <span className="text-[11px] font-mono text-[#64748B]">
                Hover to pause · Drag to inspect
              </span>
            </div>
            <LogoLoop
              logos={VERIFIED_STACK_ITEMS}
              direction="left"
              speed={42}
              gap={14}
              logoHeight={38}
              pauseOnHover
              draggable
              fadeOut
              fadeOutWidth={0.07}
              fadeOutColor="#FAF8F3"
              scaleOnHover={false}
              ariaLabel="Platform stack and privacy references"
            />
          </div>

          {/* Visual 4-Layer Data-Flow Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5 items-stretch">
            {ARCHITECTURE_LAYERS.map((layer, idx) => {
              const Icon = layer.icon;
              const tone = LAYER_TONE_STYLES[layer.tone];
              return (
                <div key={layer.step} className="relative flex flex-col">
                  <GlareHover
                    width="100%"
                    height="100%"
                    borderRadius="16px"
                    borderColor="transparent"
                    glareColor={tone.glareColor}
                    glareOpacity={0.14}
                    glareSize={36}
                    blendMode="normal"
                    rimGlint
                    mode="hover"
                    className="!place-items-stretch flex-1"
                  >
                    <SpotlightCard
                      theme="light"
                      spotlightColor={layer.spotlight}
                      borderGlow={0.45}
                      className="!rounded-2xl !p-5 border border-[#E6E1D6] bg-white h-full w-full flex-1 flex flex-col"
                    >
                      <div className="space-y-4 h-full flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${tone.iconBox}`}
                            >
                              <Icon className="h-5 w-5" />
                            </div>
                            <div>
                              <div
                                className={`text-[11px] font-extrabold uppercase tracking-wider ${tone.step}`}
                              >
                                Layer {layer.step}
                              </div>
                              <h3 className="text-sm font-extrabold text-[#141820] leading-snug">
                                {layer.title}
                              </h3>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#141820]">{layer.subtitle}</span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${tone.badge}`}
                          >
                            {layer.badge}
                          </span>
                        </div>

                        <ul className="space-y-2 text-xs text-[#475569] leading-relaxed flex-1">
                          {layer.specs.map((spec, specIdx) => (
                            <li key={`${layer.step}-${specIdx}`} className="flex items-start gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0 mt-0.5" />
                              <span>
                                {spec.prefix}
                                {spec.token && (
                                  <code className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded bg-[#FAF8F3] border border-[#E6E1D6] hover:border-[#D97706] font-mono text-[11px] font-bold text-[#141820] transition-colors">
                                    <DecryptedText
                                      text={spec.token}
                                      animateOn="hover"
                                      speed={30}
                                      maxIterations={8}
                                      scrambleColor="#D97706"
                                      characters="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_()=-"
                                      parentClassName="inline-block"
                                    />
                                  </code>
                                )}
                                {spec.suffix}
                              </span>
                            </li>
                          ))}
                        </ul>

                        <div className="pt-3 border-t border-[#E6E1D6] flex items-center justify-between gap-2">
                          <code className="text-[11px] font-mono text-[#475569] truncate">
                            {layer.codeRef}
                          </code>
                          {idx < ARCHITECTURE_LAYERS.length - 1 && (
                            <span
                              aria-hidden="true"
                              className="hidden xl:inline-flex items-center text-[#D97706]"
                            >
                              <ArrowRight className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                      </div>
                    </SpotlightCard>
                  </GlareHover>

                  {/* Connector indicator on smaller screens */}
                  {idx < ARCHITECTURE_LAYERS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="flex md:hidden items-center justify-center py-1.5 text-[#D97706]"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Architectural Invariants Strip */}
          <div className="rounded-2xl bg-[#FFFFFF] border border-[#E6E1D6] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center shrink-0">
                <StatusMark status="done" size={20} doneColor="#047857" strokeWidth={2.2} strike={false} />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#141820]">
                  Zero Super-Admin PII Access
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  <code className="font-mono text-[11px]">tenants/&#123;slug&#125;</code> denies{' '}
                  <code className="font-mono text-[11px]">super_admin</code> at the rule engine.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                <StatusMark status="done" size={20} doneColor="#1D4ED8" strokeWidth={2.2} strike={false} />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#141820]">
                  Off-Duty Parent Cutoff
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  Parent reads require{' '}
                  <code className="font-mono text-[11px]">status == &apos;running&apos;</code>.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-center justify-center shrink-0">
                <StatusMark status="done" size={20} doneColor="#D97706" strokeWidth={2.2} strike={false} />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#141820]">
                  30-Day TTL &amp; 4h Auto-End
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  Daily <code className="font-mono text-[11px]">/api/cron</code> stamps{' '}
                  <code className="font-mono text-[11px]">ttlExpiresAt</code> (+30d).
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-xl bg-[#F2EDE2] border border-[#D6D0C4] flex items-center justify-center shrink-0">
                <StatusMark status="done" size={20} doneColor="#047857" strokeWidth={2.2} strike={false} />
              </div>
              <div>
                <div className="text-xs font-extrabold text-[#141820]">
                  Mumbai Regional Hosting
                </div>
                <p className="text-xs text-[#475569] mt-0.5">
                  Firebase <code className="font-mono text-[11px]">asia-south1</code> &amp; Vercel{' '}
                  <code className="font-mono text-[11px]">bom1</code>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 2: INTERACTIVE 4-PILLAR LEGAL & COMPLIANCE DECK           */}
      {/* ================================================================= */}
      <section
        id="legal"
        className="py-16 sm:py-24 border-t border-[#E6E1D6] bg-[#FAF8F3]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-3 min-w-0 flex-1 max-w-xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-bold text-[#047857]">
                <Scale className="h-3.5 w-3.5 text-[#D97706]" />
                <span>Full Legal, Privacy &amp; Governance Documentation</span>
              </div>
              <BlurText
                text="Compliance, Privacy & Terms Deck"
                animateBy="words"
                delay={35}
                trigger="load"
                className="text-2xl sm:text-4xl font-black tracking-tight text-[#141820]"
              />
              <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
                Read about the platform&apos;s safeguards, pilot operating procedures, and school responsibilities.
                This overview does not certify compliance or establish a service-level agreement.
              </p>
            </div>

            {/* Search Input */}
            <div className="w-full lg:w-80 xl:w-96 shrink-0">
              <label htmlFor="legal-doc-search" className="sr-only">
                Search compliance and legal documentation
              </label>
              <div className="relative flex items-center bg-[#FFFFFF] border border-[#E6E1D6] focus-within:border-[#1D4ED8] rounded-xl px-3.5 py-2.5 shadow-xs transition">
                <Search className="h-4 w-4 text-[#475569] shrink-0 mr-2" />
                <input
                  id="legal-doc-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search DPDP, TTL, AIS-140, CSV, SLA..."
                  className="w-full bg-transparent text-xs sm:text-sm text-[#141820] placeholder:text-[#64748B] outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear legal search"
                    className="ml-1.5 p-1 rounded-lg hover:bg-[#F2EDE2] text-[#475569]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {normalizedQuery && (
                <div className="mt-1.5 text-xs text-[#475569] flex items-center justify-between">
                  <span>
                    Found <strong className="text-[#141820]">{totalMatches}</strong> matching
                    section{totalMatches === 1 ? '' : 's'} across 4 pillars
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 4 Pillar Tabs (zero text truncation at all widths) */}
          <div
            role="tablist"
            aria-label="Legal and compliance documentation pillars"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {DOC_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isSelected = activePillar === pillar.id;
              const matches = matchCountsByPillar[pillar.id];
              return (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePillar(pillar.id)}
                  className={`text-left rounded-2xl p-4 border transition flex items-start justify-between gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#FFFFFF] border-[#141820] shadow-sm ring-1 ring-[#141820]/10'
                      : 'bg-[#F2EDE2]/70 border-[#E6E1D6] hover:bg-[#FFFFFF] hover:border-[#D6D0C4]'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className={`h-8 w-8 rounded-xl border flex items-center justify-center shrink-0 ${pillar.accentClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold text-[#141820] leading-snug">
                        {pillar.shortLabel}
                      </div>
                      <div className="text-[11px] text-[#475569] leading-snug mt-0.5">
                        {pillar.badge}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      normalizedQuery
                        ? matches > 0
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#E6E1D6]/70 text-[#64748B]'
                        : isSelected
                          ? 'bg-[#141820] text-[#FAF8F3]'
                          : 'bg-[#FFFFFF] text-[#475569] border border-[#E6E1D6]'
                    }`}
                  >
                    {normalizedQuery ? `${matches}` : pillar.clauses.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Pillar Deck Card */}
          <div className="rounded-3xl bg-[#FFFFFF] border border-[#E6E1D6] p-5 sm:p-7 shadow-xs space-y-6">
            {/* Pillar Header + Copy Summary / Expand-Collapse Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E6E1D6]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${currentPillar.accentClass}`}
                  >
                    {currentPillar.badge}
                  </span>
                  <span className="text-xs font-mono text-[#475569]">
                    {visibleClauses.length} of {currentPillar.clauses.length} clauses shown
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-[#141820]">
                  {currentPillar.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed max-w-3xl">
                  {currentPillar.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const summaryText = [
                      `${currentPillar.title} (${currentPillar.badge})`,
                      currentPillar.subtitle,
                      '',
                      ...visibleClauses.map(
                        (clause, i) => `${i + 1}. ${clause.title}: ${clause.summary}`
                      ),
                      '',
                      `DPDP Grievance Officer: ${GRIEVANCE_NAME} | ${GRIEVANCE_EMAIL} | ${GRIEVANCE_PHONE}`,
                      'SLA: 24h Platform-to-School breach notice (72h DPDP Board readiness) | 30-day TTL purge.',
                    ].join('\n');
                    void handleCopyText(summaryText, 'summary');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    copiedItem === 'summary'
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                      : 'bg-[#FFFFFF] hover:bg-[#FAF8F3] border-[#E6E1D6] text-[#141820]'
                  }`}
                >
                  {copiedItem === 'summary' ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copied Summary</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-[#D97706]" />
                      <span>Copy Policy Summary</span>
                    </>
                  )}
                </button>

                {!normalizedQuery && (
                  <>
                    <button
                      type="button"
                      onClick={() => setAllInPillar(true)}
                      className="px-3 py-2 rounded-xl bg-[#FAF8F3] hover:bg-[#F2EDE2] border border-[#E6E1D6] text-xs font-bold text-[#141820] transition cursor-pointer"
                    >
                      Expand All
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllInPillar(false)}
                      className="px-3 py-2 rounded-xl bg-[#FAF8F3] hover:bg-[#F2EDE2] border border-[#E6E1D6] text-xs font-bold text-[#475569] transition cursor-pointer"
                    >
                      Collapse All
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Clauses List */}
            {visibleClauses.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F3] border border-[#E6E1D6] p-6 text-center space-y-3">
                <div className="text-sm font-extrabold text-[#141820]">
                  No clauses in &ldquo;{currentPillar.shortLabel}&rdquo; match &ldquo;{searchQuery}
                  &rdquo;
                </div>
                <p className="text-xs text-[#475569]">
                  {totalMatches > 0
                    ? 'Select one of the highlighted tabs above to inspect matching clauses in other pillars.'
                    : 'Try searching for DPDP, ttlExpiresAt, AIS-140, Driving Mode, Firestore, or SliceCode.'}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#141820] text-[#FAF8F3] text-xs font-bold cursor-pointer"
                >
                  Reset Search
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleClauses.map((clause) => {
                  const open = isClauseOpen(clause.id);
                  return (
                    <div
                      key={clause.id}
                      className={`rounded-2xl border transition ${
                        open
                          ? 'bg-[#FAF8F3]/75 border-[#D6D0C4]'
                          : 'bg-[#FFFFFF] border-[#E6E1D6] hover:border-[#D6D0C4]'
                      }`}
                    >
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => toggleClause(clause.id)}
                        className="w-full text-left px-4 sm:px-5 py-4 flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${CLAUSE_TAG_STYLES[clause.tone]}`}
                            >
                              {clause.tag}
                            </span>
                            <h4 className="text-sm sm:text-base font-extrabold text-[#141820]">
                              {clause.title}
                            </h4>
                          </div>
                          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
                            {clause.summary}
                          </p>
                        </div>
                        <ChevronDown
                          className={`h-4 w-4 text-[#475569] shrink-0 mt-1 transition-transform ${
                            open ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {open && (
                        <div className="px-4 sm:px-5 pb-5 pt-1 space-y-4 border-t border-[#E6E1D6]/70">
                          {clause.bullets && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                              {clause.bullets.map((item) => (
                                <div
                                  key={item.label}
                                  className="rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] p-3.5 space-y-1"
                                >
                                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#141820]">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                                    <span>{item.label}</span>
                                  </div>
                                  <p className="text-xs text-[#475569] leading-relaxed">
                                    {item.detail}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}

                          {clause.table && (
                            <div className="overflow-x-auto rounded-xl border border-[#E6E1D6] bg-[#FFFFFF]">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-[#F2EDE2] text-[#141820] border-b border-[#E6E1D6]">
                                    {clause.table.headers.map((header) => (
                                      <th key={header} className="px-3.5 py-2.5 font-extrabold">
                                        {header}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E6E1D6]">
                                  {clause.table.rows.map((row, rowIdx) => (
                                    <tr key={rowIdx} className="align-top">
                                      {row.map((cell, cellIdx) => (
                                        <td
                                          key={cellIdx}
                                          className={`px-3.5 py-2.5 leading-relaxed ${
                                            cellIdx === 0
                                              ? 'font-extrabold text-[#141820] whitespace-nowrap'
                                              : 'text-[#475569]'
                                          }`}
                                        >
                                          {cell}
                                        </td>
                                      ))}
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}

                          {clause.callout && (
                            <div
                              className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs leading-relaxed ${
                                clause.callout.tone === 'amber'
                                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]'
                                  : clause.callout.tone === 'rose'
                                    ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#881337]'
                                    : 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]'
                              }`}
                            >
                              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                              <div>
                                <div className="font-extrabold">{clause.callout.title}</div>
                                <p className="mt-0.5">{clause.callout.body}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Grievance Officer Contact & OnOpenLogin CTA Strip (always visible below deck) */}
            <div className="pt-4 border-t border-[#E6E1D6] grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <ElectricBorder
                theme="light"
                color="#047857"
                glow={0.25}
                intensity={0.45}
                strands={2}
                chaos={0.3}
                spread={0.35}
                arcs={0}
                flicker={0.2}
                borderRadius={16}
                className="lg:col-span-7"
              >
                <div className="rounded-2xl p-5 border border-[#A7F3D0]/80 bg-[#FAF8F3] h-full flex flex-col justify-between space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] flex items-center justify-center">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-extrabold uppercase tracking-wide text-[#047857]">
                          DPDP Grievance Officer &amp; Compliance Desk
                        </div>
                        <div className="text-sm font-black text-[#141820]">{GRIEVANCE_NAME}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FFFFFF] border border-[#A7F3D0] text-[#047857]">
                      24h Breach Notice SLA
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                    <a
                      href={`mailto:${GRIEVANCE_EMAIL}`}
                      className="sm:col-span-6 flex items-center gap-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#1D4ED8] px-3 py-2.5 text-[#141820] transition min-w-0"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                      <span className="font-mono break-all">{GRIEVANCE_EMAIL}</span>
                    </a>
                    <a
                      href={`tel:${GRIEVANCE_PHONE.replace(/[^0-9+]/g, '')}`}
                      className="sm:col-span-3 flex items-center gap-2 rounded-xl bg-[#FFFFFF] border border-[#E6E1D6] hover:border-[#047857] px-3 py-2.5 text-[#141820] transition"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                      <span className="font-mono">{GRIEVANCE_PHONE}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(GRIEVANCE_EMAIL, 'email')}
                      className={`sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-bold transition cursor-pointer ${
                        copiedItem === 'email'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                          : 'bg-[#FFFFFF] hover:bg-[#F2EDE2] border-[#E6E1D6] text-[#141820]'
                      }`}
                    >
                      {copiedItem === 'email' ? (
                        <>
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                          <span>Copy Email</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] text-[#475569] leading-relaxed flex items-start gap-1.5">
                    <FileText className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#D97706]" />
                    <span>
                      For student record access (JSON export), pickup stop updates, or consent
                      withdrawal, contact your School Transport Desk first or escalate to the
                      Grievance Officer above.
                    </span>
                  </p>
                </div>
              </ElectricBorder>

              <SpotlightCard
                theme="light"
                spotlightColor="rgba(217, 119, 6, 0.14)"
                borderGlow={0.4}
                className="lg:col-span-5 !rounded-2xl !p-5 border border-[#E6E1D6] bg-[#FFFFFF]"
              >
                <div className="space-y-3 h-full flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D97706]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Ready for Your Campus Fleet</span>
                    </div>
                    <h4 className="text-base font-black text-[#141820]">
                      Launch an Isolated School Portal in Minutes
                    </h4>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      Sign in as Super Admin to provision a dedicated{' '}
                      <code className="font-mono text-[#141820]">/&lt;schoolslug&gt;</code> tenant
                      with DPDP consent gates and automated safety watchdogs pre-configured.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <StarBorder
                      as="button"
                      type="button"
                      onClick={onOpenLogin}
                      theme="light"
                      color="#D97706"
                      trailColor="#1D4ED8"
                      backgroundColor="#141820"
                      textColor="#FAF8F3"
                      borderColor="rgba(20, 24, 32, 0.16)"
                      radius={12}
                      thickness={1.5}
                      duration={4}
                      className="!px-5 !py-2.5 text-xs font-extrabold cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <HardDriveDownload className="h-3.5 w-3.5 text-[#F59E0B]" />
                        Open Portal / Super Admin Login
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </StarBorder>
                  </div>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
