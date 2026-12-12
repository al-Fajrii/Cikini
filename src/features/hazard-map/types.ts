import type { LineString, Polygon } from 'geojson';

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

export type HazardKind = 'VOLCANIC' | 'LANDSLIDE';
export type ZoneDataSource = 'MAGMA' | 'MANUAL';

export interface ValidatedHazardZoneRecord {
  id: string;
  name: string;
  hazard: HazardKind;
  level: ZoneLevel;
  geometry: Polygon;
  source: ZoneDataSource;
  sourceRef?: string;
  sourceNote?: string;
  sourceUpdatedAt: string;
  isActive: boolean;
}

export interface MapRouteShape {
  id: string;
  name: string;
  safetyStatus: 'AMAN' | 'WASPADA';
  geometry: LineString;
}

export interface MapMarker {
  id: string;
  title: string;
  subtitle?: string;
  kind: 'origin' | 'destination' | 'sar_unit' | 'blocked_report' | 'clear_report' | 'volcano';
  location: LatLng;
  isBlocking?: boolean;
  statusLabel?: string;
}

export interface MapViewProps {
  zones: ZoneShape[];
  routes?: MapRouteShape[];
  markers?: MapMarker[];
  onPick?: (coords: LatLng) => void;
  isSimulated?: boolean;
  sourceLabel?: string;
  updatedAt?: string;
  className?: string;
}

export interface MagmaVolcanoItem {
  code: string;
  name: string;
  province: string;
  lat: number;
  lng: number;
  elevationM?: number;
}

export interface MagmaVolcanoStatusItem {
  code: string;
  name: string;
  alertLevel: string;
  statusCode: number;
  updatedAt: string;
}

export interface MagmaVarItem {
  code: string;
  name: string;
  alertLevel: string;
  observationWindow: string;
  recommendation: string;
  windDirection?: string;
  source: string;
  sourceUpdatedAt: string;
}

export interface MagmaGroundMovementItem {
  id: string;
  title: string;
  province: string;
  regency: string;
  lat: number;
  lng: number;
  occurredAt: string;
  source: string;
}

export interface MagmaAdapterResult<T> {
  ok: boolean;
  data: T;
  isSimulated: boolean;
  usedFallback: boolean;
  sourceLabel: string;
  updatedAt: string;
  errorMessage?: string;
}

export interface ActiveZonesResult {
  zones: ZoneShape[];
  records: ValidatedHazardZoneRecord[];
  serverTime: string;
  isSimulated: boolean;
  sourceLabel: string;
  updatedAt: string;
}
