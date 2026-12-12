import React, { useState } from 'react';
import { Plus, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { Button, Input, Panel } from '../../../components/ui/index.ts';
import {
  createManualHazardZone,
  deactivateHazardZone,
  ManualZoneValidationError,
} from '../server/manual-zones.ts';
import type {
  HazardKind,
  LatLng,
  ValidatedHazardZoneRecord,
  ZoneLevel,
} from '../types.ts';

export interface ManualZonePanelProps {
  role: 'PUBLIC' | 'SAR' | null | undefined;
  isOffline: boolean;
  zones: ValidatedHazardZoneRecord[];
  defaultCenter?: LatLng;
  onZonesChange: (nextZones: ValidatedHazardZoneRecord[]) => void;
  onSyncMagma?: () => Promise<void>;
}

const DEFAULT_MERAPI_CENTER: LatLng = { lat: -7.5407, lng: 110.4461 };

export const ManualZonePanel: React.FC<ManualZonePanelProps> = ({
  role,
  isOffline,
  zones,
  defaultCenter = DEFAULT_MERAPI_CENTER,
  onZonesChange,
  onSyncMagma,
}) => {
  const [name, setName] = useState<string>('');
  const [hazard, setHazard] = useState<HazardKind>('VOLCANIC');
  const [level, setLevel] = useState<ZoneLevel>('BAHAYA');
  const [inputMode, setInputMode] = useState<'radius' | 'geojson'>('radius');
  const [latInput, setLatInput] = useState<string>(String(defaultCenter.lat));
  const [lngInput, setLngInput] = useState<string>(String(defaultCenter.lng));
  const [radiusKmInput, setRadiusKmInput] = useState<string>('5');
  const [geoJsonText, setGeoJsonText] = useState<string>('');
  const [sourceNote, setSourceNote] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  if (role !== 'SAR') {
    return (
      <Panel title="Zona Bahaya Resmi" subtitle="Akses petugas SAR">
        <p className="text-[14px] text-ink-muted">
          Penambahan dan penonaktifan zona bahaya manual hanya tersedia untuk petugas SAR terautentikasi.
        </p>
      </Panel>
    );
  }

  const handleCreateZone = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (isOffline) {
      setErrorMessage('Input zona manual dinonaktifkan saat offline. Hubungkan jaringan terlebih dahulu.');
      return;
    }

    try {
      const nextZone = createManualHazardZone({
        role,
        name,
        hazard,
        level,
        sourceNote,
        center:
          inputMode === 'radius'
            ? { lat: Number(latInput), lng: Number(lngInput) }
            : undefined,
        radiusKm: inputMode === 'radius' ? Number(radiusKmInput) : undefined,
        geoJsonText: inputMode === 'geojson' ? geoJsonText : undefined,
      });

      onZonesChange([nextZone, ...zones]);
      setName('');
      setSourceNote('');
      setGeoJsonText('');
    } catch (err) {
      if (err instanceof ManualZoneValidationError || err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal menyimpan zona bahaya manual.');
      }
    }
  };

  const handleDeactivate = (zoneId: string) => {
    setErrorMessage(null);
    try {
      const next = deactivateHazardZone({ role, zoneId, records: zones });
      onZonesChange(next);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal menonaktifkan zona.');
    }
  };

  const handleSync = async () => {
    if (!onSyncMagma || isOffline) return;
    setErrorMessage(null);
    setIsSyncing(true);
    try {
      await onSyncMagma();
    } catch {
      setErrorMessage('Sinkronisasi MAGMA gagal. Data sebelumnya dipertahankan.');
    } finally {
      setIsSyncing(false);
    }
  };

  const activeZones = zones.filter((z) => z.isActive);

  return (
    <Panel
      title="Kelola Zona Bahaya (SAR)"
      subtitle="Input poligon/radius resmi tanpa ekstraksi teks otomatis"
    >
      <div className="space-y-4 text-[14px] text-ink-primary">
        {onSyncMagma && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            loading={isSyncing}
            disabled={isOffline}
            onClick={handleSync}
            className="w-full"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{isOffline ? 'Sinkronisasi Nonaktif (Offline)' : 'Sinkronkan Data MAGMA'}</span>
          </Button>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[4px] bg-cmd-ivory border-l-4 border-hazard-red p-3 text-[14px] font-bold text-ink-primary"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleCreateZone} className="space-y-3">
          <Input
            label="Nama Zona"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: KRB III Sektor Selatan"
            required
          />

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[14px] font-bold text-ink-primary">
              <span>Jenis Bahaya</span>
              <select
                value={hazard}
                onChange={(e) => setHazard(e.target.value as HazardKind)}
                className="min-h-[48px] rounded-[4px] bg-cmd-ivory border-2 border-cmd-steel px-2 text-[16px] text-ink-primary"
              >
                <option value="VOLCANIC">Vulkanik</option>
                <option value="LANDSLIDE">Gerakan Tanah</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-[14px] font-bold text-ink-primary">
              <span>Tingkat Zona</span>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as ZoneLevel)}
                className="min-h-[48px] rounded-[4px] bg-cmd-ivory border-2 border-cmd-steel px-2 text-[16px] text-ink-primary"
              >
                <option value="BAHAYA">BAHAYA</option>
                <option value="RAWAN">RAWAN</option>
                <option value="AMAN">AMAN (Resmi)</option>
              </select>
            </label>
          </div>

          <div className="flex gap-2" role="group" aria-label="Metode geometri zona">
            <Button
              type="button"
              size="lg"
              variant={inputMode === 'radius' ? 'primary' : 'secondary'}
              onClick={() => setInputMode('radius')}
              className="flex-1"
            >
              Radius Resmi (KM)
            </Button>
            <Button
              type="button"
              size="lg"
              variant={inputMode === 'geojson' ? 'primary' : 'secondary'}
              onClick={() => setInputMode('geojson')}
              className="flex-1"
            >
              GeoJSON Polygon
            </Button>
          </div>

          {inputMode === 'radius' ? (
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="Lat"
                type="number"
                step="any"
                value={latInput}
                onChange={(e) => setLatInput(e.target.value)}
                required
              />
              <Input
                label="Lng"
                type="number"
                step="any"
                value={lngInput}
                onChange={(e) => setLngInput(e.target.value)}
                required
              />
              <Input
                label="Radius (KM)"
                type="number"
                step="0.1"
                min="0.1"
                max="100"
                value={radiusKmInput}
                onChange={(e) => setRadiusKmInput(e.target.value)}
                required
              />
            </div>
          ) : (
            <label className="flex flex-col gap-1 text-[14px] font-bold text-ink-primary">
              <span>GeoJSON Polygon (maks 2000 titik)</span>
              <textarea
                rows={4}
                value={geoJsonText}
                onChange={(e) => setGeoJsonText(e.target.value)}
                placeholder='{"type":"Polygon","coordinates":[[[110.4,-7.5],[110.5,-7.5],[110.5,-7.6],[110.4,-7.5]]]}'
                className="w-full rounded-[4px] bg-cmd-ivory border-2 border-cmd-steel p-2 text-[14px] font-mono text-ink-primary"
                required
              />
            </label>
          )}

          <Input
            label="Catatan Sumber Resmi (Wajib)"
            value={sourceNote}
            onChange={(e) => setSourceNote(e.target.value)}
            placeholder="Nomor surat / rujukan rekomendasi PVMBG atau BPBD"
            required
          />

          <Button type="submit" size="lg" variant="primary" disabled={isOffline} className="w-full">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{isOffline ? 'Input Nonaktif (Offline)' : 'Simpan Zona Manual'}</span>
          </Button>
        </form>

        <div className="pt-2 border-t border-cmd-steel space-y-2">
          <div className="text-[16px] font-bold text-ink-primary">
            Zona Aktif ({activeZones.length})
          </div>
          {activeZones.length === 0 ? (
            <p className="text-[14px] text-ink-muted">
              Belum ada zona aktif. Area tanpa zona bukan Zona Aman.
            </p>
          ) : (
            <ul className="space-y-2">
              {activeZones.map((zone) => (
                <li
                  key={zone.id}
                  className="flex items-center justify-between gap-2 rounded-[4px] bg-cmd-ivory border-2 border-cmd-steel p-2"
                >
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-ink-primary truncate">
                      [{zone.level}] {zone.name}
                    </div>
                    <div className="text-[14px] text-ink-muted truncate">
                      {zone.source} {zone.sourceNote ? `- ${zone.sourceNote}` : ''}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    variant="danger"
                    aria-label={`Nonaktifkan zona ${zone.name}`}
                    onClick={() => handleDeactivate(zone.id)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
};
