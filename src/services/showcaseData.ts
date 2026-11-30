import type {
  AlertItem,
  Announcement,
  AuditLogEntry,
  Bus,
  Driver,
  Organization,
  PickupChangeRequest,
  PortalSession,
  Route,
  SchoolConfig,
  Student,
  TransportLevel,
  Trip,
} from '../types/models';
import {
  DEFAULT_ORG,
  DEFAULT_SCHOOL,
  SEED_ALERTS,
  SEED_BUSES,
  SEED_DRIVERS,
  SEED_LEVELS,
  SEED_PICKUP_REQUESTS,
  SEED_ROUTES,
  SEED_STUDENTS,
  SEED_TRIPS,
} from './seedData';

export type ShowcaseMode =
  | 'super_admin'
  | 'admin'
  | 'student'
  | 'consent'
  | 'driver'
  | 'driver_driving'
  | 'school_login'
  | 'suspended'
  | 'not_found';

export const SHOWCASE_MODES: readonly ShowcaseMode[] = [
  'super_admin',
  'admin',
  'student',
  'consent',
  'driver',
  'driver_driving',
  'school_login',
  'suspended',
  'not_found',
] as const;

const SHOWCASE_MODE_SET = new Set<string>(SHOWCASE_MODES);

export function parseShowcaseMode(search: string): ShowcaseMode | null {
  try {
    const params = new URLSearchParams(search);
    const raw = (params.get('showcase') || '').trim().toLowerCase();
    if (!raw) return null;
    return SHOWCASE_MODE_SET.has(raw) ? (raw as ShowcaseMode) : null;
  } catch {
    return null;
  }
}

