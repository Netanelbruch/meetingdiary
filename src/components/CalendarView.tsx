import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Plus,
} from 'lucide-react';
import {
  Appointment,
  AppointmentStatus,
  CalendarViewMode,
  Client,
  SalonSettings,
  Service,
  ServiceTone,
} from '../types';
import {
  addDays,
  formatCurrency,
  formatDurationHebrew,
  formatHebrewCompactDate,
  formatHebrewFullDate,
  formatMinutes,
  formatShortNumericDate,
  getDayOfWeek,
  getTodayKey,
  getWeekDates,
  HEBREW_DAY_NAMES,
} from '../utils/dateUtils';

interface CalendarViewProps {
  selectedDate: string;
  onSelectDate: (date: string) => void;
  viewMode: CalendarViewMode;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  appointments: Appointment[];
  clients: Client[];
  services: Service[];
  settings: SalonSettings;
  onCreateAtSlot: (date: string, startMinutes: number, kind?: 'appointment' | 'break') => void;
  onSelectAppointment: (appointment: Appointment) => void;
}

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'מתוכנן',
  confirmed: 'מאושר',
  completed: 'הושלם',
  cancelled: 'בוטל',
};

const STATUS_TEXT_CLASS: Record<AppointmentStatus, string> = {
  scheduled: 'text-[#75675C]',
  confirmed: 'text-[#B85D3B]',
  completed: 'text-[#2F6F4E]',
  cancelled: 'text-[#B9382C]',
};

const TONE_SURFACE_CLASS: Record<ServiceTone, string> = {
  terracotta: 'bg-[#FBF3EE] border-[#E7C6B6] hover:border-[#B85D3B]',
  olive: 'bg-[#F2F7F4] border-[#C7DED0] hover:border-[#2F6F4E]',
  amber: 'bg-[#FDF7EE] border-[#E8D2B1] hover:border-[#B4691E]',
  rose: 'bg-[#FBF2F2] border-[#E6C7C7] hover:border-[#B96262]',
  stone: 'bg-[#F6F2EC] border-[#DDD3C6] hover:border-[#8C7B6B]',
};

const HOUR_HEIGHT_PX = 84; // 1.4px per minute

