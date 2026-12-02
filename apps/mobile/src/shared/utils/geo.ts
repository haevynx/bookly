const AREA_COORDS: Record<string, { lat: number; lng: number }> = {
  'Quận 1': { lat: 10.7756, lng: 106.7019 },
  'Quận 3': { lat: 10.7843, lng: 106.6844 },
  'Quận 7': { lat: 10.734, lng: 106.7218 },
  'Quận Bình Thạnh': { lat: 10.8037, lng: 106.7091 },
  'TP. Thủ Đức': { lat: 10.8494, lng: 106.7537 },
  'TP. Hồ Chí Minh': { lat: 10.7769, lng: 106.7009 },
  'Hà Nội': { lat: 21.0285, lng: 105.8542 },
  'Đà Nẵng': { lat: 16.0544, lng: 108.2022 },
};

/**
 * Resolves reference coordinates from the user's selected district/city
 * (defaults to central HCMC when viewing "All areas") so Haversine distance
 * works seamlessly across simulators and devices without blocking on GPS.
 */
export function resolveReferenceCoords(
  city: string | null,
  district: string | null,
): { lat: number; lng: number } {
  if (district && AREA_COORDS[district]) {
    return AREA_COORDS[district];
  }
  if (city && AREA_COORDS[city]) {
    return AREA_COORDS[city];
  }
  return AREA_COORDS['TP. Hồ Chí Minh'];
}

export function formatDistanceKm(distanceKm?: number | null): string | null {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return null;
  }
  return distanceKm < 1
    ? `${Math.max(100, Math.round(distanceKm * 1000))} m`
    : `${distanceKm.toFixed(1)} km`;
}
