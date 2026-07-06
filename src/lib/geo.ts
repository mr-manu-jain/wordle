/**
 * Geographic math helpers for the Worldle game.
 *
 * - haversineKm:      great-circle distance between two lat/lng points
 * - initialBearingDeg: compass bearing (0-360°) from point A to point B
 * - bearingToCompass:  snaps a bearing to one of 8 compass directions
 */

const EARTH_RADIUS_KM = 6371;

/** Half the Earth's circumference — the farthest two points can be apart. */
export const MAX_DISTANCE_KM = Math.PI * EARTH_RADIUS_KM; // ≈ 20,015 km

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/**
 * Haversine formula: great-circle distance in kilometres between
 * (lat1, lon1) and (lat2, lon2), given in decimal degrees.
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Initial great-circle bearing from point A to point B,
 * normalised to [0, 360) degrees (0 = North, 90 = East…).
 */
export function initialBearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const φ1 = toRad(lat1);
  const φ2 = toRad(lat2);
  const Δλ = toRad(lon2 - lon1);

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) -
    Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export interface CompassDirection {
  /** Cardinal/intercardinal label, e.g. "NE" */
  direction: string;
  /** Emoji arrow pointing that way, e.g. "↗️" */
  arrow: string;
}

const COMPASS_POINTS: CompassDirection[] = [
  { direction: "N", arrow: "⬆️" },
  { direction: "NE", arrow: "↗️" },
  { direction: "E", arrow: "➡️" },
  { direction: "SE", arrow: "↘️" },
  { direction: "S", arrow: "⬇️" },
  { direction: "SW", arrow: "↙️" },
  { direction: "W", arrow: "⬅️" },
  { direction: "NW", arrow: "↖️" },
];

/** Snap a bearing in degrees to the nearest of 8 compass directions. */
export function bearingToCompass(bearingDeg: number): CompassDirection {
  const index = Math.round(bearingDeg / 45) % 8;
  return COMPASS_POINTS[index];
}

/**
 * Worldle-style proximity: 100% when the guess is the target,
 * 0% when it's on the exact opposite side of the globe.
 */
export function proximityPercent(distanceKm: number): number {
  return Math.max(0, Math.round(100 * (1 - distanceKm / MAX_DISTANCE_KM)));
}
