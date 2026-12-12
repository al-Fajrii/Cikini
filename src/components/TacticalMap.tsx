import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as turf from '@turf/turf';
import maplibregl, { type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { FeatureCollection, Geometry } from 'geojson';
import { getMerapiOsmRoadGeoJson } from '../data/merapiOsmRoadGraph';
import { MERAPI_PEAK_COORDS } from '../services/magmaService';
import type {
  EvacuationRouteResult,
  HazardZoneRecord,
  LayerVisibility,
  RoadReport,
  TacticalPoint,
} from '../types/tactical';

interface TacticalMapProps {
  hazardZones: HazardZoneRecord[];
  roadReports: RoadReport[];
  tacticalPoints: TacticalPoint[];
  activeRoute: EvacuationRouteResult | null;
  layers: LayerVisibility;
  flyToTarget: { coordinates: [number, number]; zoom?: number; nonce: number } | null;
  selectedReportId: string | null;
  onSelectReport: (report: RoadReport) => void;
  onMapCenterChange?: (coords: [number, number]) => void;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
}

/**
 * 100% Murni OpenFreeMap Vector Styles (tanpa API key, tanpa kuota, 100% Open-Source OSM)
 */
type OpenFreeMapMode = 'ofm-liberty' | 'ofm-bright' | 'ofm-positron' | 'ofm-tactical-dark';

const OPENFREEMAP_STYLES: Record<
  Exclude<OpenFreeMapMode, 'ofm-tactical-dark'>,
  string
> = {
  'ofm-liberty': 'https://tiles.openfreemap.org/styles/liberty',
  'ofm-bright': 'https://tiles.openfreemap.org/styles/bright',
  'ofm-positron': 'https://tiles.openfreemap.org/styles/positron',
};

/**
 * Custom Dark Tactical Vector Style yang dibangun 100% di atas sumber vector tile
 * dan glyph server resmi OpenFreeMap (`tiles.openfreemap.org`).
 */
const OPENFREEMAP_TACTICAL_DARK_STYLE: StyleSpecification = {
  version: 8,
  name: 'PANDU OpenFreeMap Tactical Dark',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
    },
  },
  layers: [
    {
      id: 'ofm-dark-bg',
      type: 'background',
      paint: { 'background-color': '#0B101B' },
    },
    {
      id: 'ofm-dark-park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: { 'fill-color': '#0F221E', 'fill-opacity': 0.55 },
    },
    {
      id: 'ofm-dark-landuse',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      paint: { 'fill-color': '#111927', 'fill-opacity': 0.45 },
    },
    {
      id: 'ofm-dark-water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      paint: { 'fill-color': '#10253E' },
    },
    {
      id: 'ofm-dark-waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      paint: { 'line-color': '#1B3B63', 'line-width': 1.3 },
    },
    {
      id: 'ofm-dark-building',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: { 'fill-color': '#162133', 'fill-opacity': 0.7 },
    },
    {
      id: 'ofm-dark-roads-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['!in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
      paint: {
        'line-color': '#26364F',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 2.2],
      },
    },
    {
      id: 'ofm-dark-roads-major',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'motorway', 'trunk', 'primary', 'secondary'],
      paint: {
        'line-color': '#3E5A82',
        'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.1, 15, 4.0],
      },
    },
    {
      id: 'ofm-dark-boundary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      paint: {
        'line-color': '#334155',
        'line-width': 1,
        'line-dasharray': [3, 2],
      },
    },
    {
      id: 'ofm-dark-places',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      layout: {
        'text-field': ['coalesce', ['get', 'name:latin'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 9, 10, 14, 13],
      },
      paint: {
        'text-color': '#CBD5E1',
        'text-halo-color': '#0B101B',
        'text-halo-width': 1.5,
      },
    },
  ],
};

function resolveOpenFreeMapStyle(mode: OpenFreeMapMode): StyleSpecification | string {
  if (mode === 'ofm-tactical-dark') {
    return OPENFREEMAP_TACTICAL_DARK_STYLE;
  }
  return OPENFREEMAP_STYLES[mode];
}

const EMPTY_FC: FeatureCollection<Geometry> = {
  type: 'FeatureCollection',
  features: [],
};

/**
 * Membangun cincin konsentris & garis sumbu kompas Radar Vulkanik di sekitar Puncak Merapi
 * (Radius 1.5 KM, 3 KM, 5 KM KRB III, dan 7.5 KM KRB II Waspada).
 */
