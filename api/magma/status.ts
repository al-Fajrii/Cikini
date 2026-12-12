import {
  mapMagmaVolcanoToStatus,
  validateMagmaLoginResponse,
  validateMagmaVarListResponse,
} from '../../src/features/hazard-map/server.ts';
import type { VolcanoStatus } from '../../src/types/tactical.ts';

export interface MagmaServerEnv {
  MAGMA_BASE_URL?: string;
  MAGMA_APP_ID?: string;
  MAGMA_APP_SECRET?: string;
  MAGMA_TOKEN?: string;
}

export interface MagmaStatusHandlerDeps {
  env?: MagmaServerEnv;
  fetcher?: typeof fetch;
  now?: () => Date;
}

const DEFAULT_MERAPI_FALLBACK: VolcanoStatus = {
  id: 'mer',
  name: 'Gunung Merapi',
  province: 'Daerah Istimewa Yogyakarta dan Jawa Tengah',
  alertLevel: 'Level III SIAGA',
  krbRadiusKm: 5,
  coordinates: [110.442, -7.542],
  seismicEvents24h: 0,
  lavaDomeVolumeM3: 0,
  ashColumnHeightM: 0,
  windDirection: 'Belum tersedia dari endpoint ringkas',
  recommendation:
    'Ikuti arahan resmi BPBD, PVMBG, dan petugas setempat.',
  source: 'MAGMA Indonesia (PVMBG / ESDM)',
  updatedAt: '2026-12-12T00:00:00.000Z',
};

function readProcessEnv(): MagmaServerEnv {
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  return {
    MAGMA_BASE_URL: proc?.env?.MAGMA_BASE_URL,
    MAGMA_APP_ID: proc?.env?.MAGMA_APP_ID,
    MAGMA_APP_SECRET: proc?.env?.MAGMA_APP_SECRET,
    MAGMA_TOKEN: proc?.env?.MAGMA_TOKEN,
  };
}

function jsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

async function loginStakeholder(
  baseUrl: string,
  appId: string,
  appSecret: string,
  fetcher: typeof fetch
): Promise<{ token: string; expiresAtMs: number } | null> {
  const query = new URLSearchParams({
    app_id: appId,
    secret_key: appSecret,
  });
  const loginUrl = `${baseUrl}/api/login/stakeholder?${query.toString()}`;
  const response = await fetcher(loginUrl, {
    method: 'POST',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) return null;
  const raw: unknown = await response.json();
  const parsed = validateMagmaLoginResponse(raw);
  if (!parsed) return null;

  const parsedExpiry = Date.parse(parsed.expired_at.replace(' ', 'T') + 'Z');
  const expiresAtMs = Number.isFinite(parsedExpiry)
    ? parsedExpiry
    : Date.now() + Math.max(1, parsed.days_remaining) * 24 * 60 * 60 * 1000;

  return { token: parsed.token, expiresAtMs };
}

export function createMagmaStatusHandler(deps?: MagmaStatusHandlerDeps) {
  let cachedToken: { value: string; expiresAtMs: number } | null = null;

  return async function handleGet(request: Request): Promise<Response> {
    const env = deps?.env ?? readProcessEnv();
    const fetcher = deps?.fetcher ?? globalThis.fetch;
    const now = deps?.now ?? (() => new Date());

    const baseUrl = (env.MAGMA_BASE_URL?.trim() || 'https://vsi.esdm.go.id/data').replace(/\/+$/, '');
    const appId = env.MAGMA_APP_ID?.trim() ?? '';
    const appSecret = env.MAGMA_APP_SECRET?.trim() ?? '';
    const staticToken = env.MAGMA_TOKEN?.trim() ?? '';

    const urlObj = new URL(request.url);
    const requestedCode = (urlObj.searchParams.get('code') ?? 'MER').trim().toUpperCase();
    if (!/^[A-Z0-9]{2,8}$/.test(requestedCode)) {
      return jsonResponse(
        { error: { code: 'INVALID_CODE', message: 'Kode gunung api tidak valid.' } },
        400
      );
    }

    const currentMs = now().getTime();
    let token =
      cachedToken && cachedToken.expiresAtMs > currentMs + 60_000
        ? cachedToken.value
        : staticToken;

    if (!token && appId && appSecret) {
      const loginRes = await loginStakeholder(baseUrl, appId, appSecret, fetcher);
      if (loginRes) {
        cachedToken = loginRes;
        token = loginRes.token;
      }
    }

    if (!token) {
      return jsonResponse(
        {
          error: {
            code: 'MAGMA_NOT_CONFIGURED',
            message: 'Kredensial server MAGMA belum dikonfigurasi.',
          },
        },
        503
      );
    }

    const fetchVolcanoVarList = async (bearerToken: string) =>
      fetcher(`${baseUrl}/api/v2/volcano/var`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${bearerToken}`,
        },
      });

    try {
      let upstream = await fetchVolcanoVarList(token);

      if (upstream.status === 401 && appId && appSecret) {
        const refreshed = await loginStakeholder(baseUrl, appId, appSecret, fetcher);
        if (refreshed) {
          cachedToken = refreshed;
          token = refreshed.token;
          upstream = await fetchVolcanoVarList(token);
        }
      }

      if (!upstream.ok) {
        return jsonResponse(
          { error: { code: 'UPSTREAM_ERROR', message: 'Gagal memuat status dari MAGMA.' } },
          502
        );
      }

      const rawJson: unknown = await upstream.json();
      const validated = validateMagmaVarListResponse(rawJson);
      if (!validated) {
        return jsonResponse(
          { error: { code: 'UPSTREAM_ERROR', message: 'Format data MAGMA tidak valid.' } },
          502
        );
      }

      const target = validated.find((item) => item.ga_code === requestedCode);
      if (!target) {
        return jsonResponse(
          { error: { code: 'NOT_FOUND', message: 'Data gunung api tidak ditemukan.' } },
          404
        );
      }

      const mapped = mapMagmaVolcanoToStatus(target, DEFAULT_MERAPI_FALLBACK, now());
      return jsonResponse(mapped, 200, {
        'Cache-Control': 's-maxage=120, stale-while-revalidate=60',
      });
    } catch {
      return jsonResponse(
        { error: { code: 'UPSTREAM_ERROR', message: 'Koneksi ke server MAGMA gagal.' } },
        502
      );
    }
  };
}

export const GET = createMagmaStatusHandler();
