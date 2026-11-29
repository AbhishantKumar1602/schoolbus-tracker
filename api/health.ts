import type { IncomingMessage, ServerResponse } from 'http';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

/**
 * OPS-03: Lightweight uptime probe endpoint for UptimeRobot / BetterStack.
 * Zero Firestore reads — safe for 1-minute monitoring intervals.
 */
export default function handler(_req: IncomingMessage, res: VercelRes) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  return res.status(200).json({
    ok: true,
    service: 'schoolbus-portal',
    timestamp: new Date().toISOString(),
  });
}
