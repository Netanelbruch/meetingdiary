import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { Appointment, Service, ServiceCategory, ServiceTone } from '../types';
import {
  addDays,
  formatCurrency,
  formatDurationHebrew,
  getTodayKey,
  getWeekStartSunday,
} from '../utils/dateUtils';

interface ServicesIncomeViewProps {
  services: Service[];
  appointments: Appointment[];
  onSaveService: (payload: Omit<Service, 'id'> & { id?: string }) => void;
  onDeleteService: (id: string) => void;
}

type IncomePeriod = 'today' | 'week' | 'month' | 'all';

const CATEGORIES: ServiceCategory[] = ['תספורת', 'צבע וגוונים', 'עיצוב ופן', 'טיפולים'];

const TONE_OPTIONS: { value: ServiceTone; label: string; swatchClass: string }[] = [
  { value: 'terracotta', label: 'טרקוטה', swatchClass: 'bg-[#B85D3B]' },
  { value: 'amber', label: 'ענבר חם', swatchClass: 'bg-[#B4691E]' },
  { value: 'olive', label: 'זית רגוע', swatchClass: 'bg-[#2F6F4E]' },
  { value: 'rose', label: 'ורד עתיק', swatchClass: 'bg-[#B96262]' },
  { value: 'stone', label: 'אבן טבעית', swatchClass: 'bg-[#8C7B6B]' },
];

