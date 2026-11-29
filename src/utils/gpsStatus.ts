import type { Bus } from '../types/models';

export type GpsSignalState = 'live' | 'delayed' | 'offline';

export interface GpsSignalInfo {
  state: GpsSignalState;
  label: string;
  ageText: string;
  ageSeconds: number | null;
  isLive: boolean;
}

export function formatAgeShort(ageSeconds: number): string {
  if (ageSeconds < 5) return 'just now';
  if (ageSeconds < 60) return `${ageSeconds}s ago`;
  const mins = Math.floor(ageSeconds / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function getGpsSignalStatus(
  liveLocation?: Bus['liveLocation'],
  now: number = Date.now()
): GpsSignalInfo {
  if (!liveLocation || !liveLocation.updatedAt) {
    return {
      state: 'offline',
      label: 'No GPS',
      ageText: 'Never shared',
      ageSeconds: null,
      isLive: false,
    };
  }

  const ageSeconds = Math.max(0, Math.floor((now - liveLocation.updatedAt) / 1000));
  const ageText = formatAgeShort(ageSeconds);

  if (liveLocation.gpsActive === false) {
    return {
      state: 'offline',
      label: 'GPS Off',
      ageText,
      ageSeconds,
      isLive: false,
    };
  }

  if (liveLocation.gpsActive === true && ageSeconds <= 35) {
    return {
      state: 'live',
      label: 'Live GPS',
      ageText,
      ageSeconds,
      isLive: true,
    };
  }

  if (liveLocation.gpsActive === true && ageSeconds <= 120) {
    return {
      state: 'delayed',
      label: 'Signal Delayed',
      ageText,
      ageSeconds,
      isLive: false,
    };
  }

  return {
    state: 'offline',
    label: 'GPS Offline',
    ageText,
    ageSeconds,
    isLive: false,
  };
}
