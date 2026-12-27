import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Coffee, UserPlus, X } from 'lucide-react';
import {
  Appointment,
  AppointmentKind,
  AppointmentStatus,
  Client,
  SalonSettings,
  Service,
} from '../types';
import {
  findOverlappingAppointments,
  formatCurrency,
  formatDurationHebrew,
  formatMinutes,
  getDayOfWeek,
  getTimeOptions,
} from '../utils/dateUtils';

interface AppointmentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  initialStartMinutes: number;
  initialKind: AppointmentKind;
  initialClientId?: string;
  editingAppointment?: Appointment | null;
  clients: Client[];
  services: Service[];
  appointments: Appointment[];
  settings: SalonSettings;
  onSaveAppointment: (payload: Omit<Appointment, 'id' | 'createdAt'> & { id?: string }) => void;
  onQuickAddClient: (payload: Omit<Client, 'id' | 'createdAt'>) => string;
}

const DURATION_PRESETS = [15, 30, 45, 60, 75, 90, 120, 150, 180];

export const AppointmentDrawer: React.FC<AppointmentDrawerProps> = ({
  isOpen,
  onClose,
  initialDate,
  initialStartMinutes,
  initialKind,
  initialClientId,
  editingAppointment,
  clients,
  services,
  appointments,
  settings,
  onSaveAppointment,
  onQuickAddClient,
}) => {
  const [kind, setKind] = useState<AppointmentKind>(initialKind);
  const [date, setDate] = useState(initialDate);
  const [startMinutes, setStartMinutes] = useState(initialStartMinutes);
  const [clientId, setClientId] = useState(initialClientId || '');
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [price, setPrice] = useState(0);
  const [status, setStatus] = useState<AppointmentStatus>('scheduled');
  const [notes, setNotes] = useState('');
  const [breakTitle, setBreakTitle] = useState('הפסקת צהריים');
  const [error, setError] = useState('');

  // Quick add new client inline
  const [addingClient, setAddingClient] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newClientFormula, setNewClientFormula] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setAddingClient(false);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientFormula('');

    if (editingAppointment) {
      setKind(editingAppointment.kind);
      setDate(editingAppointment.date);
      setStartMinutes(editingAppointment.startMinutes);
      setClientId(editingAppointment.clientId || '');
      setSelectedServiceIds(editingAppointment.serviceIds);
      setDurationMinutes(editingAppointment.durationMinutes);
      setPrice(editingAppointment.price);
      setStatus(editingAppointment.status);
      setNotes(editingAppointment.notes);
      setBreakTitle(editingAppointment.breakTitle || 'הפסקה');
    } else {
      setKind(initialKind);
      setDate(initialDate);
      setStartMinutes(initialStartMinutes);
      setClientId(initialClientId || clients[0]?.id || '');
      const defaultSrv = services[0];
      if (initialKind === 'appointment' && defaultSrv) {
        setSelectedServiceIds([defaultSrv.id]);
        setDurationMinutes(defaultSrv.durationMinutes);
        setPrice(defaultSrv.price);
      } else {
        setSelectedServiceIds([]);
        setDurationMinutes(initialKind === 'break' ? 45 : 45);
        setPrice(0);
      }
      setStatus('scheduled');
      setNotes('');
      setBreakTitle('הפסקת צהריים');
    }
  }, [
    isOpen,
    editingAppointment,
    initialDate,
    initialStartMinutes,
    initialKind,
    initialClientId,
    clients,
    services,
  ]);

  const timeOptions = useMemo(
    () => getTimeOptions(7 * 60, 22 * 60, settings.slotStepMinutes),
    [settings.slotStepMinutes]
  );

  const overlapping = useMemo(() => {
    if (!isOpen) return [];
    return findOverlappingAppointments(
      appointments,
      date,
      startMinutes,
      durationMinutes,
      editingAppointment?.id
    );
  }, [isOpen, appointments, date, startMinutes, durationMinutes, editingAppointment?.id]);

  const daySchedule = settings.workingHours[getDayOfWeek(date)];
  const isOutsideWorkingHours = useMemo(() => {
    if (!daySchedule) return false;
    if (!daySchedule.enabled) return true;
    return (
      startMinutes < daySchedule.startMinutes ||
      startMinutes + durationMinutes > daySchedule.endMinutes
    );
  }, [daySchedule, startMinutes, durationMinutes]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId),
    [clients, clientId]
  );

  const clientNameMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c.name])),
    [clients]
  );

  if (!isOpen) return null;

  const toggleService = (service: Service) => {
    const exists = selectedServiceIds.includes(service.id);
    const nextIds = exists
      ? selectedServiceIds.filter((id) => id !== service.id)
      : [...selectedServiceIds, service.id];
    setSelectedServiceIds(nextIds);

    const chosen = services.filter((s) => nextIds.includes(s.id));
    if (chosen.length > 0) {
      setDurationMinutes(chosen.reduce((sum, s) => sum + s.durationMinutes, 0));
      setPrice(chosen.reduce((sum, s) => sum + s.price, 0));
    }
  };

  const handleSaveNewClient = () => {
    if (!newClientName.trim()) {
      setError('יש להזין שם ללקוחה החדשה');
      return;
    }
    const createdId = onQuickAddClient({
      name: newClientName.trim(),
      phone: newClientPhone.trim(),
      colorFormula: newClientFormula.trim(),
      notes: '',
    });
    setClientId(createdId);
    setAddingClient(false);
    setNewClientName('');
    setNewClientPhone('');
    setNewClientFormula('');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (kind === 'break') {
      if (!breakTitle.trim()) {
        setError('יש להזין כותרת להפסקה או לחסימה');
        return;
      }
      onSaveAppointment({
        id: editingAppointment?.id,
        kind: 'break',
        breakTitle: breakTitle.trim(),
        serviceIds: [],
        date,
        startMinutes,
        durationMinutes: Math.max(15, durationMinutes),
        price: 0,
        status: 'scheduled',
        notes: notes.trim(),
      });
      onClose();
      return;
    }

    let finalClientId = clientId;
    if (addingClient) {
      if (!newClientName.trim()) {
        setError('יש להזין שם לקוחה או לבחור לקוחה מהרשימה');
        return;
      }
      finalClientId = onQuickAddClient({
        name: newClientName.trim(),
        phone: newClientPhone.trim(),
        colorFormula: newClientFormula.trim(),
        notes: '',
      });
    }

    if (!finalClientId) {
      setError('יש לבחור לקוחה או להוסיף לקוחה חדשה');
      return;
    }

    onSaveAppointment({
      id: editingAppointment?.id,
      kind: 'appointment',
      clientId: finalClientId,
      serviceIds: selectedServiceIds,
      date,
      startMinutes,
      durationMinutes: Math.max(15, durationMinutes),
      price: Math.max(0, Number(price) || 0),
      status,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#231B16]/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editingAppointment ? 'עריכת תור' : 'קביעת תור חדש'}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-lg flex-col bg-[#FAF7F2] shadow-xl"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E8E0D5] bg-white px-6 py-4">
          <h2 className="text-xl font-bold text-[#231B16]">
            {editingAppointment
              ? kind === 'break'
                ? 'עריכת הפסקה'
                : 'עריכת תור'
              : kind === 'break'
              ? 'חסימת זמן / הפסקה'
              : 'קביעת תור חדש'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#75675C] transition-colors hover:bg-[#FAF7F2] hover:text-[#231B16]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Kind Switch */}
            {!editingAppointment && (
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[#E8E0D5] bg-[#F4EFE7] p-1">
                <button
                  type="button"
                  onClick={() => setKind('appointment')}
                  className={`h-10 rounded-md text-sm font-medium transition-colors ${
                    kind === 'appointment'
                      ? 'bg-white text-[#231B16] shadow-xs'
                      : 'text-[#75675C] hover:text-[#231B16]'
                  }`}
                >
                  תור ללקוחה
                </button>
                <button
                  type="button"
                  onClick={() => setKind('break')}
                  className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors ${
                    kind === 'break'
                      ? 'bg-white text-[#231B16] shadow-xs'
                      : 'text-[#75675C] hover:text-[#231B16]'
                  }`}
                >
                  <Coffee className="h-4 w-4 text-[#B4691E]" />
                  <span>חסימת הפסקה</span>
                </button>
              </div>
            )}

            {/* Warnings */}
            {overlapping.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#E6C99E] bg-[#FBF3E8] px-4 py-3 text-sm text-[#8F5216]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">שים לב: קיימת חפיפה בשעות אלה</div>
                  <div className="mt-0.5 text-xs">
                    {overlapping
                      .map((o) => {
                        const title =
                          o.kind === 'break'
                            ? o.breakTitle || 'הפסקה'
                            : clientNameMap.get(o.clientId || '') || 'לקוחה';
                        return `${title} (${formatMinutes(o.startMinutes)}–${formatMinutes(
                          o.startMinutes + o.durationMinutes
                        )})`;
                      })
                      .join(' · ')}
                  </div>
                </div>
              </div>
            )}

            {isOutsideWorkingHours && (
              <div className="rounded-lg border border-[#E8E0D5] bg-white px-4 py-2.5 text-xs text-[#75675C]">
                השעה שנבחרה חורגת משעות הפעילות הרגילות של היום (עדיין ניתן לשמור).
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-[#E6B8B3] bg-[#FCEEEB] px-4 py-2.5 text-sm text-[#B9382C]">
                {error}
              </div>
            )}

            {/* Date & Start Time */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#231B16]">תאריך</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                  שעת התחלה
                </label>
                <select
                  value={startMinutes}
                  onChange={(e) => setStartMinutes(Number(e.target.value))}
                  className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16] tabular-nums"
                >
                  {timeOptions.map((m) => (
                    <option key={m} value={m}>
                      {formatMinutes(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {kind === 'break' ? (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    סיבת החסימה / הפסקה
                  </label>
                  <input
                    type="text"
                    value={breakTitle}
                    onChange={(e) => setBreakTitle(e.target.value)}
                    placeholder="למשל: הפסקת צהריים, סידורים, סדנה"
                    className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    משך החסימה ({formatDurationHebrew(durationMinutes)})
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[30, 45, 60, 90, 120, 180].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDurationMinutes(mins)}
                        className={`h-9 rounded-lg border px-3 text-xs font-medium tabular-nums transition-colors ${
                          durationMinutes === mins
                            ? 'border-[#B85D3B] bg-[#F7EBE5] text-[#9D4A2B]'
                            : 'border-[#E8E0D5] bg-white text-[#231B16] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {formatDurationHebrew(mins)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Client Selection or Quick Create */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-sm font-medium text-[#231B16]">לקוחה</label>
                    <button
                      type="button"
                      onClick={() => setAddingClient((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#B85D3B] hover:text-[#9D4A2B]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{addingClient ? 'בחירה מלקוחות קיימות' : 'לקוחה חדשה'}</span>
                    </button>
                  </div>

                  {!addingClient ? (
                    <div className="space-y-2">
                      <select
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                      >
                        <option value="">בחרי לקוחה...</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.phone ? `(${c.phone})` : ''}
                          </option>
                        ))}
                      </select>

                      {selectedClient?.colorFormula && (
                        <div className="rounded-lg border border-[#E8E0D5] bg-white px-3.5 py-2.5 text-xs text-[#594E46]">
                          <span className="font-semibold text-[#231B16]">נוסחת צבע שמורה: </span>
                          {selectedClient.colorFormula}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5 rounded-lg border border-[#E8E0D5] bg-white p-4">
                      <input
                        type="text"
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        placeholder="שם מלא *"
                        className="h-10 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3 text-sm text-[#231B16]"
                      />
                      <input
                        type="tel"
                        value={newClientPhone}
                        onChange={(e) => setNewClientPhone(e.target.value)}
                        placeholder="טלפון נייד (למשל 054-1234567)"
                        className="h-10 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3 text-sm text-[#231B16]"
                      />
                      <input
                        type="text"
                        value={newClientFormula}
                        onChange={(e) => setNewClientFormula(e.target.value)}
                        placeholder="נוסחת צבע / העדפה (אופציונלי)"
                        className="h-10 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3 text-sm text-[#231B16]"
                      />
                      <button
                        type="button"
                        onClick={handleSaveNewClient}
                        className="h-9 rounded-lg bg-[#231B16] px-3.5 text-xs font-medium text-white hover:bg-[#3A2E27]"
                      >
                        שמור ובחר לקוחה
                      </button>
                    </div>
                  )}
                </div>

                {/* Multi-Service Selector */}
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    טיפולים שנבחרו
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {services.map((srv) => {
                      const active = selectedServiceIds.includes(srv.id);
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => toggleService(srv)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-right transition-colors ${
                            active
                              ? 'border-[#B85D3B] bg-[#F7EBE5]'
                              : 'border-[#E8E0D5] bg-white hover:border-[#D6C9B9]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#231B16]">
                              {srv.name}
                            </div>
                            <div className="text-xs text-[#75675C] tabular-nums">
                              {formatDurationHebrew(srv.durationMinutes)} ·{' '}
                              {formatCurrency(srv.price)}
                            </div>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0 text-[#B85D3B]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration, Price & Status */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                      משך (דקות)
                    </label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3 text-sm text-[#231B16] tabular-nums"
                    >
                      {!DURATION_PRESETS.includes(durationMinutes) && (
                        <option value={durationMinutes}>
                          {durationMinutes} דק׳ ({formatDurationHebrew(durationMinutes)})
                        </option>
                      )}
                      {DURATION_PRESETS.map((m) => (
                        <option key={m} value={m}>
                          {m} דק׳ ({formatDurationHebrew(m)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                      מחיר (₪)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5}
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">סטטוס</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        ['scheduled', 'מתוכנן'],
                        ['confirmed', 'מאושר'],
                        ['completed', 'הושלם'],
                        ['cancelled', 'בוטל'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setStatus(val)}
                        className={`h-10 rounded-lg border text-xs font-medium transition-colors ${
                          status === val
                            ? 'border-[#B85D3B] bg-[#F7EBE5] text-[#9D4A2B]'
                            : 'border-[#E8E0D5] bg-white text-[#594E46] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Notes */}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                הערה לביקור (אופציונלי)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="הערות מיוחדות לתור זה..."
                className="w-full rounded-lg border border-[#E8E0D5] bg-white p-3 text-sm text-[#231B16]"
              />
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-[#E8E0D5] bg-white px-6 py-4">
            <div className="text-xs text-[#75675C] tabular-nums">
              <span>
                {formatMinutes(startMinutes)}–{formatMinutes(startMinutes + durationMinutes)}
              </span>
              {kind === 'appointment' && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="font-semibold text-[#231B16]">{formatCurrency(price)}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-11 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#594E46] transition-colors hover:bg-[#FAF7F2]"
              >
                ביטול
              </button>
              <button
                type="submit"
                className="h-11 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#9D4A2B]"
              >
                {editingAppointment ? 'שמירת שינויים' : 'שמירה ביומן'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
