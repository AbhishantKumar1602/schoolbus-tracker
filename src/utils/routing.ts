import { getDistanceKm } from './geo';

const configuredRoutingUrl = (import.meta.env.VITE_OSRM_BASE_URL || '').trim().replace(/\/+$/, '');
const OSRM_BASE_URL = configuredRoutingUrl &&
  !/^https?:\/\/router\.project-osrm\.org(?:[:/]|$)/i.test(configuredRoutingUrl)
  ? configuredRoutingUrl
  : '';

export interface RoadRouteResult {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  nextInstruction?: string;
  isFallback: boolean;
}

function formatManeuver(step: {
  name?: string;
  maneuver?: { type?: string; modifier?: string };
}): string | undefined {
  const type = step.maneuver?.type;
  const mod = step.maneuver?.modifier;
  const road = step.name?.trim();
  if (!type) return undefined;

  if (type === 'arrive') return 'Arrive at destination';
  if (type === 'depart') return road ? `Head along ${road}` : 'Proceed along route';
  if (type === 'roundabout' || type === 'rotary') {
    return road ? `Take roundabout onto ${road}` : 'Take the roundabout';
  }
  const action = mod ? `${type} ${mod}` : type;
  const clean = action.charAt(0).toUpperCase() + action.slice(1);
  return road ? `${clean} onto ${road}` : clean;
}

/**
 * Fetches a real road-following driving route between two points using OSRM.
 * Uses `approaches=unrestricted;curb` so the destination is approached from the
 * correct side of the road instead of snapping across a divider, and supports
 * optional bus heading (bearing) to avoid unnecessary U-turns.
 */
export async function fetchRoadRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  signal?: AbortSignal,
  busHeadingDeg?: number
): Promise<RoadRouteResult> {
  const fallbackDistMeters = Math.round(getDistanceKm(fromLat, fromLng, toLat, toLng) * 1000);
  const fallbackDuration = Math.max(60, Math.round((fallbackDistMeters / 1000 / 24) * 3600));

  try {
    if (!OSRM_BASE_URL) throw new Error('Approved routing provider not configured');
    const params = new URLSearchParams({
      overview: 'full',
      geometries: 'geojson',
      steps: 'true',
      approaches: 'unrestricted;curb',
    });
    if (busHeadingDeg !== undefined && Number.isFinite(busHeadingDeg)) {
      params.set('bearings', `${Math.round(busHeadingDeg)},60;`);
    }
    const url = `${OSRM_BASE_URL}/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?${params.toString()}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    const coords = route?.geometry?.coordinates as [number, number][] | undefined;
    if (!route || !coords || coords.length < 2) {
      throw new Error('No road route geometry returned');
    }

    const steps = route.legs?.[0]?.steps as
      | { name?: string; maneuver?: { type?: string; modifier?: string } }[]
      | undefined;
    const nextStep = steps && steps.length > 1 ? steps[1] : steps?.[0];

    return {
      coordinates: coords.map(([lng, lat]) => [lat, lng]),
      distanceMeters: Math.round(route.distance ?? fallbackDistMeters),
      durationSeconds: Math.round(route.duration ?? fallbackDuration),
      nextInstruction: nextStep ? formatManeuver(nextStep) : undefined,
      isFallback: false,
    };
  } catch {
    return {
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng],
      ],
      distanceMeters: fallbackDistMeters,
      durationSeconds: fallbackDuration,
      isFallback: true,
    };
  }
}

/**
 * Fetches a continuous multi-stop road-following polyline through an ordered list of waypoints.
 */
export async function fetchMultiStopRoadRoute(
  waypoints: [number, number][],
  signal?: AbortSignal
): Promise<[number, number][]> {
  const summary = await fetchMultiStopRouteSummary(waypoints, 0, signal);
  return summary.coordinates;
}

/**
 * Fetches a continuous multi-stop road-following route (geometry + total distance + ETA),
 * adding realistic boarding/drop dwell time (default 45s) for each intermediate stop.
 */
export async function fetchMultiStopRouteSummary(
  waypoints: [number, number][],
  dwellSecondsPerIntermediateStop = 45,
  signal?: AbortSignal
): Promise<RoadRouteResult> {
  if (waypoints.length < 2) {
    return {
      coordinates: waypoints,
      distanceMeters: 0,
      durationSeconds: 0,
      isFallback: true,
    };
  }

  const intermediateCount = Math.max(0, waypoints.length - 2);
  const dwellSeconds = intermediateCount * dwellSecondsPerIntermediateStop;

  let fallbackDistMeters = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    fallbackDistMeters +=
      getDistanceKm(waypoints[i][0], waypoints[i][1], waypoints[i + 1][0], waypoints[i + 1][1]) *
      1000;
  }
  fallbackDistMeters = Math.round(fallbackDistMeters);
  const fallbackDuration =
    Math.max(60, Math.round((fallbackDistMeters / 1000 / 24) * 3600)) + dwellSeconds;

  try {
    if (!OSRM_BASE_URL) throw new Error('Approved routing provider not configured');
    const coordStr = waypoints.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const url = `${OSRM_BASE_URL}/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    const coords = route?.geometry?.coordinates as [number, number][] | undefined;
    if (!route || !coords || coords.length < 2) {
      throw new Error('No multi-stop route returned');
    }
    return {
      coordinates: coords.map(([lng, lat]) => [lat, lng]),
      distanceMeters: Math.round(route.distance ?? fallbackDistMeters),
      durationSeconds: Math.round((route.duration ?? fallbackDuration) + dwellSeconds),
      isFallback: false,
    };
  } catch {
    return {
      coordinates: waypoints,
      distanceMeters: fallbackDistMeters,
      durationSeconds: fallbackDuration,
      isFallback: true,
    };
  }
}