function buildVolcanoRadarRingsGeoJson(): FeatureCollection<Geometry> {
  const features: FeatureCollection<Geometry>['features'] = [];
  for (const radiusKm of [1.5, 3, 5, 7.5]) {
    const circlePoly = turf.circle(MERAPI_PEAK_COORDS, radiusKm, {
      steps: 72,
      units: 'kilometers',
    });
    const ringLine = turf.polygonToLine(circlePoly);
    if (ringLine.type === 'Feature') {
      ringLine.properties = {
        radiusKm,
        isKrb3Boundary: radiusKm === 5,
      };
      features.push(ringLine);
    }
  }

  // Garis sumbu radar 4 arah mata angin (Utara-Selatan & Barat-Timur sepanjang 7.5 km)
  const north = turf.destination(turf.point(MERAPI_PEAK_COORDS), 7.5, 0, { units: 'kilometers' });
  const south = turf.destination(turf.point(MERAPI_PEAK_COORDS), 7.5, 180, { units: 'kilometers' });
  const east = turf.destination(turf.point(MERAPI_PEAK_COORDS), 7.5, 90, { units: 'kilometers' });
  const west = turf.destination(turf.point(MERAPI_PEAK_COORDS), 7.5, 270, { units: 'kilometers' });

  features.push(
    turf.lineString(
      [north.geometry.coordinates, south.geometry.coordinates],
      { axis: 'NS', isKrb3Boundary: false }
    ),
    turf.lineString(
      [west.geometry.coordinates, east.geometry.coordinates],
      { axis: 'WE', isKrb3Boundary: false }
    )
  );

  return {
    type: 'FeatureCollection',
    features,
  };
}

const VEHICLE_PROFILE_BADGE: Record<string, string> = {
  evac_truck: 'TRUK / AMBULANS',
  tactical_4x4: 'TAKTIS 4X4 SAR',
  recon_trail: 'TRAIL / RECON',
};

function formatTimeWib(iso: string): string {
  try {
    return (
      new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }) + ' WIB'
    );
  } catch {
    return '--:-- WIB';
  }
}

