import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Flame,
  Loader2,
  MapPin,
  ShieldAlert,
  Trees,
  X,
} from 'lucide-react';
import { OBSTACLE_PRESETS } from '../services/magmaService';
import type { ObstaclePreset, RoadObstacleType } from '../types/tactical';

interface OneTapReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCoordinates: [number, number];
  isOffline: boolean;
  onSubmitOneTap: (payload: {
    preset: ObstaclePreset;
    coordinates: [number, number];
    unitName: string;
  }) => Promise<void>;
}

const SAR_UNITS = [
  'TIM SAR-01',
  'TIM SAR-02',
  'UNIT REAKSI CEPAT BPBD',
  'RELAWAN MERAPI RESCUE',
];

function renderPresetIcon(type: RoadObstacleType): React.ReactNode {
  switch (type) {
    case 'landslide_blocked':
      return <AlertTriangle className="h-6 w-6 text-[#DC2626] shrink-0" aria-hidden="true" />;
    case 'bridge_collapsed':
      return <ShieldAlert className="h-6 w-6 text-[#304B8E] shrink-0" aria-hidden="true" />;
    case 'lahar_flood':
      return <Flame className="h-6 w-6 text-[#DC2626] shrink-0" aria-hidden="true" />;
    case 'fallen_tree':
      return <Trees className="h-6 w-6 text-[#B45309] shrink-0" aria-hidden="true" />;
    case 'route_clear':
      return <CheckCircle2 className="h-6 w-6 text-[#059669] shrink-0" aria-hidden="true" />;
  }
}

