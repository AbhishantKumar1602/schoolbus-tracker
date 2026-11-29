import type { IncomingMessage, ServerResponse } from 'http';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

let lastDeepCheckAt = 0;
let lastDeepCheckOk = false;
const DEEP_CHECK_CACHE_MS = 60_000;

function ensureAdminInit(): boolean {
  const existing = typeof getApps === 'function' ? getApps() : [];
  if (Array.isArray(existing) && existing.length > 0) return true;

  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = JSON.parse(raw.trim());
    const obj = (typeof parsed === 'string' ? JSON.parse(parsed) : parsed) as Record<
      string,
      unknown
    >;
    const projectId = String(obj.project_id || obj.projectId || '').trim();
    const clientEmail = String(obj.client_email || obj.clientEmail || '').trim();
    const rawPrivateKey = String(obj.private_key || obj.privateKey || '');
    const privateKey = rawPrivateKey.includes('\\n')
      ? rawPrivateKey.replace(/\\n/g, '\n')
      : rawPrivateKey;
    if (!projectId || !clientEmail || !privateKey) return false;
    const serviceAccount: ServiceAccount = { projectId, clientEmail, privateKey };
    initializeApp({ credential: cert(serviceAccount) });
    return true;
  } catch {
    return false;
  }
}

/**
 * OPS-03: Lightweight uptime probe endpoint for UptimeRobot / BetterStack.
 * Default GET /api/health uses zero Firestore reads.
 * Optional ?deep=1 verifies Firebase Admin credentials & cached (60s) Firestore connectivity.
 */
export default async function handler(req: IncomingMessage, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const isDeep = (req.url || '').includes('deep=1');
  if (isDeep) {
    const now = Date.now();
    if (now - lastDeepCheckAt > DEEP_CHECK_CACHE_MS) {
      const initialized = ensureAdminInit();
      if (!initialized) {
        lastDeepCheckOk = false;
      } else {
        try {
          await getFirestore().collection('orgPublic').limit(1).get();
          lastDeepCheckOk = true;
        } catch {
          lastDeepCheckOk = false;
        }
      }
      lastDeepCheckAt = now;
    }

    if (!lastDeepCheckOk) {
      return res.status(503).json({
        ok: false,
        service: 'schoolbus-portal',
        firestoreConnected: false,
        timestamp: new Date().toISOString(),
      });
    }
    return res.status(200).json({
      ok: true,
      service: 'schoolbus-portal',
      firestoreConnected: true,
      timestamp: new Date().toISOString(),
    });
  }
  return res.status(200).json({
    ok: true,
    service: 'schoolbus-portal',
    timestamp: new Date().toISOString(),
  });
}
