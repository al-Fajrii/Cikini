// Aplikasi berjalan pada Vite SPA tanpa runtime server Next.js,
// sehingga boundary server diekspor langsung tanpa import "server-only".
export { isValidLatLng } from '../../shared/contracts/geo.ts';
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
  mapMagmaVarDetailToStatus,
  mapMagmaVolcanoToStatus,
  validateExistingHazardZones,
  validateExistingVolcanoStatus,
  validateHazardZonePayload,
  validateLineStringGeometry,
  validateMagmaGroundMovementLatestResponse,
  validateMagmaGroundMovementList,
  validateMagmaLoginResponse,
  validateMagmaMapLayersResponse,
  validateMagmaMyLocationResponse,
  validateMagmaPressReleaseResponse,
  validateMagmaVar,
  validateMagmaVarDetailResponse,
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
  MagmaGroundMovementLatestReport,
  MagmaLoginResponse,
  MagmaMapLayersResponse,
  MagmaMyLocationResponse,
  MagmaPressReleaseItem,
  MagmaStatusLevelBucket,
  MagmaVarDetailItem,
  MagmaVarItem,
  MagmaVarListItem,
  MagmaVolcanoItem,
  MagmaVolcanoListStatusResponse,
  MagmaVolcanoStatusItem,
  ValidatedHazardZoneRecord,
  ZoneDataSource,
} from './types.ts';
