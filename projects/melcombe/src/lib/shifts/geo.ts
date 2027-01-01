export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

export function withinGeofence(
  point: { lat: number; lng: number },
  site: { latitude: number | null; longitude: number | null; radiusM: number }
): { ok: boolean; distanceM: number | null } {
  if (site.latitude == null || site.longitude == null) return { ok: false, distanceM: null };
  const distanceM = haversineMeters(point.lat, point.lng, site.latitude, site.longitude);
  return { ok: distanceM <= site.radiusM, distanceM };
}
