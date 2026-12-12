export type RoadStatus = 'CLEAR' | 'LIMITED' | 'BLOCKED';

export type ValidHours = 1 | 3 | 6 | 12;

export interface FieldReport {
  id: string;
  status: RoadStatus;
  lat: number;
  lng: number;
  radiusM: number;
  note: string;
  createdAt: string;    // ISO 8601 UTC
  validUntil: string;   // ISO 8601 UTC
  resolvedAt?: string;  // ada jika sudah di-resolve
}

/** Body POST /api/field-reports */
export interface CreateReportPayload {
  status: RoadStatus;
  lat: number;
  lng: number;
  radiusM: number;
  note: string;
  validHours: ValidHours;
}

/** Body PATCH /api/field-reports/[id] */
export type PatchReportPayload =
  | { action: 'RESOLVE' }
  | { action: 'EXTEND'; validHours: ValidHours };
