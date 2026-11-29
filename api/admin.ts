import type { IncomingMessage, ServerResponse } from 'http';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import {
  getAuth,
  type DecodedIdToken,
  type UpdateRequest,
  type UserRecord,
} from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

type UserRole = 'super_admin' | 'admin' | 'driver' | 'student';

interface CustomClaims {
  role: UserRole;
  orgSlug: string | null;
  busId?: string;
  driverId?: string;
  studentId?: string;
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
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    initAdmin();
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Firebase Admin initialization failed.',
    });
  }

  const db = getFirestore();

  // LEG-06: Optional AIS-140 Hardware GPS Telemetry Ingestion Webhook
  const telemetryKey = String(req.headers['x-telemetry-key'] || '').trim();
  if (telemetryKey) {
    const expectedKey = process.env.AIS140_WEBHOOK_SECRET || '';
    if (!expectedKey || telemetryKey !== expectedKey) {
      return res.status(403).json({ error: 'Invalid AIS-140 telemetry key.' });
    }
    let payload: Record<string, unknown>;
    try {
      payload = await parseJsonBody(req);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON telemetry payload.' });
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
    const busRef = db.collection('tenants').doc(orgSlug).collection('buses').doc(busId);
    await busRef.update({
      liveLocation: {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        updatedAt: Date.now(),
        ...(speedKmh !== undefined && Number.isFinite(speedKmh)
          ? { speedKmh: Math.max(0, Math.min(180, Math.round(speedKmh))) }
          : {}),
        gpsActive: true,
        source: 'ais140_hardware',
      },
    });
    return res.status(200).json({ ok: true, orgSlug, busId, source: 'ais140_hardware' });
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

  let body: Record<string, unknown>;
  try {
    body = await parseJsonBody(req);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const action = String(body.action || '');
  const callerRole = decoded.role as UserRole | undefined;
  const callerOrgSlug = (decoded.orgSlug as string | null | undefined) ?? null;

  try {
    if (action === 'bootstrapSuperAdmin') {
      const providedSecret = String(body.secret || '');
      const expectedSecret = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET || '';
      if (!expectedSecret || providedSecret !== expectedSecret) {
        return res.status(403).json({ error: 'Invalid bootstrap secret.' });
      }
      const claims: CustomClaims = { role: 'super_admin', orgSlug: null };
      await fbAuth.setCustomUserClaims(decoded.uid, claims);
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

      if (!orgName || slug.length < 2 || !adminEmail || adminPassword.length < 8) {
        return res.status(400).json({
          error: 'orgName, valid slug, adminEmail, and adminPassword (min 8 chars) are required.',
        });
      }

      const orgRef = db.collection('organizations').doc(slug);
      if ((await orgRef.get()).exists) {
        return res.status(409).json({ error: `School "/${slug}" is already registered.` });
      }

      let userRecord: UserRecord;
      try {
        userRecord = await fbAuth.getUserByEmail(adminEmail);
        await fbAuth.updateUser(userRecord.uid, {
          displayName: adminName,
          password: adminPassword,
          disabled: false,
        });
      } catch {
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
            adminEmail: String(body.adminEmail || `admin@${slug}.com`).trim().toLowerCase(),
          };

      if (subAction === 'delete') {
        if (orgData.adminUid) {
          await fbAuth.updateUser(orgData.adminUid, { disabled: true }).catch(() => {});
          await fbAuth.revokeRefreshTokens(orgData.adminUid).catch(() => {});
        }
        const batch = db.batch();
        batch.delete(orgRef);
        batch.delete(db.collection('orgPublic').doc(slug));
        await batch.commit();
        await db
          .collection('tenants')
          .doc(slug)
          .collection('auditLogs')
          .add({
            action: 'deleteSchool',
            actorUid: decoded.uid,
            actorRole: callerRole,
            targetSlug: slug,
            createdAt: FieldValue.serverTimestamp(),
          });
        return res.status(200).json({ ok: true, slug, subAction });
      }

      const nextStatus = subAction === 'suspend' ? 'suspended' : 'active';
      if (orgData.adminUid) {
        await fbAuth
          .updateUser(orgData.adminUid, { disabled: nextStatus === 'suspended' })
          .catch(() => {});
        if (nextStatus === 'suspended') {
          await fbAuth.revokeRefreshTokens(orgData.adminUid).catch(() => {});
        }
      }
      const batch = db.batch();
      if (snap.exists) {
        batch.update(orgRef, { status: nextStatus });
      } else {
        batch.set(orgRef, {
          id: orgData.id || `org-${slug}`,
          slug,
          name: orgData.name || slug,
          adminEmail: orgData.adminEmail || `admin@${slug}.com`,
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
      if (!slug || newPassword.length < 8) {
        return res.status(400).json({ error: 'Valid slug and newPassword (min 8 chars) required.' });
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
      const displayName = String(body.name || '').trim();
      const password = body.password ? String(body.password) : undefined;
      const busId = body.busId ? String(body.busId) : undefined;
      const entityId = String(body.entityId || '').trim();
      const active = body.active !== false;

      if (!['driver', 'student'].includes(targetRole) || !email || !entityId) {
        return res.status(400).json({ error: 'role (driver|student), email, and entityId required.' });
      }

      let userRecord: UserRecord;
      let passwordChanged = false;
      try {
        userRecord = await fbAuth.getUserByEmail(email);
        const updatePayload: UpdateRequest = {
          displayName: displayName || userRecord.displayName,
          disabled: !active,
        };
        if (password && password.length >= 6) {
          updatePayload.password = password;
          passwordChanged = true;
        }
        userRecord = await fbAuth.updateUser(userRecord.uid, updatePayload);
      } catch {
        if (!password || password.length < 6) {
          return res.status(400).json({ error: 'Initial password (min 6 chars) required.' });
        }
        userRecord = await fbAuth.createUser({
          email,
          password,
          displayName: displayName || email.split('@')[0],
          disabled: !active,
        });
      }

      const claims: CustomClaims =
        targetRole === 'driver'
          ? { role: 'driver', orgSlug, driverId: entityId, ...(busId ? { busId } : {}) }
          : { role: 'student', orgSlug, studentId: entityId, ...(busId ? { busId } : {}) };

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

    if (action === 'revokeSchoolUser') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (callerRole !== 'admin' || callerOrgSlug !== orgSlug) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: 'email is required.' });
      }
      try {
        const userRecord = await fbAuth.getUserByEmail(email);
        const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
        if (existingClaims.orgSlug !== orgSlug) {
          return res.status(403).json({ error: 'Cannot revoke a user belonging to another school.' });
        }
        await fbAuth.updateUser(userRecord.uid, { disabled: true });
        await fbAuth.revokeRefreshTokens(userRecord.uid);
      } catch {
        // User may not exist in Auth yet
      }
      await db
        .collection('tenants')
        .doc(orgSlug)
        .collection('auditLogs')
        .add({
          action: 'revokeSchoolUser',
          actorUid: decoded.uid,
          actorRole: callerRole,
          targetEmail: email,
          createdAt: FieldValue.serverTimestamp(),
        });
      return res.status(200).json({ ok: true });
    }

    if (action === 'logAuditEvent') {
      const orgSlug = sanitizeSlug(String(body.orgSlug || ''));
      if (callerRole !== 'admin' || callerOrgSlug !== orgSlug) {
        return res.status(403).json({ error: 'School Admin privileges required for this school.' });
      }
      const eventType = String(body.eventType || '').trim().slice(0, 64);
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
      const busNumber = String(body.busNumber || 'Bus').slice(0, 40);
      const driverName = String(body.driverName || 'Driver').slice(0, 80);
      const message = String(body.message || 'SOS Emergency').slice(0, 300);
      const lat = Number(body.lat);
      const lng = Number(body.lng);
      const mapsUrl =
        Number.isFinite(lat) && Number.isFinite(lng)
          ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
          : '';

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

      const webhookUrl = process.env.SOS_WEBHOOK_URL || '';
      let webhookSent = false;
      if (webhookUrl) {
        try {
          const resp = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: 'SCHOOL_BUS_SOS',
              schoolSlug: orgSlug,
              schoolName: orgData.name || orgSlug,
              adminEmail: orgData.adminEmail || '',
              busNumber,
              driverName,
              message,
              lat: Number.isFinite(lat) ? lat : null,
              lng: Number.isFinite(lng) ? lng : null,
              mapsUrl,
              timestamp: new Date().toISOString(),
            }),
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
