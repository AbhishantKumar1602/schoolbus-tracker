#!/usr/bin/env node
/**
 * Automated Live Security & IDOR Verifier (TC-01 & TC-04)
 * Usage:
 *   source .env.local
 *   node scripts/verify-live-security.mjs
 *
 * Optional env vars for authenticated TC-01 / TC-04 checks:
 *   TEST_SCHOOL_SLUG=sdav
 *   SUPER_ADMIN_EMAIL=admin@admin.com SUPER_ADMIN_PASS=...
 *   PARENT_EMAIL=... PARENT_PASS=... OTHER_STUDENT_ID=stu-2 OTHER_BUS_ID=bus-2 ASSIGNED_BUS_ID=bus-1 DRIVER_ID=drv-1
 */

import fs from 'node:fs';
import path from 'node:path';

// Auto-load .env.local if variables weren't exported into the child process
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || 'transport-service-3041f';
const API_KEY = process.env.VITE_FIREBASE_API_KEY || '';
const SLUG = process.env.TEST_SCHOOL_SLUG || 'sdav';
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

let passed = 0;
let failed = 0;

async function signIn(email, password) {
  if (!API_KEY) throw new Error('Missing VITE_FIREBASE_API_KEY (run: source .env.local)');
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const data = await res.json();
  if (!data.idToken) {
    throw new Error(`Sign-in failed for ${email}: ${data.error?.message || res.status}`);
  }
  return data.idToken;
}

async function expectDenied(label, path, idToken = '') {
  const headers = idToken ? { Authorization: `Bearer ${idToken}` } : {};
  const res = await fetch(`${BASE}/${path}`, { headers });
  if (res.status === 403) {
    console.log(`  PASS [403 PERMISSION_DENIED]: ${label}`);
    passed++;
  } else {
    const body = await res.text();
    console.error(`  FAIL [HTTP ${res.status}]: ${label}\n    ${body.slice(0, 180)}`);
    failed++;
  }
}

console.log(`\n=== TC-01 & TC-04 Live Firestore Rules Audit (${PROJECT_ID} / tenants/${SLUG}) ===\n`);

console.log('1) Unauthenticated access checks (all MUST be 403 PERMISSION_DENIED):');
await expectDenied('Unauth read students', `tenants/${SLUG}/students`);
await expectDenied('Unauth read drivers', `tenants/${SLUG}/drivers`);
await expectDenied('Unauth read buses', `tenants/${SLUG}/buses`);
await expectDenied('Unauth read organizations', 'organizations');

if (process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASS) {
  console.log('\n2) TC-01 Super Admin tenant isolation (Super Admin MUST be denied child school data):');
  const superToken = await signIn(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASS);
  await expectDenied('Super Admin read tenants/students', `tenants/${SLUG}/students`, superToken);
  await expectDenied('Super Admin read tenants/drivers', `tenants/${SLUG}/drivers`, superToken);
  await expectDenied('Super Admin read tenants/buses', `tenants/${SLUG}/buses`, superToken);
} else {
  console.log('\n2) Skipping Super Admin check (set SUPER_ADMIN_EMAIL & SUPER_ADMIN_PASS to run).');
}

if (process.env.PARENT_EMAIL && process.env.PARENT_PASS) {
  console.log('\n3) TC-04 Parent Server-Side IDOR checks (all 4 MUST be 403 PERMISSION_DENIED):');
  const parentToken = await signIn(process.env.PARENT_EMAIL, process.env.PARENT_PASS);
  const otherStudentId = process.env.OTHER_STUDENT_ID || 'stu-2';
  const otherBusId = process.env.OTHER_BUS_ID || 'bus-2';
  const assignedBusId = process.env.ASSIGNED_BUS_ID || 'bus-1';
  const driverId = process.env.DRIVER_ID || 'drv-1';

  await expectDenied(`Parent read Student B (${otherStudentId})`, `tenants/${SLUG}/students/${otherStudentId}`, parentToken);
  await expectDenied(`Parent read unassigned Bus (${otherBusId})`, `tenants/${SLUG}/buses/${otherBusId}`, parentToken);
  await expectDenied(`Parent read assigned Bus while off-duty (${assignedBusId})`, `tenants/${SLUG}/buses/${assignedBusId}`, parentToken);
  await expectDenied(`Parent read Driver license doc (${driverId})`, `tenants/${SLUG}/drivers/${driverId}`, parentToken);
} else {
  console.log('\n3) Skipping TC-04 Parent IDOR check (set PARENT_EMAIL & PARENT_PASS to run).');
}

console.log(`\nSummary: ${passed} passed, ${failed} failed.\n`);
process.exit(failed > 0 ? 1 : 0);
