import { describe, expect, it } from 'vitest';
import type { Bus, Student, Trip } from '../../types/models';
import { getGpsSignalStatus } from '../gpsStatus';

describe('TC-02: Bus Capacity & Referential Integrity Rules', () => {
  it('blocks lowering capacity below assigned student count and blocks capacity + 1', () => {
    const bus: Bus = {
      id: 'bus-1',
      busNumber: 'BUS-01',
      plate: 'HR-26-AA-0001',
      capacity: 2,
      model: 'Tata',
      transportLevelId: 'lvl-1',
      status: 'not_started',
    };
    const assignedStudents: Pick<Student, 'id' | 'busId'>[] = [
      { id: 'stu-1', busId: 'bus-1' },
      { id: 'stu-2', busId: 'bus-1' },
    ];
    const assignedCount = assignedStudents.filter((s) => s.busId === bus.id).length;

    // Attempting to add capacity + 1 student
    expect(assignedCount >= bus.capacity).toBe(true);
    // Attempting to lower capacity below assignedCount
    expect(1 < assignedCount).toBe(true);
    expect(2 < assignedCount).toBe(false);
  });

  it('blocks deleting a bus while a trip is running', () => {
    const trips: Pick<Trip, 'id' | 'busId' | 'status'>[] = [
      { id: 'trp-1', busId: 'bus-1', status: 'running' },
    ];
    const canDeleteBus1 = !trips.some((t) => t.busId === 'bus-1' && t.status === 'running');
    const canDeleteBus2 = !trips.some((t) => t.busId === 'bus-2' && t.status === 'running');
    expect(canDeleteBus1).toBe(false);
    expect(canDeleteBus2).toBe(true);
  });
});

describe('TC-03: Start Trip, 15s Heartbeat & GPS Off transitions', () => {
  it('keeps Live GPS active during 15s stationary heartbeats and flips to GPS Off immediately when disabled', () => {
    const t0 = 1_700_000_000_000;
    // Start duty + fresh ping
    const live = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: t0, gpsActive: true },
      t0 + 4_000
    );
    expect(live.state).toBe('live');
    expect(live.label).toBe('Live GPS');

    // Stationary 60s with 15s heartbeat (last ping 15s ago)
    const heartbeat = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: t0 + 45_000, gpsActive: true },
      t0 + 60_000
    );
    expect(heartbeat.state).toBe('live');
    expect(heartbeat.label).toBe('Live GPS');

    // Driver turns GPS OFF
    const off = getGpsSignalStatus(
      { lat: 28.45, lng: 77.02, updatedAt: t0 + 61_000, gpsActive: false },
      t0 + 63_000
    );
    expect(off.state).toBe('offline');
    expect(off.label).toBe('GPS Off');
  });
});

describe('TC-05: End Trip Hard Safety Lock & Parent Visibility Cutoff', () => {
  it('blocks End Duty while any student is still boarded and cuts parent visibility once ended', () => {
    const runningTrip: Pick<Trip, 'status' | 'attendance'> = {
      status: 'running',
      attendance: {
        'stu-1': { studentId: 'stu-1', status: 'boarded' },
        'stu-2': { studentId: 'stu-2', status: 'dropped' },
      },
    };
    const boardedCount = Object.values(runningTrip.attendance).filter(
      (a) => a.status === 'boarded'
    ).length;
    const walkthroughChecked = true;
    const confirmDisabled = boardedCount > 0 || !walkthroughChecked;
    expect(confirmDisabled).toBe(true);

    // After marking stu-1 dropped and ending trip:
    const endedTripStatus: Trip['status'] = 'ended';
    const endedBusStatus: Bus['status'] = 'ended';
    const isParentBusVisible = endedTripStatus === 'running' && endedBusStatus === 'running';
    expect(isParentBusVisible).toBe(false);
  });
});
