import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  Plus,
  Scissors,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { AppointmentDetailDrawer } from './components/AppointmentDetailDrawer';
import { AppointmentDrawer } from './components/AppointmentDrawer';
import { CalendarView } from './components/CalendarView';
import { ClientsView } from './components/ClientsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ServicesIncomeView } from './components/ServicesIncomeView';
import { SettingsView } from './components/SettingsView';
import { useSalonStore } from './hooks/useSalonStore';
import { ActiveTab, Appointment, AppointmentKind, CalendarViewMode } from './types';
import { formatMinutes, getDayOfWeek, getTodayKey } from './utils/dateUtils';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'calendar', label: 'יומן תורים', icon: CalendarDays },
  { id: 'clients', label: 'לקוחות', icon: Users },
  { id: 'services', label: 'מחירון והכנסות', icon: Scissors },
  { id: 'settings', label: 'הגדרות וגיבוי', icon: Settings },
];

export default function App() {
  const store = useSalonStore();
  const { data } = store;

  const [activeTab, setActiveTab] = useState<ActiveTab>('calendar');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey);
  const [calendarViewMode, setCalendarViewMode] = useState<CalendarViewMode>('day');

  // Client deep-link from appointment details
  const [focusedClientId, setFocusedClientId] = useState<string | null>(null);

  // Appointment detail drawer
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);

  // Appointment / break form drawer
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState<string>(getTodayKey);
  const [bookingStartMinutes, setBookingStartMinutes] = useState<number>(10 * 60);
  const [bookingKind, setBookingKind] = useState<AppointmentKind>('appointment');
  const [bookingClientId, setBookingClientId] = useState<string | undefined>(undefined);
  const [editingAppointment, setEditingAppointment] = useState<Appointment | null>(null);

  const selectedAppointment = useMemo(
    () => data.appointments.find((a) => a.id === selectedAppointmentId) || null,
    [data.appointments, selectedAppointmentId]
  );

  const selectedAppointmentClient = useMemo(() => {
    if (!selectedAppointment?.clientId) return undefined;
    return data.clients.find((c) => c.id === selectedAppointment.clientId);
  }, [data.clients, selectedAppointment]);

  // Next upcoming appointment today for quiet sidebar preview
  const nextTodayAppointment = useMemo(() => {
    const today = getTodayKey();
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const upcoming = data.appointments
      .filter(
        (a) =>
          a.kind === 'appointment' &&
          a.date === today &&
          a.status !== 'cancelled' &&
          a.status !== 'completed' &&
          a.startMinutes + a.durationMinutes >= currentMins
      )
      .sort((a, b) => a.startMinutes - b.startMinutes);
    return upcoming[0] || null;
  }, [data.appointments]);

  const nextTodayClient = useMemo(() => {
    if (!nextTodayAppointment?.clientId) return undefined;
    return data.clients.find((c) => c.id === nextTodayAppointment.clientId);
  }, [data.clients, nextTodayAppointment]);

  const openNewAppointment = (
    date = selectedDate,
    startMinutes?: number,
    kind: AppointmentKind = 'appointment',
    clientId?: string
  ) => {
    const daySchedule = data.settings.workingHours[getDayOfWeek(date)];
    const fallbackStart = daySchedule?.enabled ? daySchedule.startMinutes : 9 * 60;
    setEditingAppointment(null);
    setBookingDate(date);
    setBookingStartMinutes(startMinutes ?? fallbackStart);
    setBookingKind(kind);
    setBookingClientId(clientId);
    setBookingOpen(true);
  };

  const handleEditAppointment = (apt: Appointment) => {
    setSelectedAppointmentId(null);
    setEditingAppointment(apt);
    setBookingDate(apt.date);
    setBookingStartMinutes(apt.startMinutes);
    setBookingKind(apt.kind);
    setBookingClientId(apt.clientId);
    setBookingOpen(true);
  };

  const activeNavTitle = NAV_ITEMS.find((item) => item.id === activeTab)?.label || 'יומן תורים';

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#231B16]">
      <div className="flex min-h-screen">
        {/* Desktop Right Sidebar (RTL) */}
        <aside className="hidden w-64 shrink-0 flex-col border-l border-[#E8E0D5] bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-[#E8E0D5] px-6">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="font-editorial truncate text-xl font-bold text-[#231B16] whitespace-nowrap"
            >
              {data.settings.salonName}
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-4" aria-label="ניווט ראשי">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-11 w-full items-center gap-3 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#F7EBE5] text-[#9D4A2B]'
                      : 'text-[#594E46] hover:bg-[#FAF7F2] hover:text-[#231B16]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Next Appointment Quiet Card & Install Action in Sidebar */}
          <div className="space-y-3 border-t border-[#E8E0D5] p-4">
            {nextTodayAppointment ? (
              <button
                type="button"
                onClick={() => setSelectedAppointmentId(nextTodayAppointment.id)}
                className="w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] p-3.5 text-right transition-colors hover:border-[#B85D3B]"
              >
                <div className="text-xs text-[#75675C]">התור הבא היום</div>
                <div className="mt-1 truncate text-sm font-semibold text-[#231B16]">
                  {nextTodayClient?.name || 'לקוחה'}
                </div>
                <div className="mt-0.5 text-xs text-[#9D4A2B] tabular-nums">
                  {formatMinutes(nextTodayAppointment.startMinutes)}–
                  {formatMinutes(
                    nextTodayAppointment.startMinutes + nextTodayAppointment.durationMinutes
                  )}
                </div>
              </button>
            ) : (
              <div className="rounded-lg bg-[#FAF7F2] px-3.5 py-3 text-xs text-[#75675C]">
                אין עוד תורים פתוחים להיום
              </div>
            )}
            <PWAInstallButton variant="compact" />
          </div>
        </aside>

        {/* Main Workspace Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header Bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-[#E8E0D5] bg-white/95 px-4 backdrop-blur-xs sm:h-16 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <span className="font-editorial truncate text-lg font-bold text-[#231B16] lg:hidden">
                {data.settings.salonName}
              </span>
              <h1 className="hidden text-2xl font-bold text-[#231B16] lg:block">
                {activeNavTitle}
              </h1>
            </div>

            <button
              type="button"
              onClick={() => openNewAppointment(selectedDate, undefined, 'appointment')}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#B85D3B] px-4 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#9D4A2B]"
            >
              <Plus className="h-4 w-4" />
              <span>תור חדש</span>
            </button>
          </header>

          {/* Main Content Viewport */}
          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
            {activeTab === 'calendar' && (
              <CalendarView
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                viewMode={calendarViewMode}
                onChangeViewMode={setCalendarViewMode}
                appointments={data.appointments}
                clients={data.clients}
                services={data.services}
                settings={data.settings}
                onCreateAtSlot={(date, startMins, kind) =>
                  openNewAppointment(date, startMins, kind || 'appointment')
                }
                onSelectAppointment={(apt) => setSelectedAppointmentId(apt.id)}
              />
            )}

            {activeTab === 'clients' && (
              <ClientsView
                clients={data.clients}
                appointments={data.appointments}
                services={data.services}
                initialSelectedClientId={focusedClientId}
                onClearInitialClient={() => setFocusedClientId(null)}
                onSaveClient={store.saveClient}
                onDeleteClient={store.deleteClient}
                onBookForClient={(clientId) => {
                  setActiveTab('calendar');
                  openNewAppointment(selectedDate, undefined, 'appointment', clientId);
                }}
                onOpenAppointment={(apt) => setSelectedAppointmentId(apt.id)}
              />
            )}

            {activeTab === 'services' && (
              <ServicesIncomeView
                services={data.services}
                appointments={data.appointments}
                onSaveService={store.saveService}
                onDeleteService={store.deleteService}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                settings={data.settings}
                onSaveSettings={store.updateSettings}
                onExportBackup={store.exportBackup}
                onImportBackup={store.importBackup}
                onClearDemoData={store.clearDemoData}
                onRestoreDemoData={store.restoreDemoData}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Compact Bottom Navigation Bar (<= 64px height) */}
      <nav
        aria-label="ניווט בנייד"
        className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t border-[#E8E0D5] bg-white lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#B85D3B]' : 'text-[#75675C]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Appointment / Break Booking & Editing Drawer */}
      <AppointmentDrawer
        isOpen={bookingOpen}
        onClose={() => {
          setBookingOpen(false);
          setEditingAppointment(null);
        }}
        initialDate={bookingDate}
        initialStartMinutes={bookingStartMinutes}
        initialKind={bookingKind}
        initialClientId={bookingClientId}
        editingAppointment={editingAppointment}
        clients={data.clients}
        services={data.services}
        appointments={data.appointments}
        settings={data.settings}
        onSaveAppointment={(payload) => {
          store.saveAppointment(payload);
          setSelectedDate(payload.date);
        }}
        onQuickAddClient={store.saveClient}
      />

      {/* Appointment Quick-Detail & WhatsApp Drawer */}
      <AppointmentDetailDrawer
        appointment={selectedAppointment}
        client={selectedAppointmentClient}
        services={data.services}
        settings={data.settings}
        onClose={() => setSelectedAppointmentId(null)}
        onEdit={handleEditAppointment}
        onChangeStatus={store.updateAppointmentStatus}
        onDelete={store.deleteAppointment}
        onOpenClient={(clientId) => {
          setFocusedClientId(clientId);
          setActiveTab('clients');
        }}
        onCopiedMessage={() => store.notify('הודעת התזכורת הועתקה ללוח')}
      />

      {/* Toast Feedback Stack */}
      {store.toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 left-4 z-50 flex flex-col gap-2 lg:bottom-6 lg:left-6"
        >
          {store.toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-md ${
                toast.tone === 'error'
                  ? 'border-[#E6B8B3] bg-[#FCEEEB] text-[#B9382C]'
                  : toast.tone === 'info'
                  ? 'border-[#E8E0D5] bg-white text-[#231B16]'
                  : 'border-[#231B16] bg-[#231B16] text-white'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => store.dismissToast(toast.id)}
                aria-label="סגירת הודעה"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