export const ServicesIncomeView: React.FC<ServicesIncomeViewProps> = ({
  services,
  appointments,
  onSaveService,
  onDeleteService,
}) => {
  const [period, setPeriod] = useState<IncomePeriod>('month');
  const [categoryFilter, setCategoryFilter] = useState<ServiceCategory | 'all'>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Service form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('תספורת');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [price, setPrice] = useState(150);
  const [tone, setTone] = useState<ServiceTone>('terracotta');
  const [formError, setFormError] = useState('');

  const todayKey = getTodayKey();
  const weekStart = getWeekStartSunday(todayKey);
  const weekEnd = addDays(weekStart, 6);
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM

  const periodAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (a.kind !== 'appointment' || a.status === 'cancelled') return false;
      if (period === 'today') return a.date === todayKey;
      if (period === 'week') return a.date >= weekStart && a.date <= weekEnd;
      if (period === 'month') return a.date.startsWith(monthPrefix);
      return true;
    });
  }, [appointments, period, todayKey, weekStart, weekEnd, monthPrefix]);

  const incomeStats = useMemo(() => {
    const completed = periodAppointments.filter((a) => a.status === 'completed');
    const collected = completed.reduce((sum, a) => sum + a.price, 0);
    const projected = periodAppointments.reduce((sum, a) => sum + a.price, 0);
    const avgTicket =
      periodAppointments.length > 0 ? projected / periodAppointments.length : 0;

    // Breakdown by service
    const serviceMap = new Map(services.map((s) => [s.id, s]));
    const byService = new Map<string, { name: string; count: number; total: number }>();

    for (const apt of periodAppointments) {
      if (apt.serviceIds.length === 0) {
        const entry = byService.get('__custom') || { name: 'טיפול מותאם', count: 0, total: 0 };
        entry.count += 1;
        entry.total += apt.price;
        byService.set('__custom', entry);
        continue;
      }
      const catalogSum = apt.serviceIds.reduce(
        (sum, id) => sum + (serviceMap.get(id)?.price ?? 0),
        0
      );
      for (const id of apt.serviceIds) {
        const srv = serviceMap.get(id);
        const srvName = srv?.name || 'טיפול שהוסר';
        const share =
          catalogSum > 0
            ? (apt.price * (srv?.price ?? 0)) / catalogSum
            : apt.price / apt.serviceIds.length;
        const entry = byService.get(id) || { name: srvName, count: 0, total: 0 };
        entry.count += 1;
        entry.total += share;
        byService.set(id, entry);
      }
    }

    const breakdown = Array.from(byService.values()).sort((a, b) => b.total - a.total);

    return {
      collected,
      projected,
      completedCount: completed.length,
      totalCount: periodAppointments.length,
      avgTicket,
      breakdown,
    };
  }, [periodAppointments, services]);

  const filteredServices = useMemo(() => {
    if (categoryFilter === 'all') return services;
    return services.filter((s) => s.category === categoryFilter);
  }, [services, categoryFilter]);

  const openCreateForm = () => {
    setEditingService(null);
    setName('');
    setCategory('תספורת');
    setDurationMinutes(45);
    setPrice(150);
    setTone('terracotta');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (srv: Service) => {
    setEditingService(srv);
    setName(srv.name);
    setCategory(srv.category);
    setDurationMinutes(srv.durationMinutes);
    setPrice(srv.price);
    setTone(srv.tone);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('יש להזין שם לטיפול');
      return;
    }
    onSaveService({
      id: editingService?.id,
      name: name.trim(),
      category,
      durationMinutes: Math.max(10, Number(durationMinutes) || 30),
      price: Math.max(0, Number(price) || 0),
      tone,
    });
    setFormOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Income Summary */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#231B16]">סיכום הכנסות ותורים</h2>
            <p className="text-sm text-[#75675C]">
              חישוב אוטומטי מתוך התורים ביומן (לא כולל תורים שבוטלו)
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-[#E8E0D5] bg-[#F4EFE7] p-1 self-start">
            {(
              [
                ['today', 'היום'],
                ['week', 'השבוע'],
                ['month', 'החודש'],
                ['all', 'הכל'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`h-9 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  period === key
                    ? 'bg-white text-[#231B16] shadow-xs'
                    : 'text-[#75675C] hover:text-[#231B16]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Single-Elevation 4-column Metric Strip */}
        <div className="grid grid-cols-2 divide-y divide-[#E8E0D5] overflow-hidden rounded-xl border border-[#E8E0D5] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 sm:divide-x-reverse">
          <div className="px-5 py-4">
            <div className="text-xs text-[#75675C]">הכנסה שהושלמה</div>
            <div className="mt-1 text-2xl font-bold text-[#2F6F4E] tabular-nums">
              {formatCurrency(incomeStats.collected)}
            </div>
            <div className="mt-0.5 text-xs text-[#75675C] tabular-nums">
              {incomeStats.completedCount} תורים הושלמו
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs text-[#75675C]">סה״כ צפוי בתקופה</div>
            <div className="mt-1 text-2xl font-bold text-[#231B16] tabular-nums">
              {formatCurrency(incomeStats.projected)}
            </div>
            <div className="mt-0.5 text-xs text-[#75675C] tabular-nums">
              כולל תורים עתידיים ומאושרים
            </div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs text-[#75675C]">תורים פעילים</div>
            <div className="mt-1 text-2xl font-bold text-[#231B16] tabular-nums">
              {incomeStats.totalCount}
            </div>
            <div className="mt-0.5 text-xs text-[#75675C]">בפרק הזמן שנבחר</div>
          </div>

          <div className="px-5 py-4">
            <div className="text-xs text-[#75675C]">ממוצע לביקור</div>
            <div className="mt-1 text-2xl font-bold text-[#231B16] tabular-nums">
              {formatCurrency(incomeStats.avgTicket)}
            </div>
            <div className="mt-0.5 text-xs text-[#75675C]">לפי תורים פעילים</div>
          </div>
        </div>

        {/* Service Breakdown Table */}
        {incomeStats.breakdown.length > 0 && (
          <div className="overflow-hidden rounded-xl border border-[#E8E0D5] bg-white">
            <div className="border-b border-[#E8E0D5] bg-[#FCF9F5] px-5 py-3 text-xs font-medium text-[#75675C]">
              פילוח לפי סוג טיפול
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#F0E9DF] text-xs text-[#75675C]">
                    <th className="px-5 py-2.5 text-right font-medium">טיפול</th>
                    <th className="px-5 py-2.5 text-left font-medium">כמות</th>
                    <th className="px-5 py-2.5 text-left font-medium">הכנסה</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9DF]">
                  {incomeStats.breakdown.map((row) => (
                    <tr key={row.name} className="hover:bg-[#FAF7F2]">
                      <td className="px-5 py-3 font-medium text-[#231B16]">{row.name}</td>
                      <td className="px-5 py-3 text-left text-[#75675C] tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-5 py-3 text-left font-semibold text-[#231B16] tabular-nums">
                        {formatCurrency(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Service Catalog */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#231B16]">מחירון טיפולים ומשכי זמן</h2>
            <p className="text-sm text-[#75675C]">
              בחירת טיפול ביומן ממלאת אוטומטית את משך הזמן והמחיר מהרשימה הזו
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#9D4A2B]"
          >
            <Plus className="h-4 w-4" />
            <span>הוספת טיפול</span>
          </button>
        </div>

        {/* Category Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`h-9 rounded-lg px-3.5 text-sm font-medium transition-colors ${
              categoryFilter === 'all'
                ? 'bg-[#231B16] text-white'
                : 'border border-[#E8E0D5] bg-white text-[#594E46] hover:bg-[#FAF7F2]'
            }`}
          >
            הכל ({services.length})
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`h-9 rounded-lg px-3.5 text-sm font-medium transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#231B16] text-white'
                  : 'border border-[#E8E0D5] bg-white text-[#594E46] hover:bg-[#FAF7F2]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Services Table */}
        <div className="overflow-hidden rounded-xl border border-[#E8E0D5] bg-white">
          {filteredServices.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#75675C]">
              אין טיפולים בקטגוריה זו. לחצי על &quot;הוספת טיפול&quot; כדי ליצור טיפול חדש.
            </div>
          ) : (
            <div className="divide-y divide-[#F0E9DF]">
              {filteredServices.map((srv) => {
                const toneInfo = TONE_OPTIONS.find((t) => t.value === srv.tone);
                return (
                  <div
                    key={srv.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAF7F2]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-3 w-3 shrink-0 rounded-xs ${
                          toneInfo?.swatchClass || 'bg-[#B85D3B]'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[#231B16]">
                          {srv.name}
                        </div>
                        <div className="text-xs text-[#75675C] tabular-nums">
                          <span>{srv.category}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{formatDurationHebrew(srv.durationMinutes)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-base font-semibold text-[#231B16] tabular-nums">
                        {formatCurrency(srv.price)}
                      </span>

                      {confirmDeleteId === srv.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 rounded-md border border-[#E8E0D5] bg-white px-2.5 text-xs text-[#231B16]"
                          >
                            ביטול
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteService(srv.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 rounded-md bg-[#B9382C] px-2.5 text-xs font-medium text-white"
                          >
                            מחיקה
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditForm(srv)}
                            aria-label={`עריכת ${srv.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#75675C] transition-colors hover:bg-white hover:text-[#231B16]"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(srv.id)}
                            aria-label={`מחיקת ${srv.name}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#75675C] transition-colors hover:bg-[#FCEEEB] hover:text-[#B9382C]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Service Form Drawer */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#231B16]/35 backdrop-blur-[1px]"
          onClick={() => setFormOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingService ? 'עריכת טיפול' : 'הוספת טיפול חדש'}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-[#FAF7F2] shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8E0D5] bg-white px-6 py-4">
              <h2 className="text-xl font-bold text-[#231B16]">
                {editingService ? 'עריכת טיפול' : 'הוספת טיפול למחירון'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="סגירה"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#75675C] hover:bg-[#FAF7F2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-lg border border-[#E6B8B3] bg-[#FCEEEB] px-3.5 py-2.5 text-sm text-[#B9382C]">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    שם הטיפול *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="למשל: צבע שורש ופן"
                    className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    קטגוריה
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                    className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                      משך (דקות)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={360}
                      step={5}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16] tabular-nums"
                    />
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
                  <label className="mb-2 block text-sm font-medium text-[#231B16]">
                    גוון תצוגה ביומן
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {TONE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTone(opt.value)}
                        className={`flex h-10 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                          tone === opt.value
                            ? 'border-[#B85D3B] bg-[#F7EBE5] text-[#231B16]'
                            : 'border-[#E8E0D5] bg-white text-[#594E46] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <span className={`h-3 w-3 rounded-xs ${opt.swatchClass}`} />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E8E0D5] bg-white px-6 py-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-11 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#594E46]"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white hover:bg-[#9D4A2B]"
                >
                  {editingService ? 'שמירת שינויים' : 'הוספה למחירון'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
