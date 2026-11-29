import { describe, expect, it } from 'vitest';
import { scrubPii } from '../../components/ErrorBoundary';
import { neutralizeCsvCell, parseCsv } from '../csv';
import { getDistanceToRouteKm, getIstDateIso } from '../geo';
import { formatAgeShort, getGpsSignalStatus } from '../gpsStatus';
import { formatEtaMinutes, orderStudentsForTrip } from '../routing';

describe('SEC-09: CSV sanitizer & RFC 4180 parser', () => {
  it('neutralizes Excel/Sheets formula triggers with leading apostrophe', () => {
    expect(neutralizeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(neutralizeCsvCell('+91 9876543210')).toBe(`"'+91 9876543210"`);
    expect(neutralizeCsvCell('-1+1')).toBe(`"'-1+1"`);
    expect(neutralizeCsvCell('@SUM(A1:A2)')).toBe(`"'@SUM(A1:A2)"`);
    expect(neutralizeCsvCell('Aarav Sharma')).toBe('"Aarav Sharma"');
  });

  it('parses quoted addresses containing commas and escaped quotes', () => {
    const csv =
      'admissionNo,name,className,section,homeAddress\n' +
      'SDAV-01,"Aarav Sharma",5,A,"Plot 14, Sector 47, ""Main Gate"", Gurugram"\r\n' +
      'SDAV-02,Diya Verma,4,B,"House 8, DLF Phase 2"';
    const rows = parseCsv(csv);
    expect(rows).toHaveLength(3);
    expect(rows[1][1]).toBe('Aarav Sharma');
    expect(rows[1][4]).toBe('Plot 14, Sector 47, "Main Gate", Gurugram');
    expect(rows[2][4]).toBe('House 8, DLF Phase 2');
  });
});

describe('GPS signal status thresholds', () => {
  const now = 1_700_000_000_000;

  it('returns offline when no location is present', () => {
    const res = getGpsSignalStatus(undefined, now);
    expect(res.state).toBe('offline');
    expect(res.isLive).toBe(false);
    expect(res.label).toBe('No GPS');
  });

  it('returns live within 35 seconds when gpsActive is true', () => {
    const res = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: now - 12_000, gpsActive: true },
      now
    );
    expect(res.state).toBe('live');
    expect(res.isLive).toBe(true);
    expect(res.ageText).toBe('12s ago');
  });

  it('returns delayed between 36s and 120s and offline beyond 120s', () => {
    const delayed = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: now - 60_000, gpsActive: true },
      now
    );
    expect(delayed.state).toBe('delayed');
    expect(delayed.isLive).toBe(false);

    const stale = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: now - 180_000, gpsActive: true },
      now
    );
    expect(stale.state).toBe('offline');
    expect(stale.label).toBe('GPS Offline');
  });

  it('returns GPS Off immediately when gpsActive is explicitly false', () => {
    const off = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: now - 2_000, gpsActive: false },
      now
    );
    expect(off.state).toBe('offline');
    expect(off.label).toBe('GPS Off');
    expect(formatAgeShort(2)).toBe('just now');
  });
});

describe('Routing helpers & corridor ordering', () => {
  it('formats ETA durations accurately', () => {
    expect(formatEtaMinutes(30)).toBe('1 min');
    expect(formatEtaMinutes(420)).toBe('7 min');
    expect(formatEtaMinutes(3600)).toBe('1h');
    expect(formatEtaMinutes(4500)).toBe('1h 15m');
  });

  it('orders morning stops inward toward school and afternoon stops outward', () => {
    const school = { lat: 28.46, lng: 77.03 };
    const stops = [
      { id: 'near', lat: 28.462, lng: 77.031 },
      { id: 'far', lat: 28.50, lng: 77.08 },
      { id: 'mid', lat: 28.48, lng: 77.055 },
    ];
    const morning = orderStudentsForTrip(stops, school.lat, school.lng, 'morning');
    expect(morning.map((s) => s.id)).toEqual(['far', 'mid', 'near']);

    const afternoon = orderStudentsForTrip(stops, school.lat, school.lng, 'afternoon');
    expect(afternoon.map((s) => s.id)).toEqual(['near', 'mid', 'far']);
  });
});

describe('Route corridor distance, IST date & ErrorBoundary PII scrubbing', () => {
  it('computes distance to route segment rather than only discrete stops', () => {
    const stops = [
      { lat: 28.40, lng: 77.00 },
      { lat: 28.40, lng: 77.06 },
    ];
    // Midpoint on the road segment (~3 km from each stop, 0 km from segment)
    const distOnCorridor = getDistanceToRouteKm(28.40, 77.03, stops);
    expect(distOnCorridor).toBeLessThan(0.05);

    // 1.1 km north of the corridor
    const distOffCorridor = getDistanceToRouteKm(28.41, 77.03, stops);
    expect(distOffCorridor).toBeGreaterThan(0.9);
  });

  it('formats IST date accurately around UTC midnight', () => {
    // 2026-11-29T20:00:00Z is 2026-11-30 01:30 IST
    const utcEvening = new Date('2026-11-29T20:00:00Z');
    expect(getIstDateIso(utcEvening)).toBe('2026-11-30');
  });

  it('scrubs emails, phone numbers, and negative/short-decimal GPS coordinates', () => {
    const raw =
      'Crash for parent@example.com (+91 98765 43210) near 28.42, 77.04 and -33.868, 151.209';
    const clean = scrubPii(raw);
    expect(clean).not.toContain('parent@example.com');
    expect(clean).not.toContain('98765');
    expect(clean).not.toContain('28.42, 77.04');
    expect(clean).not.toContain('-33.868, 151.209');
    expect(clean).toContain('[REDACTED_EMAIL]');
    expect(clean).toContain('[REDACTED_PHONE]');
    expect(clean).toContain('[REDACTED_GPS]');
  });
});