export interface ShowcaseSnapshot {
  organizations: Organization[];
  activeOrg: Organization;
  isRootPortal: boolean;
  unknownSchoolSlug: string | null;
  session: PortalSession | null;
  school: SchoolConfig;
  levels: TransportLevel[];
  drivers: Driver[];
  buses: Bus[];
  routes: Route[];
  students: Student[];
  trips: Trip[];
  pickupRequests: PickupChangeRequest[];
  alerts: AlertItem[];
  announcements: Announcement[];
  auditLogs: AuditLogEntry[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function createShowcaseSnapshot(
  mode: ShowcaseMode,
  now: number = Date.now()
): ShowcaseSnapshot {
  const baseOrg: Organization = {
    ...clone(DEFAULT_ORG),
    status: mode === 'suspended' ? 'suspended' : 'active',
    createdAt: now - 86_400_000 * 45,
  };

  const organizations: Organization[] = [
    baseOrg,
    {
      id: 'org-2',
      slug: 'heritage-academy',
      name: 'Heritage Public Academy',
      address: 'DLF Phase 4, Gurugram',
      adminName: 'Meera Nair',
      adminEmail: 'transport@heritage.edu.in',
      status: 'active',
      createdAt: now - 86_400_000 * 14,
    },
    {
      id: 'org-3',
      slug: 'oakridge-intl',
      name: 'Oakridge International',
      address: 'Golf Course Ext Rd, Gurugram',
      adminName: 'Vikram Rao',
      adminEmail: 'fleet@oakridge.edu.in',
      status: 'suspended',
      createdAt: now - 86_400_000 * 30,
    },
  ];

  const school: SchoolConfig = clone(DEFAULT_SCHOOL);
  const levels: TransportLevel[] = clone(SEED_LEVELS);
  const drivers: Driver[] = clone(SEED_DRIVERS).map((d) =>
    mode === 'driver_driving' && d.id === 'drv-1'
      ? { ...d, trackingConsentAt: now - 3_600_000 }
      : d
  );
  const routes: Route[] = clone(SEED_ROUTES);
  const buses: Bus[] = clone(SEED_BUSES).map((b, idx) => {
    if (b.id === 'bus-1') {
      if (mode === 'driver') {
        return {
          ...b,
          status: 'not_started',
          liveLocation: {
            lat: b.liveLocation?.lat ?? school.lat + 0.006,
            lng: b.liveLocation?.lng ?? school.lng - 0.005,
            updatedAt: now - 15_000,
            speedKmh: 0,
            gpsActive: false,
          },
        };
      }
      return {
        ...b,
        status: 'running',
        liveLocation: {
          lat: b.liveLocation?.lat ?? 28.3845,
          lng: b.liveLocation?.lng ?? 77.0588,
          updatedAt: now - 4_000,
          speedKmh: 28,
          accuracyMeters: 8,
          gpsActive: true,
        },
      };
    }
    return {
      ...b,
      liveLocation: b.liveLocation
        ? { ...b.liveLocation, updatedAt: now - (idx + 1) * 30_000 }
        : undefined,
    };
  });

  const students: Student[] = clone(SEED_STUDENTS).map((s) => {
    if (s.id === 'stu-1') {
      if (mode === 'consent') {
        const copy = { ...s };
        delete copy.parentalConsent;
        return copy;
      }
      return {
        ...s,
        parentalConsent: {
          status: 'granted',
          noticeVersion: 'DPDP-2025-v1',
          guardianName: s.parentName,
          guardianPhone: s.parentPhone,
          verificationMethod: 'parent_portal_declaration',
          purposeCommuteSafety: true,
          grantedAt: now - 86_400_000 * 5,
          recordedBy: 'parent',
        },
      };
    }
    return s;
  });

  const trips: Trip[] =
    mode === 'driver'
      ? clone(SEED_TRIPS).map((t) => ({
          ...t,
          status: 'ended',
          startedAt: now - 1000 * 60 * 55,
          endedAt: now - 1000 * 60 * 15,
          safetyConfirmed: true,
        }))
      : clone(SEED_TRIPS).map((t) => ({
          ...t,
          startedAt: now - 1000 * 60 * 8,
        }));

  const pickupRequests: PickupChangeRequest[] = clone(SEED_PICKUP_REQUESTS).map(
    (r, idx) => ({
      ...r,
      createdAt: now - (idx + 1) * 1000 * 60 * 20,
    })
  );

  const alerts: AlertItem[] = clone(SEED_ALERTS).map((a, idx) => ({
    ...a,
    createdAt: now - (idx + 1) * 1000 * 60 * 6,
  }));

  const announcements: Announcement[] = [
    {
      id: 'ann-showcase-1',
      title: 'Morning Dispatch Operating On Schedule',
      message:
        'BUS-01 departed Sector 67 corridor on time. Expect normal traffic near Vatika Chowk.',
      busId: 'bus-1',
      createdAt: now - 1000 * 60 * 18,
      createdBy: 'S.D.A.V. Transport Admin',
    },
    {
      id: 'ann-showcase-2',
      title: 'Winter Gate Timings Reminder',
      message:
        'Students are requested to arrive at designated stops 5 minutes prior to scheduled pickup.',
      createdAt: now - 1000 * 60 * 95,
      createdBy: 'S.D.A.V. Transport Admin',
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-showcase-1',
      action: 'startTrip',
      actorRole: 'driver',
      detail: 'BUS-01 started morning corridor trip (drv-1)',
      createdAtMs: now - 1000 * 60 * 8,
    },
    {
      id: 'aud-showcase-2',
      action: 'grantParentalConsent',
      actorRole: 'student',
      detail: 'Student stu-1 consent granted (DPDP-2025-v1)',
      createdAtMs: now - 1000 * 60 * 120,
    },
    {
      id: 'aud-showcase-3',
      action: 'updateSchoolConfig',
      actorRole: 'admin',
      detail: 'Verified morning/afternoon geofence dispatch windows',
      createdAtMs: now - 1000 * 60 * 240,
    },
  ];

  let session: PortalSession | null = null;
  let isRootPortal = false;
  let unknownSchoolSlug: string | null = null;

  switch (mode) {
    case 'super_admin':
      isRootPortal = true;
      session = {
        role: 'super_admin',
        orgSlug: '__super_admin__',
        id: 'showcase-super-admin',
        name: 'Platform Super Admin',
        loginId: 'super@saferide.in',
      };
      break;
    case 'admin':
      session = {
        role: 'admin',
        orgSlug: baseOrg.slug,
        id: 'showcase-admin',
        name: baseOrg.adminName || 'School Transport Admin',
        loginId: baseOrg.adminEmail,
      };
      break;
    case 'student':
    case 'consent':
      session = {
        role: 'student',
        orgSlug: baseOrg.slug,
        id: 'showcase-stu-1',
        name: 'Neha Mehta',
        loginId: 'kabir@sdav.com',
        studentId: 'stu-1',
        studentIds: ['stu-1'],
        busId: 'bus-1',
        busIds: ['bus-1'],
      };
      break;
    case 'driver':
    case 'driver_driving':
      session = {
        role: 'driver',
        orgSlug: baseOrg.slug,
        id: 'showcase-drv-1',
        name: 'Rajesh Kumar',
        loginId: 'rajesh@sdav.com',
        driverId: 'drv-1',
        busId: 'bus-1',
        busIds: ['bus-1'],
      };
      break;
    case 'school_login':
    case 'suspended':
      session = null;
      break;
    case 'not_found':
      session = null;
      unknownSchoolSlug = 'demo-unregistered';
      break;
  }

  return {
    organizations,
    activeOrg: baseOrg,
    isRootPortal,
    unknownSchoolSlug,
    session,
    school,
    levels,
    drivers,
    buses,
    routes,
    students,
    trips,
    pickupRequests,
    alerts,
    announcements,
    auditLogs,
  };
}
