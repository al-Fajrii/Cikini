import type { LineString, Polygon } from 'geojson';
import type { LatLng, ZoneLevel, ZoneShape } from '../../shared/contracts/geo.ts';

export {
  fromGeoJsonCoord,
  fromGeoJsonPosition,
  isValidLatLng,
  toGeoJsonCoord,
  toGeoJsonPosition,
  type BlockingReport,
  type LatLng,
  type ZoneLevel,
  type ZoneShape,
} from '../../shared/contracts/geo.ts';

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
  isCached?: boolean;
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