export function formatEtaMinutes(durationSeconds: number): string {
  const mins = Math.max(1, Math.round(durationSeconds / 60));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Fallback corridor ordering when offline:
 * - Morning: starts from furthest student from school and sweeps inward.
 * - Afternoon: starts from school and sweeps outward.
 */
export function orderStudentsForTrip<T extends { lat: number; lng: number }>(
  items: T[],
  schoolLat: number,
  schoolLng: number,
  tripType: 'morning' | 'afternoon'
): T[] {
  if (items.length <= 1) return items;

  const remaining = items.map((item) => ({
    item,
    distToSchool: getDistanceKm(item.lat, item.lng, schoolLat, schoolLng),
  }));

  if (tripType === 'afternoon') {
    const ordered: T[] = [];
    let curLat = schoolLat;
    let curLng = schoolLng;
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestScore = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const dFromCur = getDistanceKm(curLat, curLng, remaining[i].item.lat, remaining[i].item.lng);
        const score = dFromCur + remaining[i].distToSchool * 0.25;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      const [picked] = remaining.splice(bestIdx, 1);
      ordered.push(picked.item);
      curLat = picked.item.lat;
      curLng = picked.item.lng;
    }
    return ordered;
  }

  remaining.sort((a, b) => b.distToSchool - a.distToSchool);
  const ordered: T[] = [];
  const first = remaining.shift()!;
  ordered.push(first.item);
  let curLat = first.item.lat;
  let curLng = first.item.lng;
  let curDistToSchool = first.distToSchool;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const dFromCur = getDistanceKm(curLat, curLng, cand.item.lat, cand.item.lng);
      const backtrackPenalty = cand.distToSchool > curDistToSchool + 0.35 ? 2.5 : 0;
      const score = dFromCur + backtrackPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [picked] = remaining.splice(bestIdx, 1);
    ordered.push(picked.item);
    curLat = picked.item.lat;
    curLng = picked.item.lng;
    curDistToSchool = Math.min(curDistToSchool, picked.distToSchool);
  }

  return ordered;
}

export interface OptimizedRoadTripResult {
  orderedIds: string[];
  totalDistanceMeters: number;
  totalDurationSeconds: number;
}

/**
 * Uses OSRM's real-road Trip Optimizer (/trip/v1/driving) to compute the true shortest
 * driving sequence from Start (Bus) -> all stops -> End (School), respecting actual road
 * connections and turns instead of straight-line Haversine guesses.
 */
export async function optimizeRoadTripOrder(
  startLat: number,
  startLng: number,
  endLat: number | null,
  endLng: number | null,
  stops: { id: string; lat: number; lng: number }[],
  signal?: AbortSignal
): Promise<OptimizedRoadTripResult | null> {
  if (!OSRM_BASE_URL || stops.length === 0) return null;

  const hasFixedEnd = endLat !== null && endLng !== null;
  const allCoords: [number, number][] = [
    [startLat, startLng],
    ...stops.map((s) => [s.lat, s.lng] as [number, number]),
    ...(hasFixedEnd ? [[endLat, endLng] as [number, number]] : []),
  ];

  try {
    const coordStr = allCoords.map(([lat, lng]) => `${lng},${lat}`).join(';');
    const params = new URLSearchParams({
      source: 'first',
      roundtrip: 'false',
      overview: 'false',
    });
    if (hasFixedEnd) {
      params.set('destination', 'last');
    }

    const url = `${OSRM_BASE_URL}/trip/v1/driving/${coordStr}?${params.toString()}`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`OSRM Trip HTTP ${res.status}`);
    const data = await res.json();
    const trip = data?.trips?.[0];
    const waypoints = data?.waypoints as { waypoint_index: number }[] | undefined;

    if (!trip || !waypoints || waypoints.length !== allCoords.length) {
      throw new Error('Invalid OSRM trip response');
    }

    const rankedStops = stops
      .map((s, idx) => ({
        id: s.id,
        orderPos: waypoints[idx + 1]?.waypoint_index ?? idx + 1,
      }))
      .sort((a, b) => a.orderPos - b.orderPos);

    return {
      orderedIds: rankedStops.map((r) => r.id),
      totalDistanceMeters: Math.round(trip.distance ?? 0),
      totalDurationSeconds: Math.round(trip.duration ?? 0),
    };
  } catch {
    return null;
  }
}
