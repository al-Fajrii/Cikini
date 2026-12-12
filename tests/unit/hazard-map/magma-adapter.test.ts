import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  HazardZoneAuthorizationError,
  MAX_GEOJSON_POINTS,
  assertSarRoleForHazardZoneMutation,
  fetchWithValidation,
  getActiveZones,
  validateExistingHazardZones,
  validateExistingVolcanoStatus,
  validateHazardZonePayload,
  validateMagmaGroundMovementList,
  validateMagmaVar,
  validateMagmaVolcanoList,
  validateMagmaVolcanoStatusList,
  validatePolygonGeometry,
  type ValidatedHazardZoneRecord,
} from '../../../src/features/hazard-map/server.ts';
import type { VolcanoStatus } from '../../../src/types/tactical.ts';

function readMockJson(filename: string): unknown {
  const fullPath = resolve(process.cwd(), 'mocks', 'magma', filename);
  return JSON.parse(readFileSync(fullPath, 'utf8')) as unknown;
}

const FIXED_NOW = new Date('2026-12-12T06:30:00Z');

test('mocks/magma JSON fixtures pass schema validation', () => {
  const volcanoes = validateMagmaVolcanoList(readMockJson('volcano-list.json'));
  assert.ok(volcanoes && volcanoes.length >= 1);

  const statuses = validateMagmaVolcanoStatusList(readMockJson('volcano-status.json'));
  assert.ok(statuses && statuses[0]?.code === 'MER');

  const varItem = validateMagmaVar(readMockJson('volcano-var-merapi.json'));
  assert.ok(varItem && varItem.alertLevel === 'Level III SIAGA');

  const groundMovements = validateMagmaGroundMovementList(
    readMockJson('ground-movement-latest.json')
  );
  assert.ok(groundMovements && groundMovements.length >= 1);

  const zones = validateHazardZonePayload(readMockJson('hazard-zones.json'));
  assert.ok(zones && zones.length === 3);
});

