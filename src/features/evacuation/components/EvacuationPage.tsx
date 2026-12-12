import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Compass,
  Footprints,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  MANUAL_ORIGIN_PRESETS,
  mapHazardZonesToZoneShapes,
} from '../../../data/verifiedEvacuationData';
import { fetchHazardZones } from '../../../services/magmaService';
import { useFieldReports, type FieldReport } from '../../field-reports';
import {
  MapView,
  type MapMarker,
  type MapRouteShape,
} from '../../hazard-map';
import {
  useSafeRoutes,
  type LatLng,
  type SafeRouteResultItem,
  type TravelMode,
  type ZoneShape,
} from '../../safe-routing';
import { useEvacuationPoints } from '../hooks/useEvacuationPoints';
import { GoogleMapsModal } from './GoogleMapsModal';

export type EvacuationPageProps = {
  isOffline?: boolean;
  initialOrigin?: LatLng | null;
  externalZones?: ZoneShape[];
  externalFieldReports?: FieldReport[];
  onSelectOriginOnMap?: () => void;
};

function formatTimeHHMM(iso: string | null): string {
  if (!iso) return '--.--';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--.--';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}.${mm}`;
}

function formatDistanceLabel(distanceM: number): string {
  if (distanceM >= 1000) {
    return `${(distanceM / 1000).toFixed(1)} km`;
  }
  return `${distanceM} m`;
}

function formatDateTimeWib(iso: string | null): string {
  if (!iso) return 'Tidak tersedia';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  });
}

