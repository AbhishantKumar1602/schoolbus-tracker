import { createHmac, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import {
  getAuth,
  type Auth,
  type DecodedIdToken,
  type UpdateRequest,
  type UserRecord,
} from 'firebase-admin/auth';
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore';

type UserRole = 'super_admin' | 'admin' | 'driver' | 'student';

interface CustomClaims {
  role: UserRole;
  orgSlug: string | null;
  busId?: string;
  busIds?: string[];
  driverId?: string;
  studentId?: string;
  studentIds?: string[];
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// SEC-05 / SEC-07: Lightweight sliding-window rate limiter (per serverless instance)
const rateLimitBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateLimitBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= maxRequests) {
    rateLimitBuckets.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitBuckets.set(key, timestamps);
  if (rateLimitBuckets.size > 5000) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (v.length === 0 || v[v.length - 1] <= cutoff) {
        rateLimitBuckets.delete(k);
      }
    }
  }
  return true;
}

function getClientIp(req: IncomingMessage): string {
  const xff = String(req.headers['x-forwarded-for'] || '').trim();
  if (xff) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

const WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'admin123',
  'school123',
  'driver123',
  'student123',
]);

function isStrongEnoughPassword(pw: string): boolean {
  if (pw.length < 8) return false;
  if (WEAK_PASSWORDS.has(pw.toLowerCase())) return false;
  return true;
}

const DEFAULT_EMAIL_DOMAIN = (process.env.DEFAULT_EMAIL_DOMAIN || 'schoolbus.internal').trim();
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const AIS140_OVERSPEED_KMH = 40;
const AIS140_ALERT_COOLDOWN_MS = 2 * 60 * 1000;
const ais140OverspeedCooldown = new Map<string, number>();

// SEC-06: Include every tenant subcollection (including announcements)
const TENANT_SUBCOLLECTIONS = [
  'school',
  'transportLevels',
  'routes',
  'buses',
  'drivers',
  'driverPublic',
  'students',
  'trips',
  'tripAttendance',
  'pickupRequests',
  'alerts',
  'auditLogs',
  'announcements',
];

