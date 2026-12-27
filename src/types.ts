export type ServiceCategory = 'תספורת' | 'צבע וגוונים' | 'עיצוב ופן' | 'טיפולים';

export type ServiceTone = 'terracotta' | 'olive' | 'amber' | 'stone' | 'rose';

export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  durationMinutes: number;
  price: number;
  tone: ServiceTone;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  colorFormula: string;
  notes: string;
  createdAt: string;
}

export type AppointmentStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled';

export type AppointmentKind = 'appointment' | 'break';

export interface Appointment {
  id: string;
  kind: AppointmentKind;
  clientId?: string;
  breakTitle?: string;
  serviceIds: string[];
  date: string; // YYYY-MM-DD
  startMinutes: number; // minutes since 00:00
  durationMinutes: number;
  price: number;
  status: AppointmentStatus;
  notes: string;
  createdAt: string;
}

export interface DaySchedule {
  enabled: boolean;
  startMinutes: number;
  endMinutes: number;
}

export interface SalonSettings {
  salonName: string;
  phone: string;
  address: string;
  slotStepMinutes: 15 | 30;
  workingHours: Record<number, DaySchedule>; // 0 (Sunday) to 6 (Saturday)
  whatsappTemplate: string;
}

export interface SalonData {
  version: 1;
  settings: SalonSettings;
  services: Service[];
  clients: Client[];
  appointments: Appointment[];
}

export type ActiveTab = 'calendar' | 'clients' | 'services' | 'settings';

export type CalendarViewMode = 'day' | 'week';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}