export function EvacuationPage({
  isOffline = false,
  initialOrigin = null,
  externalZones,
  externalFieldReports,
  onSelectOriginOnMap,
}: EvacuationPageProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    MANUAL_ORIGIN_PRESETS[0].id
  );
  const [origin, setOrigin] = useState<LatLng>(
    initialOrigin ?? MANUAL_ORIGIN_PRESETS[0].location
  );
  const [originSourceLabel, setOriginSourceLabel] = useState<string>(
    initialOrigin ? 'Titik pilihan pada peta' : MANUAL_ORIGIN_PRESETS[0].name
  );
  const [isPickingOnMap, setIsPickingOnMap] = useState<boolean>(false);
  const [locationBusy, setLocationBusy] = useState<boolean>(false);
  const [locationDeniedMessage, setLocationDeniedMessage] = useState<string | null>(
    null
  );

  const [mode, setMode] = useState<TravelMode>('driving');
  const [selectedPointId, setSelectedPointId] = useState<string>('');
  const [modalRoute, setModalRoute] = useState<SafeRouteResultItem | null>(null);

  const [loadedZones, setLoadedZones] = useState<ZoneShape[]>(
    externalZones ?? []
  );
  const [zonesIsMock, setZonesIsMock] = useState<boolean>(true);
  const [zonesUpdatedAt, setZonesUpdatedAt] = useState<string | undefined>(
    undefined
  );

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!initialOrigin) return;
    setOrigin(initialOrigin);
    setOriginSourceLabel('Titik pilihan pada peta');
    setLocationDeniedMessage(null);
  }, [initialOrigin]);

  useEffect(() => {
    if (externalZones) {
      setLoadedZones(externalZones);
      return;
    }

    let active = true;
    async function loadZones() {
      const res = await fetchHazardZones(isOffline);
      if (!active) return;
      setLoadedZones(mapHazardZonesToZoneShapes(res.zones));
      setZonesIsMock(res.source === 'mock');
      setZonesUpdatedAt(res.zones[0]?.updatedAt);
    }

    void loadZones();
    return () => {
      active = false;
    };
  }, [externalZones, isOffline]);

  const fieldReportsHook = useFieldReports();
  const activeFieldReports = externalFieldReports ?? fieldReportsHook.reports;
  const fieldReportsMock = externalFieldReports ? false : fieldReportsHook.isMock;

  const pointsState = useEvacuationPoints({ isOffline, origin });
  const routingState = useSafeRoutes({
    isOffline,
    externalZones: loadedZones.length > 0 ? loadedZones : undefined,
    externalFieldReports: activeFieldReports,
    externalIsSimulation: zonesIsMock || fieldReportsMock,
  });

  const handleRequestGps = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationDeniedMessage(
        'Perangkat tidak mendukung GPS. Pilih titik asal manual atau ketuk peta.'
      );
      return;
    }

    setLocationBusy(true);
    setLocationDeniedMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setOrigin({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setOriginSourceLabel('GPS Perangkat');
        setIsPickingOnMap(false);
        setLocationBusy(false);
      },
      () => {
        if (!mountedRef.current) return;
        setLocationBusy(false);
        setLocationDeniedMessage(
          'Izin lokasi ditolak atau sinyal GPS lemah. Pilih titik manual atau pilih di peta.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, []);

  const handleSelectManualPreset = useCallback((presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = MANUAL_ORIGIN_PRESETS.find((item) => item.id === presetId);
    if (preset) {
      setOrigin(preset.location);
      setOriginSourceLabel(preset.name);
      setIsPickingOnMap(false);
      setLocationDeniedMessage(null);
    }
  }, []);

  const handleMapPick = useCallback(
    (coords: LatLng) => {
      if (!isPickingOnMap) return;
      setOrigin({
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
      });
      setOriginSourceLabel('Titik pilihan pada peta');
      setIsPickingOnMap(false);
      setLocationDeniedMessage(null);
    },
    [isPickingOnMap]
  );

  const handleSearchRoutes = useCallback(async () => {
    await routingState.search({
      origin,
      mode,
      evacuationPointId: selectedPointId || undefined,
    });
  }, [routingState, origin, mode, selectedPointId]);

  const isSimulationData = useMemo(
    () =>
      Boolean(
        pointsState.isSimulationData ||
          routingState.result?.isSimulationData ||
          zonesIsMock ||
          fieldReportsMock
      ),
    [
      pointsState.isSimulationData,
      routingState.result?.isSimulationData,
      zonesIsMock,
      fieldReportsMock,
    ]
  );

  const mapRoutes: MapRouteShape[] = useMemo(
    () =>
      routingState.routes.map((route) => ({
        id: route.id,
        name: route.name,
        safetyStatus: route.warnings.length > 0 ? 'WASPADA' : 'AMAN',
        geometry: route.path,
      })),
    [routingState.routes]
  );

  const mapMarkers: MapMarker[] = useMemo(() => {
    const markers: MapMarker[] = [
      {
        id: 'evac-origin-marker',
        title: 'Titik Asal Anda',
        subtitle: originSourceLabel,
        kind: 'origin',
        location: origin,
        statusLabel: 'Asal',
      },
    ];

    for (const pt of pointsState.points) {
      markers.push({
        id: pt.id,
        title: pt.name,
        subtitle: pt.address,
        kind: 'destination',
        location: { lat: pt.lat, lng: pt.lng },
        statusLabel: pt.name,
      });
    }

    const nowMs = Date.now();
    for (const report of activeFieldReports) {
      if (
        report.status !== 'BLOCKED' ||
        report.resolvedAt ||
        new Date(report.validUntil).getTime() <= nowMs
      ) {
        continue;
      }
      markers.push({
        id: report.id,
        title: 'Terblokir',
        subtitle: report.note,
        kind: 'blocked_report',
        location: { lat: report.lat, lng: report.lng },
        isBlocking: true,
        statusLabel: 'Terblokir',
      });
    }

    return markers;
  }, [origin, originSourceLabel, pointsState.points, activeFieldReports]);

  return (
    <div className="min-h-full w-full bg-cmd-ivory text-ink-primary">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 p-3 lg:flex-row lg:items-start lg:gap-6 lg:p-6">
        {/* Panel Kiri (400px di lg+) */}
        <section
          aria-label="Kontrol pencarian rute evakuasi"
          className="w-full shrink-0 space-y-4 rounded-xl border border-cmd-steel bg-cmd-well p-4 lg:w-[400px]"
        >
          <header className="border-b border-cmd-steel pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-[24px] font-bold text-ink-primary">
                Evakuasi Aman
              </h1>
              {isSimulationData ? (
                <span className="rounded-md border border-cmd-steel bg-cmd-cyan px-2.5 py-1 text-[14px] text-ink-primary">
                  Data simulasi
                </span>
              ) : null}
            </div>
            <p className="mt-2 text-[14px] text-ink-muted">
              Pandu bukan kanal peringatan resmi. Ikuti arahan BPBD, PVMBG, dan
              petugas setempat.
            </p>
          </header>

          {isOffline ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-md border border-dashed border-cmd-steel bg-cmd-ivory p-3 text-[14px] text-ink-primary"
            >
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-cmd-navy" aria-hidden="true" />
              <p>
                Pencarian rute dinonaktifkan saat offline. Jangan gunakan hasil rute
                lama sebagai rute aman.
              </p>
            </div>
          ) : null}

          <div className="space-y-2">
            <h2 className="text-[20px] font-bold text-ink-primary">Titik Asal</h2>
            <p className="text-[14px] text-ink-muted">
              Lokasi aktif: <span className="text-ink-primary">{originSourceLabel}</span>{' '}
              <span className="font-mono">
                ({origin.lat.toFixed(5)}, {origin.lng.toFixed(5)})
              </span>
            </p>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleRequestGps}
                disabled={locationBusy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-cmd-steel bg-cmd-ivory px-4 text-[16px] font-bold text-ink-primary transition-opacity duration-150 hover:opacity-90 disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
              >
                <Compass className="h-5 w-5 text-cmd-navy" aria-hidden="true" />
                <span>
                  {locationBusy ? 'Mengambil lokasi GPS...' : 'Gunakan Lokasi Saat Ini'}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={isPickingOnMap}
                onClick={() => {
                  if (onSelectOriginOnMap) {
                    onSelectOriginOnMap();
                  } else {
                    setIsPickingOnMap((prev) => !prev);
                  }
                }}
                className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border px-4 text-[16px] font-bold transition-opacity duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy ${
                  isPickingOnMap
                    ? 'border-cmd-navy bg-cmd-cyan text-ink-primary'
                    : 'border-cmd-steel bg-cmd-ivory text-ink-primary hover:opacity-90'
                }`}
              >
                <MapPin className="h-5 w-5 text-cmd-navy" aria-hidden="true" />
                <span>
                  {isPickingOnMap
                    ? 'Ketuk Lokasi pada Peta...'
                    : 'Pilih Titik di Peta'}
                </span>
              </button>
            </div>

            {locationDeniedMessage ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-hazard-yellow bg-cmd-ivory p-3 text-[14px] text-ink-primary"
              >
                <AlertTriangle
                  className="mt-0.5 h-5 w-5 shrink-0 text-hazard-yellow"
                  aria-hidden="true"
                />
                <p>{locationDeniedMessage}</p>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="manual-origin-select"
                className="mb-1 block text-[14px] text-ink-muted"
              >
                Atau pilih titik asal manual
              </label>
              <select
                id="manual-origin-select"
                value={selectedPresetId}
                onChange={(event) => handleSelectManualPreset(event.target.value)}
                className="min-h-[48px] w-full rounded-md border border-cmd-steel bg-cmd-ivory px-3 text-[16px] text-ink-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
              >
                {MANUAL_ORIGIN_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[14px] text-ink-muted">Moda Perjalanan</span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Pilih moda perjalanan">
              <button
                type="button"
                aria-pressed={mode === 'driving'}
                onClick={() => setMode('driving')}
                className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border px-3 text-[16px] font-bold transition-opacity duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy ${
                  mode === 'driving'
                    ? 'border-cmd-navy bg-cmd-navy text-cmd-ivory'
                    : 'border-cmd-steel bg-cmd-ivory text-ink-primary hover:opacity-90'
                }`}
              >
                <Car className="h-5 w-5" aria-hidden="true" />
                <span>Kendaraan</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'walking'}
                onClick={() => setMode('walking')}
                className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border px-3 text-[16px] font-bold transition-opacity duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy ${
                  mode === 'walking'
                    ? 'border-cmd-navy bg-cmd-navy text-cmd-ivory'
                    : 'border-cmd-steel bg-cmd-ivory text-ink-primary hover:opacity-90'
                }`}
              >
                <Footprints className="h-5 w-5" aria-hidden="true" />
                <span>Jalan Kaki</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="destination-point-select"
              className="mb-1 block text-[14px] text-ink-muted"
            >
              Tujuan Evakuasi (opsional)
            </label>
            <select
              id="destination-point-select"
              value={selectedPointId}
              onChange={(event) => setSelectedPointId(event.target.value)}
              className="min-h-[48px] w-full rounded-md border border-cmd-steel bg-cmd-ivory px-3 text-[16px] text-ink-primary focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
            >
              <option value="">Semua Posko / TEA Terdekat</option>
              {pointsState.points.map((point) => (
                <option key={point.id} value={point.id}>
                  {point.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isOffline || routingState.loading}
            onClick={() => void handleSearchRoutes()}
            className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md px-4 text-[16px] font-bold transition-opacity duration-150 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy ${
              isOffline
                ? 'cursor-not-allowed border border-dashed border-cmd-steel bg-cmd-ivory text-ink-muted opacity-70'
                : 'bg-cmd-navy text-cmd-ivory hover:opacity-90 disabled:opacity-60'
            }`}
          >
            <Navigation className="h-5 w-5" aria-hidden="true" />
            <span>
              {routingState.loading ? 'Mengevaluasi Rute...' : 'Cari Rute Evakuasi'}
            </span>
          </button>
        </section>

        {/* Panel Kanan: Peta Evakuasi + Hasil Rute + Daftar Titik Evakuasi */}
        <div className="flex-1 space-y-6">
          <section
            aria-label="Peta zona dan rute evakuasi"
            className="h-[320px] w-full overflow-hidden rounded-xl border border-cmd-steel bg-cmd-well lg:h-[380px]"
          >
            <MapView
              zones={loadedZones}
              routes={mapRoutes}
              markers={mapMarkers}
              onPick={isPickingOnMap ? handleMapPick : undefined}
              isSimulated={isSimulationData}
              sourceLabel={
                isSimulationData ? 'Data simulasi' : 'MAGMA Indonesia dan Petugas SAR'
              }
              updatedAt={zonesUpdatedAt}
              className="h-full w-full"
            />
          </section>

          <section
            aria-label="Hasil pencarian rute aman"
            className="space-y-3 rounded-xl border border-cmd-steel bg-cmd-well p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cmd-steel pb-3">
              <h2 className="text-[20px] font-bold text-ink-primary">
                Rute Terverifikasi
              </h2>
              {routingState.result ? (
                <span className="text-[14px] text-ink-muted">
                  Sumber: Zona dan laporan diperbarui{' '}
                  {formatDateTimeWib(
                    routingState.result.zonesUpdatedAt ??
                      routingState.result.reportsUpdatedAt
                  )}
                </span>
              ) : null}
            </div>

            {routingState.result?.originInDanger ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-md border-2 border-hazard-red bg-cmd-ivory p-3 text-[16px] font-bold text-hazard-red"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>Anda berada di Zona Bahaya</span>
              </div>
            ) : null}

            {routingState.loading ? (
              <p className="py-4 text-[16px] text-ink-muted">
                Memeriksa zona bahaya dan laporan lapangan...
              </p>
            ) : routingState.error ? (
              <div
                role="alert"
                className="space-y-3 rounded-md border border-hazard-red bg-cmd-ivory p-4 text-ink-primary"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-hazard-red"
                    aria-hidden="true"
                  />
                  <p className="text-[16px]">{routingState.error}</p>
                </div>
                {!isOffline ? (
                  <button
                    type="button"
                    onClick={() => void handleSearchRoutes()}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-cmd-steel bg-cmd-well px-4 text-[16px] font-bold text-ink-primary transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Coba lagi</span>
                  </button>
                ) : null}
              </div>
            ) : !routingState.result ? (
              <p className="py-2 text-[16px] text-ink-muted">
                Pilih titik asal dan moda perjalanan, lalu tekan Cari Rute Evakuasi.
              </p>
            ) : routingState.routes.length === 0 ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-md border-2 border-hazard-red bg-cmd-ivory p-4 text-[16px] text-ink-primary"
              >
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-hazard-red"
                  aria-hidden="true"
                />
                <p>Tidak ada rute terverifikasi. Hubungi petugas atau 112.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {routingState.routes.map((route) => {
                  const hasWarning = route.warnings.length > 0;
                  return (
                    <li
                      key={route.id}
                      className={`rounded-lg border-2 bg-cmd-ivory p-4 ${
                        hasWarning ? 'border-hazard-yellow' : 'border-safe-emerald'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-[20px] font-bold text-ink-primary">
                            {route.name}
                          </h3>
                          <p className="mt-1 text-[14px] text-ink-muted">
                            Tujuan: {route.destination.name}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[14px] text-ink-primary ${
                            hasWarning
                              ? 'border-hazard-yellow bg-cmd-well'
                              : 'border-safe-emerald bg-cmd-well'
                          }`}
                        >
                          {hasWarning ? (
                            <AlertTriangle
                              className="h-4 w-4 text-hazard-yellow"
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldCheck
                              className="h-4 w-4 text-safe-emerald"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {hasWarning ? 'RAWAN / TERBATAS' : 'AMAN TERVERIFIKASI'}
                          </span>
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-[14px] text-ink-muted">
                        <span>
                          Jarak total:{' '}
                          <span className="font-mono text-ink-primary">
                            {formatDistanceLabel(route.totalDistanceM)}
                          </span>
                        </span>
                        <span>
                          Diverifikasi: {formatDateTimeWib(route.verifiedAt)} WIB
                        </span>
                      </div>

                      {hasWarning ? (
                        <p className="mt-2 text-[14px] text-ink-primary">
                          Peringatan: {route.warnings.join(', ')}
                        </p>
                      ) : null}

                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => setModalRoute(route)}
                          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-cmd-navy px-4 text-[16px] font-bold text-cmd-ivory transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
                        >
                          <Navigation className="h-5 w-5" aria-hidden="true" />
                          <span>Navigasi via Google Maps</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section
            aria-label="Daftar titik evakuasi"
            className="space-y-3 rounded-xl border border-cmd-steel bg-cmd-well p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cmd-steel pb-3">
              <h2 className="text-[20px] font-bold text-ink-primary">
                Titik Evakuasi Aktif
              </h2>
              {pointsState.isFromCache ? (
                <span className="text-[14px] text-ink-muted">
                  Data lama, diperbarui pukul {formatTimeHHMM(pointsState.cachedAt)}
                </span>
              ) : pointsState.updatedAt ? (
                <span className="text-[14px] text-ink-muted">
                  Sumber: Kurasi SAR ({formatDateTimeWib(pointsState.updatedAt)} WIB)
                </span>
              ) : null}
            </div>

            {pointsState.loading ? (
              <p className="py-4 text-[16px] text-ink-muted">
                Memuat daftar titik evakuasi...
              </p>
            ) : pointsState.error ? (
              <div
                role="alert"
                className="space-y-3 rounded-md border border-hazard-red bg-cmd-ivory p-4"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-hazard-red"
                    aria-hidden="true"
                  />
                  <p className="text-[16px] text-ink-primary">{pointsState.error}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void pointsState.retry()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-cmd-steel bg-cmd-well px-4 text-[16px] font-bold text-ink-primary transition-opacity duration-150 hover:opacity-90 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-cmd-navy"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Coba lagi</span>
                </button>
              </div>
            ) : pointsState.points.length === 0 ? (
              <p className="py-2 text-[16px] text-ink-muted">
                Belum ada titik evakuasi aktif yang tersedia.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {pointsState.points.map((point) => (
                  <li
                    key={point.id}
                    className="rounded-lg border border-cmd-steel bg-cmd-ivory p-3"
                  >
                    <h3 className="text-[16px] font-bold text-ink-primary">
                      {point.name}
                    </h3>
                    <p className="mt-1 text-[14px] text-ink-muted">{point.address}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-[14px] text-ink-muted">
                      {point.distanceM !== undefined ? (
                        <span>
                          Jarak:{' '}
                          <span className="font-mono text-ink-primary">
                            {formatDistanceLabel(point.distanceM)}
                          </span>
                        </span>
                      ) : null}
                      {point.capacity !== null ? (
                        <span>
                          Kapasitas:{' '}
                          <span className="font-mono text-ink-primary">
                            {point.capacity} jiwa
                          </span>
                        </span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <GoogleMapsModal
        isOpen={modalRoute !== null}
        route={modalRoute}
        searchedAtMs={routingState.searchedAtMs}
        isOffline={isOffline}
        isSimulationData={isSimulationData}
        onClose={() => setModalRoute(null)}
        onRefreshSearch={() => {
          setModalRoute(null);
          void handleSearchRoutes();
        }}
      />
    </div>
  );
}
