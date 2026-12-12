// Zod schemas — dipakai client dan server
// File ini disiapkan untuk Zod; sementara pakai validasi manual

export const VALID_HOURS = [1, 3, 6, 12] as const;
export const RADIUS_M_MIN = 20;
export const RADIUS_M_MAX = 2000;
export const RADIUS_M_DEFAULT = 100;
export const NOTE_MIN_LENGTH = 1;
export const NOTE_MAX_LENGTH = 280;
export const ROAD_STATUSES = ['CLEAR', 'LIMITED', 'BLOCKED'] as const;

export function validateCreateReport(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return 'Payload tidak valid';
  const d = data as Record<string, unknown>;
  if (!ROAD_STATUSES.includes(d.status as never))                                   return 'Status jalan tidak valid';
  if (typeof d.lat !== 'number' || d.lat < -90 || d.lat > 90)                       return 'Latitude tidak valid';
  if (typeof d.lng !== 'number' || d.lng < -180 || d.lng > 180)                     return 'Longitude tidak valid';
  if (typeof d.radiusM !== 'number' || d.radiusM < RADIUS_M_MIN || d.radiusM > RADIUS_M_MAX)
    return `Radius harus antara ${RADIUS_M_MIN}–${RADIUS_M_MAX} meter`;
  if (typeof d.note !== 'string' || d.note.length < NOTE_MIN_LENGTH || d.note.length > NOTE_MAX_LENGTH)
    return `Catatan harus ${NOTE_MIN_LENGTH}–${NOTE_MAX_LENGTH} karakter`;
  if (!VALID_HOURS.includes(d.validHours as never))                                  return 'Durasi tidak valid (1, 3, 6, atau 12 jam)';
  return null;
}
