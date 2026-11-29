#!/usr/bin/env node
/**
 * OPS-03: Firestore Tenant Restore Utility (Works on Free Spark Plan)
 * Restores a JSON backup exported by scripts/backup-firestore.mjs.
 * Dry-run by default; pass --confirm to write to Firestore.
 *
 * Usage:
 *   export FIREBASE_SERVICE_ACCOUNT_JSON="$(cat /path/to/service-account.json)"
 *   node scripts/restore-firestore.mjs backups/firestore-backup-....json [--confirm]
 */

import fs from 'node:fs';
import path from 'node:path';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const confirm = args.includes('--confirm');
const fileArg = args.find((a) => !a.startsWith('--'));

if (!fileArg) {
  console.error('Usage: node scripts/restore-firestore.mjs <backup.json> [--confirm]');
  process.exit(1);
}

const backupPath = path.resolve(process.cwd(), fileArg);
if (!fs.existsSync(backupPath)) {
  console.error(`Backup file not found: ${backupPath}`);
  process.exit(1);
}

const rawEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (!rawEnv || !rawEnv.trim()) {
  console.error('Error: Set FIREBASE_SERVICE_ACCOUNT_JSON before running restore.');
  process.exit(1);
}

const parsedCreds = JSON.parse(rawEnv.trim());
const privateKey = String(parsedCreds.private_key || '').replace(/\\n/g, '\n');

if (getApps().length === 0) {
  initializeApp({
    credential: cert({
      projectId: parsedCreds.project_id,
      clientEmail: parsedCreds.client_email,
      privateKey,
    }),
  });
}

const db = getFirestore();
const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));

let docCount = 0;

async function restoreCollection(colPath, docsMap) {
  if (!docsMap || typeof docsMap !== 'object') return;
  const entries = Object.entries(docsMap);
  for (let i = 0; i < entries.length; i += 300) {
    const chunk = entries.slice(i, i + 300);
    if (confirm) {
      const batch = db.batch();
      for (const [docId, data] of chunk) {
        batch.set(db.doc(`${colPath}/${docId}`), data, { merge: true });
      }
      await batch.commit();
    }
    docCount += chunk.length;
  }
}

await restoreCollection('organizations', backup.organizations);
await restoreCollection('orgPublic', backup.orgPublic);

for (const [slug, subs] of Object.entries(backup.tenants || {})) {
  for (const [subName, docsMap] of Object.entries(subs || {})) {
    await restoreCollection(`tenants/${slug}/${subName}`, docsMap);
  }
}

console.log(
  confirm
    ? `Restore COMPLETE (${docCount} document(s) merged into ${parsedCreds.project_id}).`
    : `DRY RUN ONLY (${docCount} document(s) would be restored into ${parsedCreds.project_id}). Pass --confirm to execute.`
);
