import { Appointment } from '../types';

export const HEBREW_DAY_NAMES = [
  'ראשון',
  'שני',
  'שלישי',
  'רביעי',
  'חמישי',
  'שישי',
  'שבת',
];

export const HEBREW_DAY_SHORT = ["א'", "ב'", "ג'", "ד'", "ה'", "ו'", "ש'"];

export const HEBREW_MONTH_NAMES = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function getDayOfWeek(key: string): number {
  return parseDateKey(key).getDay();
}

export function getWeekStartSunday(key: string): string {
  const d = parseDateKey(key);
  const dow = d.getDay();
  d.setDate(d.getDate() - dow);
  return toDateKey(d);
}

export function getWeekDates(key: string, includeSaturday: boolean): string[] {
  const start = getWeekStartSunday(key);
  const count = includeSaturday ? 7 : 6;
  return Array.from({ length: count }, (_, idx) => addDays(start, idx));
}

export function formatMinutes(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 9 * 60;
  return Math.max(0, Math.min(23 * 60 + 45, h * 60 + m));
}

export function formatHebrewFullDate(key: string): string {
  const d = parseDateKey(key);
  const dayName = HEBREW_DAY_NAMES[d.getDay()];
  const dayNum = d.getDate();
  const monthName = HEBREW_MONTH_NAMES[d.getMonth()];
  return `יום ${dayName}, ${dayNum} ב${monthName} ${d.getFullYear()}`;
}

export function formatHebrewCompactDate(key: string): string {
  const d = parseDateKey(key);
  const dayName = HEBREW_DAY_NAMES[d.getDay()];
  const dayNum = d.getDate();
  const monthName = HEBREW_MONTH_NAMES[d.getMonth()];
  return `יום ${dayName}, ${dayNum} ב${monthName}`;
}

export function formatShortNumericDate(key: string): string {
  const d = parseDateKey(key);
  return `${d.getDate()}.${d.getMonth() + 1}`;
}

export function formatMonthYear(key: string): string {
  const d = parseDateKey(key);
  return `${HEBREW_MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDurationHebrew(minutes: number): string {
  if (minutes < 60) return `${minutes} דק'`;
  const h = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (rem === 0) return h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : `${h} שעות`;
  return `${h}:${String(rem).padStart(2, '0')} שעות`;
}

export function formatCurrency(amount: number): string {
  return `₪${Math.round(amount).toLocaleString('he-IL')}`;
}

export function findOverlappingAppointments(
  appointments: Appointment[],
  date: string,
  startMinutes: number,
  durationMinutes: number,
  excludeId?: string
): Appointment[] {
  const endMinutes = startMinutes + durationMinutes;
  return appointments.filter((item) => {
    if (item.id === excludeId) return false;
    if (item.date !== date) return false;
    if (item.status === 'cancelled') return false;
    const itemEnd = item.startMinutes + item.durationMinutes;
    return startMinutes < itemEnd && endMinutes > item.startMinutes;
  });
}

export function getTimeOptions(startMinutes = 7 * 60, endMinutes = 22 * 60, step = 15): number[] {
  const list: number[] = [];
  for (let m = startMinutes; m <= endMinutes; m += step) {
    list.push(m);
  }
  return list;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
