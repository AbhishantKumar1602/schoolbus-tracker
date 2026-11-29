#!/usr/bin/env node
/**
 * OPS-03: Firestore Tenant Backup Utility (Works on Free Spark Plan)
 * Exports organizations, orgPublic, and all tenants/{slug}/* collections
 * to a timestamped local JSON file under ./backups/ (ignored by Git).
 *
 * Usage:
 *   export FIREBASE_SERVICE_ACCOUNT_JSON="$(cat /path/to/service-account.json)"
 *   node scripts/backup-firestore.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!rawEnv || !rawEnv.trim()) {
  console.error('Error: Set FIREBASE_SERVICE_ACCOUNT_JSON before running backup.');
  process.exit(1);
}

const parsed = JSON.parse(rawEnv.trim());
const privateKey = String(parsed.private_key || '').replace(/\\n/g, '\n');

if (getApps().length === 0) {
  initializeApp({
    credential: cert({
      projectId: parsed.project_id,
      clientEmail: parsed.client_email,
      privateKey,
    }),
  });
}

const db = getFirestore();
const SUBCOLLECTIONS = [
  'school',
  'transportLevels',
  'routes',
  'buses',
  'drivers',
  'driverPublic',
  'students',
  'trips',
  'pickupRequests',
  'alerts',
  'auditLogs',
];

async function dumpCollection(colRef) {
  const snap = await colRef.get();
  const out = {};
  snap.forEach((docSnap) => {
    out[docSnap.id] = docSnap.data();
  });
  return out;
}

const backup = {
  exportedAt: new Date().toISOString(),
  projectId: parsed.project_id,
  organizations: await dumpCollection(db.collection('organizations')),
  orgPublic: await dumpCollection(db.collection('orgPublic')),
  tenants: {},
};

const slugs = Object.keys(backup.organizations);
for (const slug of slugs) {
  backup.tenants[slug] = {};
  for (const sub of SUBCOLLECTIONS) {
    backup.tenants[slug][sub] = await dumpCollection(
      db.collection('tenants').doc(slug).collection(sub)
    );
  }
}

const backupDir = path.resolve(process.cwd(), 'backups');
fs.mkdirSync(backupDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outPath = path.join(backupDir, `firestore-backup-${stamp}.json`);
fs.writeFileSync(outPath, JSON.stringify(backup, null, 2), 'utf8');

console.log(`Backup saved (${slugs.length} school tenant(s)): ${outPath}`);
