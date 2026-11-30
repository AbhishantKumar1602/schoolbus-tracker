import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LegalModal } from '../../components/LegalModal';
import { ShowcaseBottomNav } from '../../components/showcase/ShowcaseBottomNav';
import {
  createShowcaseSnapshot,
  parseShowcaseMode,
  SHOWCASE_MODES,
} from '../../services/showcaseData';

describe('F5: Showcase mode URL parsing & isolated snapshots', () => {
  it('parses valid showcase modes and rejects unknown or missing query values', () => {
    expect(parseShowcaseMode('')).toBeNull();
    expect(parseShowcaseMode('?login=1')).toBeNull();
    expect(parseShowcaseMode('?showcase=unknown_mode')).toBeNull();
    for (const mode of SHOWCASE_MODES) {
      expect(parseShowcaseMode(`?showcase=${mode}`)).toBe(mode);
      expect(parseShowcaseMode(`?foo=1&showcase=${mode.toUpperCase()}`)).toBe(mode);
    }
  });

  it('produces fresh, mode-accurate snapshots without mutating seed objects', () => {
    const fixedNow = 1_760_000_000_000;

    const superSnap = createShowcaseSnapshot('super_admin', fixedNow);
    expect(superSnap.session?.role).toBe('super_admin');
    expect(superSnap.isRootPortal).toBe(true);
    expect(superSnap.organizations.length).toBeGreaterThanOrEqual(3);
    expect(superSnap.announcements.length).toBeGreaterThanOrEqual(2);
    expect(superSnap.auditLogs.length).toBeGreaterThanOrEqual(3);

    const adminSnap = createShowcaseSnapshot('admin', fixedNow);
    expect(adminSnap.session?.role).toBe('admin');
    expect(adminSnap.isRootPortal).toBe(false);
    expect(adminSnap.unknownSchoolSlug).toBeNull();

    const studentSnap = createShowcaseSnapshot('student', fixedNow);
    expect(studentSnap.session?.role).toBe('student');
    expect(studentSnap.students.find((s) => s.id === 'stu-1')?.parentalConsent?.status).toBe(
      'granted'
    );
    expect(studentSnap.buses.find((b) => b.id === 'bus-1')?.status).toBe('running');
    expect(studentSnap.buses.find((b) => b.id === 'bus-1')?.liveLocation?.gpsActive).toBe(true);

    const consentSnap = createShowcaseSnapshot('consent', fixedNow);
    expect(consentSnap.session?.role).toBe('student');
    expect(consentSnap.students.find((s) => s.id === 'stu-1')?.parentalConsent).toBeUndefined();

    const driverIdleSnap = createShowcaseSnapshot('driver', fixedNow);
    expect(driverIdleSnap.session?.role).toBe('driver');
    const idleBus = driverIdleSnap.buses.find((b) => b.id === 'bus-1');
    expect(idleBus?.status).toBe('not_started');
    expect(idleBus?.liveLocation?.speedKmh).toBe(0);
    expect(driverIdleSnap.trips.some((t) => t.busId === 'bus-1' && t.status === 'running')).toBe(
      false
    );

    const driverDrivingSnap = createShowcaseSnapshot('driver_driving', fixedNow);
    expect(driverDrivingSnap.session?.role).toBe('driver');
    const drivingBus = driverDrivingSnap.buses.find((b) => b.id === 'bus-1');
    expect(drivingBus?.status).toBe('running');
    expect(drivingBus?.liveLocation?.speedKmh).toBe(28);
    expect(driverDrivingSnap.trips.some((t) => t.id === 'trp-1' && t.status === 'running')).toBe(
      true
    );
    expect(
      driverDrivingSnap.drivers.find((d) => d.id === 'drv-1')?.trackingConsentAt
    ).toBeDefined();

    const suspendedSnap = createShowcaseSnapshot('suspended', fixedNow);
    expect(suspendedSnap.session).toBeNull();
    expect(suspendedSnap.activeOrg.status).toBe('suspended');

    const notFoundSnap = createShowcaseSnapshot('not_found', fixedNow);
    expect(notFoundSnap.session).toBeNull();
    expect(notFoundSnap.unknownSchoolSlug).toBe('demo-unregistered');
  });
});

describe('F3 & F4: ShowcaseBottomNav & Preserved Legal Grievance Officer', () => {
  it('renders ShowcaseBottomNav with 5 items, active page semantics, badges, and safe-bottom', () => {
    const html = renderToStaticMarkup(
      React.createElement(ShowcaseBottomNav, {
        activeId: 'monitor',
        onSelect: () => {},
        items: [
          { id: 'monitor', label: 'Live', icon: React.createElement('span', null, 'R'), badge: 2 },
          { id: 'buses', label: 'Buses', icon: React.createElement('span', null, 'B') },
          { id: 'drivers', label: 'Drivers', icon: React.createElement('span', null, 'D') },
          { id: 'routes', label: 'Routes', icon: React.createElement('span', null, 'M') },
          { id: 'students', label: 'Students', icon: React.createElement('span', null, 'S'), badge: 1 },
        ],
      })
    );
    expect(html).toContain('aria-label="Bottom navigation"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('safe-bottom');
    expect(html).toContain('min-h-[48px]');
    expect(html).toContain('>2<');
    expect(html).toContain('Students');
  });

  it('preserves SliceCode Grievance Officer details in LegalModal grievance tab', () => {
    const html = renderToStaticMarkup(
      React.createElement(LegalModal, {
        initialTab: 'grievance',
        schoolName: 'S. D. Adarsh Vidyalaya',
        schoolAdminEmail: 'admin@sdav.com',
        onClose: () => {},
      })
    );
    expect(html).toContain('SliceCode');
    expect(html).toContain('connect.slicecode@gmail.com');
    expect(html).toContain('9929321602');
    expect(html).toContain('S. D. Adarsh Vidyalaya');
  });
});
