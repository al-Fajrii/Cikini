import type { FieldReport } from './types';

/** Data simulasi — aktif saat API server belum tersedia. Label "Data simulasi" wajib tampil di UI. */
export function generateMockFieldReports(): FieldReport[] {
  const now = Date.now();
  const h = (hours: number) => new Date(now + hours * 60 * 60 * 1000).toISOString();
  const ago = (minutes: number) => new Date(now - minutes * 60 * 1000).toISOString();

  return [
    {
      id: 'fr-mock-001',
      status: 'BLOCKED',
      lat: -7.5185,
      lng: 110.4485,
      radiusM: 150,
      note: 'Tebing longsor menutup seluruh badan jalan KM 4 Selo. Alat berat dalam perjalanan.',
      createdAt: ago(12),
      validUntil: h(3),
    },
    {
      id: 'fr-mock-002',
      status: 'BLOCKED',
      lat: -7.5335,
      lng: 110.4665,
      radiusM: 120,
      note: 'Oprit jembatan Kali Apu tergerus lahar hujan, tidak dapat dilalui truk evakuasi.',
      createdAt: ago(28),
      validUntil: h(1), // < 1 jam → trigger peringatan SAR
    },
    {
      id: 'fr-mock-003',
      status: 'LIMITED',
      lat: -7.5135,
      lng: 110.4225,
      radiusM: 80,
      note: 'Dua pohon tumbang sedang dipotong chainsaw. Hanya bisa dilalui 1 lajur.',
      createdAt: ago(5),
      validUntil: h(6),
    },
    {
      id: 'fr-mock-004',
      status: 'CLEAR',
      lat: -7.5082,
      lng: 110.4835,
      radiusM: 50,
      note: 'Koridor Barat bersih dari abu. Jarak pandang 300 m, aman untuk konvoi.',
      createdAt: ago(45),
      validUntil: h(12),
    },
  ];
}

export const MOCK_IDS = new Set(['fr-mock-001', 'fr-mock-002', 'fr-mock-003', 'fr-mock-004']);
