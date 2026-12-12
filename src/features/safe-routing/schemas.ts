import type { LineString } from 'geojson';
import {
  SafeRoutingError,
  type CreateSafeRouteInput,
  type LatLng,
  type SearchRoutesInput,
  type TravelMode,
} from './types.ts';

const MAX_GEOMETRY_POINTS = 2000;
const MAX_VIA_POINTS = 2;

/** Convert { lat, lng } to GeoJSON [lng, lat] position. */
export function toGeoJsonPosition(point: LatLng): [number, number] {
  return [point.lng, point.lat];
}

/** Convert GeoJSON [lng, lat] position to { lat, lng }. */
export function fromGeoJsonPosition(position: readonly number[]): LatLng {
  return { lat: position[1], lng: position[0] };
}

/** Validate WGS84 coordinate bounds. */
export function isValidLatLng(value: unknown): value is LatLng {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  const lat = candidate.lat;
  const lng = candidate.lng;
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/** Reject unexpected keys to mirror strict schema validation. */
function assertNoUnknownKeys(
  obj: Record<string, unknown>,
  allowedKeys: readonly string[],
  contextLabel: string
): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      throw new SafeRoutingError(
        400,
        'BAD_REQUEST',
        `Field tidak dikenal pada ${contextLabel}: ${key}`
      );
    }
  }
}

/** Validate GeoJSON LineString geometry and enforce 2..2000 coordinate points. */
export function validateLineString(value: unknown): LineString {
  if (!value || typeof value !== 'object') {
    throw new SafeRoutingError(422, 'UNPROCESSABLE_ENTITY', 'Geometri jalur harus berupa objek GeoJSON.');
  }
  const obj = value as Record<string, unknown>;
  assertNoUnknownKeys(obj, ['type', 'coordinates', 'bbox'], 'geometri jalur');

  if (obj.type !== 'LineString' || !Array.isArray(obj.coordinates)) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'Geometri jalur wajib bertipe LineString.'
    );
  }

  if (obj.coordinates.length < 2) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'LineString rute harus memiliki minimal 2 titik koordinat.'
    );
  }

  if (obj.coordinates.length > MAX_GEOMETRY_POINTS) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'Jumlah titik LineString melebihi batas maksimum 2000 titik.'
    );
  }

  const normalized: [number, number][] = [];
  for (const coord of obj.coordinates) {
    if (!Array.isArray(coord) || coord.length < 2) {
      throw new SafeRoutingError(422, 'UNPROCESSABLE_ENTITY', 'Koordinat LineString tidak valid.');
    }
    const lng = coord[0];
    const lat = coord[1];
    if (!isValidLatLng({ lat, lng })) {
      throw new SafeRoutingError(
        422,
        'UNPROCESSABLE_ENTITY',
        'Koordinat LineString berada di luar rentang WGS84.'
      );
    }
    normalized.push([lng, lat]);
  }

  return {
    type: 'LineString',
    coordinates: normalized,
  };
}

/** Validate strict LatLng input object. */
export function parseStrictLatLng(value: unknown, fieldName: string): LatLng {
  if (!value || typeof value !== 'object') {
    throw new SafeRoutingError(422, 'UNPROCESSABLE_ENTITY', `${fieldName} tidak valid.`);
  }
  const obj = value as Record<string, unknown>;
  assertNoUnknownKeys(obj, ['lat', 'lng'], fieldName);
  if (!isValidLatLng(obj)) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      `${fieldName} harus memiliki lat (-90..90) dan lng (-180..180) yang valid.`
    );
  }
  return { lat: obj.lat, lng: obj.lng };
}

/** Validate travel mode input. */
export function parseTravelMode(value: unknown): TravelMode {
  if (value !== 'driving' && value !== 'walking') {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'Mode perjalanan harus driving atau walking.'
    );
  }
  return value;
}

/** Strict parser for route search input. */
export function parseSearchRoutesInput(raw: unknown): SearchRoutesInput {
  if (!raw || typeof raw !== 'object') {
    throw new SafeRoutingError(400, 'BAD_REQUEST', 'Payload pencarian rute tidak valid.');
  }
  const obj = raw as Record<string, unknown>;
  assertNoUnknownKeys(obj, ['origin', 'mode', 'evacuationPointId'], 'pencarian rute');

  const origin = parseStrictLatLng(obj.origin, 'origin');
  const mode = parseTravelMode(obj.mode);

  let evacuationPointId: string | undefined;
  if (obj.evacuationPointId !== undefined) {
    if (typeof obj.evacuationPointId !== 'string' || obj.evacuationPointId.trim().length === 0) {
      throw new SafeRoutingError(
        422,
        'UNPROCESSABLE_ENTITY',
        'evacuationPointId harus berupa string tidak kosong.'
      );
    }
    evacuationPointId = obj.evacuationPointId.trim();
  }

  return {
    origin,
    mode,
    evacuationPointId,
  };
}

/** Strict parser for SAR route creation input. */
export function parseCreateSafeRouteInput(raw: unknown): CreateSafeRouteInput {
  if (!raw || typeof raw !== 'object') {
    throw new SafeRoutingError(400, 'BAD_REQUEST', 'Payload pembuatan rute tidak valid.');
  }
  const obj = raw as Record<string, unknown>;
  assertNoUnknownKeys(
    obj,
    ['evacuationPointId', 'name', 'mode', 'path', 'viaPoints'],
    'pembuatan rute'
  );

  if (typeof obj.evacuationPointId !== 'string' || obj.evacuationPointId.trim().length === 0) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'evacuationPointId wajib diisi.'
    );
  }

  if (typeof obj.name !== 'string' || obj.name.trim().length < 2 || obj.name.trim().length > 120) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'Nama rute wajib diisi antara 2 sampai 120 karakter.'
    );
  }

  const mode = parseTravelMode(obj.mode);
  const path = validateLineString(obj.path);

  if (!Array.isArray(obj.viaPoints)) {
    throw new SafeRoutingError(422, 'UNPROCESSABLE_ENTITY', 'viaPoints harus berupa array.');
  }

  if (obj.viaPoints.length > MAX_VIA_POINTS) {
    throw new SafeRoutingError(
      422,
      'UNPROCESSABLE_ENTITY',
      'Maksimum 2 titik via diperbolehkan agar kompatibel dengan batas waypoint Google Maps.'
    );
  }

  const viaPoints = obj.viaPoints.map((pt, idx) =>
    parseStrictLatLng(pt, `viaPoints[${idx}]`)
  );

  return {
    evacuationPointId: obj.evacuationPointId.trim(),
    name: obj.name.trim(),
    mode,
    path,
    viaPoints,
  };
}
