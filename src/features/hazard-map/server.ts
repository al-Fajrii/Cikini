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
  mapMagmaVolcanoToStatus,
  validateExistingHazardZones,
  validateExistingVolcanoStatus,
  validateHazardZonePayload,
  validateLineStringGeometry,
  validateMagmaGroundMovementList,
  validateMagmaLoginResponse,
  validateMagmaPressReleaseResponse,
  validateMagmaVar,
  validateMagmaVarListResponse,
  validateMagmaVolcanoList,
  validateMagmaVolcanoListStatusResponse,
  validateMagmaVolcanoStatusList,
  validatePolygonGeometry,
  validatePolygonOrMultiPolygon,
} from './schemas.ts';
export type {
  ActiveZonesResult,
  HazardKind,
  MagmaAdapterResult,
  MagmaGroundMovementItem,
  MagmaLoginResponse,
  MagmaPressReleaseItem,
  MagmaStatusLevelBucket,
  MagmaVarItem,
  MagmaVarListItem,
  MagmaVolcanoItem,
  MagmaVolcanoListStatusResponse,
  MagmaVolcanoStatusItem,
  ValidatedHazardZoneRecord,
  ZoneDataSource,
} from './types.ts';
