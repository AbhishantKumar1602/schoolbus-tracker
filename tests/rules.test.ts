/**
 * Firestore Security Rules Emulator Release Test Suite
 *
 * Run locally with Firebase Emulator:
 *   npx --yes firebase-tools@15.37.0 emulators:exec --project demo-schoolbus-rules --only firestore "npm run test:rules"
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { doc, getDoc, setDoc, Timestamp, updateDoc } from 'firebase/firestore';

const RUN_EMULATOR = process.env.FIRESTORE_EMULATOR_HOST !== undefined;

describe.skipIf(!RUN_EMULATOR)('Firestore Security Rules — Pre-Launch Attack Suite', () => {
  // Loaded dynamically so `npx vitest run` succeeds cleanly even before installing @firebase/rules-unit-testing
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let testEnv: any;
  let assertFails: <T>(pr: Promise<T>) => Promise<unknown>;
  let assertSucceeds: <T>(pr: Promise<T>) => Promise<T>;

  beforeAll(async () => {
    const modName = '@firebase/rules-unit-testing';
    const rut = await import(/* @vite-ignore */ modName);
    assertFails = rut.assertFails;
    assertSucceeds = rut.assertSucceeds;
    testEnv = await rut.initializeTestEnvironment({
      projectId: 'demo-schoolbus-rules',
      firestore: {
        rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      },
    });
  });

  afterAll(async () => {
    await testEnv?.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx: { firestore: () => ReturnType<typeof doc>['firestore'] }) => {
      const db = ctx.firestore();
      // Active School A & Suspended School B
      await setDoc(doc(db, 'organizations', 'school-a'), { slug: 'school-a', status: 'active' });
      await setDoc(doc(db, 'organizations', 'school-b'), { slug: 'school-b', status: 'active' });
      await setDoc(doc(db, 'organizations', 'school-susp'), {
        slug: 'school-susp',
        status: 'suspended',
      });

      // School A data
      await setDoc(doc(db, 'tenants/school-a/buses', 'bus-1'), {
        id: 'bus-1',
        status: 'running',
        liveLocation: { lat: 28.45, lng: 77.02, updatedAt: 1_700_000_000_000, speedKmh: 25 },
      });
      await setDoc(doc(db, 'tenants/school-a/buses', 'bus-2'), {
        id: 'bus-2',
        status: 'ended',
        liveLocation: { lat: 28.45, lng: 77.02, updatedAt: 1_700_000_000_000, speedKmh: 0 },
      });
      await setDoc(doc(db, 'tenants/school-a/drivers', 'drv-valid'), {
        id: 'drv-valid',
        active: true,
        licenseExpiryTs: Timestamp.fromMillis(Date.now() + 86_400_000 * 30),
      });
      await setDoc(doc(db, 'tenants/school-a/drivers', 'drv-expired'), {
        id: 'drv-expired',
        active: true,
        licenseExpiryTs: Timestamp.fromMillis(Date.now() - 86_400_000),
      });
      await setDoc(doc(db, 'tenants/school-a/students', 'stu-1'), {
        id: 'stu-1',
        busId: 'bus-1',
        loginId: 'parent1@example.com',
      });
      await setDoc(doc(db, 'tenants/school-a/students', 'stu-2'), {
        id: 'stu-2',
        busId: 'bus-1',
        loginId: 'parent2@example.com',
      });
      await setDoc(doc(db, 'tenants/school-a/tripAttendance', 'trp-1_stu-1'), {
        id: 'trp-1_stu-1',
        tripId: 'trp-1',
        busId: 'bus-1',
        studentId: 'stu-1',
        tripStatus: 'running',
        status: 'waiting',
      });
      await setDoc(doc(db, 'tenants/school-a/tripAttendance', 'trp-1_stu-1-boarded'), {
        id: 'trp-1_stu-1-boarded',
        tripId: 'trp-1',
        busId: 'bus-1',
        studentId: 'stu-1',
        tripStatus: 'running',
        status: 'boarded',
      });

      // School B & Suspended School data
      await setDoc(doc(db, 'tenants/school-b/students', 'stu-b1'), { id: 'stu-b1', busId: 'bus-b1' });
      await setDoc(doc(db, 'tenants/school-susp/buses', 'bus-s1'), {
        id: 'bus-s1',
        status: 'running',
      });
    });
  });

  it('1. Blocks cross-tenant read (school-a admin reading school-b student)', async () => {
    const db = testEnv
      .authenticatedContext('admin-a', { role: 'admin', orgSlug: 'school-a' })
      .firestore();
    await assertFails(getDoc(doc(db, 'tenants/school-b/students', 'stu-b1')));
  });

  it('2. Blocks cross-tenant write (school-a admin writing school-b bus)', async () => {
    const db = testEnv
      .authenticatedContext('admin-a', { role: 'admin', orgSlug: 'school-a' })
      .firestore();
    await assertFails(setDoc(doc(db, 'tenants/school-b/buses', 'bus-x'), { id: 'bus-x' }));
  });

  it('3. Blocks Super Admin from reading child or driver data', async () => {
    const db = testEnv
      .authenticatedContext('super', { role: 'super_admin', orgSlug: null })
      .firestore();
    await assertFails(getDoc(doc(db, 'tenants/school-a/students', 'stu-1')));
    await assertFails(getDoc(doc(db, 'tenants/school-a/drivers', 'drv-valid')));
  });

  it('4. Blocks Parent from reading another child in same school', async () => {
    const db = testEnv
      .authenticatedContext('p1', {
        role: 'student',
        orgSlug: 'school-a',
        studentId: 'stu-1',
        studentIds: ['stu-1'],
        busId: 'bus-1',
        busIds: ['bus-1'],
      })
      .firestore();
    await assertSucceeds(getDoc(doc(db, 'tenants/school-a/students', 'stu-1')));
    await assertFails(getDoc(doc(db, 'tenants/school-a/students', 'stu-2')));
  });

  it('5. Blocks Parent from reading off-duty bus or unassigned bus', async () => {
    const db = testEnv
      .authenticatedContext('p1', {
        role: 'student',
        orgSlug: 'school-a',
        studentId: 'stu-1',
        studentIds: ['stu-1'],
        busId: 'bus-1',
        busIds: ['bus-1', 'bus-2'],
      })
      .firestore();
    await assertSucceeds(getDoc(doc(db, 'tenants/school-a/buses', 'bus-1')));
    await assertFails(getDoc(doc(db, 'tenants/school-a/buses', 'bus-2')));
  });

  it('6. Blocks Parent from reading full Driver PII', async () => {
    const db = testEnv
      .authenticatedContext('p1', {
        role: 'student',
        orgSlug: 'school-a',
        studentId: 'stu-1',
        studentIds: ['stu-1'],
        busId: 'bus-1',
        busIds: ['bus-1'],
      })
      .firestore();
    await assertFails(getDoc(doc(db, 'tenants/school-a/drivers', 'drv-valid')));
  });

  it('7. Blocks Driver from updating another bus', async () => {
    const db = testEnv
      .authenticatedContext('drv1', {
        role: 'driver',
        orgSlug: 'school-a',
        driverId: 'drv-valid',
        busId: 'bus-1',
      })
      .firestore();
    await assertFails(updateDoc(doc(db, 'tenants/school-a/buses', 'bus-2'), { status: 'running' }));
  });

  it('8. Blocks Parent from creating fake tripAttendance or reverting boarded status (SEC-02)', async () => {
    const db = testEnv
      .authenticatedContext('p1', {
        role: 'student',
        orgSlug: 'school-a',
        studentId: 'stu-1',
        studentIds: ['stu-1'],
        busId: 'bus-1',
        busIds: ['bus-1'],
      })
      .firestore();
    // Allowed: mark waiting -> absent on running trip
    await assertSucceeds(
      updateDoc(doc(db, 'tenants/school-a/tripAttendance', 'trp-1_stu-1'), {
        status: 'absent',
        updatedAt: Date.now(),
      })
    );
    // Blocked: revert boarded -> absent
    await assertFails(
      updateDoc(doc(db, 'tenants/school-a/tripAttendance', 'trp-1_stu-1-boarded'), {
        status: 'absent',
        updatedAt: Date.now(),
      })
    );
    // Blocked: create synthetic tripAttendance
    await assertFails(
      setDoc(doc(db, 'tenants/school-a/tripAttendance', 'trp-fake_stu-1'), {
        id: 'trp-fake_stu-1',
        tripId: 'trp-fake',
        busId: 'bus-1',
        studentId: 'stu-1',
        tripStatus: 'running',
        status: 'absent',
      })
    );
  });

  it('9. Blocks Driver with expired license from starting duty (SEC-04)', async () => {
    const db = testEnv
      .authenticatedContext('drv-exp', {
        role: 'driver',
        orgSlug: 'school-a',
        driverId: 'drv-expired',
        busId: 'bus-2',
      })
      .firestore();
    await assertFails(
      updateDoc(doc(db, 'tenants/school-a/buses', 'bus-2'), {
        status: 'running',
      })
    );
  });

  it('10. Blocks Driver from out-of-bounds GPS or <4s spam writes (SEC-04)', async () => {
    const db = testEnv
      .authenticatedContext('drv1', {
        role: 'driver',
        orgSlug: 'school-a',
        driverId: 'drv-valid',
        busId: 'bus-1',
      })
      .firestore();
    // Out-of-bounds speed
    await assertFails(
      updateDoc(doc(db, 'tenants/school-a/buses', 'bus-1'), {
        liveLocation: { lat: 28.45, lng: 77.02, updatedAt: 1_700_000_010_000, speedKmh: 250 },
      })
    );
    // Too frequent (<4s gap)
    await assertFails(
      updateDoc(doc(db, 'tenants/school-a/buses', 'bus-1'), {
        liveLocation: { lat: 28.45, lng: 77.02, updatedAt: 1_700_000_001_000, speedKmh: 25 },
      })
    );
    // Valid update (>=4s gap)
    await assertSucceeds(
      updateDoc(doc(db, 'tenants/school-a/buses', 'bus-1'), {
        liveLocation: { lat: 28.46, lng: 77.03, updatedAt: 1_700_000_015_000, speedKmh: 30 },
      })
    );
  });

  it('11. Blocks suspended school members even with valid ID token (SEC-03)', async () => {
    const db = testEnv
      .authenticatedContext('p-susp', {
        role: 'student',
        orgSlug: 'school-susp',
        studentId: 'stu-s1',
        studentIds: ['stu-s1'],
        busId: 'bus-s1',
        busIds: ['bus-s1'],
      })
      .firestore();
    await assertFails(getDoc(doc(db, 'tenants/school-susp/buses', 'bus-s1')));
  });

  it('12. Blocks client writes to organizations and auditLogs', async () => {
    const db = testEnv
      .authenticatedContext('admin-a', { role: 'admin', orgSlug: 'school-a' })
      .firestore();
    await assertFails(setDoc(doc(db, 'organizations', 'school-a'), { status: 'active' }));
    await assertFails(setDoc(doc(db, 'tenants/school-a/auditLogs', 'log-1'), { action: 'fake' }));
  });

  it('requires an active school administrator to acknowledge a recorded SOS', async () => {
    const driver = testEnv.authenticatedContext('drv1', {
      role: 'driver', orgSlug: 'school-a', driverId: 'drv-valid', busId: 'bus-1',
    }).firestore();
    const admin = testEnv.authenticatedContext('admin-a', { role: 'admin', orgSlug: 'school-a' }).firestore();
    const otherAdmin = testEnv.authenticatedContext('admin-b', { role: 'admin', orgSlug: 'school-b' }).firestore();
    const path = 'tenants/school-a/alerts';
    const createdAt = Date.now();
    await assertSucceeds(setDoc(doc(driver, path, 'sos-1'), {
      id: 'sos-1', busId: 'bus-1', type: 'sos', message: 'Staging drill', createdAt, resolved: false,
    }));
    await assertFails(updateDoc(doc(driver, path, 'sos-1'), { acknowledgedAt: createdAt }));
    await assertFails(updateDoc(doc(otherAdmin, path, 'sos-1'), { acknowledgedAt: createdAt }));
    await assertSucceeds(updateDoc(doc(admin, path, 'sos-1'), { acknowledgedAt: createdAt }));
    await assertSucceeds(getDoc(doc(driver, path, 'sos-1')));
  });

  it('does not accept a driver-created SOS as already acknowledged', async () => {
    const driver = testEnv.authenticatedContext('drv1', {
      role: 'driver', orgSlug: 'school-a', driverId: 'drv-valid', busId: 'bus-1',
    }).firestore();
    const createdAt = Date.now();
    await assertFails(setDoc(doc(driver, 'tenants/school-a/alerts', 'sos-2'), {
      id: 'sos-2', busId: 'bus-1', type: 'sos', message: 'Staging drill',
      createdAt, resolved: false, acknowledgedAt: createdAt,
    }));
  });
});
