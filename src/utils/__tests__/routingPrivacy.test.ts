import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('routing provider configuration', () => {
  for (const baseUrl of ['', 'https://router.project-osrm.org/']) {
    it(`keeps coordinates local without an approved routing provider (${baseUrl || 'unset'})`, async () => {
      vi.stubEnv('VITE_OSRM_BASE_URL', baseUrl);
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      const { fetchRoadRoute, fetchMultiStopRouteSummary, optimizeRoadTripOrder } = await import('../routing');
      expect(await fetchRoadRoute(28, 77, 28.01, 77.01)).toMatchObject({ isFallback: true });
      expect(await fetchMultiStopRouteSummary([[28, 77], [28.01, 77.01]])).toMatchObject({ isFallback: true });
      expect(await optimizeRoadTripOrder(28, 77, null, null, [{ id: 'test', lat: 28.01, lng: 77.01 }])).toBeNull();
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  }
});
