import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'http';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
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

const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // SEC-01: Fail-closed Bearer-only auth (never accept ?key= in query string logs)
  const cronSecret = (process.env.CRON_SECRET || '').trim();
  if (!cronSecret) {
    return res.status(500).json({ error: 'CRON_SECRET is not configured on the server.' });
  }
  const authHeader = String(req.headers.authorization || '').trim();
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!bearer || !safeEqual(bearer, cronSecret)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    initAdmin();
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Firebase Admin initialization failed.',
    });
  }

  const db = getFirestore();
  const nowMs = Date.now();
  const cutoffMs = nowMs - FOUR_HOURS_MS;
  const ttlExpiresAt = new Date(nowMs + THIRTY_DAYS_MS);

  try {
    const orgsSnap = await db.collection('organizations').where('status', '==', 'active').get();
    let checkedOrgs = 0;
    let closedTrips = 0;
    let closedAttendanceDocs = 0;
    const closedDetails: { slug: string; tripId: string; busId: string }[] = [];

    for (const orgDoc of orgsSnap.docs) {
      const orgData = orgDoc.data() as { slug?: string };
      const slug = (orgData.slug || orgDoc.id || '').trim();
      if (!slug) continue;
      checkedOrgs += 1;

      const tenantRef = db.collection('tenants').doc(slug);
      const runningTripsSnap = await tenantRef
        .collection('trips')
        .where('status', '==', 'running')
        .get();

      for (const tripDoc of runningTripsSnap.docs) {
        const trip = tripDoc.data() as { startedAt?: number; busId?: string };
        if (typeof trip.startedAt !== 'number' || trip.startedAt > cutoffMs) {
          continue;
        }

        const busId = (trip.busId || '').trim();
        await tripDoc.ref.update({
          status: 'ended',
          endedAt: nowMs,
          ttlExpiresAt,
          safetyConfirmed: false,
        });

        if (busId) {
          try {
            await tenantRef.collection('buses').doc(busId).update({
              status: 'ended',
              'liveLocation.gpsActive': false,
            });
          } catch {
            // Bus document may have been deleted; ignore
          }
        }

        // REL-03: Sync parent-facing tripAttendance projection & apply 30-day TTL
        const attSnap = await tenantRef
          .collection('tripAttendance')
          .where('tripId', '==', tripDoc.id)
          .get();
        if (!attSnap.empty) {
          for (let i = 0; i < attSnap.docs.length; i += 400) {
            const batch = db.batch();
            attSnap.docs.slice(i, i + 400).forEach((attDoc) => {
              batch.update(attDoc.ref, {
                tripStatus: 'ended',
                endedAt: nowMs,
                ttlExpiresAt,
              });
            });
            await batch.commit();
          }
          closedAttendanceDocs += attSnap.size;
        }

        const alertId = `alt-autoclose-${tripDoc.id}`;
        await tenantRef.collection('alerts').doc(alertId).set({
          id: alertId,
          busId,
          type: 'delay',
          message: `Trip ${tripDoc.id} auto-closed after exceeding 4 hours without driver completion.`,
          createdAt: nowMs,
          ttlExpiresAt,
          resolved: false,
        });

        closedTrips += 1;
        closedDetails.push({ slug, tripId: tripDoc.id, busId });
      }
    }

    return res.status(200).json({
      ok: true,
      checkedOrgs,
      closedTrips,
      closedAttendanceDocs,
      closedDetails,
      timestamp: nowMs,
    });
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Cron execution failed.',
    });
  }
}