export const CalendarView: React.FC<CalendarViewProps> = ({
  selectedDate,
  onSelectDate,
  viewMode,
  onChangeViewMode,
  appointments,
  clients,
  services,
  settings,
  onCreateAtSlot,
  onSelectAppointment,
}) => {
  const [showCancelled, setShowCancelled] = useState(false);
  const [nowMinutes, setNowMinutes] = useState(() => {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = getTodayKey();
  const clientMap = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );
  const serviceMap = useMemo(
    () => new Map(services.map((s) => [s.id, s])),
    [services]
  );

  const includeSaturday = settings.workingHours[6]?.enabled ?? false;
  const weekDates = useMemo(
    () => getWeekDates(selectedDate, includeSaturday),
    [selectedDate, includeSaturday]
  );

  const visibleDates = viewMode === 'day' ? [selectedDate] : weekDates;

  const filteredAppointments = useMemo(() => {
    const dateSet = new Set(visibleDates);
    return appointments.filter((a) => {
      if (!dateSet.has(a.date)) return false;
      if (!showCancelled && a.status === 'cancelled') return false;
      return true;
    });
  }, [appointments, visibleDates, showCancelled]);

  // Day/week KPI summary
  const summary = useMemo(() => {
    const active = filteredAppointments.filter(
      (a) => a.kind === 'appointment' && a.status !== 'cancelled'
    );
    const completed = active.filter((a) => a.status === 'completed');
    const breaks = filteredAppointments.filter((a) => a.kind === 'break');
    const expectedIncome = active.reduce((sum, a) => sum + a.price, 0);
    const collectedIncome = completed.reduce((sum, a) => sum + a.price, 0);
    const totalMinutes = active.reduce((sum, a) => sum + a.durationMinutes, 0);
    return {
      count: active.length,
      completedCount: completed.length,
      breaksCount: breaks.length,
      expectedIncome,
      collectedIncome,
      totalMinutes,
    };
  }, [filteredAppointments]);

  const selectedDaySchedule = settings.workingHours[getDayOfWeek(selectedDate)];

  // Compute timeline bounds for Daily view
  const dayBounds = useMemo(() => {
    const dayItems = filteredAppointments.filter((a) => a.date === selectedDate);
    let startMin = selectedDaySchedule?.enabled ? selectedDaySchedule.startMinutes : 9 * 60;
    let endMin = selectedDaySchedule?.enabled ? selectedDaySchedule.endMinutes : 19 * 60;

    for (const item of dayItems) {
      if (item.startMinutes < startMin) startMin = item.startMinutes;
      const itemEnd = item.startMinutes + item.durationMinutes;
      if (itemEnd > endMin) endMin = itemEnd;
    }

    const startHour = Math.max(6, Math.floor(startMin / 60));
    const endHour = Math.min(23, Math.ceil(endMin / 60));
    return {
      startHour,
      endHour: Math.max(startHour + 6, endHour),
    };
  }, [filteredAppointments, selectedDate, selectedDaySchedule]);

  const hoursList = useMemo(() => {
    const list: number[] = [];
    for (let h = dayBounds.startHour; h < dayBounds.endHour; h++) {
      list.push(h);
    }
    return list;
  }, [dayBounds]);

  // Layout overlapping items side-by-side cleanly in day timeline
  const positionedDayItems = useMemo(() => {
    const items = filteredAppointments
      .filter((a) => a.date === selectedDate)
      .sort((a, b) => a.startMinutes - b.startMinutes || b.durationMinutes - a.durationMinutes);

    const columns: Appointment[][] = [];
    const colIndexById = new Map<string, number>();

    for (const item of items) {
      let placed = false;
      for (let c = 0; c < columns.length; c++) {
        const lastInCol = columns[c][columns[c].length - 1];
        if (lastInCol.startMinutes + lastInCol.durationMinutes <= item.startMinutes) {
          columns[c].push(item);
          colIndexById.set(item.id, c);
          placed = true;
          break;
        }
      }
      if (!placed) {
        colIndexById.set(item.id, columns.length);
        columns.push([item]);
      }
    }

    return items.map((item) => {
      const col = colIndexById.get(item.id) ?? 0;
      const itemEnd = item.startMinutes + item.durationMinutes;
      // Find how many concurrent items overlap this item
      const concurrentCols = new Set<number>([col]);
      for (const other of items) {
        const otherEnd = other.startMinutes + other.durationMinutes;
        if (item.startMinutes < otherEnd && itemEnd > other.startMinutes) {
          concurrentCols.add(colIndexById.get(other.id) ?? 0);
        }
      }
      const totalCols = Math.max(1, concurrentCols.size);
      const topPx = ((item.startMinutes - dayBounds.startHour * 60) / 60) * HOUR_HEIGHT_PX;
      const heightPx = Math.max(42, (item.durationMinutes / 60) * HOUR_HEIGHT_PX - 4);
      return { item, col, totalCols, topPx, heightPx };
    });
  }, [filteredAppointments, selectedDate, dayBounds.startHour]);

  const getAppointmentPrimaryTone = (apt: Appointment): ServiceTone => {
    const firstService = apt.serviceIds.map((id) => serviceMap.get(id)).find(Boolean);
    return firstService?.tone ?? 'terracotta';
  };

  const getServicesLabel = (apt: Appointment): string => {
    if (apt.kind === 'break') return apt.breakTitle || 'הפסקה';
    const names = apt.serviceIds
      .map((id) => serviceMap.get(id)?.name)
      .filter((n): n is string => Boolean(n));
    return names.length > 0 ? names.join(' + ') : 'טיפול כללי';
  };

  const handleStepDate = (direction: -1 | 1) => {
    const step = viewMode === 'day' ? 1 : 7;
    onSelectDate(addDays(selectedDate, direction * step));
  };

  const headerDateLabel =
    viewMode === 'day'
      ? formatHebrewFullDate(selectedDate)
      : `${formatHebrewCompactDate(weekDates[0])} – ${formatHebrewCompactDate(
          weekDates[weekDates.length - 1]
        )}`;

  const showNowLine =
    viewMode === 'day' &&
    selectedDate === todayKey &&
    nowMinutes >= dayBounds.startHour * 60 &&
    nowMinutes <= dayBounds.endHour * 60;
  const nowLineTopPx = ((nowMinutes - dayBounds.startHour * 60) / 60) * HOUR_HEIGHT_PX;

  return (
    <div className="space-y-5">
      {/* Toolbar: Date Navigation, View Switch, Quick Break */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-[#E8E0D5] bg-white p-1">
            <button
              type="button"
              onClick={() => handleStepDate(-1)}
              aria-label={viewMode === 'day' ? 'יום קודם' : 'שבוע קודם'}
              className="flex h-9 w-9 items-center justify-center rounded-md text-[#231B16] transition-colors hover:bg-[#FAF7F2]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className={`h-9 rounded-md px-3 text-sm font-medium whitespace-nowrap transition-colors ${
                selectedDate === todayKey
                  ? 'bg-[#F7EBE5] text-[#9D4A2B]'
                  : 'text-[#231B16] hover:bg-[#FAF7F2]'
              }`}
            >
              היום
            </button>
            <button
              type="button"
              onClick={() => handleStepDate(1)}
              aria-label={viewMode === 'day' ? 'יום הבא' : 'שבוע הבא'}
              className="flex h-9 w-9 items-center justify-center rounded-md text-[#231B16] transition-colors hover:bg-[#FAF7F2]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <label className="relative flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm font-medium text-[#231B16] transition-colors hover:border-[#D6C9B9]">
            <CalendarIcon className="h-4 w-4 shrink-0 text-[#75675C]" />
            <span className="truncate max-w-[230px] sm:max-w-none">{headerDateLabel}</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onSelectDate(e.target.value);
              }}
              aria-label="בחירת תאריך"
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-lg border border-[#E8E0D5] bg-[#F4EFE7] p-1">
            <button
              type="button"
              onClick={() => onChangeViewMode('day')}
              className={`h-9 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors ${
                viewMode === 'day'
                  ? 'bg-white text-[#231B16] shadow-xs'
                  : 'text-[#75675C] hover:text-[#231B16]'
              }`}
            >
              תצוגת יום
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('week')}
              className={`h-9 rounded-md px-4 text-sm font-medium whitespace-nowrap transition-colors ${
                viewMode === 'week'
                  ? 'bg-white text-[#231B16] shadow-xs'
                  : 'text-[#75675C] hover:text-[#231B16]'
              }`}
            >
              תצוגת שבוע
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCreateAtSlot(selectedDate, 13 * 60, 'break')}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#231B16] whitespace-nowrap transition-colors hover:bg-[#FAF7F2]"
          >
            <Coffee className="h-4 w-4 text-[#B4691E]" />
            <span>חסימת הפסקה</span>
          </button>
        </div>
      </div>

      {/* Quiet Single-Elevation Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E0D5] bg-white px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div className="flex items-baseline gap-2">
            <span className="text-[#75675C]">{viewMode === 'day' ? 'תורים היום' : 'תורים השבוע'}</span>
            <span className="text-base font-semibold text-[#231B16] tabular-nums">
              {summary.count}
            </span>
          </div>
          <span className="hidden text-[#D6C9B9] sm:inline" aria-hidden="true">·</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[#75675C]">זמן עבודה</span>
            <span className="font-medium text-[#231B16] tabular-nums">
              {summary.totalMinutes > 0 ? formatDurationHebrew(summary.totalMinutes) : 'פנוי'}
            </span>
          </div>
          <span className="hidden text-[#D6C9B9] sm:inline" aria-hidden="true">·</span>
          <div className="flex items-baseline gap-2">
            <span className="text-[#75675C]">הכנסה צפויה</span>
            <span className="font-semibold text-[#231B16] tabular-nums">
              {formatCurrency(summary.expectedIncome)}
            </span>
          </div>
          {summary.collectedIncome > 0 && (
            <>
              <span className="hidden text-[#D6C9B9] sm:inline" aria-hidden="true">·</span>
              <div className="flex items-baseline gap-2">
                <span className="text-[#75675C]">הושלם</span>
                <span className="font-medium text-[#2F6F4E] tabular-nums">
                  {formatCurrency(summary.collectedIncome)}
                </span>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-[#75675C]">
          {viewMode === 'day' && selectedDaySchedule && (
            <span className="tabular-nums">
              {selectedDaySchedule.enabled
                ? `שעות פעילות ${formatMinutes(selectedDaySchedule.startMinutes)}–${formatMinutes(
                    selectedDaySchedule.endMinutes
                  )}`
                : 'יום סגור לפי ההגדרות'}
            </span>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 select-none">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="h-4 w-4 rounded border-[#D6C9B9] accent-[#B85D3B]"
            />
            <span>הצג בוטלים</span>
          </label>
        </div>
      </div>

      {/* Main Calendar Canvas */}
      {viewMode === 'day' ? (
        <div className="overflow-hidden rounded-xl border border-[#E8E0D5] bg-white">
          {!selectedDaySchedule?.enabled && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E0D5] bg-[#FBF3E8] px-5 py-2.5 text-sm text-[#8F5216]">
              <span>יום זה מסומן כיום מנוחה בהגדרות המספרה — עדיין ניתן להוסיף תור חריג בלחיצה.</span>
            </div>
          )}

          <div className="relative flex overflow-x-auto">
            {/* Time Axis (Right side in RTL) */}
            <div className="w-16 shrink-0 border-l border-[#E8E0D5] bg-[#FCF9F5] sm:w-20">
              {hoursList.map((hour) => (
                <div
                  key={hour}
                  style={{ height: `${HOUR_HEIGHT_PX}px` }}
                  className="relative border-b border-[#EFE8DF] px-2 pt-2 text-left text-xs font-medium text-[#75675C] tabular-nums sm:px-3"
                >
                  {formatMinutes(hour * 60)}
                </div>
              ))}
            </div>

            {/* Interactive Slots & Positioned Appointments */}
            <div className="relative min-w-[280px] flex-1">
              {/* Clickable half-hour rows */}
              {hoursList.map((hour) => {
                const slot1 = hour * 60;
                const slot2 = hour * 60 + 30;
                const isSlot1Outside =
                  !selectedDaySchedule?.enabled ||
                  slot1 < selectedDaySchedule.startMinutes ||
                  slot1 >= selectedDaySchedule.endMinutes;
                const isSlot2Outside =
                  !selectedDaySchedule?.enabled ||
                  slot2 < selectedDaySchedule.startMinutes ||
                  slot2 >= selectedDaySchedule.endMinutes;

                return (
                  <div
                    key={hour}
                    style={{ height: `${HOUR_HEIGHT_PX}px` }}
                    className="flex flex-col border-b border-[#EFE8DF]"
                  >
                    <button
                      type="button"
                      onClick={() => onCreateAtSlot(selectedDate, slot1, 'appointment')}
                      className={`group flex flex-1 items-center justify-end px-4 text-xs text-transparent transition-colors hover:bg-[#FAF7F2] hover:text-[#B85D3B] ${
                        isSlot1Outside ? 'bg-[#FAF7F2]/65' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <Plus className="h-3.5 w-3.5" />
                        תור ב-{formatMinutes(slot1)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateAtSlot(selectedDate, slot2, 'appointment')}
                      className={`group flex flex-1 items-center justify-end border-t border-dashed border-[#F2ECE3] px-4 text-xs text-transparent transition-colors hover:bg-[#FAF7F2] hover:text-[#B85D3B] ${
                        isSlot2Outside ? 'bg-[#FAF7F2]/65' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <Plus className="h-3.5 w-3.5" />
                        תור ב-{formatMinutes(slot2)}
                      </span>
                    </button>
                  </div>
                );
              })}

              {/* Current Time Line */}
              {showNowLine && (
                <div
                  style={{ top: `${nowLineTopPx}px` }}
                  className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
                >
                  <div className="h-px flex-1 bg-[#B85D3B]" />
                  <span className="ml-2 rounded bg-[#B85D3B] px-1.5 py-0.5 text-[11px] font-medium text-white tabular-nums">
                    {formatMinutes(nowMinutes)}
                  </span>
                </div>
              )}

              {/* Appointments & Breaks Layer */}
              <div className="pointer-events-none absolute inset-0 px-2.5 sm:px-3.5">
                {positionedDayItems.map(({ item, col, totalCols, topPx, heightPx }) => {
                  const widthPct = 100 / totalCols;
                  const rightPct = col * widthPct;
                  const client = item.clientId ? clientMap.get(item.clientId) : undefined;
                  const isBreak = item.kind === 'break';
                  const isCancelled = item.status === 'cancelled';
                  const toneClass = isBreak
                    ? 'bg-[#F4EFE7] border-[#D6C9B9] hover:border-[#B4691E]'
                    : isCancelled
                    ? 'bg-[#FAF7F2] border-[#E8E0D5] opacity-65'
                    : TONE_SURFACE_CLASS[getAppointmentPrimaryTone(item)];

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectAppointment(item)}
                      style={{
                        top: `${topPx + 2}px`,
                        height: `${heightPx}px`,
                        right: `calc(${rightPct}% + 4px)`,
                        width: `calc(${widthPct}% - 8px)`,
                      }}
                      className={`pointer-events-auto absolute z-10 flex flex-col justify-between overflow-hidden rounded-lg border px-3.5 py-2 text-right transition-colors ${toneClass}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isBreak && <Coffee className="h-3.5 w-3.5 shrink-0 text-[#B4691E]" />}
                            <span
                              className={`truncate text-sm font-semibold text-[#231B16] ${
                                isCancelled ? 'line-through' : ''
                              }`}
                            >
                              {isBreak ? item.breakTitle || 'הפסקה' : client?.name || 'לקוחה'}
                            </span>
                          </div>
                          {!isBreak && (
                            <p className="truncate text-xs text-[#594E46]">
                              {getServicesLabel(item)}
                            </p>
                          )}
                        </div>

                        <div className="shrink-0 text-left">
                          <div className="text-xs font-medium text-[#231B16] tabular-nums">
                            {formatMinutes(item.startMinutes)}–
                            {formatMinutes(item.startMinutes + item.durationMinutes)}
                          </div>
                          {!isBreak && (
                            <div className="text-xs text-[#75675C] tabular-nums">
                              <span className={STATUS_TEXT_CLASS[item.status]}>
                                {STATUS_LABELS[item.status]}
                              </span>
                              <span className="mx-1" aria-hidden="true">·</span>
                              <span>{formatCurrency(item.price)}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {heightPx >= 78 && !isBreak && (client?.colorFormula || item.notes) && (
                        <p className="mt-1 truncate text-xs text-[#75675C]">
                          {item.notes || `צבע: ${client?.colorFormula}`}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {positionedDayItems.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 border-t border-[#E8E0D5] bg-[#FCF9F5] px-6 py-8 text-center">
              <p className="text-sm text-[#75675C]">
                אין עדיין תורים ליום זה. לחצי על כל שעה ביומן או על הכפתור לקביעת תור חדש.
              </p>
              <button
                type="button"
                onClick={() =>
                  onCreateAtSlot(
                    selectedDate,
                    selectedDaySchedule?.enabled ? selectedDaySchedule.startMinutes : 9 * 60,
                    'appointment'
                  )
                }
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#B85D3B] px-4 text-sm font-medium text-white transition-colors hover:bg-[#9D4A2B]"
              >
                <Plus className="h-4 w-4" />
                <span>קביעת תור ראשון להיום</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Weekly Column Grid */
        <div className="overflow-x-auto rounded-xl border border-[#E8E0D5] bg-white">
          <div
            className={`grid min-w-[780px] divide-x divide-x-reverse divide-[#E8E0D5] ${
              includeSaturday ? 'grid-cols-7' : 'grid-cols-6'
            }`}
          >
            {weekDates.map((dateKey) => {
              const dow = getDayOfWeek(dateKey);
              const isToday = dateKey === todayKey;
              const isSelected = dateKey === selectedDate;
              const daySchedule = settings.workingHours[dow];
              const dayItems = filteredAppointments
                .filter((a) => a.date === dateKey)
                .sort((a, b) => a.startMinutes - b.startMinutes);
              const activeCount = dayItems.filter(
                (a) => a.kind === 'appointment' && a.status !== 'cancelled'
              ).length;

              return (
                <div key={dateKey} className="flex min-h-[520px] flex-col">
                  {/* Column Header */}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDate(dateKey);
                      onChangeViewMode('day');
                    }}
                    className={`flex flex-col items-start gap-0.5 border-b border-[#E8E0D5] px-3.5 py-3 text-right transition-colors hover:bg-[#FAF7F2] ${
                      isToday ? 'bg-[#FBF3EE]' : isSelected ? 'bg-[#FAF7F2]' : 'bg-[#FCF9F5]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className={`text-sm font-semibold ${
                          isToday ? 'text-[#B85D3B]' : 'text-[#231B16]'
                        }`}
                      >
                        יום {HEBREW_DAY_NAMES[dow]}
                      </span>
                      <span className="text-xs font-medium text-[#75675C] tabular-nums">
                        {formatShortNumericDate(dateKey)}
                      </span>
                    </div>
                    <span className="text-xs text-[#75675C] tabular-nums">
                      {!daySchedule?.enabled
                        ? 'סגור'
                        : activeCount === 0
                        ? 'פנוי'
                        : `${activeCount} תורים`}
                    </span>
                  </button>

                  {/* Day Appointments Stack */}
                  <div className="flex flex-1 flex-col gap-2 p-2.5">
                    {dayItems.map((item) => {
                      const client = item.clientId ? clientMap.get(item.clientId) : undefined;
                      const isBreak = item.kind === 'break';
                      const isCancelled = item.status === 'cancelled';
                      const toneClass = isBreak
                        ? 'bg-[#F4EFE7] border-[#D6C9B9]'
                        : isCancelled
                        ? 'bg-[#FAF7F2] border-[#E8E0D5] opacity-60'
                        : TONE_SURFACE_CLASS[getAppointmentPrimaryTone(item)];

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectAppointment(item)}
                          className={`w-full rounded-lg border px-2.5 py-2 text-right transition-colors ${toneClass}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-[#75675C] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatMinutes(item.startMinutes)}
                            </span>
                            {!isBreak && (
                              <span className={STATUS_TEXT_CLASS[item.status]}>
                                {STATUS_LABELS[item.status]}
                              </span>
                            )}
                          </div>
                          <div
                            className={`mt-0.5 truncate text-sm font-semibold text-[#231B16] ${
                              isCancelled ? 'line-through' : ''
                            }`}
                          >
                            {isBreak ? item.breakTitle || 'הפסקה' : client?.name || 'לקוחה'}
                          </div>
                          {!isBreak && (
                            <div className="mt-0.5 truncate text-xs text-[#594E46]">
                              {getServicesLabel(item)}
                            </div>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() =>
                        onCreateAtSlot(
                          dateKey,
                          daySchedule?.enabled ? daySchedule.startMinutes : 9 * 60,
                          'appointment'
                        )
                      }
                      className="mt-auto flex h-9 items-center justify-center gap-1 rounded-lg border border-dashed border-[#DFD5C8] text-xs font-medium text-[#75675C] transition-colors hover:border-[#B85D3B] hover:bg-[#FAF7F2] hover:text-[#B85D3B]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>תור חדש</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
