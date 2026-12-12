import * as turf from '@turf/turf';
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiPolygon,
  Polygon,
  Position,
} from 'geojson';
import {
  getEffectiveSpeedKmh,
  isHighwayAllowedForProfile,
  MERAPI_OSM_NODES,
  MERAPI_OSM_SEGMENTS,
  type OsmRoadNode,
  type OsmRoadSegment,
} from '../data/merapiOsmRoadGraph';
import { getCachedRoute, saveCachedRoute } from '../db/offlineDb';
import type {
  EvacuationRouteResult,
  HazardZoneRecord,
  RoadReport,
  SarVehicleProfile,
  TacticalPoint,
} from '../types/tactical';

const ORS_API_KEY = (import.meta.env.VITE_ORS_API_KEY as string | undefined) ?? '';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export interface CategorizedHazardPolygons {
  /** Gabungan poligon hard-block untuk visualisasi buffer & eksternal avoid_polygons */
  featureCollection: FeatureCollection<Polygon | MultiPolygon>;
  hardBlockPolygons: Feature<Polygon | MultiPolygon>[];
  landslidePolygons: Feature<Polygon | MultiPolygon>[];
  ashPlumePolygons: Feature<Polygon | MultiPolygon>[];
  avoidMultiPolygon: MultiPolygon | null;
  blockingReportsCount: number;
  laharZonesCount: number;
}

/**
 * Mengelompokkan seluruh bahaya geologi & vulkanik untuk Tim SAR:
 * - Hard Block (Dilarang keras dilewati): Zona Merah KRB III, Koridor Banjir Lahar/APG Sungai,
 *   dan Buffer 100m–180m titik laporan hambatan jalan (longsor, jembatan putus, luapan lahar, pohon tumbang).
 * - Soft Penalty (Dihindari dengan penalti bobot tinggi, hanya dipakai darurat dengan status WASPADA):
 *   Zona Rawan Gerakan Tanah (PVMBG) dan Sektor Sebaran Abu Pekat Searah Angin.
 */
export function buildAvoidPolygons(
  hazardZones: HazardZoneRecord[],
  roadReports: RoadReport[]
): CategorizedHazardPolygons {
  const hardBlockPolygons: Feature<Polygon | MultiPolygon>[] = [];
  const landslidePolygons: Feature<Polygon | MultiPolygon>[] = [];
  const ashPlumePolygons: Feature<Polygon | MultiPolygon>[] = [];

  let laharZonesCount = 0;

  for (const zone of hazardZones) {
    if (zone.type === 'volcanic_krb3') {
      hardBlockPolygons.push({
        ...zone.geometry,
        properties: {
          ...(zone.geometry.properties ?? {}),
          id: zone.id,
          reason: 'volcanic_krb3',
          label: zone.name,
        },
      });
    } else if (zone.type === 'lahar_corridor') {
      laharZonesCount += 1;
      hardBlockPolygons.push({
        ...zone.geometry,
        properties: {
          ...(zone.geometry.properties ?? {}),
          id: zone.id,
          reason: 'lahar_corridor',
          label: zone.name,
        },
      });
    } else if (zone.type === 'landslide_zone') {
      landslidePolygons.push({
        ...zone.geometry,
        properties: {
          ...(zone.geometry.properties ?? {}),
          id: zone.id,
          reason: 'landslide_zone',
          label: zone.name,
        },
      });
    } else if (zone.type === 'ash_plume_zone') {
      ashPlumePolygons.push({
        ...zone.geometry,
        properties: {
          ...(zone.geometry.properties ?? {}),
          id: zone.id,
          reason: 'ash_plume_zone',
          label: zone.name,
        },
      });
    }
  }

  let blockingReportsCount = 0;
  for (const report of roadReports) {
    if (!report.isBlocking) continue;
    blockingReportsCount += 1;

    const radiusKm = Math.max(report.bufferMeters || 100, 100) / 1000;
    const obstaclePoint = turf.point(report.coordinates);
    const buffered = turf.buffer(obstaclePoint, radiusKm, {
      units: 'kilometers',
      steps: 24,
    });

    if (
      buffered &&
      (buffered.geometry.type === 'Polygon' || buffered.geometry.type === 'MultiPolygon')
    ) {
      hardBlockPolygons.push({
        type: 'Feature',
        properties: {
          id: `obstacle-buf-${report.id}`,
          reason: report.type,
          label: `${report.label} (Buffer ${report.bufferMeters || 100}m)`,
        },
        geometry: buffered.geometry,
      });
    }
  }

  const polygonCoordinates: Position[][][] = [];
  for (const feat of hardBlockPolygons) {
    if (feat.geometry.type === 'Polygon') {
      polygonCoordinates.push(feat.geometry.coordinates);
    } else if (feat.geometry.type === 'MultiPolygon') {
      for (const poly of feat.geometry.coordinates) {
        polygonCoordinates.push(poly);
      }
    }
  }

  const avoidMultiPolygon: MultiPolygon | null =
    polygonCoordinates.length > 0
      ? {
          type: 'MultiPolygon',
          coordinates: polygonCoordinates,
        }
      : null;

  return {
    featureCollection: {
      type: 'FeatureCollection',
      features: hardBlockPolygons,
    },
    hardBlockPolygons,
    landslidePolygons,
    ashPlumePolygons,
    avoidMultiPolygon,
    blockingReportsCount,
    laharZonesCount,
  };
}