async function deleteCollectionInBatches(db: Firestore, colPath: string) {
  const colRef = db.collection(colPath);
  while (true) {
    const snap = await colRef.limit(300).get();
    if (snap.empty) break;
    const batch = db.batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

// SEC-03: Suspend/reactivate/revoke ALL tenant users (admin + drivers + parents)
async function setTenantUsersDisabled(
  db: Firestore,
  fbAuth: Auth,
  slug: string,
  adminUid: string | undefined,
  disabled: boolean
) {
  if (adminUid) {
    await fbAuth.updateUser(adminUid, { disabled }).catch(() => {});
    if (disabled) {
      await fbAuth.revokeRefreshTokens(adminUid).catch(() => {});
    }
  }
  const [drvSnap, stuSnap] = await Promise.all([
    db.collection('tenants').doc(slug).collection('drivers').get(),
    db.collection('tenants').doc(slug).collection('students').get(),
  ]);
  const emails = new Set<string>();
  drvSnap.forEach((d) => {
    const u = String(d.data()?.username || '').trim().toLowerCase();
    if (u.includes('@')) emails.add(u);
  });
  stuSnap.forEach((s) => {
    const u = String(s.data()?.loginId || '').trim().toLowerCase();
    if (u.includes('@')) emails.add(u);
  });
  const emailList = Array.from(emails);
  // Batch lookup (up to 100 emails/RPC) + parallel updates so large schools never time out
  for (let i = 0; i < emailList.length; i += 100) {
    const chunk = emailList.slice(i, i + 100);
    try {
      const lookup = await fbAuth.getUsers(chunk.map((email) => ({ email })));
      const targets = lookup.users.filter((uRec) => {
        const claims = (uRec.customClaims || {}) as Partial<CustomClaims>;
        return claims.orgSlug === slug && claims.role !== 'super_admin';
      });
      for (let j = 0; j < targets.length; j += 20) {
        await Promise.all(
          targets.slice(j, j + 20).map(async (uRec) => {
            await fbAuth.updateUser(uRec.uid, { disabled }).catch(() => {});
            if (disabled) {
              await fbAuth.revokeRefreshTokens(uRec.uid).catch(() => {});
            }
          })
        );
      }
    } catch {
      // ignore batch lookup failures for missing users
    }
  }
}

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

function initAdmin() {
  const existing = typeof getApps === 'function' ? getApps() : [];
  if (Array.isArray(existing) && existing.length > 0) return;

  const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!rawEnv || !rawEnv.trim()) {
    throw new Error('Server missing FIREBASE_SERVICE_ACCOUNT_JSON environment variable.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawEnv.trim());
    if (typeof parsed === 'string') {
      parsed = JSON.parse(parsed);
    }
  } catch {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the raw downloaded Firebase service account JSON file.'
    );
  }

  const obj = parsed as Record<string, unknown>;
  const projectId = String(obj.project_id || obj.projectId || '').trim();
  const clientEmail = String(obj.client_email || obj.clientEmail || '').trim();
  const rawPrivateKey = String(obj.private_key || obj.privateKey || '');
  const privateKey = rawPrivateKey.includes('\\n')
    ? rawPrivateKey.replace(/\\n/g, '\n')
    : rawPrivateKey;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      `FIREBASE_SERVICE_ACCOUNT_JSON is missing required fields (project_id: ${Boolean(
        projectId
      )}, client_email: ${Boolean(clientEmail)}, private_key: ${Boolean(privateKey)}).`
    );
  }

  const serviceAccount: ServiceAccount = {
    projectId,
    clientEmail,
    privateKey,
  };

  initializeApp({
    credential: cert(serviceAccount),
  });
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function parseJsonBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const MAX_BODY_BYTES = 128 * 1024; // 128 KB cap against payload DoS
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Request payload too large.');
    }
    chunks.push(buf);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const clientIp = getClientIp(req);
  if (!checkRateLimit(`ip:${clientIp}`, 120, 60_000)) {
    return res.status(429).json({ error: 'Too many requests. Please slow down.' });
  }

  try {
    initAdmin();
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Firebase Admin initialization failed.',
    });
  }

  const db = getFirestore();

  // SEC-05: AIS-140 Hardware GPS Telemetry Ingestion Webhook (mandatory timestamp, monotonic check, rate limit, server-side overspeed alert)
  const telemetryKey = String(req.headers['x-telemetry-key'] || '').trim();
  if (telemetryKey) {
    try {
      const expectedKey = process.env.AIS140_WEBHOOK_SECRET || '';
      if (!expectedKey || !safeEqual(telemetryKey, expectedKey)) {
        return res.status(403).json({ error: 'Invalid AIS-140 telemetry key.' });
      }
      let payload: Record<string, unknown>;
      try {
        payload = await parseJsonBody(req);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON telemetry payload.' });
      }
      const ts = Number(payload.timestamp);
      const nowMs = Date.now();
      if (
        payload.timestamp === undefined ||
        !Number.isFinite(ts) ||
        nowMs - ts > 2 * 60 * 1000 ||
        ts - nowMs > 60 * 1000
      ) {
        return res.status(400).json({
          error: 'Valid recent timestamp (within last 2 minutes) is required.',
        });
      }
      const orgSlug = sanitizeSlug(String(payload.orgSlug || ''));
      const busId = String(payload.busId || '').trim();
      const lat = Number(payload.lat);
      const lng = Number(payload.lng);
      const speedKmh = payload.speedKmh !== undefined ? Number(payload.speedKmh) : undefined;
      if (
        !orgSlug ||
        !busId ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        return res.status(400).json({ error: 'Valid orgSlug, busId, lat, and lng are required.' });
      }
      if (!checkRateLimit(`ais140:${orgSlug}:${busId}`, 15, 60_000)) {
        return res.status(429).json({ error: 'Bus telemetry rate limit exceeded.' });
      }
      const orgSnap = await db.collection('organizations').doc(orgSlug).get();
      if (!orgSnap.exists || orgSnap.data()?.status !== 'active') {
        return res.status(403).json({ error: 'School portal is not active.' });
      }
      const busRef = db.collection('tenants').doc(orgSlug).collection('buses').doc(busId);
      const busSnap = await busRef.get();
      if (!busSnap.exists) {
        return res.status(404).json({ error: 'Bus not found.' });
      }
      const busData = busSnap.data() as {
        busNumber?: string;
        liveLocation?: { updatedAt?: number };
      };
      const prevTs = busData.liveLocation?.updatedAt;
      if (typeof prevTs === 'number' && ts <= prevTs) {
        return res.status(409).json({ error: 'Out-of-order or replayed telemetry timestamp.' });
      }
      const clampedSpeed =
        speedKmh !== undefined && Number.isFinite(speedKmh)
          ? Math.max(0, Math.min(130, Math.round(speedKmh)))
          : undefined;
      await busRef.update({
        liveLocation: {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          updatedAt: ts,
          ...(clampedSpeed !== undefined ? { speedKmh: clampedSpeed } : {}),
          gpsActive: true,
          source: 'ais140_hardware',
        },
      });

      // Server-side overspeed alert (>40 km/h) for hardware telemetry
      if (clampedSpeed !== undefined && clampedSpeed > AIS140_OVERSPEED_KMH) {
        const cooldownKey = `${orgSlug}:${busId}`;
        const lastAlertAt = ais140OverspeedCooldown.get(cooldownKey) || 0;
        if (nowMs - lastAlertAt >= AIS140_ALERT_COOLDOWN_MS) {
          ais140OverspeedCooldown.set(cooldownKey, nowMs);
          const alertId = `alt-ais-speed-${busId}-${nowMs}`;
          await db
            .collection('tenants')
            .doc(orgSlug)
            .collection('alerts')
            .doc(alertId)
            .set({
              id: alertId,
              busId,
              type: 'overspeed',
              message: `AIS-140 Overspeed: ${busData.busNumber || busId} recorded ${clampedSpeed} km/h (limit ${AIS140_OVERSPEED_KMH} km/h).`,
              createdAt: nowMs,
              ttlExpiresAt: new Date(nowMs + THIRTY_DAYS_MS),
              resolved: false,
            });
        }
      }

      return res.status(200).json({ ok: true, orgSlug, busId, source: 'ais140_hardware' });
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Telemetry ingestion failed.',
      });
    }
  }

  const authHeader = String(req.headers.authorization || '');
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return res.status(401).json({ error: 'Missing Authorization Bearer token.' });
  }

  const fbAuth = getAuth();

  let decoded: DecodedIdToken;
  try {
    decoded = await fbAuth.verifyIdToken(idToken, true);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }

  if (!checkRateLimit(`uid:${decoded.uid}`, 60, 60_000)) {
    return res.status(429).json({ error: 'User rate limit exceeded. Please wait a minute.' });
  }

  let body: Record<string, unknown>;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid JSON request body.',
    });
  }

  const action = String(body.action || '');
  const callerRole = decoded.role as UserRole | undefined;
  const callerOrgSlug = (decoded.orgSlug as string | null | undefined) ?? null;

  try {
    if (action === 'bootstrapSuperAdmin') {
      if (process.env.DISABLE_SUPER_ADMIN_BOOTSTRAP === 'true') {
        return res.status(403).json({ error: 'Super Admin bootstrap is disabled.' });
      }
      const providedSecret = String(body.secret || '');
      const expectedSecret = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET || '';
      if (!expectedSecret || !safeEqual(providedSecret, expectedSecret)) {
        return res.status(403).json({ error: 'Invalid bootstrap secret.' });
      }
      const bootRef = db.collection('platformConfig').doc('bootstrap');
      const bootSnap = await bootRef.get();
      if (bootSnap.exists) {
        const bootData = bootSnap.data() as { bootstrapped?: boolean; superAdminUid?: string };
        if (bootData.bootstrapped && bootData.superAdminUid && bootData.superAdminUid !== decoded.uid) {
          return res.status(403).json({ error: 'Super Admin has already been bootstrapped.' });
        }
      }
      const claims: CustomClaims = { role: 'super_admin', orgSlug: null };
      await fbAuth.setCustomUserClaims(decoded.uid, claims);
      await bootRef.set({
        bootstrapped: true,
        superAdminUid: decoded.uid,
        bootstrappedAt: FieldValue.serverTimestamp(),
      });
      return res.status(200).json({ ok: true, uid: decoded.uid, role: 'super_admin' });
    }

    if (action === 'registerSchool') {
      if (callerRole !== 'super_admin') {
        return res.status(403).json({ error: 'Super Admin privileges required.' });
      }
      const orgName = String(body.orgName || '').trim();
      const slug = sanitizeSlug(String(body.slug || orgName));
      const address = String(body.address || '').trim();
      const adminName = String(body.adminName || `${orgName} Admin`).trim();
      const adminEmail = String(body.adminEmail || '').trim().toLowerCase();
      const adminPassword = String(body.adminPassword || '');

      if (!orgName || slug.length < 2 || !adminEmail || !isStrongEnoughPassword(adminPassword)) {
        return res.status(400).json({
          error:
            'orgName, valid slug, adminEmail, and a non-common adminPassword (min 8 chars) are required.',
        });
      }

      const orgRef = db.collection('organizations').doc(slug);
      if ((await orgRef.get()).exists) {
        return res.status(409).json({ error: `School "/${slug}" is already registered.` });
      }

      let userRecord: UserRecord;
      try {
        userRecord = await fbAuth.getUserByEmail(adminEmail);
        const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
        if (
          existingClaims.role === 'super_admin' ||
          (existingClaims.orgSlug && existingClaims.orgSlug !== slug)
        ) {
          return res.status(403).json({
            error: 'This email is already assigned to another school portal or Super Admin.',
          });
        }
        await fbAuth.updateUser(userRecord.uid, {
          displayName: adminName,
          password: adminPassword,
          disabled: false,
        });
      } catch (err) {
        if ((err as { code?: string })?.code !== 'auth/user-not-found') {
          throw err;
        }
        userRecord = await fbAuth.createUser({
          email: adminEmail,
          password: adminPassword,
          displayName: adminName,
        });
      }

      await fbAuth.setCustomUserClaims(userRecord.uid, {
        role: 'admin',
        orgSlug: slug,
      } satisfies CustomClaims);

      const now = Date.now();
      const orgDoc = {
        id: `org-${now}`,
        slug,
        name: orgName,
        address,
        adminName,
        adminEmail,
        adminUid: userRecord.uid,
        status: 'active' as const,
        createdAt: now,
      };

      const batch = db.batch();
      batch.set(orgRef, orgDoc);
      batch.set(db.collection('orgPublic').doc(slug), {
        id: orgDoc.id,
        slug,
        name: orgName,
        status: 'active',
      });
      batch.set(db.collection('tenants').doc(slug).collection('school').doc('config'), {
        name: orgName,
        address: address || 'Main Campus',
        lat: 28.4595,
        lng: 77.0266,
        morningWindowStart: '06:00',
        morningWindowEnd: '08:30',
        afternoonWindowStart: '13:30',
        afternoonWindowEnd: '16:30',
      });
      await batch.commit();
      await db
        .collection('tenants')
        .doc(slug)
        .collection('auditLogs')
        .add({
          action: 'registerSchool',
          actorUid: decoded.uid,
          actorRole: callerRole,
          targetSlug: slug,
          adminEmail,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true, org: orgDoc });
    }

    if (action === 'manageSchoolStatus') {
      if (callerRole !== 'super_admin') {
        return res.status(403).json({ error: 'Super Admin privileges required.' });
      }
      const slug = sanitizeSlug(String(body.slug || ''));
      const subAction = String(body.subAction || '');
      if (!slug || !['suspend', 'activate', 'delete'].includes(subAction)) {
        return res.status(400).json({ error: 'Valid slug and subAction required.' });
      }
      const orgRef = db.collection('organizations').doc(slug);
      const snap = await orgRef.get();
      if (!snap.exists && subAction === 'delete') {
        return res.status(404).json({ error: `School "/${slug}" not found.` });
      }
      const orgData = snap.exists
        ? (snap.data() as { adminUid?: string; name?: string; id?: string; adminEmail?: string })
        : {
            id: `org-${slug}`,
            name: String(body.orgName || slug).trim(),
            adminEmail: String(body.adminEmail || `admin.${slug}@${DEFAULT_EMAIL_DOMAIN}`)
              .trim()
              .toLowerCase(),
          };

      if (subAction === 'delete') {
        await setTenantUsersDisabled(db, fbAuth, slug, orgData.adminUid, true);
        for (const sub of TENANT_SUBCOLLECTIONS) {
          await deleteCollectionInBatches(db, `tenants/${slug}/${sub}`);
        }
        const batch = db.batch();
        batch.delete(orgRef);
        batch.delete(db.collection('orgPublic').doc(slug));
        batch.delete(db.collection('tenants').doc(slug));
        await batch.commit();
        return res.status(200).json({ ok: true, slug, subAction });
      }

      const nextStatus = subAction === 'suspend' ? 'suspended' : 'active';
      // SEC-03: Disable & revoke ALL tenant accounts (admin + drivers + parents) on suspend
      await setTenantUsersDisabled(
        db,
        fbAuth,
        slug,
        orgData.adminUid,
        nextStatus === 'suspended'
      );

      const batch = db.batch();
      if (snap.exists) {
        batch.update(orgRef, { status: nextStatus });
      } else {
        batch.set(orgRef, {
          id: orgData.id || `org-${slug}`,
          slug,
          name: orgData.name || slug,
          adminEmail: orgData.adminEmail || `admin.${slug}@${DEFAULT_EMAIL_DOMAIN}`,
          status: nextStatus,
          createdAt: Date.now(),
        });
      }
      batch.set(
        db.collection('orgPublic').doc(slug),
        { id: orgData.id || `org-${slug}`, slug, name: orgData.name || slug, status: nextStatus },
        { merge: true }
      );
      await batch.commit();
      await db
        .collection('tenants')
        .doc(slug)
        .collection('auditLogs')
        .add({
          action: `school_${subAction}`,
          actorUid: decoded.uid,
          actorRole: callerRole,
          targetSlug: slug,
          status: nextStatus,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true, slug, status: nextStatus });
    }

    if (action === 'resetSchoolAdminPassword') {
      if (callerRole !== 'super_admin') {
        return res.status(403).json({ error: 'Super Admin privileges required.' });
      }
      const slug = sanitizeSlug(String(body.slug || ''));
      const newPassword = String(body.newPassword || '');
      if (!slug || !isStrongEnoughPassword(newPassword)) {
        return res.status(400).json({
          error: 'Valid slug and non-common newPassword (min 8 chars) required.',
        });
      }
      const snap = await db.collection('organizations').doc(slug).get();
      if (!snap.exists) {
        return res.status(404).json({ error: `School "/${slug}" not found.` });
      }
      const orgData = snap.data() as { adminUid?: string; adminEmail?: string };
      let uid = orgData.adminUid;
      if (!uid && orgData.adminEmail) {
        uid = (await fbAuth.getUserByEmail(orgData.adminEmail)).uid;
      }
      if (!uid) {
        return res.status(404).json({ error: 'School Admin Auth account not found.' });
      }
      await fbAuth.updateUser(uid, { password: newPassword });
      await fbAuth.revokeRefreshTokens(uid);
      await db
        .collection('tenants')
        .doc(slug)
        .collection('auditLogs')
        .add({
          action: 'resetSchoolAdminPassword',
          actorUid: decoded.uid,
          actorRole: callerRole,
          targetSlug: slug,
          targetUid: uid,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true, slug });
    }

    if (action === 'provisionSchoolUser') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (callerRole !== 'admin' || callerOrgSlug !== orgSlug) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const targetRole = String(body.role || '') as 'driver' | 'student';
      const email = String(body.email || '').trim().toLowerCase();
      const displayName = String(body.name || '').trim().slice(0, 120);
      const password = body.password ? String(body.password) : undefined;
      const busId = body.busId ? String(body.busId).trim().slice(0, 80) : undefined;
      const entityId = String(body.entityId || '').trim().slice(0, 80);
      const active = body.active !== false;

      if (
        !['driver', 'student'].includes(targetRole) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !entityId
      ) {
        return res.status(400).json({ error: 'role (driver|student), valid email, and entityId required.' });
      }
      if (password !== undefined && password.length > 0 && !isStrongEnoughPassword(password)) {
        return res.status(400).json({
          error: 'Password must be at least 8 characters and not a common weak password.',
        });
      }

      let userRecord: UserRecord;
      let passwordChanged = false;
      try {
        userRecord = await fbAuth.getUserByEmail(email);
        const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
        if (
          existingClaims.role === 'super_admin' ||
          existingClaims.role === 'admin' ||
          (existingClaims.orgSlug && existingClaims.orgSlug !== orgSlug)
        ) {
          return res.status(403).json({
            error: 'Cannot overwrite a School Admin, Super Admin, or user from another school.',
          });
        }
        const updatePayload: UpdateRequest = {
          displayName: displayName || userRecord.displayName,
          disabled: !active,
        };
        if (password && isStrongEnoughPassword(password)) {
          updatePayload.password = password;
          passwordChanged = true;
        }
        userRecord = await fbAuth.updateUser(userRecord.uid, updatePayload);
      } catch (err) {
        if ((err as { code?: string })?.code !== 'auth/user-not-found') {
          throw err;
        }
        if (!password || !isStrongEnoughPassword(password)) {
          return res.status(400).json({
            error: 'Initial password (min 8 chars, non-common) required.',
          });
        }
        userRecord = await fbAuth.createUser({
          email,
          password,
          displayName: displayName || email.split('@')[0],
          disabled: !active,
        });
      }

      let claims: CustomClaims;
      if (targetRole === 'driver') {
        claims = { role: 'driver', orgSlug, driverId: entityId, ...(busId ? { busId } : {}) };
      } else {
        // Multi-child support: collect all studentIds & busIds sharing this verified loginId (max 10 per family)
        const stuSnap = await db
          .collection('tenants')
          .doc(orgSlug)
          .collection('students')
          .where('loginId', '==', email)
          .get();
        const studentIdsSet = new Set<string>([entityId]);
        const busIdsSet = new Set<string>(busId ? [busId] : []);
        stuSnap.forEach((docSnap) => {
          studentIdsSet.add(docSnap.id);
          const bId = docSnap.data()?.busId;
          if (typeof bId === 'string' && bId) busIdsSet.add(bId);
        });
        const studentIds = Array.from(studentIdsSet).slice(0, 10);
        const busIds = Array.from(busIdsSet).slice(0, 10);
        claims = {
          role: 'student',
          orgSlug,
          studentId: entityId,
          studentIds,
          ...(busId ? { busId } : {}),
          ...(busIds.length > 0 ? { busIds } : {}),
        };
      }

      await fbAuth.setCustomUserClaims(userRecord.uid, claims);
      if (passwordChanged || !active) {
        await fbAuth.revokeRefreshTokens(userRecord.uid);
      }

      await db
        .collection('tenants')
        .doc(orgSlug)
        .collection('auditLogs')
        .add({
          action: 'provisionSchoolUser',
          actorUid: decoded.uid,
          targetRole,
          entityId,
          busId: busId || null,
          createdAt: FieldValue.serverTimestamp(),
        });

      return res.status(200).json({ ok: true, uid: userRecord.uid, claims });
    }

    if (action === 'syncBusClaims') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (callerRole !== 'admin' || callerOrgSlug !== orgSlug) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const targetEmail = String(body.email || '').trim().toLowerCase();
      const targetRole = String(body.role || '') as 'driver' | 'student';
      const busId = body.busId ? String(body.busId) : undefined;
      if (!targetEmail || !['driver', 'student'].includes(targetRole)) {
        return res.status(400).json({ error: 'email and role (driver|student) required.' });
      }
      try {
        const userRecord = await fbAuth.getUserByEmail(targetEmail);
        const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
        if (existingClaims.orgSlug !== orgSlug || existingClaims.role === 'super_admin') {
          return res.status(403).json({ error: 'Cannot sync claims for another school.' });
        }
        if (targetRole === 'driver') {
          const nextClaims: CustomClaims = {
            role: 'driver',
            orgSlug,
            driverId: existingClaims.driverId,
            ...(busId ? { busId } : {}),
          };
          await fbAuth.setCustomUserClaims(userRecord.uid, nextClaims);
        } else {
          const stuSnap = await db
            .collection('tenants')
            .doc(orgSlug)
            .collection('students')
            .where('loginId', '==', targetEmail)
            .get();
          const studentIds: string[] = [];
          const busIdsSet = new Set<string>();
          stuSnap.forEach((docSnap) => {
            studentIds.push(docSnap.id);
            const bId = docSnap.data()?.busId;
            if (typeof bId === 'string' && bId) busIdsSet.add(bId);
          });
          const limitedStudentIds = studentIds.slice(0, 10);
          const limitedBusIds = Array.from(busIdsSet).slice(0, 10);
          const nextClaims: CustomClaims = {
            role: 'student',
            orgSlug,
            studentId: limitedStudentIds[0] || existingClaims.studentId,
            studentIds: limitedStudentIds,
            ...(limitedBusIds[0] ? { busId: limitedBusIds[0] } : {}),
            ...(limitedBusIds.length > 0 ? { busIds: limitedBusIds } : {}),
          };
          await fbAuth.setCustomUserClaims(userRecord.uid, nextClaims);
        }
      } catch {
        // User may not have an Auth account yet
      }
      return res.status(200).json({ ok: true });
    }

    if (action === 'revokeSchoolUser') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (callerRole !== 'admin' || callerOrgSlug !== orgSlug) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'email is required.' });
      }
      let keptForSibling = false;
      try {
        const userRecord = await fbAuth.getUserByEmail(email);
        const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
        if (existingClaims.orgSlug !== orgSlug) {
          return res.status(403).json({ error: 'Cannot revoke a user belonging to another school.' });
        }
        if (existingClaims.role === 'student') {
          const remaining = await db
            .collection('tenants')
            .doc(orgSlug)
            .collection('students')
            .where('loginId', '==', email)
            .get();
          if (!remaining.empty) {
            keptForSibling = true;
            const studentIds = remaining.docs.map((d) => d.id).slice(0, 10);
            const busIds = Array.from(
              new Set(
                remaining.docs
                  .map((d) => d.data()?.busId)
                  .filter((b): b is string => typeof b === 'string' && b.length > 0)
              )
            ).slice(0, 10);
            await fbAuth.setCustomUserClaims(userRecord.uid, {
              role: 'student',
              orgSlug,
              studentId: studentIds[0],
              studentIds,
              ...(busIds[0] ? { busId: busIds[0] } : {}),
              ...(busIds.length > 0 ? { busIds } : {}),
            } satisfies CustomClaims);
          }
        }
        if (!keptForSibling) {
          await fbAuth.updateUser(userRecord.uid, { disabled: true });
          await fbAuth.revokeRefreshTokens(userRecord.uid);
        }
      } catch {
        // User may not exist in Auth yet
      }
      await db
        .collection('tenants')
        .doc(orgSlug)
        .collection('auditLogs')
        .add({
          action: keptForSibling ? 'refreshSiblingClaims' : 'revokeSchoolUser',
          actorUid: decoded.uid,
          actorRole: callerRole,
          targetEmail: email,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true, keptForSibling });
    }

    if (action === 'logAuditEvent') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      const eventType = String(body.eventType || '').trim().slice(0, 64);
      const CONSENT_EVENTS = new Set([
        'grantParentalConsent',
        'withdrawParentalConsent',
        'grantDriverTrackingConsent',
      ]);
      const isConsentSelfLog =
        CONSENT_EVENTS.has(eventType) &&
        callerOrgSlug === orgSlug &&
        (callerRole === 'student' || callerRole === 'driver');
      if (!isConsentSelfLog && (callerRole !== 'admin' || callerOrgSlug !== orgSlug)) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const detail = String(body.detail || '').trim().slice(0, 300);
      if (!eventType) {
        return res.status(400).json({ error: 'eventType is required.' });
      }
      await db
        .collection('tenants')
        .doc(orgSlug)
        .collection('auditLogs')
        .add({
          action: eventType,
          actorUid: decoded.uid,
          actorRole: callerRole,
          detail,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true });
    }

    if (action === 'notifySos') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (!callerRole || callerOrgSlug !== orgSlug || !['driver', 'admin'].includes(callerRole)) {
        return res.status(403).json({ error: 'Authorized school driver or admin required.' });
      }
      const reqBusId = body.busId ? String(body.busId) : undefined;
      if (callerRole === 'driver' && decoded.busId && reqBusId && reqBusId !== decoded.busId) {
        return res.status(403).json({ error: 'Driver can only escalate SOS for assigned bus.' });
      }
      const busNumber = String(body.busNumber || 'Bus').slice(0, 40);
      const driverName = String(body.driverName || 'Driver').slice(0, 80);
      const message = String(body.message || 'SOS Emergency').slice(0, 300);
      const point =
        typeof body.lat === 'number' && Number.isFinite(body.lat) && Math.abs(body.lat) <= 90 &&
        typeof body.lng === 'number' && Number.isFinite(body.lng) && Math.abs(body.lng) <= 180
          ? { lat: body.lat, lng: body.lng }
          : null;
      const mapsUrl = point ? `https://www.google.com/maps/search/?api=1&query=${point.lat},${point.lng}` : '';

      const orgSnap = await db.collection('organizations').doc(orgSlug).get();
      const orgData = orgSnap.exists ? (orgSnap.data() as { name?: string; adminEmail?: string }) : {};

      await db
        .collection('tenants')
        .doc(orgSlug)
        .collection('auditLogs')
        .add({
          action: 'sosEscalation',
          actorUid: decoded.uid,
          actorRole: callerRole,
          busNumber,
          driverName,
          message,
          mapsUrl,
          createdAt: FieldValue.serverTimestamp(),
        });

      const webhookUrl = (process.env.SOS_WEBHOOK_URL || '').trim();
      const webhookSecret = (process.env.SOS_WEBHOOK_SECRET || '').trim();
      let webhookSent = false;
      // SEC-09: Enforce HTTPS before dispatching SOS details externally
      if (webhookUrl && webhookUrl.startsWith('https://')) {
        try {
          const payloadStr = JSON.stringify({
            event: 'SCHOOL_BUS_SOS',
            schoolSlug: orgSlug,
            schoolName: orgData.name || orgSlug,
            adminEmail: orgData.adminEmail || '',
            busNumber,
            driverName,
            message,
            lat: point?.lat ?? null,
            lng: point?.lng ?? null,
            mapsUrl,
            timestamp: new Date().toISOString(),
          });
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (webhookSecret) {
            headers['X-SOS-Signature'] = createHmac('sha256', webhookSecret)
              .update(payloadStr)
              .digest('hex');
          }
          const resp = await fetch(webhookUrl, {
            method: 'POST',
            headers,
            body: payloadStr,
            signal: AbortSignal.timeout(5000),
          });
          webhookSent = resp.ok;
        } catch {
          webhookSent = false;
        }
      }
      return res.status(200).json({ ok: true, webhookSent, mapsUrl });
    }

    return res.status(400).json({ error: `Unknown action "${action}".` });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error.',
    });
  }
}