test('I-MGM-01: invalid MAGMA response does not overwrite previous valid data', async () => {
  const previousZones = validateHazardZonePayload(readMockJson('hazard-zones.json'));
  assert.ok(previousZones);

  const malformedFetcher: typeof fetch = async () =>
    new Response(JSON.stringify({ data: [{ id: 'bad', level: 'UNKNOWN' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });

  const result = await fetchWithValidation<ValidatedHazardZoneRecord[]>({
    url: 'https://example.invalid/api/magma/hazards',
    validate: validateHazardZonePayload,
    previousData: previousZones,
    useMock: false,
    mockData: previousZones,
    fetcher: malformedFetcher,
    now: FIXED_NOW,
  });

  assert.equal(result.ok, false);
  assert.equal(result.usedFallback, true);
  assert.deepEqual(result.data, previousZones);
  assert.equal(result.updatedAt, FIXED_NOW.toISOString());
});

test('I-MGM-01: non-JSON or HTTP 502 response preserves previous valid data', async () => {
  const previousVar = validateMagmaVar(readMockJson('volcano-var-merapi.json'));
  assert.ok(previousVar);

  const upstreamErrorFetcher: typeof fetch = async () =>
    new Response('upstream failure stack trace', {
      status: 502,
      headers: { 'content-type': 'text/plain' },
    });

  const result = await fetchWithValidation({
    url: 'https://example.invalid/v2/volcano/var/MER',
    validate: validateMagmaVar,
    previousData: previousVar,
    useMock: false,
    mockData: previousVar,
    fetcher: upstreamErrorFetcher,
    now: FIXED_NOW,
  });

  assert.equal(result.ok, false);
  assert.equal(result.usedFallback, true);
  assert.deepEqual(result.data, previousVar);
  assert.ok(result.errorMessage && !result.errorMessage.includes('stack trace'));
});

test('MAGMA_MOCK mode returns simulated flag and mock data', async () => {
  const mockZones = validateHazardZonePayload(readMockJson('hazard-zones.json'));
  assert.ok(mockZones);

  const result = await fetchWithValidation({
    url: 'https://example.invalid/api/magma/hazards',
    validate: validateHazardZonePayload,
    previousData: [],
    useMock: true,
    mockData: mockZones,
    now: FIXED_NOW,
  });

  assert.equal(result.ok, true);
  assert.equal(result.isSimulated, true);
  assert.equal(result.sourceLabel, 'Data simulasi MAGMA Indonesia');
  assert.equal(result.data.length, mockZones.length);
});

test('getActiveZones injects now, filters inactive zones, and never synthesizes AMAN', () => {
  const allZones = validateHazardZonePayload(readMockJson('hazard-zones.json'));
  assert.ok(allZones);

  const emptyResult = getActiveZones({
    now: FIXED_NOW,
    records: [],
    useMock: false,
  });
  assert.equal(emptyResult.zones.length, 0);
  assert.equal(emptyResult.serverTime, FIXED_NOW.toISOString());

  const withInactive: ValidatedHazardZoneRecord[] = allZones.map((zone, index) =>
    index === 2 ? { ...zone, isActive: false } : zone
  );

  const activeResult = getActiveZones({
    now: FIXED_NOW,
    records: withInactive,
    useMock: true,
  });
  assert.equal(activeResult.zones.length, 2);
  assert.equal(activeResult.isSimulated, true);
  assert.equal(activeResult.zones.some((z) => z.level === 'AMAN'), false);
});

test('GeoJSON polygon validator enforces coordinate bounds and max 2000 points', () => {
  const outOfRange = validatePolygonGeometry({
    type: 'Polygon',
    coordinates: [
      [
        [190, -7.5],
        [110.4, -7.5],
        [110.4, -7.6],
        [190, -7.5],
      ],
    ],
  });
  assert.equal(outOfRange, null);

  const ring: [number, number][] = [];
  for (let i = 0; i < MAX_GEOJSON_POINTS; i += 1) {
    ring.push([110.4 + (i % 10) * 0.001, -7.5 - Math.floor(i / 10) * 0.0001]);
  }
  ring.push([ring[0][0], ring[0][1]]);

  const tooManyPoints = validatePolygonGeometry({
    type: 'Polygon',
    coordinates: [ring],
  });
  assert.equal(tooManyPoints, null);
});

test('I-SEC-01: hazard zone mutation rejects PUBLIC (403) and unauthenticated (401)', () => {
  assert.throws(
    () => assertSarRoleForHazardZoneMutation(null),
    (err: unknown) => err instanceof HazardZoneAuthorizationError && err.status === 401
  );

  assert.throws(
    () => assertSarRoleForHazardZoneMutation('PUBLIC'),
    (err: unknown) => err instanceof HazardZoneAuthorizationError && err.status === 403
  );

  assert.doesNotThrow(() => assertSarRoleForHazardZoneMutation('SAR'));
});

test('legacy API validators reject invalid status and invalid hazard zone array', () => {
  const fallbackStatus: VolcanoStatus = {
    id: 'merapi-id',
    name: 'Gunung Merapi',
    province: 'Jawa Tengah',
    alertLevel: 'Level III SIAGA',
    krbRadiusKm: 5,
    coordinates: [110.4461, -7.5407],
    seismicEvents24h: 100,
    lavaDomeVolumeM3: 1000,
    ashColumnHeightM: 500,
    windDirection: 'Barat',
    recommendation: 'Ikuti arahan PVMBG.',
    source: 'MAGMA',
    updatedAt: FIXED_NOW.toISOString(),
  };

  assert.equal(
    validateExistingVolcanoStatus({ name: 'Merapi', alertLevel: 'INVALID' }, fallbackStatus),
    null
  );
  assert.equal(validateExistingHazardZones([{ id: 'bad' }]), null);
});