function intersectsAny(
  line: Feature<LineString>,
  polygons: Feature<Polygon | MultiPolygon>[]
): boolean {
  for (const poly of polygons) {
    try {
      if (turf.booleanIntersects(line, poly)) {
        return true;
      }
    } catch {
      // Abaikan geometri tidak valid
    }
  }
  return false;
}

interface GraphEdge {
  segment: OsmRoadSegment;
  toNodeId: string;
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  weightedCost: number;
  crossesLandslide: boolean;
  crossesAshPlume: boolean;
  crossesHardBlock: boolean;
}

interface AStarGraphResult {
  routeGeoJson: Feature<LineString>;
  waypointNodes: OsmRoadNode[];
  usedTrackHighway: boolean;
  distanceKm: number;
  durationMinutes: number;
  isCompletelySafe: boolean;
  crossedLandslide: boolean;
  crossedAshPlume: boolean;
  crossedEmergencyHardZone: boolean;
}

/**
 * Mencari simpul jaringan jalan OSM terdekat yang konektornya tidak memotong poligon hard-block.
 */
function findNearestSafeNode(
  coords: [number, number],
  nodes: OsmRoadNode[],
  hardBlocks: Feature<Polygon | MultiPolygon>[]
): { node: OsmRoadNode; distKm: number } {
  const pt = turf.point(coords);
  const scored = nodes.map((node) => {
    const distKm = turf.distance(pt, turf.point(node.coordinates), { units: 'kilometers' });
    let connectorBlocked = false;
    if (distKm > 0.03) {
      const conn = turf.lineString([coords, node.coordinates]);
      connectorBlocked = intersectsAny(conn, hardBlocks);
    }
    return {
      node,
      distKm,
      score: distKm + (connectorBlocked ? 25 : 0),
    };
  });

  scored.sort((a, b) => a.score - b.score);
  return { node: scored[0].node, distKm: scored[0].distKm };
}

/**
 * Mesin Pencari Rute Aman A* (A-Star) Berbasis Graf Jalan OpenStreetMap Multi-Bahaya.
 * Berjalan 100% open-source di sisi klien (< 3ms), mendukung Offline Mode total tanpa API key.
 */
