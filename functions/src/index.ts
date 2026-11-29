import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

admin.initializeApp();

const auth = admin.auth();
const db = admin.firestore();
const REGION = 'asia-south1';

type UserRole = 'super_admin' | 'admin' | 'driver' | 'student';

interface CustomClaims {
  role: UserRole;
  orgSlug: string | null;
  busId?: string;
  driverId?: string;
  studentId?: string;
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function requireSuperAdmin(request: { auth?: { uid: string; token: Record<string, unknown> } }) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (request.auth.token.role !== 'super_admin') {
    throw new HttpsError('permission-denied', 'Super Admin privileges required.');
  }
}

function requireSchoolAdmin(
  request: { auth?: { uid: string; token: Record<string, unknown> } },
  orgSlug: string
) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (request.auth.token.role !== 'admin' || request.auth.token.orgSlug !== orgSlug) {
    throw new HttpsError('permission-denied', 'School Admin privileges required for this school.');
  }
}

/**
 * One-time bootstrap to assign super_admin Custom Claims to the platform CEO account.
 * Requires the caller to be signed in via Firebase Auth AND provide the server secret
 * configured via: firebase functions:secrets:set SUPER_ADMIN_BOOTSTRAP_SECRET
 */
export const bootstrapSuperAdmin = onCall(
  { region: REGION, secrets: ['SUPER_ADMIN_BOOTSTRAP_SECRET'] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Sign in with your Firebase Auth account first.');
    }
    const providedSecret = String(request.data?.secret || '');
    const expectedSecret = process.env.SUPER_ADMIN_BOOTSTRAP_SECRET || '';
    if (!expectedSecret || providedSecret !== expectedSecret) {
      throw new HttpsError('permission-denied', 'Invalid bootstrap secret.');
    }

    const claims: CustomClaims = { role: 'super_admin', orgSlug: null };
    await auth.setCustomUserClaims(request.auth.uid, claims);
    return { ok: true, uid: request.auth.uid, role: 'super_admin' };
  }
);

/**
 * Super Admin ONLY: Register a new school portal (/<slug>) and provision its School Admin
 * in Firebase Auth with Custom Claims { role: 'admin', orgSlug: slug }.
 * Passwords are NEVER written to Firestore.
 */
export const registerSchool = onCall({ region: REGION }, async (request) => {
  requireSuperAdmin(request);

  const orgName = String(request.data?.orgName || '').trim();
  const slug = sanitizeSlug(String(request.data?.slug || orgName));
  const address = String(request.data?.address || '').trim();
  const adminName = String(request.data?.adminName || `${orgName} Admin`).trim();
  const adminEmail = String(request.data?.adminEmail || '').trim().toLowerCase();
  const adminPassword = String(request.data?.adminPassword || '');

  if (!orgName || slug.length < 2 || !adminEmail || adminPassword.length < 8) {
    throw new HttpsError(
      'invalid-argument',
      'orgName, valid slug, adminEmail, and adminPassword (min 8 chars) are required.'
    );
  }

  const orgRef = db.collection('organizations').doc(slug);
  const existing = await orgRef.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', `School "/${slug}" is already registered.`);
  }

  let userRecord: admin.auth.UserRecord;
  try {
    userRecord = await auth.getUserByEmail(adminEmail);
    await auth.updateUser(userRecord.uid, {
      displayName: adminName,
      password: adminPassword,
      disabled: false,
    });
  } catch {
    userRecord = await auth.createUser({
      email: adminEmail,
      password: adminPassword,
      displayName: adminName,
    });
  }

  const claims: CustomClaims = { role: 'admin', orgSlug: slug };
  await auth.setCustomUserClaims(userRecord.uid, claims);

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

  return { ok: true, org: orgDoc };
});

/**
 * Super Admin ONLY: Suspend, activate, or delete a school portal.
 */
export const manageSchoolStatus = onCall({ region: REGION }, async (request) => {
  requireSuperAdmin(request);

  const slug = sanitizeSlug(String(request.data?.slug || ''));
  const action = String(request.data?.action || '');
  if (!slug || !['suspend', 'activate', 'delete'].includes(action)) {
    throw new HttpsError('invalid-argument', 'Valid slug and action (suspend|activate|delete) required.');
  }

  const orgRef = db.collection('organizations').doc(slug);
  const snap = await orgRef.get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `School "/${slug}" not found.`);
  }
  const orgData = snap.data() as { adminUid?: string; name?: string; id?: string };

  if (action === 'delete') {
    if (orgData.adminUid) {
      await auth.updateUser(orgData.adminUid, { disabled: true }).catch(() => {});
      await auth.revokeRefreshTokens(orgData.adminUid).catch(() => {});
    }
    const batch = db.batch();
    batch.delete(orgRef);
    batch.delete(db.collection('orgPublic').doc(slug));
    await batch.commit();
    return { ok: true, slug, action };
  }

  const nextStatus = action === 'suspend' ? 'suspended' : 'active';
  if (orgData.adminUid) {
    await auth.updateUser(orgData.adminUid, { disabled: nextStatus === 'suspended' }).catch(() => {});
    if (nextStatus === 'suspended') {
      await auth.revokeRefreshTokens(orgData.adminUid).catch(() => {});
    }
  }

  const batch = db.batch();
  batch.update(orgRef, { status: nextStatus });
  batch.set(
    db.collection('orgPublic').doc(slug),
    { id: orgData.id || `org-${slug}`, slug, name: orgData.name || slug, status: nextStatus },
    { merge: true }
  );
  await batch.commit();
  return { ok: true, slug, status: nextStatus };
});

