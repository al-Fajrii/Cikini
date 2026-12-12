import type { Polygon } from 'geojson';

export type LatLng = {
  lat: number;
  lng: number;
};

export type ZoneLevel = 'AMAN' | 'RAWAN' | 'BAHAYA';

export type ZoneShape = {
  id: string;
  level: ZoneLevel;
  geometry: Polygon;
};

export type BlockingReport = {
  id: string;
  location: LatLng;
  radiusM: number;
};

/**
 * Validate coordinate bounds in WGS84.
 */
export function isValidLatLng(point: LatLng): boolean {
  return (
    Number.isFinite(point.lat) &&
    Number.isFinite(point.lng) &&
    point.lat >= -90 &&
    point.lat <= 90 &&
    point.lng >= -180 &&
    point.lng <= 180
  );
}

/**
 * Convert { lat, lng } to GeoJSON position [lng, lat].
 */
export function toGeoJsonPosition(point: LatLng): [number, number] {
  return [point.lng, point.lat];
}

/**
 * Convert GeoJSON position [lng, lat] to { lat, lng }.
 */
export function fromGeoJsonPosition(position: [number, number]): LatLng {
  return { lat: position[1], lng: position[0] };
}