function computeOsmGraphAStarRoute(params: {
  origin: TacticalPoint;
  destination: TacticalPoint;
  vehicleProfile: SarVehicleProfile;
  categorized: CategorizedHazardPolygons;
  allowEmergencyHardCross?: boolean;
}): AStarGraphResult | null {
  const {
    origin,
    destination,
    vehicleProfile,
    categorized,
    allowEmergencyHardCross = false,
  } = params;

  const nodeMap = new Map<string, OsmRoadNode>();
  for (const n of MERAPI_OSM_NODES) {
    nodeMap.set(n.id, n);
  }

  const startSnap = findNearestSafeNode(
    origin.coordinates,
    MERAPI_OSM_NODES,
    categorized.hardBlockPolygons
  );
  const goalSnap = findNearestSafeNode(
    destination.coordinates,
    MERAPI_OSM_NODES,
    categorized.hardBlockPolygons
  );

  // Jika titik GPS terlalu jauh (> 18 km) dari jaringan jalan lingkar Merapi, kembalikan null agar memakai fallback
  if (startSnap.distKm > 18 || goalSnap.distKm > 18) {
    return null;
  }

  const adjacency = new Map<string, GraphEdge[]>();
  for (const seg of MERAPI_OSM_SEGMENTS) {
    if (!isHighwayAllowedForProfile(seg.highway, vehicleProfile)) {
      continue;
    }

    const segLine = turf.lineString(seg.coordinates);
    const crossesHardBlock = intersectsAny(segLine, categorized.hardBlockPolygons);
    if (crossesHardBlock && !allowEmergencyHardCross) {
      continue;
    }

    const crossesLandslide = intersectsAny(segLine, categorized.landslidePolygons);
    const crossesAshPlume = intersectsAny(segLine, categorized.ashPlumePolygons);

    const distanceKm = turf.length(segLine, { units: 'kilometers' });
    const speedKmh = getEffectiveSpeedKmh(seg, vehicleProfile);
    // Kurangi kecepatan jika melintasi hujan abu pekat (visibilitas rendah) atau zona gerakan tanah
    const adjustedSpeed = speedKmh * (crossesAshPlume ? 0.72 : 1) * (crossesLandslide ? 0.8 : 1);
    const durationMinutes = (distanceKm / Math.max(adjustedSpeed, 12)) * 60;

    // Faktor bobot risiko taktis SAR
    let riskMultiplier = 1.0;
    if (crossesLandslide) riskMultiplier *= 3.8;
    if (crossesAshPlume) riskMultiplier *= 2.4;
    if (seg.highway === 'track' && vehicleProfile === 'tactical_4x4') riskMultiplier *= 1.18;
    if (crossesHardBlock && allowEmergencyHardCross) riskMultiplier *= 45.0;

    const weightedCost = durationMinutes * riskMultiplier;

    const forwardEdge: GraphEdge = {
      segment: seg,
      toNodeId: seg.to,
      coordinates: seg.coordinates,
      distanceKm,
      durationMinutes,
      weightedCost,
      crossesLandslide,
      crossesAshPlume,
      crossesHardBlock,
    };

    const reverseEdge: GraphEdge = {
      ...forwardEdge,
      toNodeId: seg.from,
      coordinates: [...seg.coordinates].reverse(),
    };

    const fromList = adjacency.get(seg.from) ?? [];
    fromList.push(forwardEdge);
    adjacency.set(seg.from, fromList);

    const toList = adjacency.get(seg.to) ?? [];
    toList.push(reverseEdge);
    adjacency.set(seg.to, toList);
  }

  const startId = startSnap.node.id;
  const goalId = goalSnap.node.id;
  const goalCoords = goalSnap.node.coordinates;

  const gScore = new Map<string, number>([[startId, 0]]);
  const fScore = new Map<string, number>();
  const cameFrom = new Map<string, { prevNodeId: string; edge: GraphEdge }>();

  const heuristicMinutes = (nodeId: string): number => {
    const n = nodeMap.get(nodeId);
    if (!n) return 0;
    const dKm = turf.distance(turf.point(n.coordinates), turf.point(goalCoords), {
      units: 'kilometers',
    });
    return (dKm / 48) * 60;
  };

  fScore.set(startId, heuristicMinutes(startId));
  const openSet = new Set<string>([startId]);

  while (openSet.size > 0) {
    let currentId: string | null = null;
    let bestF = Infinity;
    for (const candidateId of openSet) {
      const f = fScore.get(candidateId) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = candidateId;
      }
    }

    if (!currentId) break;
    if (currentId === goalId) {
      // Rekonstruksi jalur jalan OSM
      const edgesPath: GraphEdge[] = [];
      const waypointNodes: OsmRoadNode[] = [];
      let cursor = goalId;
      while (cameFrom.has(cursor)) {
        const step = cameFrom.get(cursor)!;
        const targetNode = nodeMap.get(cursor);
        if (targetNode) waypointNodes.unshift(targetNode);
        edgesPath.unshift(step.edge);
        cursor = step.prevNodeId;
      }
      const firstNode = nodeMap.get(startId);
      if (firstNode) waypointNodes.unshift(firstNode);

      const mergedCoords: [number, number][] = [];
      const pushCoord = (c: [number, number]) => {
        const last = mergedCoords[mergedCoords.length - 1];
        if (!last || Math.abs(last[0] - c[0]) > 1e-6 || Math.abs(last[1] - c[1]) > 1e-6) {
          mergedCoords.push(c);
        }
      };

      if (startSnap.distKm > 0.03) {
        pushCoord(origin.coordinates);
      }
      for (const edge of edgesPath) {
        for (const c of edge.coordinates) {
          pushCoord(c);
        }
      }
      if (goalSnap.distKm > 0.03) {
        pushCoord(destination.coordinates);
      }

      if (mergedCoords.length < 2) {
        mergedCoords.push(origin.coordinates, destination.coordinates);
      }

      const routeLine = turf.lineString(mergedCoords);
      const totalDistanceKm = Number(
        turf.length(routeLine, { units: 'kilometers' }).toFixed(2)
      );
      const connectorMinutes = ((startSnap.distKm + goalSnap.distKm) / 30) * 60;
      const totalDurationMinutes = Math.max(
        2,
        Math.round(
          edgesPath.reduce((acc, e) => acc + e.durationMinutes, 0) + connectorMinutes
        )
      );

      const crossedLandslide = edgesPath.some((e) => e.crossesLandslide);
      const crossedAshPlume = edgesPath.some((e) => e.crossesAshPlume);
      const crossedEmergencyHardZone =
        edgesPath.some((e) => e.crossesHardBlock) ||
        intersectsAny(routeLine, categorized.hardBlockPolygons);
      const usedTrackHighway = edgesPath.some((e) => e.segment.highway === 'track');

      return {
        routeGeoJson: routeLine,
        waypointNodes,
        usedTrackHighway,
        distanceKm: totalDistanceKm,
        durationMinutes: totalDurationMinutes,
        isCompletelySafe: !crossedEmergencyHardZone && !crossedLandslide && !crossedAshPlume,
        crossedLandslide,
        crossedAshPlume,
        crossedEmergencyHardZone,
      };
    }

    openSet.delete(currentId);
    const neighbors = adjacency.get(currentId) ?? [];
    const currentG = gScore.get(currentId) ?? Infinity;

    for (const edge of neighbors) {
      const tentativeG = currentG + edge.weightedCost;
      const prevBestG = gScore.get(edge.toNodeId) ?? Infinity;
      if (tentativeG < prevBestG) {
        cameFrom.set(edge.toNodeId, { prevNodeId: currentId, edge });
        gScore.set(edge.toNodeId, tentativeG);
        fScore.set(edge.toNodeId, tentativeG + heuristicMinutes(edge.toNodeId));
        openSet.add(edge.toNodeId);
      }
    }
  }

  return null;
}