export const OneTapReportModal: React.FC<OneTapReportModalProps> = ({
  isOpen,
  onClose,
  defaultCoordinates,
  isOffline,
  onSubmitOneTap,
}) => {
  const [coordinates, setCoordinates] = useState<[number, number]>(defaultCoordinates);
  const [gpsStatus, setGpsStatus] = useState<'locating' | 'locked' | 'fallback'>('locating');
  const [selectedUnit, setSelectedUnit] = useState<string>(SAR_UNITS[0]);
  const [submittingType, setSubmittingType] = useState<RoadObstacleType | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && submittingType === null) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, submittingType]);

  useEffect(() => {
    if (!isOpen) return;

    setCoordinates(defaultCoordinates);
    setGpsStatus('locating');

    if (!('geolocation' in navigator)) {
      setGpsStatus('fallback');
      return;
    }

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;
        const lng = Number(pos.coords.longitude.toFixed(5));
        const lat = Number(pos.coords.latitude.toFixed(5));
        setCoordinates([lng, lat]);
        setGpsStatus('locked');
      },
      () => {
        if (cancelled) return;
        setCoordinates(defaultCoordinates);
        setGpsStatus('fallback');
      },
      {
        enableHighAccuracy: true,
        timeout: 4500,
        maximumAge: 10_000,
      }
    );

    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultCoordinates]);

  if (!isOpen) return null;

  const handleSelectStatus = async (preset: ObstaclePreset) => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(15);
    }
    setSubmittingType(preset.type);
    try {
      await onSubmitOneTap({
        preset,
        coordinates,
        unitName: selectedUnit,
      });
      onClose();
    } finally {
      setSubmittingType(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#162238]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="one-tap-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && submittingType === null) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[#F0EFE0] border-t sm:border-2 border-[#4688BD] shadow-tactical overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#83D7EA]/45 border-b border-[#4688BD]/60">
          <div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-[#304B8E] animate-pulse motion-reduce:animate-none"
              />
              <h3
                id="one-tap-modal-title"
                className="text-sm font-extrabold uppercase tracking-wider text-[#162238]"
              >
                PANDU • Lapor Hambatan (One-Tap)
              </h3>
            </div>
            <p className="text-xs font-medium text-[#334A6E] mt-0.5">
              Pilih 1 kondisi jalan — rute evakuasi otomatis dihitung ulang memutari hambatan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactical-focus cursor-pointer flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0EFE0] border border-[#4688BD] text-[#162238] hover:border-[#304B8E] transition-colors duration-150"
            aria-label="Tutup modal laporan"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* GPS & Unit Info Bar */}
        <div className="px-5 py-3.5 bg-[#F8F7EE] border-b border-[#4688BD]/40 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite">
            <div className="flex items-center gap-2 text-xs">
              {gpsStatus === 'locating' ? (
                <Loader2
                  className="h-4 w-4 text-[#304B8E] animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Crosshair className="h-4 w-4 text-[#059669]" aria-hidden="true" />
              )}
              <span className="font-mono font-bold text-[#162238] tabular-telemetry">
                {coordinates[1].toFixed(5)}, {coordinates[0].toFixed(5)}
              </span>
              <span
                className={`text-[10px] px-2 py-0.5 rounded-md font-extrabold uppercase ${
                  gpsStatus === 'locked'
                    ? 'bg-emerald-500/20 text-[#065F46] border border-[#059669]/50'
                    : 'bg-[#83D7EA]/45 text-[#162238] border border-[#4688BD]'
                }`}
              >
                {gpsStatus === 'locating'
                  ? 'Mencari GPS...'
                  : gpsStatus === 'locked'
                  ? 'GPS LOCKED'
                  : 'POSISI PETA AKTIF'}
              </span>
            </div>

            {gpsStatus === 'locked' && (
              <button
                type="button"
                onClick={() => {
                  setCoordinates(defaultCoordinates);
                  setGpsStatus('fallback');
                }}
                className="tactical-focus cursor-pointer text-xs font-bold text-[#304B8E] hover:underline flex items-center gap-1 py-1"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                Gunakan Titik Koridor Merapi
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <label
              htmlFor="sar-unit-select"
              className="text-xs font-bold text-[#334A6E] shrink-0"
            >
              Unit Pelapor:
            </label>
            <select
              id="sar-unit-select"
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
              className="tactical-focus cursor-pointer flex-1 min-h-[40px] rounded-lg bg-[#F0EFE0] border border-[#4688BD] px-3 py-1.5 text-xs font-bold text-[#162238]"
            >
              {SAR_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 4 Pilihan One-Tap Touch-Target Besar */}
        <div className="p-4 sm:p-5 grid grid-cols-1 gap-2.5 bg-[#F0EFE0]">
          {OBSTACLE_PRESETS.map((preset) => {
            const isBusy = submittingType === preset.type;
            return (
              <button
                key={preset.type}
                type="button"
                disabled={submittingType !== null}
                onClick={() => void handleSelectStatus(preset)}
                className={`tactical-focus cursor-pointer min-h-[68px] w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl border-2 text-left transition-colors duration-150 active:brightness-95 disabled:opacity-60 disabled:cursor-not-allowed ${preset.accentClass}`}
              >
                {isBusy ? (
                  <Loader2
                    className="h-6 w-6 animate-spin motion-reduce:animate-none shrink-0 text-[#304B8E]"
                    aria-hidden="true"
                  />
                ) : (
                  renderPresetIcon(preset.type)
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-extrabold tracking-wide text-[#162238]">
                    {preset.label}
                  </div>
                  <div className="text-xs font-medium text-[#334A6E] mt-0.5 leading-snug">
                    {preset.description}
                  </div>
                </div>
                {preset.isBlocking && (
                  <span className="hidden sm:inline-block text-[10px] font-mono font-bold px-2 py-1 rounded-md bg-[#F0EFE0] text-[#162238] border border-[#4688BD] shrink-0">
                    BUFFER {preset.bufferMeters}M
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer Info Offline (Safe-Area Aware) */}
        <div className="px-5 py-3 pb-safe sm:pb-3 bg-[#83D7EA]/35 border-t border-[#4688BD]/50 flex items-center justify-between text-xs font-semibold text-[#162238]">
          <span>
            {isOffline
              ? 'Mode Offline Aktif: Laporan disimpan ke IndexedDB & antrean sync.'
              : 'Live Mode: Laporan dikirim ke server & langsung memicu Safe-Routing.'}
          </span>
        </div>
      </div>
    </div>
  );
};
