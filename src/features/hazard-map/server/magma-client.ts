import type { MagmaAdapterResult } from '../types.ts';

export interface FetchValidatedMagmaOptions<T> {
  url: string;
  validate: (raw: unknown) => T | null;
  previousData: T;
  useMock?: boolean;
  mockData: T;
  fetcher?: typeof fetch;
  timeoutMs?: number;
  now?: Date;
}

/**
 * Menentukan mode simulasi MAGMA dari flag eksplisit atau variabel Vite.
 */
export function resolveMagmaMockMode(explicitMock?: boolean): boolean {
  if (typeof explicitMock === 'boolean') return explicitMock;
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return env?.VITE_MAGMA_MOCK === '1';
}

/**
 * Mengambil dan memvalidasi respons MAGMA.
 * Jika respons tidak valid atau gagal diambil, data lama dipertahankan (I-MGM-01).
 * Tidak mengekstrak angka radius dari teks rekomendasi dan tidak membocorkan respons mentah.
 */
export async function fetchWithValidation<T>(
  options: FetchValidatedMagmaOptions<T>
): Promise<MagmaAdapterResult<T>> {
  const currentTime = options.now ?? new Date();
  const updatedAt = currentTime.toISOString();
  const useMock = resolveMagmaMockMode(options.useMock);

  if (useMock) {
    return {
      ok: true,
      data: options.mockData,
      isSimulated: true,
      usedFallback: false,
      sourceLabel: 'Data simulasi MAGMA Indonesia',
      updatedAt,
    };
  }

  const fetchImpl = options.fetcher ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return {
      ok: false,
      data: options.previousData,
      isSimulated: false,
      usedFallback: true,
      sourceLabel: 'Data sebelumnya dipertahankan',
      updatedAt,
      errorMessage: 'Layanan jaringan tidak tersedia. Data sebelumnya dipertahankan.',
    };
  }

  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 4000;
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(options.url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return {
        ok: false,
        data: options.previousData,
        isSimulated: false,
        usedFallback: true,
        sourceLabel: 'Data sebelumnya dipertahankan',
        updatedAt,
        errorMessage: 'Gagal memuat pembaruan MAGMA. Data sebelumnya dipertahankan.',
      };
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        data: options.previousData,
        isSimulated: false,
        usedFallback: true,
        sourceLabel: 'Data sebelumnya dipertahankan',
        updatedAt,
        errorMessage: 'Format respons MAGMA tidak valid. Data sebelumnya dipertahankan.',
      };
    }

    const rawPayload: unknown = await response.json();
    const validated = options.validate(rawPayload);

    if (validated === null) {
      return {
        ok: false,
        data: options.previousData,
        isSimulated: false,
        usedFallback: true,
        sourceLabel: 'Data sebelumnya dipertahankan',
        updatedAt,
        errorMessage: 'Validasi data MAGMA gagal. Data sebelumnya dipertahankan.',
      };
    }

    return {
      ok: true,
      data: validated,
      isSimulated: false,
      usedFallback: false,
      sourceLabel: 'MAGMA Indonesia / PVMBG',
      updatedAt,
    };
  } catch {
    return {
      ok: false,
      data: options.previousData,
      isSimulated: false,
      usedFallback: true,
      sourceLabel: 'Data sebelumnya dipertahankan',
      updatedAt,
      errorMessage: 'Koneksi MAGMA terputus. Data sebelumnya dipertahankan.',
    };
  } finally {
    globalThis.clearTimeout(timer);
  }
}