/**
 * Opsi Open-Source Online Street Refinement:
 * Memperhalus geometri belokan jalan raya mengikuti koridor aman hasil A* menggunakan
 * FOSSGIS OpenStreetMap Routing Server (`routing.openstreetmap.de`, gratis & tanpa API key),
 * lalu memvalidasi ulang 100% bebas zona merah/lahar/hambatan dengan Turf.js.
 */
async function tryFossgisOsmStreetRefinement(params: {
  origin: TacticalPoint;
  destination: TacticalPoint;
  astarResult: AStarGraphResult;
  vehicleProfile: SarVehicleProfile;
  categorized: CategorizedHazardPolygons;
}): Promise<{
  routeGeoJson: Feature<LineString>;
  distanceKm: number;
  durationMinutes: number;
} | null> {
  const { origin, destination, astarResult, vehicleProfile, categorized } = params;

  // Jika rute menggunakan jalur off-road track khusus 4x4/trail, pertahankan geometri graf taktis
  if (astarResult.usedTrackHighway) {
    return null;
  }

  // Susun titik via dari simpul koridor aman A* (maksimal 8 titik agar URL ringkas)
  const rawPoints: [number, number][] = [
    origin.coordinates,
    ...astarResult.waypointNodes.map((n) => n.coordinates),
    destination.coordinates,
  ];
  const deduped: [number, number][] = [];
  for (const pt of rawPoints) {
    const prev = deduped[deduped.length - 1];
    if (!prev || Math.hypot(prev[0] - pt[0], prev[1] - pt[1]) > 0.0004) {
      deduped.push(pt);
    }
  }

  if (deduped.length < 2) return null;

  const sampled: [number, number][] = [deduped[0]];
  const step = Math.max(1, Math.ceil((deduped.length - 2) / 6));
  for (let i = 1; i < deduped.length - 1; i += step) {
    sampled.push(deduped[i]);
  }
  sampled.push(deduped[deduped.length - 1]);

  const coordQuery = sampled.map((c) => `${c[0].toFixed(5)},${c[1].toFixed(5)}`).join(';');
  const profilePath =
    vehicleProfile === 'recon_trail' ? 'routed-bike/route/v1/driving' : 'routed-car/route/v1/driving';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3200);
    const response = await fetch(
      `https://routing.openstreetmap.de/${profilePath}/${coordQuery}?overview=full&geometries=geojson`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }
    );
    window.clearTimeout(timer);

    if (!response.ok) return null;
    const data = (await response.json()) as {
      code?: string;
      routes?: Array<{
        geometry?: LineString;
        distance?: number;
        duration?: number;
      }>;
    };

    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route?.geometry || route.geometry.type !== 'LineString') {
      return null;
    }

    const line = turf.lineString(route.geometry.coordinates);

    // Validasi ketat dengan Turf.js: tolak jika jalan raya detail ternyata menyentuh KRB III / lahar / blokir SAR
    if (intersectsAny(line, categorized.hardBlockPolygons)) {
      return null;
    }

    // Jika rute A* bebas longsor, pastikan hasil refinement juga tidak memotong zona longsor
    if (!astarResult.crossedLandslide && intersectsAny(line, categorized.landslidePolygons)) {
      return null;
    }

    const distanceKm =
      typeof route.distance === 'number'
        ? Number((route.distance / 1000).toFixed(2))
        : Number(turf.length(line, { units: 'kilometers' }).toFixed(2));
    const speedFactor = vehicleProfile === 'evac_truck' ? 1.22 : 1.05;
    const durationMinutes =
      typeof route.duration === 'number'
        ? Math.max(2, Math.round((route.duration / 60) * speedFactor))
        : astarResult.durationMinutes;

    return {
      routeGeoJson: line,
      distanceKm,
      durationMinutes,
    };
  } catch {
    return null;
  }
}

