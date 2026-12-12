import type { LineString, Polygon } from 'geojson';

/** Geographic coordinate in WGS84. */
export type LatLng = {
  lat: number;
  lng: number;
};

/** Official Pandu hazard zone classification. */
export type ZoneLevel = 'AMAN' | 'RAWAN' | 'BAHAYA';

/** Hazard polygon normalized for safe-routing evaluation. */
export type ZoneShape = {
  id: string;
  level: ZoneLevel;
  geometry: Polygon;
};

/** Field report obstacle normalized for safe-routing evaluation. */
export type BlockingReport = {
  id: string;
  location: LatLng;
  radiusM: number;
};

/** Supported travel modes aligned with Google Maps deep-links. */
export type TravelMode = 'driving' | 'walking';

/** Non-fatal route warnings when crossing medium-risk areas. */
export type RouteWarning = 'RAWAN' | 'LIMITED';

/** Reasons why a route candidate is rejected by evaluateRoute. */
export type RouteRejectReason = 'DANGER_ZONE' | 'BLOCKED' | 'TOO_FAR';

/** Result of evaluating a single curated route against active hazards. */
export type RouteVerdict =
  | { usable: true; warnings: RouteWarning[] }
  | { usable: false; reason: RouteRejectReason };

/** Curated evacuation shelter or command post record. */
export type EvacuationPointRecord = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  capacity: number | null;
  isActive: boolean;
  updatedAt: string;
};

/** Curated and SAR-verified safe evacuation route record. */
export type VerifiedSafeRouteRecord = {
  id: string;
  evacuationPointId: string;
  name: string;
  mode: TravelMode;
  path: LineString;
  viaPoints: LatLng[];
  distanceM: number;
  verifiedBy: string;
  verifiedAt: string;
  isActive: boolean;
};

/** Destination metadata returned inside route search responses. */
export type RouteDestinationSummary = {
  id: string;
  name: string;
  lat: number;
  lng: number;
};

/** Public route item returned by searchSafeRoutes. */
export type SafeRouteResultItem = {
  id: string;
  name: string;
  distanceM: number;
  totalDistanceM: number;
  warnings: RouteWarning[];
  verifiedAt: string;
  destination: RouteDestinationSummary;
  path: LineString;
  viaPoints: LatLng[];
  mode: TravelMode;
};

/** Input payload for POST /api/routes/search equivalent. */
export type SearchRoutesInput = {
  origin: LatLng;
  mode: TravelMode;
  evacuationPointId?: string;
};

/** Response data payload for route search. */
export type SearchRoutesData = {
  originInDanger: boolean;
  routes: SafeRouteResultItem[];
  isSimulationData: boolean;
  zonesUpdatedAt: string | null;
  reportsUpdatedAt: string | null;
};

/** Input payload for SAR creating a curated verified route. */
export type CreateSafeRouteInput = {
  evacuationPointId: string;
  name: string;
  mode: TravelMode;
  path: LineString;
  viaPoints: LatLng[];
};

/** Authenticated actor contract compatible with auth feature. */
export type RouteActor = {
  id: string;
  role: 'PUBLIC' | 'SAR';
};

/** Error codes aligned with TDD section 5.1. */
export type SafeRoutingErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'UNPROCESSABLE_ENTITY'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR';

/** Structured error thrown by safe-routing and evacuation services. */
export class SafeRoutingError extends Error {
  readonly status: number;
  readonly code: SafeRoutingErrorCode;

  constructor(status: number, code: SafeRoutingErrorCode, message: string) {
    super(message);
    this.name = 'SafeRoutingError';
    this.status = status;
    this.code = code;
  }
}
