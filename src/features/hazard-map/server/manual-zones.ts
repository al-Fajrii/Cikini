import * as turf from '@turf/turf';
import type { Polygon } from 'geojson';
import { validatePolygonGeometry } from '../schemas.ts';
import {
  isValidLatLng,
  toGeoJsonCoord,
  type HazardKind,
  type LatLng,
  type ValidatedHazardZoneRecord,
  type ZoneLevel,
} from '../types.ts';
import {
  HazardZoneAuthorizationError,
  assertSarRoleForHazardZoneMutation,
} from './zones-service.ts';

export class ManualZoneValidationError extends Error {
  readonly status = 422;
  readonly code = 'INVALID_ZONE_INPUT';

  constructor(message: string) {
    super(message);
    this.name = 'ManualZoneValidationError';
  }
}

export interface CreateManualHazardZoneInput {
  role: 'PUBLIC' | 'SAR' | null | undefined;
  name: string;
  hazard: HazardKind;
  level: ZoneLevel;
  sourceNote: string;
  sourceRef?: string;
  center?: LatLng;
  radiusKm?: number;
  geoJsonText?: string;
  now?: Date;
}

/**
 * Membuat record zona bahaya manual oleh petugas SAR.
 * Tidak mengekstrak angka dari teks rekomendasi; menerima angka radius atau GeoJSON Polygon resmi.
 */
export function createManualHazardZone(
  input: CreateManualHazardZoneInput
): ValidatedHazardZoneRecord {
  assertSarRoleForHazardZoneMutation(input.role);

  const trimmedName = input.name.trim();
  if (trimmedName.length < 3 || trimmedName.length > 160) {
    throw new ManualZoneValidationError('Nama zona harus antara 3 hingga 160 karakter.');
  }

  const trimmedNote = input.sourceNote.trim();
  if (trimmedNote.length === 0 || trimmedNote.length > 500) {
    throw new ManualZoneValidationError(
      'Catatan sumber resmi (sourceNote) wajib diisi untuk zona manual.'
    );
  }

  let geometry: Polygon | null = null;

  if (input.geoJsonText && input.geoJsonText.trim().length > 0) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(input.geoJsonText);
    } catch {
      throw new ManualZoneValidationError('Format JSON GeoJSON tidak valid.');
    }

    const candidate =
      typeof parsed === 'object' &&
      parsed !== null &&
      'type' in parsed &&
      (parsed as { type: unknown }).type === 'Feature' &&
      'geometry' in parsed
        ? (parsed as { geometry: unknown }).geometry
        : parsed;

    geometry = validatePolygonGeometry(candidate);
    if (!geometry) {
      throw new ManualZoneValidationError(
        'GeoJSON harus berupa Polygon tertutup dengan koordinat sah dan maksimal 2000 titik.'
      );
    }
  } else if (input.center !== undefined && input.radiusKm !== undefined) {
    if (!isValidLatLng(input.center)) {
      throw new ManualZoneValidationError('Koordinat pusat zona di luar rentang WGS84.');
    }
    if (!Number.isFinite(input.radiusKm) || input.radiusKm <= 0 || input.radiusKm > 100) {
      throw new ManualZoneValidationError('Radius resmi harus bernilai antara 0.1 hingga 100 km.');
    }

    const circleFeature = turf.circle(toGeoJsonCoord(input.center), input.radiusKm, {
      steps: 64,
      units: 'kilometers',
    });
    geometry = validatePolygonGeometry(circleFeature.geometry);
    if (!geometry) {
      throw new ManualZoneValidationError('Gagal membentuk poligon zona dari radius resmi.');
    }
  } else {
    throw new ManualZoneValidationError(
      'Masukkan koordinat pusat dan radius resmi atau geometri GeoJSON Polygon.'
    );
  }

  const now = input.now ?? new Date();
  const idSuffix = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id: `manual-${idSuffix}`,
    name: trimmedName,
    hazard: input.hazard,
    level: input.level,
    geometry,
    source: 'MANUAL',
    sourceRef: input.sourceRef?.trim() || undefined,
    sourceNote: trimmedNote,
    sourceUpdatedAt: now.toISOString(),
    isActive: true,
  };
}

/**
 * Menonaktifkan zona tanpa menghapus record (sesuai TDD 5.2 DELETE /api/hazard-zones/[id]).
 */
export function deactivateHazardZone(input: {
  role: 'PUBLIC' | 'SAR' | null | undefined;
  zoneId: string;
  records: ValidatedHazardZoneRecord[];
}): ValidatedHazardZoneRecord[] {
  assertSarRoleForHazardZoneMutation(input.role);

  const exists = input.records.some((record) => record.id === input.zoneId);
  if (!exists) {
    throw new HazardZoneAuthorizationError(404, 'NOT_FOUND', 'Zona bahaya tidak ditemukan.');
  }

  return input.records.map((record) =>
    record.id === input.zoneId ? { ...record, isActive: false } : record
  );
}