/**
 * Dukungan opsional untuk backend Laravel atau OpenRouteService jika env dikonfigurasi.
 */
async function tryConfiguredExternalRouting(
  origin: TacticalPoint,
  destination: TacticalPoint,
  categorized: CategorizedHazardPolygons
): Promise<{
  routeGeoJson: Feature<LineString>;
  distanceKm: number;
  durationMinutes: number;
  source: 'openrouteservice' | 'laravel-api';
} | null> {
  if (API_BASE_URL) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const response = await fetch(`${API_BASE_URL}/api/routing/safe-route`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          origin: origin.coordinates,
          destination: destination.coordinates,
          avoid_polygons: categorized.avoidMultiPolygon,
        }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (response.ok) {
        const data = (await response.json()) as {
          geometry?: LineString;
          distance_km?: number;
          duration_minutes?: number;
        };
        if (data.geometry && data.geometry.type === 'LineString') {
          const line = turf.lineString(data.geometry.coordinates);
          if (!intersectsAny(line, categorized.hardBlockPolygons)) {
            return {
              routeGeoJson: line,
              distanceKm:
                data.distance_km ??
                Number(turf.length(line, { units: 'kilometers' }).toFixed(2)),
              durationMinutes: data.duration_minutes ?? 18,
              source: 'laravel-api',
            };
          }
        }
      }
    } catch {
      // Lanjut ke engine open-source lokal
    }
  }

  if (ORS_API_KEY) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4500);
      const response = await fetch(
        'https://api.openrouteservice.org/v2/directions/driving-car/geojson',
        {
          method: 'POST',
          headers: {
            Authorization: ORS_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            coordinates: [origin.coordinates, destination.coordinates],
            options: categorized.avoidMultiPolygon
              ? { avoid_polygons: categorized.avoidMultiPolygon }
              : undefined,
          }),
          signal: controller.signal,
        }
      );
      window.clearTimeout(timer);

      if (response.ok) {
        const data = (await response.json()) as {
          features?: Array<{
            geometry: LineString;
            properties?: { summary?: { distance?: number; duration?: number } };
          }>;
        };
        const firstFeature = data.features?.[0];
        if (firstFeature?.geometry?.type === 'LineString') {
          const line = turf.lineString(firstFeature.geometry.coordinates);
          if (!intersectsAny(line, categorized.hardBlockPolygons)) {
            const distMeters = firstFeature.properties?.summary?.distance;
            const durSeconds = firstFeature.properties?.summary?.duration;
            const distanceKm =
              typeof distMeters === 'number'
                ? Number((distMeters / 1000).toFixed(2))
                : Number(turf.length(line, { units: 'kilometers' }).toFixed(2));
            const durationMinutes =
              typeof durSeconds === 'number'
                ? Math.max(1, Math.round(durSeconds / 60))
                : Math.max(2, Math.round((distanceKm / 34) * 60));

            return {
              routeGeoJson: line,
              distanceKm,
              durationMinutes,
              source: 'openrouteservice',
            };
          }
        }
      }
    } catch {
      // Lanjut ke engine open-source lokal
    }
  }

  return null;
}

