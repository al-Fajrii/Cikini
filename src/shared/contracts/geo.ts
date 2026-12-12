/**
 * Kontrak geometri lintas fitur — JANGAN ubah tanpa persetujuan Fajri.
 * Konversi koordinat HANYA lewat helper di file ini.
 *
 * GeoJSON memakai urutan [lng, lat].
 * Objek LatLng memakai { lat, lng }.
 */

export type LatLng = { lat: number; lng: number };

export type ZoneLevel = 'AMAN' | 'RAWAN' | 'BAHAYA';

export type ZoneShape = {
  id: string;
  level: ZoneLevel;
  geometry: GeoJSON.Polygon;
};

export type BlockingReport = {
  id: string;
  location: LatLng;
  radiusM: number;
};

/** GeoJSON [lng, lat] → LatLng { lat, lng } */
export function fromGeoJsonCoord(coord: [number, number]): LatLng {
  return { lat: coord[1], lng: coord[0] };
}

/** LatLng { lat, lng } → GeoJSON [lng, lat] */
export function toGeoJsonCoord(point: LatLng): [number, number] {
  return [point.lng, point.lat];
}
