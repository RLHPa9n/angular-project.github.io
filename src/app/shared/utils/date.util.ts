/** Ngày hôm nay theo giờ máy, định dạng yyyy-mm-dd */
export function todayIso(): string {
  return toIsoDate(new Date());
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Cộng/trừ số ngày vào chuỗi yyyy-mm-dd */
export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Hiển thị ngày dạng dd/mm/yyyy */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

/** Số ngày lệch (b - a) giữa hai chuỗi yyyy-mm-dd */
export function diffDays(a: string, b: string): number {
  const ms = parseIsoDate(b).getTime() - parseIsoDate(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** Thứ trong tuần viết tắt kiểu Việt Nam: T2..T7, CN */
export function weekdayShort(iso: string): string {
  const day = parseIsoDate(iso).getDay();
  return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][day] ?? '';
}