function ensureTacticalLayers(map: maplibregl.Map): void {
  // 0. Graf Jaringan Jalan Taktis OSM (tetap terlihat meskipun blank spot total tanpa tile cache)
  if (!map.getSource('osm-road-graph-source')) {
    map.addSource('osm-road-graph-source', {
      type: 'geojson',
      data: getMerapiOsmRoadGeoJson(),
    });
  }
  if (!map.getLayer('osm-road-graph-casing')) {
    map.addLayer({
      id: 'osm-road-graph-casing',
      type: 'line',
      source: 'osm-road-graph-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#1E293B',
        'line-width': 3.2,
        'line-opacity': 0.35,
      },
    });
  }
  if (!map.getLayer('osm-road-graph-line')) {
    map.addLayer({
      id: 'osm-road-graph-line',
      type: 'line',
      source: 'osm-road-graph-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': [
          'match',
          ['get', 'highway'],
          'track',
          '#D97706',
          'primary',
          '#2563EB',
          '#475569',
        ],
        'line-width': ['match', ['get', 'highway'], 'primary', 2.4, 1.8],
        'line-dasharray': [2, 1.5],
        'line-opacity': 0.72,
      },
    });
  }

  // 1. Zona Aman (Posko Utama & TEA - #10B981)
  if (!map.getSource('safe-zone-source')) {
    map.addSource('safe-zone-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('safe-zone-fill')) {
    map.addLayer({
      id: 'safe-zone-fill',
      type: 'fill',
      source: 'safe-zone-source',
      paint: { 'fill-color': '#10B981', 'fill-opacity': 0.2 },
    });
  }
  if (!map.getLayer('safe-zone-outline')) {
    map.addLayer({
      id: 'safe-zone-outline',
      type: 'line',
      source: 'safe-zone-source',
      paint: { 'line-color': '#059669', 'line-width': 2 },
    });
  }

  // 2. Sektor Sebaran Abu Pekat Searah Angin (#7C3AED)
  if (!map.getSource('ash-plume-source')) {
    map.addSource('ash-plume-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('ash-plume-fill')) {
    map.addLayer({
      id: 'ash-plume-fill',
      type: 'fill',
      source: 'ash-plume-source',
      paint: { 'fill-color': '#7C3AED', 'fill-opacity': 0.16 },
    });
  }
  if (!map.getLayer('ash-plume-outline')) {
    map.addLayer({
      id: 'ash-plume-outline',
      type: 'line',
      source: 'ash-plume-source',
      paint: {
        'line-color': '#7C3AED',
        'line-width': 1.8,
        'line-dasharray': [4, 3],
      },
    });
  }

  // 3. Zona Rawan Gerakan Tanah / Longsor (#EAB308)
  if (!map.getSource('landslide-zone-source')) {
    map.addSource('landslide-zone-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('landslide-zone-fill')) {
    map.addLayer({
      id: 'landslide-zone-fill',
      type: 'fill',
      source: 'landslide-zone-source',
      paint: { 'fill-color': '#EAB308', 'fill-opacity': 0.28 },
    });
  }
  if (!map.getLayer('landslide-zone-outline')) {
    map.addLayer({
      id: 'landslide-zone-outline',
      type: 'line',
      source: 'landslide-zone-source',
      paint: { 'line-color': '#CA8A04', 'line-width': 2 },
    });
  }

  // 4. Koridor Alur Banjir Lahar & APG Sungai (#EA580C)
  if (!map.getSource('lahar-corridor-source')) {
    map.addSource('lahar-corridor-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('lahar-corridor-fill')) {
    map.addLayer({
      id: 'lahar-corridor-fill',
      type: 'fill',
      source: 'lahar-corridor-source',
      paint: { 'fill-color': '#EA580C', 'fill-opacity': 0.42 },
    });
  }
  if (!map.getLayer('lahar-corridor-outline')) {
    map.addLayer({
      id: 'lahar-corridor-outline',
      type: 'line',
      source: 'lahar-corridor-source',
      paint: { 'line-color': '#C2410C', 'line-width': 2.2 },
    });
  }

  // 5. Zona Bahaya Vulkanik KRB III + Cincin Radar Konsentris (#EF4444)
  if (!map.getSource('volcanic-krb3-source')) {
    map.addSource('volcanic-krb3-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('volcanic-krb3-fill')) {
    map.addLayer({
      id: 'volcanic-krb3-fill',
      type: 'fill',
      source: 'volcanic-krb3-source',
      paint: { 'fill-color': '#EF4444', 'fill-opacity': 0.28 },
    });
  }
  if (!map.getLayer('volcanic-krb3-outline')) {
    map.addLayer({
      id: 'volcanic-krb3-outline',
      type: 'line',
      source: 'volcanic-krb3-source',
      paint: { 'line-color': '#DC2626', 'line-width': 3 },
    });
  }

  if (!map.getSource('volcanic-radar-rings-source')) {
    map.addSource('volcanic-radar-rings-source', {
      type: 'geojson',
      data: buildVolcanoRadarRingsGeoJson(),
    });
  }
  if (!map.getLayer('volcanic-radar-rings-line')) {
    map.addLayer({
      id: 'volcanic-radar-rings-line',
      type: 'line',
      source: 'volcanic-radar-rings-source',
      paint: {
        'line-color': '#DC2626',
        'line-width': ['case', ['==', ['get', 'isKrb3Boundary'], true], 2.2, 1.2],
        'line-dasharray': [3, 3],
        'line-opacity': 0.65,
      },
    });
  }

  // 6. Buffer 100m-180m penghalang jalan aktif (#EF4444)
  if (!map.getSource('obstacle-buffer-source')) {
    map.addSource('obstacle-buffer-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('obstacle-buffer-fill')) {
    map.addLayer({
      id: 'obstacle-buffer-fill',
      type: 'fill',
      source: 'obstacle-buffer-source',
      paint: { 'fill-color': '#EF4444', 'fill-opacity': 0.38 },
    });
  }
  if (!map.getLayer('obstacle-buffer-outline')) {
    map.addLayer({
      id: 'obstacle-buffer-outline',
      type: 'line',
      source: 'obstacle-buffer-source',
      paint: { 'line-color': '#991B1B', 'line-width': 1.8 },
    });
  }

  // 7. Jalur Evakuasi Utama (Hijau jika AMAN, Amber jika WASPADA)
  if (!map.getSource('evacuation-route-source')) {
    map.addSource('evacuation-route-source', { type: 'geojson', data: EMPTY_FC });
  }
  if (!map.getLayer('evacuation-route-glow')) {
    map.addLayer({
      id: 'evacuation-route-glow',
      type: 'line',
      source: 'evacuation-route-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#10B981',
        'line-width': 14,
        'line-opacity': 0.34,
        'line-blur': 4,
      },
    });
  }
  if (!map.getLayer('evacuation-route-line')) {
    map.addLayer({
      id: 'evacuation-route-line',
      type: 'line',
      source: 'evacuation-route-source',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#059669',
        'line-width': 5,
        'line-opacity': 0.98,
      },
    });
  }
}

export const TacticalMap: React.FC<TacticalMapProps> = ({
  hazardZones,
  roadReports,
  tacticalPoints,
  activeRoute,
  layers,
  flyToTarget,
  selectedReportId,
  onSelectReport,
  onMapCenterChange,
  leftSidebarOpen,
  rightSidebarOpen,
}) => {
  const [basemapMode, setBasemapMode] = useState<OpenFreeMapMode>('ofm-liberty');
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef<boolean>(false);
  const isFirstStyleRef = useRef<boolean>(true);
  const reportMarkersRef = useRef<maplibregl.Marker[]>([]);
  const pointMarkersRef = useRef<maplibregl.Marker[]>([]);
  const zoneLabelMarkersRef = useRef<maplibregl.Marker[]>([]);
  const routeBadgeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const volcanoMarkerRef = useRef<maplibregl.Marker | null>(null);

  const osmRoadGeoJson = useMemo(() => getMerapiOsmRoadGeoJson(), []);
  const radarRingsGeoJson = useMemo(() => buildVolcanoRadarRingsGeoJson(), []);

  // Sinkronisasi data GeoJSON + visibilitas layer ke MapLibre di atas OpenFreeMap
  const syncGeoJsonData = useCallback(
    (map: maplibregl.Map) => {
      ensureTacticalLayers(map);

      const volcanicFeatures = hazardZones
        .filter((z) => z.type === 'volcanic_krb3')
        .map((z) => z.geometry);

      const laharFeatures = hazardZones
        .filter((z) => z.type === 'lahar_corridor')
        .map((z) => z.geometry);

      const ashPlumeFeatures = hazardZones
        .filter((z) => z.type === 'ash_plume_zone')
        .map((z) => z.geometry);

      const landslideFeatures = hazardZones
        .filter((z) => z.type === 'landslide_zone')
        .map((z) => z.geometry);

      const safeZoneFeatures = hazardZones
        .filter((z) => z.type === 'safe_zone')
        .map((z) => z.geometry);

      (map.getSource('osm-road-graph-source') as maplibregl.GeoJSONSource | undefined)?.setData(
        osmRoadGeoJson
      );

      (
        map.getSource('volcanic-radar-rings-source') as maplibregl.GeoJSONSource | undefined
      )?.setData(radarRingsGeoJson);

      (map.getSource('volcanic-krb3-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: volcanicFeatures,
      });

      (map.getSource('lahar-corridor-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: laharFeatures,
      });

      (map.getSource('ash-plume-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: ashPlumeFeatures,
      });

      (map.getSource('landslide-zone-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: landslideFeatures,
      });

      (map.getSource('safe-zone-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: safeZoneFeatures,
      });

      const obstacleBufferFeatures = (activeRoute?.avoidPolygonsGeoJson.features ?? []).filter(
        (f) =>
          f.properties?.reason !== 'volcanic_krb3' &&
          f.properties?.reason !== 'lahar_corridor'
      );
      (map.getSource('obstacle-buffer-source') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: obstacleBufferFeatures,
      });

      (map.getSource('evacuation-route-source') as maplibregl.GeoJSONSource | undefined)?.setData(
        activeRoute
          ? {
              type: 'FeatureCollection',
              features: [activeRoute.routeGeoJson],
            }
          : EMPTY_FC
      );

      if (map.getLayer('evacuation-route-line') && map.getLayer('evacuation-route-glow')) {
        const isSafe = !activeRoute || activeRoute.safetyStatus === 'AMAN';
        map.setPaintProperty(
          'evacuation-route-line',
          'line-color',
          isSafe ? '#059669' : '#D97706'
        );
        map.setPaintProperty(
          'evacuation-route-glow',
          'line-color',
          isSafe ? '#10B981' : '#F59E0B'
        );
      }

      const setVis = (layerId: string, visible: boolean) => {
        if (map.getLayer(layerId)) {
          map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
        }
      };

      setVis('volcanic-krb3-fill', layers.volcanicHazard);
      setVis('volcanic-krb3-outline', layers.volcanicHazard);
      setVis('volcanic-radar-rings-line', layers.volcanicHazard);
      setVis('lahar-corridor-fill', layers.laharAndAsh);
      setVis('lahar-corridor-outline', layers.laharAndAsh);
      setVis('ash-plume-fill', layers.laharAndAsh);
      setVis('ash-plume-outline', layers.laharAndAsh);
      setVis('landslide-zone-fill', layers.landslideZone);
      setVis('landslide-zone-outline', layers.landslideZone);
      setVis('evacuation-route-glow', layers.evacuationRoute);
      setVis('evacuation-route-line', layers.evacuationRoute);
      setVis('obstacle-buffer-fill', layers.fieldReports);
      setVis('obstacle-buffer-outline', layers.fieldReports);
      setVis('osm-road-graph-casing', layers.osmRoadGraph);
      setVis('osm-road-graph-line', layers.osmRoadGraph);
    },
    [hazardZones, activeRoute, layers, osmRoadGeoJson, radarRingsGeoJson]
  );

  // Simpan referensi fungsi sinkronisasi terbaru agar event style.load selalu memanggil data terkini
  const latestSyncRef = useRef(syncGeoJsonData);
  latestSyncRef.current = syncGeoJsonData;

  // Inisialisasi MapLibre GL JS dengan 100% OpenFreeMap Vector Style
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: resolveOpenFreeMapStyle('ofm-liberty'),
      center: [110.448, -7.526],
      zoom: 11.75,
      pitch: 28,
      bearing: 0,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: 'OpenFreeMap • OpenStreetMap • MAGMA ESDM',
      }),
      'top-right'
    );

    map.on('moveend', () => {
      if (onMapCenterChange) {
        const c = map.getCenter();
        onMapCenterChange([Number(c.lng.toFixed(5)), Number(c.lat.toFixed(5))]);
      }
    });

    // PENTING: pada vector tiles OpenFreeMap, `style.load` terpicu segera saat style JSON siap
    // tanpa tertahan antrean streaming tile seperti `map.isStyleLoaded()`
    map.on('style.load', () => {
      styleReadyRef.current = true;
      try {
        latestSyncRef.current(map);
      } catch (err) {
        console.warn('[PANDU Map] Retry sync layer setelah style.load:', err);
      }
    });

    map.on('load', () => {
      styleReadyRef.current = true;
      try {
        latestSyncRef.current(map);
      } catch {
        // Sudah ditangani oleh style.load
      }

      // Marker Puncak Gunung Merapi
      const volcanoEl = document.createElement('div');
      volcanoEl.className = 'relative flex items-center justify-center cursor-pointer';
      volcanoEl.innerHTML = `
        <span class="absolute inline-flex h-11 w-11 rounded-full bg-orange-500/35 animate-ping motion-reduce:animate-none"></span>
        <div class="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#0B0F19]/95 border-2 border-[#F97316] shadow-lg">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#F97316" stroke="#FDE68A" stroke-width="1.6">
            <path d="M12 3L2 21h20L12 3z" />
          </svg>
        </div>
      `;

      const volcanoPopup = new maplibregl.Popup({ offset: 20 }).setHTML(`
        <div class="space-y-1">
          <div class="text-xs font-bold uppercase tracking-wider text-red-400">Puncak Gunung Merapi</div>
          <div class="text-xs text-slate-200">Status: <span class="font-semibold text-orange-400">Level III SIAGA</span></div>
          <div class="text-[11px] font-mono text-slate-300">-7.5407, 110.4461 • KRB III 5 KM</div>
        </div>
      `);

      volcanoMarkerRef.current = new maplibregl.Marker({ element: volcanoEl })
        .setLngLat(MERAPI_PEAK_COORDS)
        .setPopup(volcanoPopup)
        .addTo(map);
    });

    mapRef.current = map;

    return () => {
      volcanoMarkerRef.current?.remove();
      routeBadgeMarkerRef.current?.remove();
      zoneLabelMarkersRef.current.forEach((m) => m.remove());
      reportMarkersRef.current.forEach((m) => m.remove());
      pointMarkersRef.current.forEach((m) => m.remove());
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
      isFirstStyleRef.current = true;
    };
  }, [onMapCenterChange]);

  // Ganti preset OpenFreeMap Vector Style (Liberty / Bright / Positron / OFM Tactical Dark)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isFirstStyleRef.current) {
      isFirstStyleRef.current = false;
      return;
    }

    styleReadyRef.current = false;
    map.setStyle(resolveOpenFreeMapStyle(basemapMode));
  }, [basemapMode]);

  // Sinkronisasi data GeoJSON langsung setiap kali hazardZones / activeRoute / layers berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;

    try {
      syncGeoJsonData(map);
    } catch {
      const retryOnIdle = () => {
        try {
          latestSyncRef.current(map);
        } catch {
          // Abaikan jika map sudah di-unmount
        }
      };
      map.once('idle', retryOnIdle);
      return () => {
        map.off('idle', retryOnIdle);
      };
    }
  }, [syncGeoJsonData]);

  // Label callout Zona Bahaya, Alur Lahar, Sebaran Abu, Zona Rawan, Zona Aman
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    zoneLabelMarkersRef.current.forEach((m) => m.remove());
    zoneLabelMarkersRef.current = [];

    const badges: Array<{
      visible: boolean;
      coords: [number, number];
      title: string;
      subtitle: string;
      styleClass: string;
    }> = [
      {
        visible: layers.volcanicHazard,
        coords: [110.446, -7.556],
        title: 'ZONA BAHAYA KRB III',
        subtitle: '(RADIUS 5 KM • TERLARANG)',
        styleClass: 'bg-red-950/90 border-red-400/75 text-red-100',
      },
      {
        visible: layers.laharAndAsh,
        coords: [110.427, -7.614],
        title: 'ALUR LAHAR & APG',
        subtitle: 'KALI BOYONG – BEBENG',
        styleClass: 'bg-orange-950/90 border-orange-400/80 text-orange-100',
      },
      {
        visible: layers.laharAndAsh,
        coords: [110.382, -7.562],
        title: 'SEBARAN ABU PEKAT',
        subtitle: 'ARAH ANGIN BD – BARAT',
        styleClass: 'bg-purple-950/90 border-purple-400/75 text-purple-100',
      },
      {
        visible: layers.landslideZone,
        coords: [110.488, -7.496],
        title: 'ZONA RAWAN LONGSOR',
        subtitle: 'TEBING SELO – CEPOGO',
        styleClass: 'bg-amber-950/90 border-amber-400/75 text-amber-100',
      },
      {
        visible: true,
        coords: [110.492, -7.486],
        title: 'ZONA AMAN',
        subtitle: 'POSKO UTAMA & TEA',
        styleClass: 'bg-emerald-950/90 border-emerald-400/75 text-emerald-100',
      },
    ];

    for (const badge of badges) {
      if (!badge.visible) continue;
      const el = document.createElement('div');
      el.className = 'pointer-events-none select-none';
      el.innerHTML = `
        <div class="px-2.5 py-1 rounded-md border ${badge.styleClass} backdrop-blur-sm shadow-lg text-center">
          <div class="text-[10px] font-extrabold tracking-wider uppercase leading-tight">${badge.title}</div>
          <div class="text-[9px] font-semibold tracking-wider uppercase opacity-90 leading-tight">${badge.subtitle}</div>
        </div>
      `;
      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(badge.coords)
        .addTo(map);
      zoneLabelMarkersRef.current.push(marker);
    }
  }, [layers.volcanicHazard, layers.laharAndAsh, layers.landslideZone]);

  // Label pill di tengah garis rute evakuasi aktif
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    routeBadgeMarkerRef.current?.remove();
    routeBadgeMarkerRef.current = null;

    if (!activeRoute || !layers.evacuationRoute) return;
    const coords = activeRoute.routeGeoJson.geometry.coordinates;
    if (coords.length < 2) return;

    const mid = coords[Math.floor(coords.length / 2)];
    const isSafe = activeRoute.safetyStatus === 'AMAN';
    const profileLabel = VEHICLE_PROFILE_BADGE[activeRoute.vehicleProfile] ?? 'REGU SAR';

    const el = document.createElement('div');
    el.className = 'pointer-events-none select-none';
    el.innerHTML = `
      <div class="px-3 py-1 rounded-lg ${
        isSafe
          ? 'bg-emerald-950/95 border-emerald-400/80'
          : 'bg-amber-950/95 border-amber-400/80'
      } border backdrop-blur-sm shadow-lg text-center">
        <div class="text-[10px] font-extrabold uppercase tracking-wider ${
          isSafe ? 'text-emerald-100' : 'text-amber-100'
        } leading-tight">
          RUTE SAR (${profileLabel}) • ${activeRoute.safetyStatus}
        </div>
        <div class="text-[10px] font-mono font-bold ${
          isSafe ? 'text-emerald-300' : 'text-amber-300'
        } leading-tight">
          ${activeRoute.distanceKm.toFixed(1)} KM • ${activeRoute.durationMinutes} MNT • OSM A*
        </div>
      </div>
    `;

    routeBadgeMarkerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([mid[0], mid[1]])
      .addTo(map);
  }, [activeRoute, layers.evacuationRoute]);

  // Sinkronisasi marker titik taktis (Posko, Asal, Unit SAR)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    pointMarkersRef.current.forEach((m) => m.remove());
    pointMarkersRef.current = [];

    for (const pt of tacticalPoints) {
      const el = document.createElement('div');
      el.className = 'group cursor-pointer';

      const iconSvg =
        pt.category === 'sar_unit'
          ? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>`
          : `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M3 10l9-7 9 7v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10z"/></svg>`;

      const labelText =
        pt.category === 'command_post'
          ? 'POSKO UTAMA DESA SELO'
          : pt.shortName.toUpperCase();

      el.innerHTML = `
        <div class="flex items-center gap-1.5 transition-transform hover:scale-105">
          <div class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F0EFE0] border-2 border-[#304B8E] text-[#304B8E] shadow-md">
            ${iconSvg}
          </div>
          <div class="px-2 py-0.5 rounded bg-[#F0EFE0]/95 border border-[#4688BD] text-[10px] font-extrabold uppercase tracking-wider text-[#162238] shadow-md whitespace-nowrap">
            ${labelText}
          </div>
        </div>
      `;

      const popup = new maplibregl.Popup({ offset: 16 }).setHTML(`
        <div class="space-y-1 max-w-[230px]">
          <div class="text-xs font-bold text-slate-100">${pt.name}</div>
          <div class="text-[11px] text-slate-200">${pt.description}</div>
          ${
            pt.capacity
              ? `<div class="text-[11px] text-emerald-300 font-semibold">Kapasitas: ${pt.capacity.toLocaleString('id-ID')} jiwa</div>`
              : ''
          }
          <div class="text-[10px] font-mono text-slate-300">${pt.coordinates[1].toFixed(4)}, ${pt.coordinates[0].toFixed(4)}</div>
        </div>
      `);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(pt.coordinates)
        .setPopup(popup)
        .addTo(map);

      pointMarkersRef.current.push(marker);
    }
  }, [tacticalPoints]);

  // Sinkronisasi marker pin laporan lapangan (Tim SAR)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    reportMarkersRef.current.forEach((m) => m.remove());
    reportMarkersRef.current = [];

    if (!layers.fieldReports) return;

    for (const rep of roadReports) {
      const isSelected = rep.id === selectedReportId;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'relative flex items-center gap-1.5 focus:outline-none group cursor-pointer';
      el.title = `${rep.label} - ${rep.unitName}`;

      if (rep.isBlocking) {
        el.innerHTML = `
          <div class="relative flex items-center justify-center transition-transform ${
            isSelected ? 'scale-125' : 'group-hover:scale-110'
          }">
            <svg width="24" height="22" viewBox="0 0 24 22" fill="#F97316" stroke="#FEF08A" stroke-width="1.5">
              <path d="M12 1.5L22.5 20.5H1.5L12 1.5Z" />
              <text x="12" y="17" text-anchor="middle" fill="#0B0F19" font-size="11" font-weight="900" stroke="none">!</text>
            </svg>
          </div>
          <span class="px-1.5 py-0.5 rounded bg-[#0B0F19]/95 border border-[#334155] text-[9px] font-extrabold uppercase tracking-wider text-slate-100 whitespace-nowrap shadow">
            ${rep.sector}
          </span>
        `;
      } else {
        el.innerHTML = `
          <div class="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 border-2 border-emerald-200 text-[#0B0F19] text-[11px] font-black shadow-lg ${
            isSelected ? 'scale-125 ring-2 ring-white' : 'group-hover:scale-110'
          }">✓</div>
        `;
      }

      el.addEventListener('click', () => {
        onSelectReport(rep);
      });

      const popup = new maplibregl.Popup({ offset: 18 }).setHTML(`
        <div class="space-y-1.5 max-w-[240px]">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold ${
              rep.isBlocking ? 'text-orange-300' : 'text-emerald-300'
            }">${rep.label}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded ${
              rep.synced
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'bg-amber-500/20 text-amber-200'
            }">${rep.synced ? 'SYNC' : 'QUEUE'}</span>
          </div>
          <div class="text-[11px] text-slate-100 font-medium">${rep.unitName} • ${rep.sector}</div>
          <div class="text-[11px] text-slate-200">${rep.description}</div>
          <div class="flex items-center justify-between text-[10px] font-mono text-slate-300 pt-1 border-t border-slate-700">
            <span>${rep.coordinates[1].toFixed(4)}, ${rep.coordinates[0].toFixed(4)}</span>
            <span>${formatTimeWib(rep.timestamp)}</span>
          </div>
        </div>
      `);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat(rep.coordinates)
        .setPopup(popup)
        .addTo(map);

      if (isSelected) {
        marker.togglePopup();
      }

      reportMarkersRef.current.push(marker);
    }
  }, [roadReports, layers.fieldReports, selectedReportId, onSelectReport]);

  // Efek flyTo kamera saat item laporan atau pencarian diklik
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;

    map.flyTo({
      center: flyToTarget.coordinates,
      zoom: flyToTarget.zoom ?? 14.2,
      speed: 1.35,
      curve: 1.2,
      essential: true,
    });
  }, [flyToTarget]);

  const handleZoomIn = () => mapRef.current?.zoomIn({ duration: 250 });
  const handleZoomOut = () => mapRef.current?.zoomOut({ duration: 250 });

  return (
    <div className="relative h-full w-full bg-[#F0EFE0]">
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Top-Left Sector Pill + 100% OpenFreeMap Vector Style Switcher */}
      <div
        className={`pointer-events-auto hidden md:flex items-center gap-2 absolute top-3 z-10 transition-all ${
          leftSidebarOpen ? 'lg:left-[318px] left-4' : 'left-4'
        }`}
      >
        <div className="px-3 py-1.5 rounded-lg bg-[#F0EFE0]/95 border border-[#4688BD] backdrop-blur-md shadow-tactical text-[10px] font-extrabold uppercase tracking-wider text-[#162238]">
          OPENFREEMAP VECTOR • SEKTOR MERAPI
        </div>

        {/* 100% OpenFreeMap Preset Switcher */}
        <div
          role="group"
          aria-label="Pilih tema vector tile OpenFreeMap"
          className="flex items-center rounded-lg bg-[#F0EFE0]/95 border border-[#4688BD] backdrop-blur-md shadow-tactical p-0.5 text-[10px] font-bold"
        >
          {(
            [
              { id: 'ofm-liberty', label: 'OFM Liberty' },
              { id: 'ofm-bright', label: 'OFM Bright' },
              { id: 'ofm-positron', label: 'OFM Positron' },
              { id: 'ofm-tactical-dark', label: 'OFM Dark' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setBasemapMode(item.id)}
              aria-pressed={basemapMode === item.id}
              className={`tactical-focus cursor-pointer px-2.5 py-1 rounded-md transition-colors duration-150 ${
                basemapMode === item.id
                  ? 'bg-[#304B8E] text-white font-extrabold'
                  : 'text-[#334A6E] hover:text-[#162238]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-Left Zoom Controls & Scale Bar */}
      <div
        className={`pointer-events-auto hidden md:flex flex-col gap-2 absolute bottom-4 z-10 transition-all ${
          leftSidebarOpen ? 'lg:left-[318px] left-4' : 'left-4'
        }`}
      >
        <div className="flex flex-col rounded-lg bg-[#F0EFE0]/95 border border-[#4688BD] backdrop-blur-md shadow-tactical overflow-hidden w-9">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Perbesar peta"
            title="Perbesar Peta"
            className="tactical-focus cursor-pointer h-9 w-9 flex items-center justify-center text-[#162238] hover:bg-[#83D7EA]/40 hover:text-[#304B8E] text-base font-bold border-b border-[#4688BD]/50 transition-colors"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Perkecil peta"
            title="Perkecil Peta"
            className="tactical-focus cursor-pointer h-9 w-9 flex items-center justify-center text-[#162238] hover:bg-[#83D7EA]/40 hover:text-[#304B8E] text-base font-bold transition-colors"
          >
            −
          </button>
        </div>

        <div className="px-2 py-1 rounded bg-[#F0EFE0]/95 border border-[#4688BD] text-[10px] font-mono font-bold text-[#162238] w-24 shadow-sm">
          <div className="border-b-2 border-l-2 border-r-2 border-[#162238]/80 h-1.5 mb-0.5" />
          <div className="flex justify-between text-[9px] text-[#334A6E]">
            <span>0</span>
            <span>5 km</span>
          </div>
        </div>
      </div>

      {/* Bottom-Right Vertical Map Legend Box */}
      <div
        className={`pointer-events-auto hidden md:block absolute bottom-4 z-10 transition-all ${
          rightSidebarOpen ? 'lg:right-[336px] right-4' : 'right-4'
        }`}
      >
        <div className="rounded-xl bg-[#F0EFE0]/95 border border-[#4688BD] backdrop-blur-md shadow-tactical px-3.5 py-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#EF4444]/65 border border-[#DC2626] shrink-0" />
            <span className="text-[#162238] font-semibold">KRB III (Radius 5 KM)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#EA580C]/70 border border-[#C2410C] shrink-0" />
            <span className="text-[#162238] font-semibold">Alur Banjir Lahar / APG</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#7C3AED]/35 border border-dashed border-[#7C3AED] shrink-0" />
            <span className="text-[#162238] font-semibold">Sebaran Abu (Arah Angin)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#EAB308]/65 border border-[#B45309] shrink-0" />
            <span className="text-[#162238] font-semibold">Rawan Gerakan Tanah</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-[3px] bg-[#10B981]/50 border border-[#059669] shrink-0" />
            <span className="text-[#162238] font-semibold">Zona Aman (Posko/TEA)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-3.5 rounded-full bg-[#059669] shrink-0" />
            <span className="text-[#162238] font-semibold">Rute Aman SAR (OSM A*)</span>
          </div>
          <div className="flex items-center gap-2">
            <svg
              width="12"
              height="11"
              viewBox="0 0 24 22"
              fill="#F97316"
              stroke="#162238"
              strokeWidth="1.5"
              className="shrink-0"
              aria-hidden="true"
            >
              <path d="M12 1.5L22.5 20.5H1.5L12 1.5Z" />
            </svg>
            <span className="text-[#162238] font-semibold">Hambatan Lapangan</span>
          </div>
        </div>
      </div>
    </div>
  );
};
