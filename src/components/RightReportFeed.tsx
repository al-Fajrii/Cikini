import React from 'react';
import { AlertCircle, CloudOff, Navigation, PlusSquare, X } from 'lucide-react';
import type { RoadReport } from '../types/tactical';

interface RightReportFeedProps {
  reports: RoadReport[];
  selectedReportId: string | null;
  onSelectReport: (report: RoadReport) => void;
  pendingSyncCount: number;
  onOpenOneTapModal: () => void;
  onToggleSquadNavigation: () => void;
  isSquadNavigating: boolean;
  onClose?: () => void;
}

function formatRelativeMinutes(iso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'BARU SAJA';
  if (mins < 60) return `${String(mins).padStart(2, '0')} MNT LALU`;
  const hours = Math.floor(mins / 60);
  return `${hours} JAM LALU`;
}

export const RightReportFeed: React.FC<RightReportFeedProps> = ({
  reports,
  selectedReportId,
  onSelectReport,
  pendingSyncCount,
  onOpenOneTapModal,
  onToggleSquadNavigation,
  isSquadNavigating,
  onClose,
}) => {
  return (
    <aside
      aria-label="Laporan Lapangan Real-Time PANDU"
      className="pointer-events-auto flex flex-col w-full lg:w-[316px] h-full rounded-t-2xl lg:rounded-xl bg-[#F0EFE0]/95 border border-[#4688BD]/70 backdrop-blur-md shadow-tactical overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#4688BD]/45 bg-[#83D7EA]/35 flex items-start justify-between gap-2 shrink-0">
        <div>
          <h2 className="text-xs font-extrabold uppercase tracking-[0.09em] text-[#162238] leading-snug">
            LAPORAN LAPANGAN REAL-TIME
          </h2>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#334A6E]">
            (CROWDSOURCED)
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="tactical-focus cursor-pointer flex h-9 w-9 items-center justify-center text-[#334A6E] hover:text-[#162238] rounded-lg hover:bg-[#4688BD]/20 transition-colors duration-150"
            aria-label="Tutup panel laporan"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Offline Queue Notice */}
      {pendingSyncCount > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="mx-3 mt-2.5 flex items-center gap-2 rounded-lg bg-[#83D7EA]/45 border border-[#4688BD] px-3 py-2 text-[11px] text-[#162238] shrink-0"
        >
          <CloudOff className="h-4 w-4 shrink-0 text-[#304B8E]" aria-hidden="true" />
          <span>
            <strong className="tabular-telemetry">{pendingSyncCount}</strong> laporan menunggu
            sinkronisasi otomatis.
          </span>
        </div>
      )}

      {/* Scrollable Crowdsourced Feed Cards (25% #83D7EA/32 + 15% #4688BD Accent) */}
      <div className="flex-1 overflow-y-auto tactical-scroll p-3 space-y-2.5">
        {reports.map((report) => {
          const isSelected = report.id === selectedReportId;
          const borderAccent =
            report.type === 'route_clear'
              ? 'border-l-[#059669]'
              : 'border-l-[#304B8E]';

          return (
            <button
              key={report.id}
              type="button"
              onClick={() => onSelectReport(report)}
              aria-pressed={isSelected}
              className={`tactical-focus cursor-pointer w-full min-h-[64px] text-left rounded-lg p-3 border border-[#4688BD]/55 border-l-[3px] ${borderAccent} transition-colors duration-150 active:brightness-95 ${
                isSelected
                  ? 'bg-[#83D7EA]/55 ring-1 ring-[#304B8E]'
                  : 'bg-[#83D7EA]/28 hover:bg-[#83D7EA]/45'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[10px] font-mono font-bold text-[#334A6E] uppercase tracking-wide truncate tabular-telemetry">
                  {formatRelativeMinutes(report.timestamp)} | {report.unitName}
                </span>

                {!report.synced ? (
                  <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-[#4688BD] text-white shrink-0">
                    OFFLINE
                  </span>
                ) : (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${
                      report.isBlocking
                        ? 'bg-[#304B8E] text-white'
                        : 'bg-[#059669]/15 text-[#065F46] border border-[#059669]/50'
                    }`}
                  >
                    {report.isBlocking ? 'PRIORITY' : 'VERIFIED'}
                  </span>
                )}
              </div>

              <div className="text-xs font-bold text-[#162238] leading-snug">
                {report.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Action Dock Inside Right Panel (15% #4688BD + 10% #304B8E Primary CTA) */}
      <div className="p-3 pt-2.5 pb-safe lg:pb-3 border-t border-[#4688BD]/45 bg-[#83D7EA]/25 space-y-2.5 shrink-0">
        {/* Button 1: LAPOR HAMBATAN JALAN (ONE-TAP) */}
        <button
          type="button"
          onClick={onOpenOneTapModal}
          className="tactical-focus cursor-pointer min-h-[54px] w-full rounded-xl border-2 border-[#4688BD] bg-[#F0EFE0] hover:bg-[#83D7EA]/35 hover:border-[#304B8E] active:brightness-95 px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition-colors duration-150 text-left"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <PlusSquare className="h-5 w-5 text-[#304B8E] shrink-0" aria-hidden="true" />
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#162238] leading-tight">
              LAPOR HAMBATAN JALAN
              <span className="block text-[10px] font-bold text-[#334A6E]">(ONE-TAP)</span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#304B8E] text-white"
          >
            <AlertCircle className="h-4 w-4 stroke-[2.5]" />
          </span>
        </button>

        {/* Button 2: MULAI NAVIGASI REGU (10% Command Navy #304B8E Primary CTA — 8.2:1 WCAG AAA) */}
        <button
          type="button"
          onClick={onToggleSquadNavigation}
          aria-pressed={isSquadNavigating}
          className={`tactical-focus cursor-pointer min-h-[48px] w-full rounded-xl font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors duration-150 active:brightness-95 ${
            isSquadNavigating
              ? 'bg-[#059669] hover:bg-emerald-700 text-white shadow-md'
              : 'bg-[#304B8E] hover:bg-[#253B73] text-white shadow-navy-glow'
          }`}
        >
          <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{isSquadNavigating ? 'NAVIGASI REGU AKTIF' : 'MULAI NAVIGASI REGU'}</span>
        </button>
      </div>
    </aside>
  );
};
