// server-only — jangan diimpor dari client
import type { FieldReport, CreateReportPayload, PatchReportPayload, ValidHours } from '../types';
import { validateCreateReport } from '../schemas';

/** GET /api/field-reports — stub, sambungkan ke Prisma */
export async function listActiveReports(bbox?: {
  minLng: number; minLat: number; maxLng: number; maxLat: number;
}): Promise<FieldReport[]> {
  // TODO: WHERE resolved_at IS NULL AND valid_until > now() + bbox filter
  void bbox;
  return [];
}

/** POST /api/field-reports — stub, sambungkan ke Prisma */
export async function createReport(authorId: string, payload: CreateReportPayload): Promise<FieldReport> {
  const err = validateCreateReport(payload);
  if (err) throw new Error(err);

  const now = new Date();
  const validUntil = new Date(now.getTime() + payload.validHours * 60 * 60 * 1000);

  // TODO: prisma.fieldReport.create(...)
  void authorId;
  return {
    id: `rep-${Date.now()}`,
    status: payload.status,
    lat: payload.lat,
    lng: payload.lng,
    radiusM: payload.radiusM,
    note: payload.note,
    createdAt: now.toISOString(),
    validUntil: validUntil.toISOString(),
  };
}

/** PATCH /api/field-reports/[id] — stub, sambungkan ke Prisma */
export async function patchReport(id: string, _actorId: string, payload: PatchReportPayload): Promise<FieldReport> {
  if (payload.action === 'RESOLVE') {
    // TODO: prisma.fieldReport.update({ where: { id }, data: { resolvedAt: new Date() } })
    throw new Error('Stub: implementasi DB belum tersedia');
  }
  if (payload.action === 'EXTEND') {
    const _h: ValidHours = payload.validHours;
    // TODO: prisma.fieldReport.update({ where: { id }, data: { validUntil: ... } })
    void _h;
    throw new Error('Stub: implementasi DB belum tersedia');
  }
  void id;
  throw new Error('Aksi tidak dikenal');
}
