import { useCallback, useEffect, useState } from 'react';
import {
  mapHazardZonesToZoneShapes,
  mapRoadReportsToRoutingReports,
} from '../../../data/verifiedEvacuationData';
import { fetchHazardZones, fetchRoadReports } from '../../../services/magmaService';
import { searchSafeRoutes } from '../server/route-service';
import type {
  LatLng,
  SafeRouteResultItem,
  SearchRoutesData,
  TravelMode,
} from '../types';

export type SafeRouteSearchState = {
  loading: boolean;
  error: string | null;
  result: SearchRoutesData | null;
  searchedAtMs: number | null;
  isOfflineBlocked: boolean;
};

export function useSafeRoutes(isOffline: boolean) {
  const [state, setState] = useState<SafeRouteSearchState>({
    loading: false,
    error: null,
    result: null,
    searchedAtMs: null,
    isOfflineBlocked: isOffline,
  });

  useEffect(() => {
    if (isOffline) {
      setState((prev) => ({
        ...prev,
        loading: false,
        isOfflineBlocked: true,
        result: null,
      }));
    } else {
      setState((prev) => ({
        ...prev,
        isOfflineBlocked: false,
      }));
    }
  }, [isOffline]);

  const search = useCallback(
    async (params: {
      origin: LatLng;
      mode: TravelMode;
      evacuationPointId?: string;
    }): Promise<SearchRoutesData | null> => {
      if (isOffline) {
        setState({
          loading: false,
          error:
            'Pencarian rute dinonaktifkan saat offline. Jangan gunakan hasil rute lama sebagai rute aman.',
          result: null,
          searchedAtMs: null,
          isOfflineBlocked: true,
        });
        return null;
      }

      setState((prev) => ({
        ...prev,
        loading: true,
        error: null,
        isOfflineBlocked: false,
      }));

      try {
        const response = await searchSafeRoutes(params, {
          getActiveZones: async () => {
            const res = await fetchHazardZones(false);
            return {
              zones: mapHazardZonesToZoneShapes(res.zones),
              updatedAt: res.zones[0]?.updatedAt ?? null,
              isSimulationData: res.source === 'mock',
            };
          },
          getActiveReports: async () => {
            const res = await fetchRoadReports(false);
            const mapped = mapRoadReportsToRoutingReports(res.reports);
            return {
              blocked: mapped.blocked,
              limited: mapped.limited,
              updatedAt: res.reports[0]?.timestamp ?? null,
              isSimulationData: res.source === 'mock',
            };
          },
        });

        setState({
          loading: false,
          error: null,
          result: response.data,
          searchedAtMs: Date.now(),
          isOfflineBlocked: false,
        });
        return response.data;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Gagal mencari rute evakuasi. Silakan coba lagi.';
        setState({
          loading: false,
          error: message,
          result: null,
          searchedAtMs: null,
          isOfflineBlocked: false,
        });
        return null;
      }
    },
    [isOffline]
  );

  const routes: SafeRouteResultItem[] = state.result?.routes ?? [];

  return {
    ...state,
    routes,
    search,
  };
}
