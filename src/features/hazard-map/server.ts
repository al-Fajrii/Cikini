// Aplikasi berjalan pada Vite SPA tanpa runtime server Next.js,
// sehingga boundary server diekspor langsung tanpa import "server-only".
export {
  fetchWithValidation,
  resolveMagmaMockMode,
  type FetchValidatedMagmaOptions,
} from './server/magma-client.ts';
export {
  HazardZoneAuthorizationError,
  assertSarRoleForHazardZoneMutation,
  formatCacheStaleLabel,
  getActiveZones,
  mapLegacyRecordsToZoneShapes,
} from './server/zones-service.ts';
export {
  ManualZoneValidationError,
  createManualHazardZone,
  deactivateHazardZone,
  type CreateManualHazardZoneInput,
} from './server/manual-zones.ts';
export {
  MAX_GEOJSON_POINTS,
  validateExistingHazardZones,
  validateExistingVolcanoStatus,
  validateHazardZonePayload,
  validateLineStringGeometry,
  validateMagmaGroundMovementList,
  validateMagmaVar,
  validateMagmaVolcanoList,
  validateMagmaVolcanoStatusList,
  validatePolygonGeometry,
  validatePolygonOrMultiPolygon,
} from './schemas.ts';
export type {
  ActiveZonesResult,
  HazardKind,
  MagmaAdapterResult,
  MagmaGroundMovementItem,
  MagmaVarItem,
  MagmaVolcanoItem,
  MagmaVolcanoStatusItem,
  ValidatedHazardZoneRecord,
  ZoneDataSource,
} from './types.ts';
