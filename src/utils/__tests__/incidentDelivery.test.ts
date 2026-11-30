import { afterEach, describe, expect, it, vi } from 'vitest';
import { withinIncidentDeadline } from '../incidentDelivery';

afterEach(() => vi.useRealTimers());

describe('incident delivery deadlines', () => {
  it('preserves confirmed and rejected results', async () => {
    await expect(withinIncidentDeadline(Promise.resolve('recorded'), 50))
      .resolves.toEqual({ completed: true, value: 'recorded' });
    await expect(withinIncidentDeadline(Promise.reject(new Error('offline')), 50))
      .rejects.toThrow('offline');
  });

  it('returns unconfirmed on timeout and tolerates a late write rejection', async () => {
    vi.useFakeTimers();
    let rejectWrite!: (error: Error) => void;
    const write = new Promise<void>((_, reject) => { rejectWrite = reject; });
    const result = withinIncidentDeadline(write, 4000);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(result).resolves.toEqual({ completed: false });
    rejectWrite(new Error('late rejection'));
    await vi.runAllTimersAsync();
  });
});
