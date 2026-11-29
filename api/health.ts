import type { IncomingMessage, ServerResponse } from 'http';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

/**
 * OPS-03: Lightweight uptime probe endpoint for UptimeRobot / BetterStack.
 * Zero Firestore reads — safe for 1-minute monitoring intervals.
 * Optional ?deep=1 verifies FIREBASE_SERVICE_ACCOUNT_JSON configuration.
 */
export default function handler(req: IncomingMessage, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  const isDeep = (req.url || '').includes('deep=1');
  if (isDeep) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    let adminConfigured = false;
    try {
      if (raw && raw.trim()) {
        const parsed = JSON.parse(raw.trim());
        const obj = typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
        adminConfigured = Boolean(obj?.project_id && obj?.client_email && obj?.private_key);
      }
    } catch {
      adminConfigured = false;
    }
    if (!adminConfigured) {
      return res.status(503).json({
        ok: false,
        service: 'schoolbus-portal',
        adminConfigured: false,
        timestamp: new Date().toISOString(),
      });
    }
    return res.status(200).json({
      ok: true,
      service: 'schoolbus-portal',
      adminConfigured: true,
      timestamp: new Date().toISOString(),
    });
  }
  return res.status(200).json({
    ok: true,
    service: 'schoolbus-portal',
    timestamp: new Date().toISOString(),
  });
}
