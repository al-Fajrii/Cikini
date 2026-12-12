export interface ClientEnv {
  apiBaseUrl: string;
  orsApiKey: string;
  sarInviteCode: string;
  magmaMock: boolean;
}

const DEFAULT_DEV_SAR_CODE = 'PANDU-SAR-2026';

export function getClientEnv(): ClientEnv {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
  return {
    apiBaseUrl: metaEnv.VITE_API_BASE_URL?.trim() ?? '',
    orsApiKey: metaEnv.VITE_ORS_API_KEY?.trim() ?? '',
    sarInviteCode: metaEnv.VITE_SAR_INVITE_CODE?.trim() || DEFAULT_DEV_SAR_CODE,
    magmaMock: metaEnv.VITE_MAGMA_MOCK?.trim() === '1',
  };
}
