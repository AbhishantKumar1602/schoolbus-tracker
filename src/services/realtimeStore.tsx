import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDistanceKm } from '../utils/geo';
import { callAdminApi } from './adminApi';
import { auth, db, isFirebaseConfigured } from './firebase';
import {
  createBlankSchoolConfig,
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
import type {
  AdminUser,
  AlertItem,
  AttendanceStatus,
  Bus,
  Driver,
  Organization,
  ParentalConsentRecord,
  PickupChangeRequest,
  PortalSession,
  Route,
  SchoolConfig,
  Student,
  StudentTripAttendance,
  TransportLevel,
  Trip,
  TripType,
} from '../types/models';

const ORGS_STORAGE_KEY = 'schoolbus_orgs_registry_v1';
const ACTIVE_ORG_KEY = 'schoolbus_active_org_slug_v1';
const PORTAL_SESSION_KEY = 'schoolbus_portal_session_v1';

export interface RegisterOrgInput {
  orgName: string;
  slug: string;
  address: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

interface LocalStorePayload {
  school: SchoolConfig;
  levels: TransportLevel[];
  drivers: Driver[];
  buses: Bus[];
  routes: Route[];
  students: Student[];
  trips: Trip[];
  pickupRequests: PickupChangeRequest[];
  alerts: AlertItem[];
}

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  role: 'super_admin' | 'staff';
  createdAt: number;
}

interface TransportContextValue {
  isCloudSync: boolean;
  authLoading: boolean;
  isRootPortal: boolean;
  unknownSchoolSlug: string | null;
  organizations: Organization[];
  activeOrg: Organization;
  session: PortalSession | null;
  adminUser: AdminUser | null;
  school: SchoolConfig;
  levels: TransportLevel[];
  drivers: Driver[];
  buses: Bus[];
  routes: Route[];
  students: Student[];
  trips: Trip[];
  pickupRequests: PickupChangeRequest[];
  alerts: AlertItem[];
  switchOrganization: (slug: string) => void;
  registerOrganization: (input: RegisterOrgInput) => Promise<void>;
  deleteOrganization: (slug: string) => Promise<void>;
  toggleOrganizationStatus: (slug: string) => Promise<void>;
  resetSchoolAdminPassword: (slug: string, newPassword: string) => Promise<void>;
  loginPortal: (loginId: string, password: string) => Promise<PortalSession>;
  logoutPortal: () => Promise<void>;
  loginAdmin: (email: string, password: string) => Promise<void>;
  registerAdmin: (name: string, email: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  updateSchool: (school: SchoolConfig) => Promise<void>;
  saveLevel: (level: TransportLevel) => Promise<void>;
  deleteLevel: (id: string) => Promise<void>;
  saveDriver: (driver: Driver, portalPassword?: string) => Promise<void>;
  deleteDriver: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveBus: (bus: Bus) => Promise<{ ok: boolean; error?: string }>;
  deleteBus: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveRoute: (route: Route) => Promise<void>;
  deleteRoute: (id: string) => Promise<{ ok: boolean; error?: string }>;
  saveStudent: (student: Student, portalPassword?: string) => Promise<{ ok: boolean; error?: string }>;
  bulkImportStudents: (items: Student[]) => Promise<{ imported: number }>;
  deleteStudent: (id: string) => Promise<void>;
  recordParentalConsent: (studentId: string, consent: ParentalConsentRecord) => Promise<void>;
  submitPickupChangeRequest: (
    req: Omit<PickupChangeRequest, 'id' | 'status' | 'createdAt'>
  ) => Promise<void>;
  reviewPickupChangeRequest: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
  startTrip: (busId: string, type: TripType) => Promise<Trip | null>;
  markStudentAttendance: (
    tripId: string,
    studentId: string,
    status: AttendanceStatus,
    lat?: number,
    lng?: number
  ) => Promise<void>;
  endTripWithSafety: (tripId: string) => Promise<void>;
  reassignRouteToBackupBus: (routeId: string, newBusId: string) => Promise<void>;
  triggerDriverSos: (busId: string, driverName: string, lat: number, lng: number) => Promise<void>;
  reportDriverIncident: (
    busId: string,
    driverName: string,
    type: 'sos' | 'breakdown' | 'delay',
    note: string,
    lat: number,
    lng: number
  ) => Promise<void>;
  resolveAlert: (id: string) => Promise<void>;
  updateBusLiveLocation: (
    busId: string,
    lat: number,
    lng: number,
    status?: Bus['status'],
    speedKmh?: number,
    accuracyMeters?: number,
    gpsActive?: boolean
  ) => Promise<void>;
  setBusGpsActive: (busId: string, gpsActive: boolean) => Promise<void>;
}

const TransportContext = createContext<TransportContextValue | null>(null);

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getTenantStorageKey(slug: string): string {
  return `schoolbus_tenant_${slug}_data_v1`;
}

function getTenantAccountsKey(slug: string): string {
  return `schoolbus_tenant_${slug}_admins_v1`;
}

function loadOrganizations(): Organization[] {
  try {
    const raw = localStorage.getItem(ORGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Organization[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((o) => ({
          ...o,
          status: o.status || 'active',
          adminEmail: o.adminEmail || `admin@${o.slug}.com`,
          adminName: o.adminName || `${o.name} Admin`,
        }));
      }
    }
  } catch {
    // ignore
  }
  const initial = [DEFAULT_ORG];
  localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function parsePortalRoute(orgs: Organization[]): {
  isRootPortal: boolean;
  slug: string;
  unknownSchoolSlug: string | null;
} {
  try {
    const rawPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
    const pathSeg = sanitizeSlug(rawPath.split('/')[0] || '');
    const params = new URLSearchParams(window.location.search);
    const qOrg = sanitizeSlug(params.get('org') || '');

    if (pathSeg && pathSeg !== 'superadmin') {
      const exists = orgs.some((o) => o.slug === pathSeg);
      if (exists) {
        return { isRootPortal: false, slug: pathSeg, unknownSchoolSlug: null };
      }
      return {
        isRootPortal: false,
        slug: orgs[0]?.slug || DEFAULT_ORG.slug,
        unknownSchoolSlug: pathSeg,
      };
    }

    if (qOrg) {
      const exists = orgs.some((o) => o.slug === qOrg);
      if (exists) {
        return { isRootPortal: false, slug: qOrg, unknownSchoolSlug: null };
      }
      return {
        isRootPortal: false,
        slug: orgs[0]?.slug || DEFAULT_ORG.slug,
        unknownSchoolSlug: qOrg,
      };
    }
  } catch {
    // ignore
  }
  return {
    isRootPortal: true,
    slug: orgs[0]?.slug || DEFAULT_ORG.slug,
    unknownSchoolSlug: null,
  };
}

function getInitialTenantData(slug: string, orgName: string): LocalStorePayload {
  const key = getTenantStorageKey(slug);
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as LocalStorePayload;
  } catch {
    // ignore
  }
  const initial: LocalStorePayload =
    slug === DEFAULT_ORG.slug
      ? {
          school: DEFAULT_SCHOOL,
          levels: SEED_LEVELS,
          drivers: SEED_DRIVERS,
          buses: SEED_BUSES,
          routes: SEED_ROUTES,
          students: SEED_STUDENTS,
          trips: SEED_TRIPS,
          pickupRequests: SEED_PICKUP_REQUESTS,
          alerts: SEED_ALERTS,
        }
      : {
          school: createBlankSchoolConfig(orgName, ''),
          levels: SEED_LEVELS,
          drivers: [],
          buses: [],
          routes: [],
          students: [],
          trips: [],
          pickupRequests: [],
          alerts: [],
        };
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
}

function getTenantAdminAccounts(slug: string): StoredAccount[] {
  const key = getTenantAccountsKey(slug);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export const TransportProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [organizations, setOrganizations] = useState<Organization[]>(() => loadOrganizations());
  const initialRoute = parsePortalRoute(organizations);
  const [isRootPortal, setIsRootPortal] = useState<boolean>(initialRoute.isRootPortal);
  const [unknownSchoolSlug, setUnknownSchoolSlug] = useState<string | null>(
    initialRoute.unknownSchoolSlug
  );
  const [activeOrgSlug, setActiveOrgSlug] = useState<string>(initialRoute.slug);
  const activeOrg =
    organizations.find((o) => o.slug === activeOrgSlug) || organizations[0] || DEFAULT_ORG;

  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<PortalSession | null>(null);

  const [school, setSchool] = useState<SchoolConfig>(DEFAULT_SCHOOL);
  const [levels, setLevels] = useState<TransportLevel[]>(SEED_LEVELS);
  const [drivers, setDrivers] = useState<Driver[]>(SEED_DRIVERS);
  const [buses, setBuses] = useState<Bus[]>(SEED_BUSES);
  const [routes, setRoutes] = useState<Route[]>(SEED_ROUTES);
  const [students, setStudents] = useState<Student[]>(SEED_STUDENTS);
  const [trips, setTrips] = useState<Trip[]>(SEED_TRIPS);
  const [pickupRequests, setPickupRequests] = useState<PickupChangeRequest[]>(SEED_PICKUP_REQUESTS);
  const [alerts, setAlerts] = useState<AlertItem[]>(SEED_ALERTS);

  const channelRef = React.useRef<BroadcastChannel | null>(null);
  const syncVersionRef = React.useRef<number>(0);
  const lastOverspeedAlertRef = React.useRef<Map<string, number>>(new Map());
  const overspeedSinceRef = React.useRef<Map<string, number>>(new Map());
  const offRouteSinceRef = React.useRef<Map<string, number>>(new Map());
  const lastOffRouteAlertRef = React.useRef<Map<string, number>>(new Map());
  const stopAnchorRef = React.useRef<Map<string, { lat: number; lng: number; since: number }>>(new Map());
  const lastLongStopAlertRef = React.useRef<Map<string, number>>(new Map());

  const adminUser: AdminUser | null =
    session && session.role === 'admin'
      ? {
          id: session.id,
          name: session.name,
          email: session.loginId,
          role: 'super_admin',
          createdAt: Date.now(),
        }
      : null;

  const persistLocal = useCallback(
    (next: LocalStorePayload) => {
      localStorage.setItem(getTenantStorageKey(activeOrgSlug), JSON.stringify(next));
      channelRef.current?.postMessage({ type: 'SYNC', payload: next });
      // Push to Vite local dev sync server so Chrome <-> Firefox <-> Admin/Student stay live-synced
      fetch(`/__local_sync?org=${encodeURIComponent(activeOrgSlug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((res) => {
          if (res && typeof res.version === 'number') {
            syncVersionRef.current = res.version;
          }
        })
        .catch(() => {});
    },
    [activeOrgSlug]
  );

  // Role-scoped organization registry sync:
  // - Super Admin reads `organizations` (full registry)
  // - School Admin reads only `organizations/{activeOrgSlug}`
  // - Unauthenticated / Driver / Student read only non-PII `orgPublic`
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return;
    const firestore = db;

    const applyCloudOrgs = (list: Organization[]) => {
      if (list.length === 0) return;
      localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(list));
      setOrganizations(list);
      const r = parsePortalRoute(list);
      setIsRootPortal(r.isRootPortal);
      setUnknownSchoolSlug(r.unknownSchoolSlug);
      setActiveOrgSlug(r.slug);
    };

    if (session?.role === 'super_admin') {
      const unsub = onSnapshot(
        collection(firestore, 'organizations'),
        (snap) => {
          const cloudOrgs: Organization[] = snap.docs
            .map((d) => d.data() as Organization)
            .map((o) => ({
              ...o,
              status: o.status || 'active',
              adminEmail: o.adminEmail || `admin@${o.slug}.com`,
              adminName: o.adminName || `${o.name} Admin`,
            }))
            .sort((a, b) => a.createdAt - b.createdAt);
          applyCloudOrgs(cloudOrgs);
        },
        () => {}
      );
      return () => unsub();
    }

    if (session?.role === 'admin') {
      const unsub = onSnapshot(
        doc(firestore, 'organizations', activeOrgSlug),
        (snap) => {
          if (!snap.exists()) return;
          const o = snap.data() as Organization;
          const normalized: Organization = {
            ...o,
            status: o.status || 'active',
            adminEmail: o.adminEmail || `admin@${o.slug}.com`,
            adminName: o.adminName || `${o.name} Admin`,
          };
          setOrganizations((prev) => {
            const exists = prev.some((x) => x.slug === normalized.slug);
            const next = exists
              ? prev.map((x) => (x.slug === normalized.slug ? normalized : x))
              : [...prev, normalized];
            localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(next));
            return next;
          });
        },
        () => {}
      );
      return () => unsub();
    }

    // Unauthenticated, Driver, or Student: read ONLY non-PII `orgPublic` metadata
    const unsub = onSnapshot(
      collection(firestore, 'orgPublic'),
      (snap) => {
        if (snap.empty) return;
        const publicOrgs: Organization[] = snap.docs.map((d) => {
          const data = d.data() as { id?: string; slug: string; name: string; status?: 'active' | 'suspended' };
          return {
            id: data.id || `org-${data.slug}`,
            slug: data.slug,
            name: data.name,
            adminEmail: '',
            status: data.status || 'active',
            createdAt: 0,
          };
        });
        applyCloudOrgs(publicOrgs);
      },
      () => {}
    );
    return () => unsub();
  }, [session?.role, activeOrgSlug]);

  useEffect(() => {
    const syncRoute = () => {
      const r = parsePortalRoute(organizations);
      setIsRootPortal(r.isRootPortal);
      setUnknownSchoolSlug(r.unknownSchoolSlug);
      setActiveOrgSlug(r.slug);
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, [organizations]);

  // Restore persistent auto-login session from localStorage across refreshes & app restarts
  useEffect(() => {
    const restoreSavedSession = (): PortalSession | null => {
      try {
        const raw = localStorage.getItem(PORTAL_SESSION_KEY);
        if (!raw) return null;
        const saved = JSON.parse(raw) as PortalSession;
        if (isRootPortal) {
          return saved.role === 'super_admin' ? saved : null;
        }
        return saved.role !== 'super_admin' && saved.orgSlug === activeOrgSlug ? saved : null;
      } catch {
        return null;
      }
    };

    if (isFirebaseConfigured && auth) {
      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        if (fbUser) {
          try {
            const token = await fbUser.getIdTokenResult();
            const claimRole = token.claims.role as PortalSession['role'] | undefined;
            const claimOrgSlug = (token.claims.orgSlug as string | null | undefined) ?? null;
            if (claimRole === 'super_admin' && isRootPortal) {
              setSession({
                role: 'super_admin',
                orgSlug: '__super_admin__',
                id: fbUser.uid,
                name: fbUser.displayName || 'Main Super Admin',
                loginId: fbUser.email || '',
              });
              setAuthLoading(false);
              return;
            }
            if (
              claimRole &&
              claimRole !== 'super_admin' &&
              !isRootPortal &&
              claimOrgSlug === activeOrgSlug
            ) {
              setSession({
                role: claimRole,
                orgSlug: activeOrgSlug,
                id: fbUser.uid,
                name: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
                loginId: fbUser.email || '',
                busId: (token.claims.busId as string | undefined) || undefined,
                driverId: (token.claims.driverId as string | undefined) || undefined,
                studentId: (token.claims.studentId as string | undefined) || undefined,
              });
              setAuthLoading(false);
              return;
            }
          } catch {
            // Token expired or revoked — force re-authentication
          }
        }
        // SEC-08: Never fall back to stale localStorage session when Firebase Auth is active
        localStorage.removeItem(PORTAL_SESSION_KEY);
        setSession(null);
        setAuthLoading(false);
      });
      return () => unsub();
    } else {
      setSession(restoreSavedSession());
      setAuthLoading(false);
    }
  }, [activeOrgSlug, isRootPortal]);

  // Auto-logout if school is suspended or driver account is deactivated (password changes revoke Firebase tokens server-side)
  useEffect(() => {
    if (!session || session.role === 'super_admin') return;
    if (isRootPortal) return;

    if (activeOrg.status === 'suspended') {
      if (isFirebaseConfigured && auth) signOut(auth).catch(() => {});
      localStorage.removeItem(PORTAL_SESSION_KEY);
      setSession(null);
      return;
    }

    if (session.role === 'driver' && drivers.length > 0 && session.driverId) {
      const current = drivers.find((d) => d.id === session.driverId);
      if (!current || !current.active) {
        if (isFirebaseConfigured && auth) signOut(auth).catch(() => {});
        localStorage.removeItem(PORTAL_SESSION_KEY);
        setSession(null);
      }
    }
  }, [session, isRootPortal, activeOrg.status, drivers]);

  // FUN-04: Auto-close stale running trips older than 4 hours & raise an Admin alert
  useEffect(() => {
    if (session?.role !== 'admin') return;
    const checkStaleTrips = () => {
      const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
      const nowMs = Date.now();
      const stale = trips.filter(
        (t) => t.status === 'running' && t.startedAt && nowMs - t.startedAt > FOUR_HOURS_MS
      );
      stale.forEach((trp) => {
        const targetBus = buses.find((b) => b.id === trp.busId);
        const endedTrip: Trip = {
          ...trp,
          status: 'ended',
          endedAt: nowMs,
          safetyConfirmed: false,
        };
        const autoAlert: AlertItem = {
          id: `alt-autoclose-${trp.id}`,
          busId: trp.busId,
          type: 'delay',
          message: `AUTO-CLOSED: ${targetBus?.busNumber || 'Bus'} ${trp.type} trip exceeded 4 hours without End Duty. Please verify all students are safe.`,
          createdAt: nowMs,
          resolved: false,
        };
        if (isFirebaseConfigured && db) {
          const ttlExpiresAt = new Date(nowMs + 30 * 24 * 60 * 60 * 1000);
          setDoc(doc(db, 'tenants', activeOrgSlug, 'trips', trp.id), {
            ...endedTrip,
            ttlExpiresAt,
            serverEndedAt: serverTimestamp(),
            serverUpdatedAt: serverTimestamp(),
          }).catch(() => {});
          if (targetBus) {
            updateDoc(doc(db, 'tenants', activeOrgSlug, 'buses', targetBus.id), {
              status: 'ended',
              ...(targetBus.liveLocation
                ? { liveLocation: { ...targetBus.liveLocation, gpsActive: false } }
                : {}),
            }).catch(() => {});
          }
          setDoc(doc(db, 'tenants', activeOrgSlug, 'alerts', autoAlert.id), autoAlert).catch(() => {});
        }
      });
    };
    checkStaleTrips();
    const timer = window.setInterval(checkStaleTrips, 60_000);
    return () => window.clearInterval(timer);
  }, [session?.role, trips, buses, activeOrgSlug]);


  useEffect(() => {
    localStorage.setItem(ACTIVE_ORG_KEY, activeOrgSlug);
    if (isFirebaseConfigured && db) {
      // SEC-02: Never subscribe to any tenant data when unauthenticated or logged in as Super Admin
      if (!session || session.role === 'super_admin' || session.orgSlug !== activeOrgSlug) {
        setDrivers([]);
        setBuses([]);
        setRoutes([]);
        setStudents([]);
        setTrips([]);
        setPickupRequests([]);
        setAlerts([]);
        return;
      }

      const tDoc = (sub: string, id: string) => doc(db!, 'tenants', activeOrgSlug, sub, id);
      const tCol = (sub: string) => collection(db!, 'tenants', activeOrgSlug, sub);
      const unsubs: (() => void)[] = [
        onSnapshot(
          tDoc('school', 'config'),
          (snap) => {
            if (snap.exists()) setSchool(snap.data() as SchoolConfig);
          },
          () => {}
        ),
        onSnapshot(
          tCol('routes'),
          (snap) => {
            setRoutes(snap.docs.map((d) => d.data() as Route));
          },
          () => {}
        ),
      ];

      if (session.role === 'admin') {
        unsubs.push(
          onSnapshot(tCol('transportLevels'), (snap) => {
            setLevels(snap.docs.map((d) => d.data() as TransportLevel));
          }, () => {}),
          onSnapshot(tCol('drivers'), (snap) => {
            setDrivers(snap.docs.map((d) => d.data() as Driver));
          }, () => {}),
          onSnapshot(tCol('buses'), (snap) => {
            setBuses(snap.docs.map((d) => d.data() as Bus));
          }, () => {}),
          onSnapshot(tCol('students'), (snap) => {
            setStudents(snap.docs.map((d) => d.data() as Student));
          }, () => {}),
          onSnapshot(tCol('trips'), (snap) => {
            setTrips(snap.docs.map((d) => d.data() as Trip));
          }, () => {}),
          onSnapshot(tCol('pickupRequests'), (snap) => {
            setPickupRequests(
              snap.docs
                .map((d) => d.data() as PickupChangeRequest)
                .sort((a, b) => b.createdAt - a.createdAt)
            );
          }, () => {}),
          onSnapshot(tCol('alerts'), (snap) => {
            setAlerts(
              snap.docs
                .map((d) => d.data() as AlertItem)
                .sort((a, b) => b.createdAt - a.createdAt)
            );
          }, () => {})
        );
      } else if (session.role === 'driver') {
        setPickupRequests([]);
        if (session.driverId) {
          unsubs.push(
            onSnapshot(tDoc('drivers', session.driverId), (snap) => {
              setDrivers(snap.exists() ? [snap.data() as Driver] : []);
            }, () => {})
          );
        }
        if (session.busId) {
          unsubs.push(
            onSnapshot(tDoc('buses', session.busId), (snap) => {
              setBuses(snap.exists() ? [snap.data() as Bus] : []);
            }, () => {}),
            onSnapshot(
              query(tCol('students'), where('busId', '==', session.busId)),
              (snap) => setStudents(snap.docs.map((d) => d.data() as Student)),
              () => {}
            ),
            onSnapshot(
              query(tCol('trips'), where('busId', '==', session.busId)),
              (snap) => setTrips(snap.docs.map((d) => d.data() as Trip)),
              () => {}
            ),
            onSnapshot(
              query(tCol('alerts'), where('busId', '==', session.busId)),
              (snap) =>
                setAlerts(
                  snap.docs
                    .map((d) => d.data() as AlertItem)
                    .sort((a, b) => b.createdAt - a.createdAt)
                ),
              () => {}
            )
          );
        } else {
          setBuses([]);
          setStudents([]);
          setTrips([]);
          setAlerts([]);
        }
      } else if (session.role === 'student') {
        // Parent/Student: strictly own child(ren) matched by verified email or studentId, own ACTIVE bus only
        if (session.loginId) {
          unsubs.push(
            onSnapshot(
              query(tCol('students'), where('loginId', '==', session.loginId)),
              (snap) => {
                if (!snap.empty) {
                  setStudents(snap.docs.map((d) => d.data() as Student));
                }
              },
              () => {}
            )
          );
        }
        if (session.studentId) {
          unsubs.push(
            onSnapshot(tDoc('students', session.studentId), (snap) => {
              if (snap.exists()) {
                const own = snap.data() as Student;
                setStudents((prev) =>
                  prev.some((x) => x.id === own.id)
                    ? prev.map((x) => (x.id === own.id ? own : x))
                    : [...prev, own]
                );
              }
            }, () => {}),
            onSnapshot(
              query(tCol('pickupRequests'), where('studentId', '==', session.studentId)),
              (snap) =>
                setPickupRequests(
                  snap.docs
                    .map((d) => d.data() as PickupChangeRequest)
                    .sort((a, b) => b.createdAt - a.createdAt)
                ),
              () => {}
            )
          );
        }
        if (session.busId) {
          unsubs.push(
            onSnapshot(
              query(
                tCol('buses'),
                where('id', '==', session.busId),
                where('status', '==', 'running')
              ),
              (snap) => setBuses(snap.docs.map((d) => d.data() as Bus)),
              () => {}
            ),
            onSnapshot(
              query(tCol('driverPublic'), where('assignedBusId', '==', session.busId)),
              (snap) =>
                setDrivers(
                  snap.docs.map((d) => {
                    const pub = d.data() as {
                      id: string;
                      name: string;
                      phone: string;
                      assignedBusId?: string;
                    };
                    return {
                      id: pub.id,
                      name: pub.name,
                      phone: pub.phone,
                      licenseNumber: '',
                      licenseExpiry: '',
                      address: '',
                      emergencyContact: '',
                      loginMethod: 'username_password',
                      active: true,
                      assignedBusId: pub.assignedBusId,
                    } satisfies Driver;
                  })
                ),
              () => {}
            ),
            onSnapshot(
              query(tCol('trips'), where('busId', '==', session.busId)),
              (snap) => setTrips(snap.docs.map((d) => d.data() as Trip)),
              () => {}
            ),
            onSnapshot(
              query(tCol('alerts'), where('busId', '==', session.busId)),
              (snap) =>
                setAlerts(
                  snap.docs
                    .map((d) => d.data() as AlertItem)
                    .sort((a, b) => b.createdAt - a.createdAt)
                ),
              () => {}
            )
          );
        } else {
          setBuses([]);
          setDrivers([]);
          setTrips([]);
          setAlerts([]);
        }
      }

      return () => unsubs.forEach((u) => u());
    } else {
      const applyPayload = (p: LocalStorePayload) => {
        setSchool(p.school);
        setLevels(p.levels);
        setDrivers(p.drivers);
        setBuses(p.buses);
        setRoutes(p.routes);
        setStudents(p.students);
        setTrips(p.trips || []);
        setPickupRequests(p.pickupRequests || []);
        setAlerts(p.alerts);
      };

      const data = getInitialTenantData(activeOrgSlug, activeOrg.name);
      applyPayload(data);
      syncVersionRef.current = 0;

      const ch = new BroadcastChannel(`schoolbus_realtime_${activeOrgSlug}`);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === 'SYNC' && event.data.payload) {
          applyPayload(event.data.payload as LocalStorePayload);
        }
      };

      const storageKey = getTenantStorageKey(activeOrgSlug);
      const onStorage = (ev: StorageEvent) => {
        if (ev.key === storageKey && ev.newValue) {
          try {
            applyPayload(JSON.parse(ev.newValue) as LocalStorePayload);
          } catch {
            // ignore
          }
        }
      };
      window.addEventListener('storage', onStorage);

      // Poll Vite local dev sync server every 2s so cross-browser testing (Chrome <-> Firefox) stays live
      let active = true;
      const pullDevSync = async () => {
        try {
          const res = await fetch(
            `/__local_sync?org=${encodeURIComponent(activeOrgSlug)}&since=${syncVersionRef.current}`,
            { cache: 'no-store' }
          );
          if (!res.ok || !active) return;
          const json = (await res.json()) as {
            version?: number;
            unchanged?: boolean;
            payload?: LocalStorePayload | null;
          };
          if (json.version && !json.unchanged && json.payload) {
            syncVersionRef.current = json.version;
            localStorage.setItem(storageKey, JSON.stringify(json.payload));
            applyPayload(json.payload);
          }
        } catch {
          // ignore when not running on dev server
        }
      };
      pullDevSync();
      const pollTimer = window.setInterval(pullDevSync, 2000);

      return () => {
        active = false;
        window.clearInterval(pollTimer);
        window.removeEventListener('storage', onStorage);
        ch.close();
      };
    }
  }, [
    activeOrgSlug,
    activeOrg.name,
    session?.role,
    session?.orgSlug,
    session?.busId,
    session?.driverId,
    session?.studentId,
  ]);

  const currentLocalPayload = useCallback(
    (overrides: Partial<LocalStorePayload>): LocalStorePayload => ({
      school,
      levels,
      drivers,
      buses,
      routes,
      students,
      trips,
      pickupRequests,
      alerts,
      ...overrides,
    }),
    [school, levels, drivers, buses, routes, students, trips, pickupRequests, alerts]
  );

  const switchOrganization = (slug: string) => {
    const clean = sanitizeSlug(slug);
    localStorage.removeItem(PORTAL_SESSION_KEY);
    setSession(null);
    if (!clean || clean === 'superadmin') {
      setIsRootPortal(true);
      setUnknownSchoolSlug(null);
      window.history.pushState({}, '', '/');
      return;
    }
    if (!organizations.some((o) => o.slug === clean)) {
      setIsRootPortal(false);
      setUnknownSchoolSlug(clean);
      window.history.pushState({}, '', `/${clean}`);
      return;
    }
    setIsRootPortal(false);
    setUnknownSchoolSlug(null);
    setActiveOrgSlug(clean);
    window.history.pushState({}, '', `/${clean}`);
  };

  const registerOrganization = async (input: RegisterOrgInput) => {
    const slug = sanitizeSlug(input.slug || input.orgName);
    if (!slug || slug.length < 2) {
      throw new Error('Please enter a valid school subdomain slug (e.g. dps-gurugram).');
    }
    if (organizations.some((o) => o.slug === slug)) {
      throw new Error(`School "${slug}" is already registered.`);
    }
    const cleanEmail = input.adminEmail.trim().toLowerCase();

    if (isFirebaseConfigured) {
      if (!auth?.currentUser) {
        throw new Error('Super Admin authentication required.');
      }
      await callAdminApi('registerSchool', {
        orgName: input.orgName.trim(),
        slug,
        address: input.address.trim(),
        adminName: input.adminName.trim() || `${input.orgName.trim()} Admin`,
        adminEmail: cleanEmail,
        adminPassword: input.adminPassword,
      });
      return;
    }

    const newOrg: Organization = {
      id: `org-${Date.now()}`,
      slug,
      name: input.orgName.trim(),
      address: input.address.trim(),
      adminName: input.adminName.trim() || `${input.orgName.trim()} Admin`,
      adminEmail: cleanEmail,
      status: 'active',
      createdAt: Date.now(),
    };
    const nextOrgs = [...organizations, newOrg];
    localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(nextOrgs));
    setOrganizations(nextOrgs);

    const blankPayload: LocalStorePayload = {
      school: createBlankSchoolConfig(newOrg.name, input.address.trim()),
      levels: SEED_LEVELS,
      drivers: [],
      buses: [],
      routes: [],
      students: [],
      trips: [],
      pickupRequests: [],
      alerts: [],
    };
    localStorage.setItem(getTenantStorageKey(slug), JSON.stringify(blankPayload));
  };

  const deleteOrganization = async (slug: string) => {
    const clean = sanitizeSlug(slug);
    if (isFirebaseConfigured) {
      if (!auth?.currentUser) throw new Error('Super Admin authentication required.');
      await callAdminApi('manageSchoolStatus', { slug: clean, subAction: 'delete' });
      return;
    }
    const nextOrgs = organizations.filter((o) => o.slug !== clean);
    localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(nextOrgs));
    localStorage.removeItem(getTenantStorageKey(clean));
    localStorage.removeItem(getTenantAccountsKey(clean));
    setOrganizations(nextOrgs);
    if (activeOrgSlug === clean && nextOrgs[0]) {
      setActiveOrgSlug(nextOrgs[0].slug);
    }
  };

  const toggleOrganizationStatus = async (slug: string) => {
    const clean = sanitizeSlug(slug);
    const current = organizations.find((o) => o.slug === clean);
    if (!current) throw new Error(`School "/${clean}" not found.`);
    const nextStatus: 'active' | 'suspended' =
      current.status === 'suspended' ? 'active' : 'suspended';

    if (isFirebaseConfigured) {
      if (!auth?.currentUser) throw new Error('Super Admin authentication required.');
      // Optimistically update UI immediately, revert if API call fails
      setOrganizations((prev) =>
        prev.map((o) => (o.slug === clean ? { ...o, status: nextStatus } : o))
      );
      try {
        await callAdminApi('manageSchoolStatus', {
          slug: clean,
          subAction: nextStatus === 'active' ? 'activate' : 'suspend',
          orgName: current.name,
          adminEmail: current.adminEmail,
        });
      } catch (err) {
        setOrganizations((prev) =>
          prev.map((o) => (o.slug === clean ? { ...o, status: current.status } : o))
        );
        throw err;
      }
      return;
    }
    const nextOrgs = organizations.map((o) =>
      o.slug === clean ? { ...o, status: nextStatus } : o
    );
    localStorage.setItem(ORGS_STORAGE_KEY, JSON.stringify(nextOrgs));
    setOrganizations(nextOrgs);
  };

  const resetSchoolAdminPassword = async (slug: string, newPassword: string) => {
    const clean = sanitizeSlug(slug);
    if (isFirebaseConfigured) {
      if (!auth?.currentUser) throw new Error('Super Admin authentication required.');
      await callAdminApi('resetSchoolAdminPassword', { slug: clean, newPassword });
      return;
    }
    throw new Error('Firebase Auth must be configured to reset passwords.');
  };

  const loginPortal = async (loginId: string, password: string): Promise<PortalSession> => {
    const cleanId = loginId.trim().toLowerCase();

    if (unknownSchoolSlug) {
      throw new Error(`School "/${unknownSchoolSlug}" is not registered.`);
    }

    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase Authentication is not configured in .env.local.');
    }

    if (!cleanId.includes('@')) {
      throw new Error('Please sign in using your registered email User ID.');
    }

    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, cleanId, password);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests') {
        throw new Error(
          'Too many failed sign-in attempts. Please wait a few minutes before trying again.'
        );
      }
      if (code === 'auth/user-disabled') {
        throw new Error('This account has been disabled. Contact your administrator.');
      }
      throw new Error('Invalid User ID or password.');
    }

    const token = await cred.user.getIdTokenResult(true);
    const claimRole = token.claims.role as PortalSession['role'] | undefined;
    const claimOrgSlug = (token.claims.orgSlug as string | null | undefined) ?? null;

    if (isRootPortal) {
      if (claimRole !== 'super_admin') {
        await signOut(auth);
        throw new Error(
          'This is the Super Admin portal (/). School users must sign in at their /schoolname URL.'
        );
      }
      const superSession: PortalSession = {
        role: 'super_admin',
        orgSlug: '__super_admin__',
        id: cred.user.uid,
        name: cred.user.displayName || 'Main Super Admin',
        loginId: cleanId,
      };
      setSession(superSession);
      return superSession;
    }

    if (claimRole === 'super_admin') {
      await signOut(auth);
      throw new Error('Super Admin signs in at the root URL (/) and cannot view school data.');
    }

    if (!claimRole || claimOrgSlug !== activeOrgSlug) {
      await signOut(auth);
      throw new Error(`This account does not belong to /${activeOrgSlug}.`);
    }

    if (activeOrg.status === 'suspended') {
      await signOut(auth);
      throw new Error(`"${activeOrg.name}" is currently suspended. Contact Main Super Admin.`);
    }

    const verifiedSession: PortalSession = {
      role: claimRole,
      orgSlug: activeOrgSlug,
      id: cred.user.uid,
      name: cred.user.displayName || cleanId.split('@')[0],
      loginId: cleanId,
      busId: (token.claims.busId as string | undefined) || undefined,
      driverId: (token.claims.driverId as string | undefined) || undefined,
      studentId: (token.claims.studentId as string | undefined) || undefined,
    };
    setSession(verifiedSession);
    return verifiedSession;
  };

  const logoutPortal = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth).catch(() => {});
    }
    localStorage.removeItem(PORTAL_SESSION_KEY);
    setSession(null);
  };

  const loginAdmin = async (email: string, password: string) => {
    await loginPortal(email, password);
  };

  const registerAdmin = async (name: string, email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (isFirebaseConfigured && auth && db) {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: name.trim() });
      await setDoc(doc(db, 'tenants', activeOrgSlug, 'admins', cred.user.uid), {
        id: cred.user.uid,
        name: name.trim(),
        email: cleanEmail,
        role: 'staff',
        createdAt: Date.now(),
      });
      return;
    }
    const accounts = getTenantAdminAccounts(activeOrgSlug);
    if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      throw new Error('An admin account with this email already exists.');
    }
    const nextAccount: StoredAccount = {
      id: `adm-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      password: '',
      role: 'staff',
      createdAt: Date.now(),
    };
    localStorage.setItem(
      getTenantAccountsKey(activeOrgSlug),
      JSON.stringify([...accounts, nextAccount])
    );
    const admSession: PortalSession = {
      role: 'admin',
      orgSlug: activeOrgSlug,
      id: nextAccount.id,
      name: nextAccount.name,
      loginId: nextAccount.email,
    };
    setSession(admSession);
  };

  const logoutAdmin = logoutPortal;

  // Strict per-school Firestore path helper: tenants/<activeOrgSlug>/<sub>/<id>
  const tenantDoc = (sub: string, id: string) => doc(db!, 'tenants', activeOrgSlug, sub, id);

  const updateSchool = async (nextSchool: SchoolConfig) => {
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('school', 'config'), nextSchool);
      return;
    }
    setSchool(nextSchool);
    persistLocal(currentLocalPayload({ school: nextSchool }));
  };

  const upsertLocal = <T extends { id: string }>(list: T[], item: T): T[] => {
    const exists = list.some((x) => x.id === item.id);
    return exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
  };

  const saveLevel = async (level: TransportLevel) => {
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('transportLevels', level.id), level);
      return;
    }
    const next = upsertLocal(levels, level);
    setLevels(next);
    persistLocal(currentLocalPayload({ levels: next }));
  };

  const deleteLevel = async (id: string) => {
    if (isFirebaseConfigured && db) {
      await deleteDoc(tenantDoc('transportLevels', id));
      return;
    }
    const next = levels.filter((x) => x.id !== id);
    setLevels(next);
    persistLocal(currentLocalPayload({ levels: next }));
  };

  const saveDriver = async (driver: Driver, portalPassword?: string) => {
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('drivers', driver.id), driver);
      await setDoc(tenantDoc('driverPublic', driver.id), {
        id: driver.id,
        name: driver.name,
        phone: driver.phone,
        assignedBusId: driver.assignedBusId || null,
      });
      if (auth?.currentUser && driver.username?.includes('@')) {
        await callAdminApi('provisionSchoolUser', {
          orgSlug: activeOrgSlug,
          role: 'driver',
          email: driver.username,
          name: driver.name,
          ...(portalPassword ? { password: portalPassword } : {}),
          busId: driver.assignedBusId,
          entityId: driver.id,
          active: driver.active,
        }).catch(() => {});
      }
      return;
    }
    const next = upsertLocal(drivers, driver);
    setDrivers(next);
    persistLocal(currentLocalPayload({ drivers: next }));
  };

  const deleteDriver = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    // FUN-03: Block deleting a driver while they have an active running trip
    const runningTrip = trips.find((t) => t.driverId === id && t.status === 'running');
    if (runningTrip) {
      return {
        ok: false,
        error: 'Cannot delete driver while a trip is actively running. End the active trip first.',
      };
    }
    const target = drivers.find((x) => x.id === id);
    const nextDrivers = drivers.filter((x) => x.id !== id);
    const nextBuses = buses.map((b) => (b.driverId === id ? { ...b, driverId: undefined } : b));
    if (isFirebaseConfigured && db) {
      await deleteDoc(tenantDoc('drivers', id));
      await deleteDoc(tenantDoc('driverPublic', id)).catch(() => {});
      await Promise.all(nextBuses.map((b) => setDoc(tenantDoc('buses', b.id), b)));
      if (auth?.currentUser && target?.username?.includes('@')) {
        await callAdminApi('revokeSchoolUser', {
          orgSlug: activeOrgSlug,
          email: target.username,
        }).catch(() => {});
      }
      return { ok: true };
    }
    setDrivers(nextDrivers);
    setBuses(nextBuses);
    persistLocal(currentLocalPayload({ drivers: nextDrivers, buses: nextBuses }));
    return { ok: true };
  };

  const saveBus = async (bus: Bus): Promise<{ ok: boolean; error?: string }> => {
    // SAF-03: Block assigning a driver with an expired driving license
    if (bus.driverId) {
      const drv = drivers.find((d) => d.id === bus.driverId);
      if (drv?.licenseExpiry && new Date(`${drv.licenseExpiry}T23:59:59`).getTime() < Date.now()) {
        return {
          ok: false,
          error: `Cannot assign ${drv.name}: driving license expired on ${drv.licenseExpiry}.`,
        };
      }
    }
    // FUN-03: Block lowering bus capacity below currently assigned student count
    const assignedCount = students.filter((s) => s.busId === bus.id).length;
    if (bus.capacity < assignedCount) {
      return {
        ok: false,
        error: `Cannot reduce capacity to ${bus.capacity}: ${assignedCount} student(s) are currently assigned to ${bus.busNumber}.`,
      };
    }
    // Ensure a driver is only assigned to one bus at a time
    const nextBuses = upsertLocal(buses, bus).map((b) => {
      if (bus.driverId && b.id !== bus.id && b.driverId === bus.driverId) {
        return { ...b, driverId: undefined };
      }
      return b;
    });
    const nextDrivers = drivers.map((d) => {
      if (d.id === bus.driverId) return { ...d, assignedBusId: bus.id };
      if (d.assignedBusId === bus.id && d.id !== bus.driverId) {
        return { ...d, assignedBusId: undefined };
      }
      return d;
    });

    if (isFirebaseConfigured && db) {
      await Promise.all([
        ...nextBuses.map((b) => setDoc(tenantDoc('buses', b.id), b)),
        ...nextDrivers.map((d) => setDoc(tenantDoc('drivers', d.id), d)),
      ]);
      return { ok: true };
    }
    setBuses(nextBuses);
    setDrivers(nextDrivers);
    persistLocal(currentLocalPayload({ buses: nextBuses, drivers: nextDrivers }));
    return { ok: true };
  };

  const deleteBus = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    // FUN-03: Block deleting a bus while a trip is actively running
    const runningTrip = trips.find((t) => t.busId === id && t.status === 'running');
    if (runningTrip) {
      return {
        ok: false,
        error: 'Cannot delete bus while a trip is actively running. End the active trip first.',
      };
    }
    const nextBuses = buses.filter((x) => x.id !== id);
    const nextStudents = students.map((s) => (s.busId === id ? { ...s, busId: undefined } : s));
    const nextDrivers = drivers.map((d) =>
      d.assignedBusId === id ? { ...d, assignedBusId: undefined } : d
    );
    if (isFirebaseConfigured && db) {
      await deleteDoc(tenantDoc('buses', id));
      await Promise.all([
        ...nextStudents.map((s) => setDoc(tenantDoc('students', s.id), s)),
        ...nextDrivers.map((d) => setDoc(tenantDoc('drivers', d.id), d)),
      ]);
      return { ok: true };
    }
    setBuses(nextBuses);
    setStudents(nextStudents);
    setDrivers(nextDrivers);
    persistLocal(
      currentLocalPayload({ buses: nextBuses, students: nextStudents, drivers: nextDrivers })
    );
    return { ok: true };
  };

  const saveRoute = async (route: Route) => {
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('routes', route.id), route);
      return;
    }
    const next = upsertLocal(routes, route);
    setRoutes(next);
    persistLocal(currentLocalPayload({ routes: next }));
  };

  const deleteRoute = async (id: string): Promise<{ ok: boolean; error?: string }> => {
    // FUN-03: Block deleting a route while a trip is actively running
    const runningTrip = trips.find((t) => t.routeId === id && t.status === 'running');
    if (runningTrip) {
      return {
        ok: false,
        error: 'Cannot delete route while a trip is actively running. End the active trip first.',
      };
    }
    const nextRoutes = routes.filter((x) => x.id !== id);
    const nextBuses = buses.map((b) => (b.routeId === id ? { ...b, routeId: undefined } : b));
    const nextStudents = students.map((s) =>
      s.routeId === id ? { ...s, routeId: undefined, pickupStopId: undefined } : s
    );
    if (isFirebaseConfigured && db) {
      await deleteDoc(tenantDoc('routes', id));
      await Promise.all([
        ...nextBuses.map((b) => setDoc(tenantDoc('buses', b.id), b)),
        ...nextStudents.map((s) => setDoc(tenantDoc('students', s.id), s)),
      ]);
      return { ok: true };
    }
    setRoutes(nextRoutes);
    setBuses(nextBuses);
    setStudents(nextStudents);
    persistLocal(
      currentLocalPayload({ routes: nextRoutes, buses: nextBuses, students: nextStudents })
    );
    return { ok: true };
  };

  const saveStudent = async (
    student: Student,
    portalPassword?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (student.busId) {
      const targetBus = buses.find((b) => b.id === student.busId);
      if (targetBus) {
        const currentCount = students.filter(
          (s) => s.busId === targetBus.id && s.id !== student.id
        ).length;
        if (currentCount >= targetBus.capacity) {
          return {
            ok: false,
            error: `${targetBus.busNumber} is at full capacity (${targetBus.capacity}/${targetBus.capacity} seats).`,
          };
        }
      }
    }

    // FUN-04: Sync mid-trip student bus reassignments into active running trips
    const prevStudent = students.find((s) => s.id === student.id);
    const affectedRunningTrips = trips.filter(
      (t) =>
        t.status === 'running' &&
        ((student.busId && t.busId === student.busId && !t.attendance[student.id]) ||
          (prevStudent?.busId &&
            prevStudent.busId !== student.busId &&
            t.busId === prevStudent.busId &&
            t.attendance[student.id]?.status === 'waiting'))
    );

    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('students', student.id), student);
      if (affectedRunningTrips.length > 0) {
        await Promise.all(
          affectedRunningTrips.map((t) => {
            const nextAtt = { ...t.attendance };
            if (student.busId && t.busId === student.busId) {
              nextAtt[student.id] = { studentId: student.id, status: 'waiting' };
            } else {
              delete nextAtt[student.id];
            }
            return setDoc(tenantDoc('trips', t.id), { ...t, attendance: nextAtt });
          })
        );
      }
      if (auth?.currentUser && student.loginId?.includes('@')) {
        await callAdminApi('provisionSchoolUser', {
          orgSlug: activeOrgSlug,
          role: 'student',
          email: student.loginId,
          name: student.name,
          ...(portalPassword ? { password: portalPassword } : {}),
          busId: student.busId,
          entityId: student.id,
          active: true,
        }).catch(() => {});
      }
      return { ok: true };
    }
    const next = upsertLocal(students, student);
    setStudents(next);
    persistLocal(currentLocalPayload({ students: next }));
    return { ok: true };
  };

  const bulkImportStudents = async (items: Student[]) => {
    if (isFirebaseConfigured && db) {
      await Promise.all(items.map((st) => setDoc(tenantDoc('students', st.id), st)));
      return { imported: items.length };
    }
    const next = [...students];
    items.forEach((item) => {
      const idx = next.findIndex((s) => s.admissionNo === item.admissionNo);
      if (idx >= 0) next[idx] = { ...next[idx], ...item, id: next[idx].id };
      else next.push(item);
    });
    setStudents(next);
    persistLocal(currentLocalPayload({ students: next }));
    return { imported: items.length };
  };

  const deleteStudent = async (id: string) => {
    const target = students.find((x) => x.id === id);
    const studentReqs = pickupRequests.filter((r) => r.studentId === id);
    const affectedTrips = trips.filter((t) => Boolean(t.attendance[id]));
    if (isFirebaseConfigured && db) {
      await deleteDoc(tenantDoc('students', id));
      await Promise.all([
        ...studentReqs.map((r) => deleteDoc(tenantDoc('pickupRequests', r.id)).catch(() => {})),
        ...affectedTrips.map((t) => {
          const nextAtt = { ...t.attendance };
          delete nextAtt[id];
          return setDoc(tenantDoc('trips', t.id), { ...t, attendance: nextAtt }).catch(() => {});
        }),
      ]);
      if (auth?.currentUser && target?.loginId?.includes('@')) {
        await callAdminApi('revokeSchoolUser', {
          orgSlug: activeOrgSlug,
          email: target.loginId,
        }).catch(() => {});
      }
      if (auth?.currentUser) {
        await callAdminApi('logAuditEvent', {
          orgSlug: activeOrgSlug,
          eventType: 'eraseStudentData',
          detail: `Erased student ${target?.admissionNo || id} and associated attendance/requests`,
        }).catch(() => {});
      }
      return;
    }
    const nextStudents = students.filter((x) => x.id !== id);
    const nextReqs = pickupRequests.filter((r) => r.studentId !== id);
    const nextTrips = trips.map((t) => {
      if (!t.attendance[id]) return t;
      const nextAtt = { ...t.attendance };
      delete nextAtt[id];
      return { ...t, attendance: nextAtt };
    });
    setStudents(nextStudents);
    setPickupRequests(nextReqs);
    setTrips(nextTrips);
    persistLocal(
      currentLocalPayload({ students: nextStudents, pickupRequests: nextReqs, trips: nextTrips })
    );
  };

  const recordParentalConsent = async (studentId: string, consent: ParentalConsentRecord) => {
    if (isFirebaseConfigured && db) {
      await updateDoc(tenantDoc('students', studentId), { parentalConsent: consent });
      return;
    }
    const next = students.map((s) =>
      s.id === studentId ? { ...s, parentalConsent: consent } : s
    );
    setStudents(next);
    persistLocal(currentLocalPayload({ students: next }));
  };

  const submitPickupChangeRequest = async (
    req: Omit<PickupChangeRequest, 'id' | 'status' | 'createdAt'>
  ) => {
    const item: PickupChangeRequest = {
      ...req,
      id: `pcr-${Date.now()}`,
      status: 'pending',
      createdAt: Date.now(),
    };
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('pickupRequests', item.id), item);
      return;
    }
    const next = [item, ...pickupRequests];
    setPickupRequests(next);
    persistLocal(currentLocalPayload({ pickupRequests: next }));
  };

  const reviewPickupChangeRequest = async (
    id: string,
    decision: 'approved' | 'rejected'
  ) => {
    const req = pickupRequests.find((r) => r.id === id);
    if (!req) return;
    const updatedReq: PickupChangeRequest = { ...req, status: decision };

    let nextStudents = students;
    if (decision === 'approved') {
      const st = students.find((s) => s.id === req.studentId);
      if (st) {
        const updatedStudent: Student = {
          ...st,
          name: req.newStudentName?.trim() || st.name,
          parentName: req.newParentName?.trim() || st.parentName,
          parentPhone: req.newParentPhone?.trim() || st.parentPhone,
          emergencyPhone:
            req.newEmergencyPhone !== undefined
              ? req.newEmergencyPhone.trim() || undefined
              : st.emergencyPhone,
          homeAddress: req.newAddress?.trim() || st.homeAddress,
          pickupLat: req.newLat !== undefined ? req.newLat : st.pickupLat,
          pickupLng: req.newLng !== undefined ? req.newLng : st.pickupLng,
        };
        if (isFirebaseConfigured && db) {
          await setDoc(tenantDoc('students', updatedStudent.id), updatedStudent);
        } else {
          nextStudents = upsertLocal(students, updatedStudent);
          setStudents(nextStudents);
        }
      }
    }

    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('pickupRequests', id), updatedReq);
      return;
    }
    const nextReqs = upsertLocal(pickupRequests, updatedReq);
    setPickupRequests(nextReqs);
    persistLocal(
      currentLocalPayload({
        pickupRequests: nextReqs,
        students: nextStudents,
      })
    );
  };

  const startTrip = async (busId: string, type: TripType): Promise<Trip | null> => {
    const bus = buses.find((b) => b.id === busId);
    if (!bus) return null;
    // SAF-03: Block starting duty if assigned driver's license is expired
    if (bus.driverId) {
      const drv = drivers.find((d) => d.id === bus.driverId);
      if (drv?.licenseExpiry && new Date(`${drv.licenseExpiry}T23:59:59`).getTime() < Date.now()) {
        return null;
      }
    }

    const existing = trips.find(
      (t) => t.busId === busId && t.type === type && t.status === 'running'
    );
    if (existing) return existing;

    const routeStudents = students.filter(
      (s) => s.busId === busId || (bus.routeId && s.routeId === bus.routeId)
    );
    const attendance: Record<string, StudentTripAttendance> = {};
    routeStudents.forEach((s) => {
      attendance[s.id] = { studentId: s.id, status: 'waiting' };
    });

    const newTrip: Trip = {
      id: `trp-${Date.now()}`,
      busId,
      driverId: bus.driverId || '',
      routeId: bus.routeId || '',
      type,
      status: 'running',
      startedAt: Date.now(),
      safetyConfirmed: false,
      attendance,
    };

    const startLat = bus.liveLocation?.lat ?? school.lat + 0.006;
    const startLng = bus.liveLocation?.lng ?? school.lng - 0.005;
    const updatedBus: Bus = {
      ...bus,
      status: 'running',
      liveLocation: { lat: startLat, lng: startLng, updatedAt: Date.now(), speedKmh: 24 },
    };

    if (isFirebaseConfigured && db) {
      // FUN-06 + TC-03: Stamp serverTimestamp() and update ONLY status/liveLocation on bus doc
      await setDoc(tenantDoc('trips', newTrip.id), {
        ...newTrip,
        serverStartedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
      await updateDoc(tenantDoc('buses', updatedBus.id), {
        status: updatedBus.status,
        liveLocation: updatedBus.liveLocation,
      });
      return newTrip;
    }

    const nextTrips = [newTrip, ...trips];
    const nextBuses = upsertLocal(buses, updatedBus);
    setTrips(nextTrips);
    setBuses(nextBuses);
    persistLocal(currentLocalPayload({ trips: nextTrips, buses: nextBuses }));
    return newTrip;
  };

  const markStudentAttendance = async (
    tripId: string,
    studentId: string,
    status: AttendanceStatus,
    lat?: number,
    lng?: number
  ) => {
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) return;
    const prev = trip.attendance[studentId] || { studentId, status: 'waiting' };
    const now = Date.now();
    let updatedAtt: StudentTripAttendance;
    if (status === 'waiting') {
      updatedAtt = { studentId, status: 'waiting' };
    } else if (status === 'absent') {
      updatedAtt = { studentId, status: 'absent' };
    } else if (status === 'boarded') {
      updatedAtt = {
        studentId,
        status: 'boarded',
        inTime: prev.inTime ?? now,
        inLat: prev.inLat ?? lat ?? school.lat,
        inLng: prev.inLng ?? lng ?? school.lng,
      };
    } else {
      updatedAtt = {
        ...prev,
        status: 'dropped',
        outTime: now,
        outLat: lat ?? school.lat,
        outLng: lng ?? school.lng,
      };
    }

    const updatedTrip: Trip = {
      ...trip,
      attendance: { ...trip.attendance, [studentId]: updatedAtt },
    };

    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('trips', tripId), {
        ...updatedTrip,
        serverUpdatedAt: serverTimestamp(),
      });
      return;
    }
    const nextTrips = upsertLocal(trips, updatedTrip);
    setTrips(nextTrips);
    persistLocal(currentLocalPayload({ trips: nextTrips }));
  };

  const endTripWithSafety = async (tripId: string) => {
    const trip = trips.find((t) => t.id === tripId);
    if (!trip) return;
    const updatedTrip: Trip = {
      ...trip,
      status: 'ended',
      endedAt: Date.now(),
      safetyConfirmed: true,
    };

    const bus = buses.find((b) => b.id === trip.busId);
    const updatedBus = bus
      ? {
          ...bus,
          status: 'ended' as const,
          liveLocation: bus.liveLocation
            ? { ...bus.liveLocation, gpsActive: false }
            : undefined,
        }
      : null;

    if (isFirebaseConfigured && db) {
      // LEG-03 + FUN-06 + TC-05: Stamp 30-day TTL, serverTimestamp(), and update ONLY status/liveLocation
      const ttlExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await setDoc(tenantDoc('trips', tripId), {
        ...updatedTrip,
        ttlExpiresAt,
        serverEndedAt: serverTimestamp(),
        serverUpdatedAt: serverTimestamp(),
      });
      if (updatedBus) {
        await updateDoc(tenantDoc('buses', updatedBus.id), {
          status: updatedBus.status,
          ...(updatedBus.liveLocation ? { liveLocation: updatedBus.liveLocation } : {}),
        });
      }
      return;
    }

    const nextTrips = upsertLocal(trips, updatedTrip);
    const nextBuses = updatedBus ? upsertLocal(buses, updatedBus) : buses;
    setTrips(nextTrips);
    setBuses(nextBuses);
    persistLocal(currentLocalPayload({ trips: nextTrips, buses: nextBuses }));
  };

  const reassignRouteToBackupBus = async (routeId: string, newBusId: string) => {
    const failedBus = buses.find((b) => b.routeId === routeId && b.id !== newBusId);
    const fallbackLoc = failedBus?.liveLocation ?? {
      lat: school.lat + 0.004,
      lng: school.lng + 0.003,
      updatedAt: Date.now(),
      speedKmh: 20,
    };
    const nextBuses = buses.map((b) => {
      if (b.id === newBusId) {
        return {
          ...b,
          routeId,
          status: 'running' as const,
          liveLocation: b.liveLocation ?? fallbackLoc,
        };
      }
      if (b.routeId === routeId && b.id !== newBusId) {
        return { ...b, routeId: undefined, status: 'ended' as const };
      }
      return b;
    });
    const nextStudents = students.map((s) =>
      s.routeId === routeId ? { ...s, busId: newBusId } : s
    );
    const nextTrips = trips.map((t) =>
      t.routeId === routeId && t.status === 'running' ? { ...t, busId: newBusId } : t
    );

    if (isFirebaseConfigured && db) {
      await Promise.all([
        ...nextBuses.map((b) => setDoc(tenantDoc('buses', b.id), b)),
        ...nextStudents.map((s) => setDoc(tenantDoc('students', s.id), s)),
        ...nextTrips.map((t) => setDoc(tenantDoc('trips', t.id), t)),
      ]);
      return;
    }

    setBuses(nextBuses);
    setStudents(nextStudents);
    setTrips(nextTrips);
    persistLocal(
      currentLocalPayload({ buses: nextBuses, students: nextStudents, trips: nextTrips })
    );
  };

  const reportDriverIncident = async (
    busId: string,
    driverName: string,
    type: 'sos' | 'breakdown' | 'delay',
    note: string,
    lat: number,
    lng: number
  ) => {
    const bus = buses.find((b) => b.id === busId);
    const prefix =
      type === 'sos'
        ? 'SOS EMERGENCY'
        : type === 'breakdown'
        ? 'BUS BREAKDOWN'
        : 'TRAFFIC DELAY';
    const alert: AlertItem = {
      id: `alt-${type}-${Date.now()}`,
      busId,
      type,
      message: `${prefix} from ${bus?.busNumber || 'Bus'} (${driverName})${
        note ? `: ${note}` : ''
      } at ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      createdAt: Date.now(),
      resolved: false,
    };
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('alerts', alert.id), alert);
      // SAF-01: Trigger out-of-app server-side SOS escalation (audit log + webhook/SMS/call)
      if (type === 'sos' && auth?.currentUser) {
        callAdminApi('notifySos', {
          orgSlug: activeOrgSlug,
          busNumber: bus?.busNumber || 'Bus',
          driverName,
          message: alert.message,
          lat,
          lng,
        }).catch(() => {});
      }
      return;
    }
    const next = [alert, ...alerts];
    setAlerts(next);
    persistLocal(currentLocalPayload({ alerts: next }));
  };

  const triggerDriverSos = async (
    busId: string,
    driverName: string,
    lat: number,
    lng: number
  ) => {
    await reportDriverIncident(busId, driverName, 'sos', '', lat, lng);
  };

  const resolveAlert = async (id: string) => {
    const target = alerts.find((a) => a.id === id);
    if (!target) return;
    const updated = { ...target, resolved: true };
    if (isFirebaseConfigured && db) {
      await setDoc(tenantDoc('alerts', id), updated);
      return;
    }
    const next = upsertLocal(alerts, updated);
    setAlerts(next);
    persistLocal(currentLocalPayload({ alerts: next }));
  };

  const updateBusLiveLocation = async (
    busId: string,
    lat: number,
    lng: number,
    status?: Bus['status'],
    speedKmh?: number,
    accuracyMeters?: number,
    gpsActive?: boolean
  ) => {
    const target = buses.find((b) => b.id === busId);
    if (!target) return;
    const nextStatus = status ?? target.status;
    const nextLiveLocation: NonNullable<Bus['liveLocation']> = {
      lat,
      lng,
      updatedAt: Date.now(),
      ...(speedKmh !== undefined
        ? { speedKmh }
        : target.liveLocation?.speedKmh !== undefined
        ? { speedKmh: target.liveLocation.speedKmh }
        : {}),
      ...(accuracyMeters !== undefined
        ? { accuracyMeters }
        : target.liveLocation?.accuracyMeters !== undefined
        ? { accuracyMeters: target.liveLocation.accuracyMeters }
        : {}),
      ...(gpsActive !== undefined
        ? { gpsActive }
        : target.liveLocation?.gpsActive !== undefined
        ? { gpsActive: target.liveLocation.gpsActive }
        : {}),
    };
    // SAF-02: Automated safety alerts while running (sustained overspeed >40 km/h >15s, off-route >500m, long-stop >5m)
    const nowMs = Date.now();
    if (nextStatus === 'running') {
      // 1) Sustained overspeed (>40 km/h for >15 seconds)
      if (speedKmh !== undefined && speedKmh > 40) {
        const since = overspeedSinceRef.current.get(busId) ?? nowMs;
        if (!overspeedSinceRef.current.has(busId)) overspeedSinceRef.current.set(busId, since);
        const lastAt = lastOverspeedAlertRef.current.get(busId) || 0;
        if (nowMs - since >= 15_000 && nowMs - lastAt > 5 * 60 * 1000) {
          lastOverspeedAlertRef.current.set(busId, nowMs);
          const speedAlert: AlertItem = {
            id: `alt-overspeed-${nowMs}`,
            busId,
            type: 'overspeed',
            message: `OVERSPEED (${speedKmh} km/h > 40 km/h CBSE limit for >15s) on ${target.busNumber} at ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            createdAt: nowMs,
            resolved: false,
          };
          if (isFirebaseConfigured && db) {
            setDoc(tenantDoc('alerts', speedAlert.id), speedAlert).catch(() => {});
          }
        }
      } else {
        overspeedSinceRef.current.delete(busId);
      }

      // 2) Route deviation (>500m from nearest route stop / campus for >30s)
      const busRoute = routes.find((r) => r.id === target.routeId);
      const routePoints: { lat: number; lng: number }[] = [
        { lat: school.lat, lng: school.lng },
        ...(busRoute?.stops.map((sp) => ({ lat: sp.lat, lng: sp.lng })) || []),
      ];
      if (routePoints.length > 1) {
        const minDistKm = Math.min(
          ...routePoints.map((pt) => getDistanceKm(lat, lng, pt.lat, pt.lng))
        );
        if (minDistKm > 0.5) {
          const offSince = offRouteSinceRef.current.get(busId) ?? nowMs;
          if (!offRouteSinceRef.current.has(busId)) offRouteSinceRef.current.set(busId, offSince);
          const lastOff = lastOffRouteAlertRef.current.get(busId) || 0;
          if (nowMs - offSince >= 30_000 && nowMs - lastOff > 5 * 60 * 1000) {
            lastOffRouteAlertRef.current.set(busId, nowMs);
            const offAlert: AlertItem = {
              id: `alt-offroute-${nowMs}`,
              busId,
              type: 'off_route',
              message: `ROUTE DEVIATION (${minDistKm.toFixed(2)} km off route) on ${target.busNumber} at ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
              createdAt: nowMs,
              resolved: false,
            };
            if (isFirebaseConfigured && db) {
              setDoc(tenantDoc('alerts', offAlert.id), offAlert).catch(() => {});
            }
          }
        } else {
          offRouteSinceRef.current.delete(busId);
        }
      }

      // 3) Unscheduled long-stop (>5 min within 40m radius away from campus)
      const distSchoolKm = getDistanceKm(lat, lng, school.lat, school.lng);
      const anchor = stopAnchorRef.current.get(busId);
      if (!anchor || getDistanceKm(lat, lng, anchor.lat, anchor.lng) > 0.04) {
        stopAnchorRef.current.set(busId, { lat, lng, since: nowMs });
      } else if (distSchoolKm > 0.3 && nowMs - anchor.since >= 5 * 60 * 1000) {
        const lastStop = lastLongStopAlertRef.current.get(busId) || 0;
        if (nowMs - lastStop > 10 * 60 * 1000) {
          lastLongStopAlertRef.current.set(busId, nowMs);
          const stopAlert: AlertItem = {
            id: `alt-longstop-${nowMs}`,
            busId,
            type: 'long_stop',
            message: `LONG STOP (>5 min stationary mid-trip) on ${target.busNumber} at ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
            createdAt: nowMs,
            resolved: false,
          };
          if (isFirebaseConfigured && db) {
            setDoc(tenantDoc('alerts', stopAlert.id), stopAlert).catch(() => {});
          }
        }
      }
    } else {
      overspeedSinceRef.current.delete(busId);
      offRouteSinceRef.current.delete(busId);
      stopAnchorRef.current.delete(busId);
    }
    // OPS-01 + TC-03: Single-document updateDoc (1 write/ping, complies with driver Firestore Rules)
    if (isFirebaseConfigured && db) {
      await updateDoc(tenantDoc('buses', busId), {
        status: nextStatus,
        liveLocation: nextLiveLocation,
      });
      return;
    }
    const nextBuses = upsertLocal(buses, {
      ...target,
      status: nextStatus,
      liveLocation: nextLiveLocation,
    });
    setBuses(nextBuses);
    persistLocal(currentLocalPayload({ buses: nextBuses }));
  };

  const setBusGpsActive = async (busId: string, gpsActive: boolean) => {
    const target = buses.find((b) => b.id === busId);
    if (!target) return;
    const nextLiveLocation: NonNullable<Bus['liveLocation']> = target.liveLocation
      ? { ...target.liveLocation, gpsActive }
      : {
          lat: school.lat,
          lng: school.lng,
          updatedAt: Date.now(),
          gpsActive,
        };
    // OPS-01 + TC-03: Single-document updateDoc (complies with driver Firestore Rules)
    if (isFirebaseConfigured && db) {
      await updateDoc(tenantDoc('buses', busId), {
        liveLocation: nextLiveLocation,
      });
      return;
    }
    const nextBuses = upsertLocal(buses, {
      ...target,
      liveLocation: nextLiveLocation,
    });
    setBuses(nextBuses);
    persistLocal(currentLocalPayload({ buses: nextBuses }));
  };

  return (
    <TransportContext.Provider
      value={{
        isCloudSync: isFirebaseConfigured,
        authLoading,
        isRootPortal,
        unknownSchoolSlug,
        organizations,
        activeOrg,
        session,
        adminUser,
        school,
        levels,
        drivers,
        buses,
        routes,
        students,
        trips,
        pickupRequests,
        alerts,
        switchOrganization,
        registerOrganization,
        deleteOrganization,
        toggleOrganizationStatus,
        resetSchoolAdminPassword,
        loginPortal,
        logoutPortal,
        loginAdmin,
        registerAdmin,
        logoutAdmin,
        updateSchool,
        saveLevel,
        deleteLevel,
        saveDriver,
        deleteDriver,
        saveBus,
        deleteBus,
        saveRoute,
        deleteRoute,
        saveStudent,
        bulkImportStudents,
        deleteStudent,
        recordParentalConsent,
        submitPickupChangeRequest,
        reviewPickupChangeRequest,
        startTrip,
        markStudentAttendance,
        endTripWithSafety,
        reassignRouteToBackupBus,
        triggerDriverSos,
        reportDriverIncident,
        resolveAlert,
        updateBusLiveLocation,
        setBusGpsActive,
      }}
    >
      {children}
    </TransportContext.Provider>
  );
};

export function useTransport() {
  const ctx = useContext(TransportContext);
  if (!ctx) throw new Error('useTransport must be used within TransportProvider');
  return ctx;
}
