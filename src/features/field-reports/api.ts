import type { CreateReportPayload, FieldReport, PatchReportPayload } from './types';
import { generateMockFieldReports, MOCK_IDS } from './mock-data';

const BASE = '/api/field-reports';

async function safeFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) throw new Error('Non-JSON response');
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

/** GET /api/field-reports?bbox=... — fallback ke mock jika API belum tersedia */
export async function fetchFieldReports(bbox?: {
  minLng: number; minLat: number; maxLng: number; maxLat: number;
}): Promise<{ reports: FieldReport[]; isMock: boolean }> {
  const url = new URL(BASE, window.location.origin);
  if (bbox) url.searchParams.set('bbox', `${bbox.minLng},${bbox.minLat},${bbox.maxLng},${bbox.maxLat}`);
  try {
    const json = await safeFetch<{ data: FieldReport[] }>(url.toString(), { credentials: 'include' });
    return { reports: json.data, isMock: false };
  } catch {
    return { reports: generateMockFieldReports(), isMock: true };
  }
}

/** POST /api/field-reports — SAR only */
export async function createFieldReport(payload: CreateReportPayload): Promise<FieldReport> {
  const res = await fetch(BASE, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.status === 403) throw new Error('Hanya SAR yang dapat membuat laporan');
  if (res.status === 429) throw new Error('Terlalu banyak permintaan, coba lagi sebentar');
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message ?? `Gagal membuat laporan (${res.status})`);
  }
  const json = (await res.json()) as { data: FieldReport };
  return json.data;
}

/** PATCH /api/field-reports/[id] — SAR only */
export async function patchFieldReport(id: string, payload: PatchReportPayload): Promise<FieldReport> {
  if (MOCK_IDS.has(id)) throw new Error('Tidak dapat mengubah data simulasi');
  const res = await fetch(`${BASE}/${id}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.status === 403) throw new Error('Hanya SAR yang dapat mengubah laporan');
  if (res.status === 404) throw new Error('Laporan tidak ditemukan');
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(err.error?.message ?? `Gagal memperbarui laporan (${res.status})`);
  }
  const json = (await res.json()) as { data: FieldReport };
  return json.data;
}
