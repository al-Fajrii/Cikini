// server-only
import type { FieldReport } from '../types';
import type { BlockingReport } from '../../../shared/contracts/geo';

/**
 * Laporan BLOCKED yang masih aktif pada waktu `now`.
 * Dipakai Irsyad untuk penyaringan safe-routing (getBlockingReports).
 * Laporan aktif: resolvedAt IS NULL AND validUntil > now
 */
export function getBlockingReports(reports: FieldReport[], now = new Date()): BlockingReport[] {
  return reports
    .filter((r) => r.status === 'BLOCKED' && !r.resolvedAt && new Date(r.validUntil) > now)
    .map((r) => ({ id: r.id, location: { lat: r.lat, lng: r.lng }, radiusM: r.radiusM }));
}

/**
 * Laporan yang akan kedaluwarsa dalam 1 jam.
 * UI SAR WAJIB menampilkan ini agar bisa diperpanjang (TDD §3).
 */
export function getExpiringSoonReports(reports: FieldReport[], now = new Date()): FieldReport[] {
  const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
  return reports.filter(
    (r) => !r.resolvedAt && new Date(r.validUntil) > now && new Date(r.validUntil) <= oneHourLater
  );
}
