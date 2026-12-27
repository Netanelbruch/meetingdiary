import { formatHebrewCompactDate, formatMinutes } from './dateUtils';

export function normalizeIsraeliPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('972')) return digits;
  if (digits.startsWith('0')) return `972${digits.slice(1)}`;
  return digits;
}

export function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && digits.startsWith('05')) {
    return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  }
  return raw;
}

export interface ReminderVariables {
  clientName: string;
  salonName: string;
  dateKey: string;
  startMinutes: number;
  servicesLabel: string;
}

export function buildReminderMessage(template: string, vars: ReminderVariables): string {
  const dateText = formatHebrewCompactDate(vars.dateKey);
  const timeText = formatMinutes(vars.startMinutes);
  const firstName = vars.clientName.trim().split(/\s+/)[0] || vars.clientName;

  return template
    .replaceAll('{שם}', firstName)
    .replaceAll('{שם_מלא}', vars.clientName)
    .replaceAll('{מספרה}', vars.salonName)
    .replaceAll('{תאריך}', dateText)
    .replaceAll('{שעה}', timeText)
    .replaceAll('{טיפול}', vars.servicesLabel);
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeIsraeliPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}
