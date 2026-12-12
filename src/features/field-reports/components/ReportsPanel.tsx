import { AlertTriangle, CheckCircle, Clock, Minus, RefreshCw, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { patchFieldReport } from '../api';
import type { FieldReport, RoadStatus, ValidHours } from '../types';
import { MOCK_IDS } from '../mock-data';

interface ReportsPanelProps {
  reports: FieldReport[];
  loading: boolean;
  error: string | null;
  lastUpdated: Date | null;
  isMock: boolean;
  isSar: boolean;
  onRefresh: () => void;
  onCreateClick: () => void;
  onClose?: () => void;
}

const STATUS_META: Record<RoadStatus, { label: string; icon: React.ReactNode; color: string }> = {
  BLOCKED: { label: 'Terblokir', icon: <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />, color: 'text-hazard-red border-hazard-red bg-hazard-red/10' },
  LIMITED: { label: 'Terbatas',  icon: <Minus         className="h-4 w-4 shrink-0" aria-hidden="true" />, color: 'text-hazard-yellow border-hazard-yellow bg-hazard-yellow/10' },
  CLEAR:   { label: 'Lancar',    icon: <CheckCircle   className="h-4 w-4 shrink-0" aria-hidden="true" />, color: 'text-safe-emerald border-safe-emerald bg-safe-emerald/10' },
};

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });
}

function expiringSoon(validUntil: string) {
  return new Date(validUntil).getTime() - Date.now() < 60 * 60 * 1000;
}

export function ReportsPanel({ reports, loading, error, lastUpdated, isMock, isSar, onRefresh, onCreateClick, onClose }: ReportsPanelProps) {
  const active = reports.filter((r) => !r.resolvedAt);

  async function handleResolve(id: string) {
    try { await patchFieldReport(id, { action: 'RESOLVE' }); onRefresh(); }
    catch { /* error ditampilkan inline */ }
  }
  async function handleExtend(id: string, h: ValidHours) {
    try { await patchFieldReport(id, { action: 'EXTEND', validHours: h }); onRefresh(); }
    catch { /* error ditampilkan inline */ }
  }

  return (
    <aside
      aria-label="Laporan Lapangan PANDU"
      className="pointer-events-auto flex flex-col w-full lg:w-[316px] h-full rounded-t-2xl lg:rounded-xl bg-cmd-ivory/95 border border-cmd-steel/70 backdrop-blur-md shadow-tactical overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-cmd-steel/45 bg-cmd-cyan/35 flex items-start justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-[0.09em] text-ink-primary leading-snug">
            LAPORAN LAPANGAN
          </h2>
          <p className="text-[11px] text-ink-muted mt-0.5">
            {isMock
              ? '⚠ Data simulasi • API server belum tersedia'
              : lastUpdated
                ? `Diperbarui ${fmtTime(lastUpdated.toISOString())} • Sumber: Pandu`
                : 'Memuat...'}
          </p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Tutup panel"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:text-ink-primary hover:bg-cmd-cyan/40 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-cmd-steel/30 shrink-0">
        <span className="text-xs font-bold text-ink-muted uppercase tracking-wide">{active.length} laporan aktif</span>
        <button type="button" onClick={onRefresh} disabled={loading} aria-label="Muat ulang"
          className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-cmd-cyan/30 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy disabled:opacity-40">
          <RefreshCw className={['h-4 w-4', loading ? 'animate-spin' : ''].join(' ')} aria-hidden="true" />
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-3 space-y-2.5">
        {loading && active.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-ink-muted">
            <RefreshCw className="h-5 w-5 animate-spin" aria-hidden="true" />
            <p className="text-sm">Memuat laporan...</p>
          </div>
        )}
        {error && (
          <div className="flex flex-col items-center gap-2 py-6 px-3 rounded-xl bg-hazard-red/10 border border-hazard-red/30 text-hazard-red text-sm font-medium">
            <p>{error}</p>
            <Button variant="danger" size="sm" onClick={onRefresh}>Coba lagi</Button>
          </div>
        )}
        {!loading && !error && active.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-ink-muted text-sm">
            <CheckCircle className="h-6 w-6 text-safe-emerald" aria-hidden="true" />
            <p>Tidak ada laporan aktif</p>
          </div>
        )}
        <ul className="flex flex-col gap-2.5">
          {active.map((r) => {
            const meta = STATUS_META[r.status];
            const soon = expiringSoon(r.validUntil);
            const isMockItem = MOCK_IDS.has(r.id);
            return (
              <li key={r.id} className={['flex flex-col gap-2 p-3 rounded-xl border text-sm', meta.color].join(' ')}>
                <div className="flex items-start gap-2">
                  {meta.icon}
                  <div className="flex-1 min-w-0">
                    <span className="font-bold">{meta.label}</span>
                    {isMockItem && <span className="ml-2 text-[10px] font-mono bg-cmd-cyan/40 text-ink-muted px-1.5 py-0.5 rounded">SIMULASI</span>}
                    <p className="text-xs text-ink-muted mt-0.5 leading-snug break-words">{r.note}</p>
                  </div>
                </div>
                <div className="text-xs text-ink-muted flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>Radius: <strong>{r.radiusM} m</strong></span>
                  <span>Dibuat: <strong>{fmtTime(r.createdAt)}</strong></span>
                  <span className={soon ? 'text-hazard-red font-bold' : ''}>
                    <Clock className="inline h-3 w-3 mr-0.5" aria-hidden="true" />
                    Berakhir: {fmtTime(r.validUntil)}{soon && ' ⚠ Segera berakhir'}
                  </span>
                </div>
                {isSar && !isMockItem && (
                  <div className="flex gap-2 mt-1">
                    <Button variant="ghost" size="sm" onClick={() => handleResolve(r.id)} className="text-xs">Selesaikan</Button>
                    {soon && (
                      <Button variant="secondary" size="sm" onClick={() => handleExtend(r.id, 3)} className="text-xs">Perpanjang 3j</Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {/* Disclaimer wajib TDD §0.1 */}
        <p className="mt-2 text-[11px] text-ink-muted leading-snug border-t border-cmd-steel/30 pt-3">
          Pandu bukan kanal peringatan resmi. Ikuti arahan BPBD, PVMBG, dan petugas setempat.
        </p>
      </div>

      {/* Footer — hanya SAR */}
      {isSar && (
        <div className="p-3 border-t border-cmd-steel/45 bg-cmd-cyan/20 shrink-0">
          <Button variant="primary" size="md" className="w-full" onClick={onCreateClick}>
            + Buat Laporan
          </Button>
        </div>
      )}
    </aside>
  );
}