/**
 * Super Admin ONLY: Reset a School Admin's password in Firebase Auth and revoke old sessions.
 */
export const resetSchoolAdminPassword = onCall({ region: REGION }, async (request) => {
  requireSuperAdmin(request);

  const slug = sanitizeSlug(String(request.data?.slug || ''));
  const newPassword = String(request.data?.newPassword || '');
  if (!slug || newPassword.length < 8) {
    throw new HttpsError('invalid-argument', 'Valid slug and newPassword (min 8 chars) required.');
  }

  const snap = await db.collection('organizations').doc(slug).get();
  if (!snap.exists) {
    throw new HttpsError('not-found', `School "/${slug}" not found.`);
  }
  const orgData = snap.data() as { adminUid?: string; adminEmail?: string };
  let uid = orgData.adminUid;
  if (!uid && orgData.adminEmail) {
    const user = await auth.getUserByEmail(orgData.adminEmail);
    uid = user.uid;
  }
  if (!uid) {
    throw new HttpsError('failed-precondition', 'School Admin Auth account not found.');
  }

  await auth.updateUser(uid, { password: newPassword });
  await auth.revokeRefreshTokens(uid);
  return { ok: true, slug };
});

/**
 * School Admin ONLY: Provision or update a Driver or Student Firebase Auth account
 * with strictly scoped Custom Claims { role, orgSlug, busId, driverId | studentId }.
 * Revokes refresh tokens automatically whenever a password is changed.
 */
export const provisionSchoolUser = onCall({ region: REGION }, async (request) => {
  const orgSlug = sanitizeSlug(String(request.data?.orgSlug || ''));
  requireSchoolAdmin(request, orgSlug);

  const targetRole = String(request.data?.role || '') as 'driver' | 'student';
  const email = String(request.data?.email || '').trim().toLowerCase();
  const displayName = String(request.data?.name || '').trim();
  const password = request.data?.password ? String(request.data.password) : undefined;
  const busId = request.data?.busId ? String(request.data.busId) : undefined;
  const entityId = String(request.data?.entityId || '').trim();
  const active = request.data?.active !== false;

  if (!['driver', 'student'].includes(targetRole) || !email || !entityId) {
    throw new HttpsError('invalid-argument', 'role (driver|student), email, and entityId are required.');
  }

  let userRecord: admin.auth.UserRecord;
  let passwordChanged = false;
  try {
    userRecord = await auth.getUserByEmail(email);
    const updatePayload: admin.auth.UpdateRequest = {
      displayName: displayName || userRecord.displayName,
      disabled: !active,
    };
    if (password && password.length >= 6) {
      updatePayload.password = password;
      passwordChanged = true;
    }
    userRecord = await auth.updateUser(userRecord.uid, updatePayload);
  } catch {
    if (!password || password.length < 6) {
      throw new HttpsError('invalid-argument', 'Initial password (min 6 chars) is required for new users.');
    }
    userRecord = await auth.createUser({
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

  await auth.setCustomUserClaims(userRecord.uid, claims);

  if (passwordChanged || !active) {
    await auth.revokeRefreshTokens(userRecord.uid);
  }

  await db
    .collection('tenants')
    .doc(orgSlug)
    .collection('auditLogs')
    .add({
      action: 'provisionSchoolUser',
      actorUid: request.auth!.uid,
      targetRole,
      entityId,
      busId: busId || null,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

  return { ok: true, uid: userRecord.uid, claims };
});

/**
 * School Admin ONLY: Disable & revoke tokens for a deleted/deactivated Driver or Student.
 */
export const revokeSchoolUser = onCall({ region: REGION }, async (request) => {
  const orgSlug = sanitizeSlug(String(request.data?.orgSlug || ''));
  requireSchoolAdmin(request, orgSlug);

  const email = String(request.data?.email || '').trim().toLowerCase();
  if (!email) {
    throw new HttpsError('invalid-argument', 'email is required.');
  }

  try {
    const userRecord = await auth.getUserByEmail(email);
    const existingClaims = (userRecord.customClaims || {}) as Partial<CustomClaims>;
    if (existingClaims.orgSlug !== orgSlug) {
      throw new HttpsError('permission-denied', 'Cannot revoke a user belonging to another school.');
    }
    await auth.updateUser(userRecord.uid, { disabled: true });
    await auth.revokeRefreshTokens(userRecord.uid);
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    // User may not exist in Auth yet; ignore cleanly
  }

  return { ok: true };
});
