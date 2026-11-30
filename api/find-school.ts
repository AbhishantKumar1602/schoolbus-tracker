import type { IncomingMessage, ServerResponse } from 'http';
import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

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
    initializeApp({
      credential: cert({ projectId, clientEmail, privateKey } as ServiceAccount),
    });
    return true;
  } catch {
    return false;
  }
}

function normalizeDigits(val: unknown): string {
  return String(val || '').replace(/\D+/g, '');
}

function normalizeText(val: unknown): string {
  return String(val || '').trim().toLowerCase();
}

export default async function handler(req: IncomingMessage, res: VercelRes) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const rawQuery = (url.searchParams.get('q') || '').trim();
  const qLower = rawQuery.toLowerCase();
  const qDigits = normalizeDigits(rawQuery);

  if (qLower.length < 3 && qDigits.length < 5) {
    res.status(200).json({ matches: [] });
    return;
  }

  if (!ensureAdminInit()) {
    res.status(200).json({ matches: [] });
    return;
  }

  try {
    const db = getFirestore();
    const orgSnap = await db.collection('organizations').get();
    const matches: { slug: string; name: string }[] = [];

    for (const doc of orgSnap.docs) {
      const org = doc.data() as Record<string, unknown>;
      const slug = String(org.slug || doc.id || '').trim();
      const name = String(org.name || slug).trim();
      const status = String(org.status || 'active');
      if (!slug || status !== 'active') continue;

      const adminEmail = normalizeText(org.adminEmail);
      const orgPhone = normalizeDigits(org.phone || org.adminPhone);

      const directMatch =
        name.toLowerCase().includes(qLower) ||
        slug.toLowerCase().includes(qLower) ||
        (adminEmail && adminEmail === qLower) ||
        (qDigits.length >= 7 && orgPhone.endsWith(qDigits));

      if (directMatch) {
        matches.push({ slug, name });
        continue;
      }

      // Check tenant_state/<slug> for drivers & students emails/phones
      const tenantSnap = await db.collection('tenant_state').doc(slug).get();
      if (!tenantSnap.exists) continue;
      const tenant = tenantSnap.data() as Record<string, unknown>;
      const drivers = Array.isArray(tenant.drivers) ? (tenant.drivers as Record<string, unknown>[]) : [];
      const students = Array.isArray(tenant.students) ? (tenant.students as Record<string, unknown>[]) : [];

      const driverMatch = drivers.some((d) => {
        const email = normalizeText(d.email || d.personalEmail);
        const phone = normalizeDigits(d.phone);
        return (
          (email && email === qLower) ||
          (qDigits.length >= 7 && phone.endsWith(qDigits))
        );
      });

      const studentMatch =
        !driverMatch &&
        students.some((s) => {
          const email = normalizeText(s.parentEmail || s.email);
          const phone = normalizeDigits(s.parentPhone || s.phone);
          return (
            (email && email === qLower) ||
            (qDigits.length >= 7 && phone.endsWith(qDigits))
          );
        });

      if (driverMatch || studentMatch) {
        matches.push({ slug, name });
      }
    }

    res.status(200).json({ matches: matches.slice(0, 8) });
  } catch {
    res.status(200).json({ matches: [] });
  }
}
