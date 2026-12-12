import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { createFieldReport } from '../api';
import { validateCreateReport, VALID_HOURS } from '../schemas';
import type { CreateReportPayload, RoadStatus, ValidHours } from '../types';

interface CreateReportModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  pickedLocation?: { lat: number; lng: number } | null;
}

const STATUS_OPTIONS: { value: RoadStatus; label: string }[] = [
  { value: 'BLOCKED',  label: 'Terblokir' },
  { value: 'LIMITED',  label: 'Terbatas'  },
  { value: 'CLEAR',    label: 'Lancar'    },
];

export function CreateReportModal({ open, onClose, onCreated, pickedLocation }: CreateReportModalProps) {
  const [status, setStatus]       = useState<RoadStatus>('BLOCKED');
  const [lat, setLat]             = useState(pickedLocation?.lat.toFixed(6) ?? '');
  const [lng, setLng]             = useState(pickedLocation?.lng.toFixed(6) ?? '');
  const [radiusM, setRadiusM]     = useState('100');
  const [note, setNote]           = useState('');
  const [validHours, setValidHours] = useState<ValidHours>(3);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const payload: CreateReportPayload = {
      status,
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      radiusM: parseInt(radiusM, 10),
      note: note.trim(),
      validHours,
    };
    const err = validateCreateReport(payload);
    if (err) { setSubmitError(err); return; }
    setSubmitting(true);
    try {
      await createFieldReport(payload);
      onCreated();
      onClose();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Gagal mengirim laporan');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Buat Laporan Lapangan"
      size="md"
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose} disabled={submitting}>Batal</Button>
          <Button
            variant={status === 'BLOCKED' ? 'danger' : 'primary'}
            size="md" type="submit" form="create-report-form" loading={submitting}
          >
            Kirim Laporan
          </Button>
        </>
      }
    >
      <form id="create-report-form" onSubmit={handleSubmit} className="flex flex-col gap-4">

        {/* Status */}
        <fieldset>
          <legend className="text-xs font-bold text-ink-primary uppercase tracking-wide mb-2">Status Jalan</legend>
          <div className="flex gap-2">
            {STATUS_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={[
                  'flex-1 flex items-center justify-center min-h-[44px] px-2 rounded-lg border cursor-pointer text-sm font-bold transition-colors duration-150',
                  status === opt.value
                    ? 'bg-cmd-navy text-white border-cmd-navy'
                    : 'bg-cmd-well border-cmd-steel hover:border-cmd-navy text-ink-primary',
                ].join(' ')}
              >
                <input type="radio" name="status" value={opt.value} checked={status === opt.value}
                  onChange={() => setStatus(opt.value)} className="sr-only" />
                {opt.label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* Koordinat */}
        <div className="flex gap-3">
          <Input label="Latitude" type="number" step="any" value={lat}
            onChange={(e) => setLat(e.target.value)} placeholder="-7.5921" required />
          <Input label="Longitude" type="number" step="any" value={lng}
            onChange={(e) => setLng(e.target.value)} placeholder="110.4312" required />
        </div>
        {pickedLocation && (
          <p className="text-xs text-ink-muted flex items-center gap-1 -mt-2">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            Koordinat dari titik yang dipilih di peta
          </p>
        )}

        {/* Radius */}
        <Input label="Radius (meter)" type="number" min={20} max={2000} value={radiusM}
          onChange={(e) => setRadiusM(e.target.value)} hint="20–2000 meter, default 100 m" required />

        {/* Catatan */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-bold text-ink-primary uppercase tracking-wide">
            Catatan <span className="text-ink-muted font-normal normal-case">({note.length}/280)</span>
          </label>
          <textarea value={note} onChange={(e) => setNote(e.target.value)}
            maxLength={280} minLength={1} rows={3} required
            placeholder="Deskripsi kondisi jalan..."
            className="w-full rounded-lg px-3 py-2 bg-cmd-well border border-cmd-steel text-sm text-ink-primary placeholder:text-ink-muted/60 hover:border-cmd-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-cmd-navy focus-visible:ring-offset-1 focus-visible:ring-offset-cmd-ivory transition-colors tactical-scroll resize-none"
          />
        </div>

        {/* Durasi */}
        <fieldset>
          <legend className="text-xs font-bold text-ink-primary uppercase tracking-wide mb-2">Berlaku selama</legend>
          <div className="flex gap-2">
            {VALID_HOURS.map((h) => (
              <label
                key={h}
                className={[
                  'flex-1 flex items-center justify-center min-h-[40px] rounded-lg border cursor-pointer text-sm font-bold transition-colors duration-150',
                  validHours === h
                    ? 'bg-cmd-navy text-white border-cmd-navy'
                    : 'bg-cmd-well border-cmd-steel hover:border-cmd-navy text-ink-primary',
                ].join(' ')}
              >
                <input type="radio" name="validHours" value={h} checked={validHours === h}
                  onChange={() => setValidHours(h as ValidHours)} className="sr-only" />
                {h}j
              </label>
            ))}
          </div>
        </fieldset>

        {submitError && (
          <p role="alert" className="text-sm text-hazard-red font-medium flex items-center gap-1.5 p-3 rounded-lg bg-hazard-red/10 border border-hazard-red/30">
            <span aria-hidden="true">⚠</span> {submitError}
          </p>
        )}
      </form>
    </Modal>
  );
}
