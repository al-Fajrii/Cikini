/**
 * Format cache timestamp according to TDD Section 6:
 * "Data lama, diperbarui pukul HH.mm"
 */
export function formatStaleCacheNotice(updatedAtIso: string): string {
  const date = new Date(updatedAtIso);
  if (Number.isNaN(date.getTime())) {
    return 'Data lama, waktu pembaruan tidak diketahui';
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `Data lama, diperbarui pukul ${hours}.${minutes}`;
}

export function isNavigatorOnline(): boolean {
  if (typeof navigator === 'undefined') {
    return true;
  }
  return navigator.onLine;
}
