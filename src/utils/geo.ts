/**
 * Computes straight-line distance in kilometers between two lat/lng coordinates.
 */
export function getDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(2)} km`;
}

/**
 * Returns minimum distance in km from point (lat, lng) to a polyline of segments.
 */
export function getDistanceToRouteKm(
  lat: number,
  lng: number,
  points: { lat: number; lng: number }[]
): number {
  if (points.length === 0) return Infinity;
  if (points.length === 1) return getDistanceKm(lat, lng, points[0].lat, points[0].lng);

  const cosLat = Math.cos((lat * Math.PI) / 180);
  const toXY = (pLat: number, pLng: number) => ({
    x: pLng * cosLat * 111.32,
    y: pLat * 110.57,
  });
  const p = toXY(lat, lng);

  let minKm = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = toXY(points[i].lat, points[i].lng);
    const b = toXY(points[i + 1].lat, points[i + 1].lng);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)) : 0;
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    const dist = Math.hypot(p.x - projX, p.y - projY);
    if (dist < minKm) minKm = dist;
  }
  return minKm;
}

/**
 * Returns YYYY-MM-DD in IST (Asia/Kolkata) so holiday checks are accurate around midnight.
 */
export function getIstDateIso(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