/**
 * Fallback Geometris Turf.js untuk titik GPS yang berada jauh di luar graf jaringan jalan lokal.
 */
function computeTurfDetourFallback(
  origin: TacticalPoint,
  destination: TacticalPoint,
  avoidPolygons: Feature<Polygon | MultiPolygon>[]
): {
  routeGeoJson: Feature<LineString>;
  distanceKm: number;
  durationMinutes: number;
  isCompletelySafe: boolean;
} {
  let waypoints: Position[] = [origin.coordinates, destination.coordinates];
  const maxPasses = 10;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    let modified = false;
    const nextWaypoints: Position[] = [waypoints[0]];

    for (let i = 0; i < waypoints.length - 1; i += 1) {
      const start = waypoints[i];
      const end = waypoints[i + 1];
      const seg = turf.lineString([start, end]);
      const hitPoly = avoidPolygons.find((p) => {
        try {
          return turf.booleanIntersects(seg, p);
        } catch {
          return false;
        }
      });

      if (!hitPoly) {
        nextWaypoints.push(end);
        continue;
      }

      const centroid = turf.centroid(hitPoly);
      const bbox = turf.bbox(hitPoly);
      const cornerDistKm = turf.distance(centroid, turf.point([bbox[2], bbox[3]]), {
        units: 'kilometers',
      });
      const clearanceKm = Math.max(cornerDistKm + 0.45, 0.35);
      const segBearing = turf.bearing(turf.point(start), turf.point(end));

      const candidates: Array<{ pt: Position; score: number }> = [];
      for (const bearing of [segBearing - 90, segBearing + 90]) {
        for (const mult of [1.05, 1.4, 1.8]) {
          const candidatePt = turf.destination(centroid, clearanceKm * mult, bearing, {
            units: 'kilometers',
          });
          const candPos = candidatePt.geometry.coordinates;
          const insideAny = avoidPolygons.some((p) => {
            try {
              return turf.booleanPointInPolygon(candidatePt, p);
            } catch {
              return false;
            }
          });
          if (insideAny) continue;

          const leg1 = turf.lineString([start, candPos]);
          const leg2 = turf.lineString([candPos, end]);
          const hits =
            avoidPolygons.filter((p) => turf.booleanIntersects(leg1, p)).length +
            avoidPolygons.filter((p) => turf.booleanIntersects(leg2, p)).length;
          const len =
            turf.length(leg1, { units: 'kilometers' }) +
            turf.length(leg2, { units: 'kilometers' });
          candidates.push({ pt: candPos, score: hits * 50 + len });
        }
      }

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.score - b.score);
        nextWaypoints.push(candidates[0].pt);
        modified = true;
      }
      nextWaypoints.push(end);
    }

    waypoints = nextWaypoints;
    if (!modified) break;
  }

  const finalLine = turf.lineString(waypoints);
  const isCompletelySafe = !intersectsAny(finalLine, avoidPolygons);
  const distanceKm = Number(turf.length(finalLine, { units: 'kilometers' }).toFixed(2));
  const durationMinutes = Math.max(3, Math.round((distanceKm / 32) * 60));

  return {
    routeGeoJson: finalLine,
    distanceKm,
    durationMinutes,
    isCompletelySafe,
  };
}

/**
 * Orkestrasi Utama Open-Source Multi-Hazard Safe-Routing Tim SAR:
 * 1. Evaluasi seluruh layer bahaya gunung api (KRB III, Alur Lahar Sungai, Sebaran Abu Angin, Longsor, & Blokir SAR).
 * 2. Hitung koridor jalan teraman menggunakan Graf Jaringan Jalan OpenStreetMap + Algoritma A* sesuai profil unit SAR.
 * 3. Saat online, perhalus kurva jalan via FOSSGIS OpenStreetMap Routing (dengan verifikasi ulang Turf.js).
 * 4. Simpan ke IndexedDB untuk ketahanan operasi di area blank spot sinyal.
 */
export async function calculateDynamicSafeRoute(params: {
  origin: TacticalPoint;
  destination: TacticalPoint;
  hazardZones: HazardZoneRecord[];
  roadReports: RoadReport[];
  isOffline: boolean;
  vehicleProfile?: SarVehicleProfile;
}): Promise<EvacuationRouteResult> {
  const {
    origin,
    destination,
    hazardZones,
    roadReports,
    isOffline,
    vehicleProfile = 'tactical_4x4',
  } = params;

  const categorized = buildAvoidPolygons(hazardZones, roadReports);
  const routeCacheId = `${origin.id}__${destination.id}__${vehicleProfile}`;

  const avoidedHazardsSummary: string[] = [
    'KRB III Merapi (5 KM)',
    `${categorized.laharZonesCount} Alur Lahar Sungai`,
  ];
  if (categorized.blockingReportsCount > 0) {
    avoidedHazardsSummary.push(`${categorized.blockingReportsCount} Titik Hambatan SAR`);
  }

  // 1. Jika user mengonfigurasi backend custom / ORS API key secara eksplisit
  if (!isOffline && (API_BASE_URL || ORS_API_KEY)) {
    const configuredExt = await tryConfiguredExternalRouting(origin, destination, categorized);
    if (configuredExt) {
      const crossedLandslide = intersectsAny(
        configuredExt.routeGeoJson,
        categorized.landslidePolygons
      );
      const crossedAsh = intersectsAny(configuredExt.routeGeoJson, categorized.ashPlumePolygons);
      const warnings: string[] = [];
      if (crossedLandslide) {
        warnings.push('Melintasi tepi Zona Rawan Gerakan Tanah — pantau tebing atas.');
      }
      if (crossedAsh) {
        warnings.push('Melintasi Sektor Sebaran Abu — nyalakan lampu kabut & masker respirator.');
      }

      const result: EvacuationRouteResult = {
        id: routeCacheId,
        originId: origin.id,
        destinationId: destination.id,
        originName: origin.shortName,
        destinationName: destination.shortName,
        vehicleProfile,
        distanceKm: configuredExt.distanceKm,
        durationMinutes: configuredExt.durationMinutes,
        safetyStatus: warnings.length === 0 ? 'AMAN' : 'WASPADA',
        safetyMessage:
          warnings.length === 0
            ? `AMAN • Bebas KRB III, Alur Lahar & ${categorized.blockingReportsCount} Hambatan`
            : `WASPADA • Bebas KRB III & Lahar, namun melintasi zona risiko menengah`,
        avoidedObstaclesCount: categorized.blockingReportsCount,
        avoidedHazardsSummary,
        warnings,
        source: configuredExt.source,
        routeGeoJson: configuredExt.routeGeoJson,
        avoidPolygonsGeoJson: categorized.featureCollection,
        calculatedAt: new Date().toISOString(),
      };
      await saveCachedRoute(result);
      return result;
    }
  }

  // 2. Mesin Utama Open-Source: Graf Jaringan Jalan OpenStreetMap + Multi-Hazard A*
  let astar = computeOsmGraphAStarRoute({
    origin,
    destination,
    vehicleProfile,
    categorized,
    allowEmergencyHardCross: false,
  });

  // Jika seluruh akses terputus total (skenario ekstrem), cari jalur ekstraksi darurat
  if (!astar) {
    astar = computeOsmGraphAStarRoute({
      origin,
      destination,
      vehicleProfile,
      categorized,
      allowEmergencyHardCross: true,
    });
  }

  if (astar) {
    let finalGeoJson = astar.routeGeoJson;
    let finalDistanceKm = astar.distanceKm;
    let finalDurationMinutes = astar.durationMinutes;
    let routeSource: EvacuationRouteResult['source'] = 'osm-graph-astar';

    if (!astar.crossedLandslide) {
      avoidedHazardsSummary.push('Zona Gerakan Tanah');
    }
    if (!astar.crossedAshPlume) {
      avoidedHazardsSummary.push('Sektor Hujan Abu');
    }

    // Saat online, perhalus kurva jalan mengikuti geometri OSM jalan raya via FOSSGIS OSRM
    if (!isOffline && !astar.crossedEmergencyHardZone) {
      const refined = await tryFossgisOsmStreetRefinement({
        origin,
        destination,
        astarResult: astar,
        vehicleProfile,
        categorized,
      });
      if (refined) {
        finalGeoJson = refined.routeGeoJson;
        finalDistanceKm = refined.distanceKm;
        finalDurationMinutes = refined.durationMinutes;
        routeSource = 'valhalla-osm';
      }
    }

    const warnings: string[] = [];
    if (astar.crossedEmergencyHardZone) {
      warnings.push(
        'DARURAT: Seluruh koridor aman terblokir — rute ekstraksi mendekati batas zona bahaya!'
      );
    }
    if (astar.crossedLandslide) {
      warnings.push(
        'Melintasi Zona Rawan Gerakan Tanah — waspada guguran tebing & batasi konvoi berat.'
      );
    }
    if (astar.crossedAshPlume) {
      warnings.push(
        'Melintasi Sektor Sebaran Abu Angin BD–Barat — wajib respirator & jaga jarak iring.'
      );
    }
    if (astar.usedTrackHighway) {
      warnings.push('Menggunakan Jalur Taktis Non-Aspal (khusus Unit 4x4 / Trail SAR).');
    }

    const isSafe = !astar.crossedEmergencyHardZone && !astar.crossedLandslide && !astar.crossedAshPlume;

    const result: EvacuationRouteResult = {
      id: routeCacheId,
      originId: origin.id,
      destinationId: destination.id,
      originName: origin.shortName,
      destinationName: destination.shortName,
      vehicleProfile,
      distanceKm: finalDistanceKm,
      durationMinutes: finalDurationMinutes,
      safetyStatus: isSafe ? 'AMAN' : 'WASPADA',
      safetyMessage: isSafe
        ? `AMAN • Koridor Jalan OSM bebas KRB III, Lahar, Longsor & ${categorized.blockingReportsCount} Blokir`
        : warnings[0] ?? 'WASPADA • Perhatikan peringatan koridor bahaya menengah',
      avoidedObstaclesCount: categorized.blockingReportsCount,
      avoidedHazardsSummary,
      warnings,
      source: routeSource,
      routeGeoJson: finalGeoJson,
      avoidPolygonsGeoJson: categorized.featureCollection,
      calculatedAt: new Date().toISOString(),
    };

    await saveCachedRoute(result);
    return result;
  }

  // 3. Fallback terakhir untuk koordinat GPS di luar jangkauan graf lokal
  const fallback = computeTurfDetourFallback(
    origin,
    destination,
    categorized.hardBlockPolygons
  );

  const fallbackResult: EvacuationRouteResult = {
    id: routeCacheId,
    originId: origin.id,
    destinationId: destination.id,
    originName: origin.shortName,
    destinationName: destination.shortName,
    vehicleProfile,
    distanceKm: fallback.distanceKm,
    durationMinutes: fallback.durationMinutes,
    safetyStatus: fallback.isCompletelySafe ? 'AMAN' : 'WASPADA',
    safetyMessage: fallback.isCompletelySafe
      ? `AMAN • Menghindari Zona Merah, Alur Lahar & ${categorized.blockingReportsCount} Hambatan`
      : 'WASPADA • Sebagian koridor berdekatan dengan batas zona bahaya',
    avoidedObstaclesCount: categorized.blockingReportsCount,
    avoidedHazardsSummary,
    warnings: ['Titik berada di luar graf jalan detail — menggunakan proyeksi koridor kompas.'],
    source: 'turf-offline-engine',
    routeGeoJson: fallback.routeGeoJson,
    avoidPolygonsGeoJson: categorized.featureCollection,
    calculatedAt: new Date().toISOString(),
  };

  await saveCachedRoute(fallbackResult);
  return fallbackResult;
}

export async function loadLastCachedRoute(
  originId: string,
  destinationId: string,
  vehicleProfile: SarVehicleProfile = 'tactical_4x4'
): Promise<EvacuationRouteResult | undefined> {
  return getCachedRoute(originId, destinationId, vehicleProfile);
}
