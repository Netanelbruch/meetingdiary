import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  ExternalLink,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Appointment, Client, Service } from '../types';
import {
  formatCurrency,
  formatHebrewCompactDate,
  formatMinutes,
  getTodayKey,
} from '../utils/dateUtils';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../utils/whatsapp';

interface ClientsViewProps {
  clients: Client[];
  appointments: Appointment[];
  services: Service[];
  initialSelectedClientId?: string | null;
  onClearInitialClient: () => void;
  onSaveClient: (payload: Omit<Client, 'id' | 'createdAt'> & { id?: string }) => string;
  onDeleteClient: (id: string) => void;
  onBookForClient: (clientId: string) => void;
  onOpenAppointment: (appointment: Appointment) => void;
}

const STATUS_LABELS: Record<Appointment['status'], string> = {
  scheduled: 'מתוכנן',
  confirmed: 'מאושר',
  completed: 'הושלם',
  cancelled: 'בוטל',
};

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  appointments,
  services,
  initialSelectedClientId,
  onClearInitialClient,
  onSaveClient,
  onDeleteClient,
  onBookForClient,
  onOpenAppointment,
}) => {
  const [search, setSearch] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string | null>(
    initialSelectedClientId || clients[0]?.id || null
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [colorFormula, setColorFormula] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (initialSelectedClientId) {
      setSelectedClientId(initialSelectedClientId);
      onClearInitialClient();
    }
  }, [initialSelectedClientId, onClearInitialClient]);

  useEffect(() => {
    if (selectedClientId && !clients.some((c) => c.id === selectedClientId)) {
      setSelectedClientId(clients[0]?.id || null);
    }
  }, [clients, selectedClientId]);

  const serviceMap = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.colorFormula.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) || null,
    [clients, selectedClientId]
  );

  const clientVisits = useMemo(() => {
    if (!selectedClient) return [];
    return appointments
      .filter((a) => a.kind === 'appointment' && a.clientId === selectedClient.id)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.startMinutes - a.startMinutes;
      });
  }, [appointments, selectedClient]);

  const clientStatsMap = useMemo(() => {
    const map = new Map<string, { visits: number; lastDate: string | null }>();
    for (const apt of appointments) {
      if (apt.kind !== 'appointment' || !apt.clientId || apt.status === 'cancelled') continue;
      const cur = map.get(apt.clientId) || { visits: 0, lastDate: null };
      cur.visits += 1;
      if (!cur.lastDate || apt.date > cur.lastDate) cur.lastDate = apt.date;
      map.set(apt.clientId, cur);
    }
    return map;
  }, [appointments]);

  const openCreateForm = () => {
    setEditingClient(null);
    setName('');
    setPhone('');
    setColorFormula('');
    setNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditForm = (client: Client) => {
    setEditingClient(client);
    setName(client.name);
    setPhone(client.phone);
    setColorFormula(client.colorFormula);
    setNotes(client.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmitClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('יש להזין את שם הלקוחה');
      return;
    }
    const savedId = onSaveClient({
      id: editingClient?.id,
      name: name.trim(),
      phone: phone.trim(),
      colorFormula: colorFormula.trim(),
      notes: notes.trim(),
    });
    setSelectedClientId(savedId);
    setFormOpen(false);
  };

  const todayKey = getTodayKey();
  const completedRevenueForClient = clientVisits
    .filter((v) => v.status === 'completed')
    .reduce((sum, v) => sum + v.price, 0);

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#75675C]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חיפוש לפי שם, טלפון או נוסחת צבע..."
            className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white pr-10 pl-4 text-sm text-[#231B16] placeholder:text-[#9A8C80]"
          />
        </div>

        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#9D4A2B]"
        >
          <Plus className="h-4 w-4" />
          <span>לקוחה חדשה</span>
        </button>
      </div>

      {clients.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[#E8E0D5] bg-white px-6 py-16 text-center">
          <h3 className="text-lg font-semibold text-[#231B16]">עדיין אין לקוחות רשומות</h3>
          <p className="max-w-md text-sm text-[#75675C]">
            הוסיפי את הלקוחות הקבועות שלך כדי לשמור להן טלפון, נוסחת צבע והיסטוריית ביקורים מסודרת.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-2 inline-flex h-11 items-center gap-2 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white hover:bg-[#9D4A2B]"
          >
            <Plus className="h-4 w-4" />
            <span>הוספת לקוחה ראשונה</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Client List (Right Column in RTL) */}
          <div className="overflow-hidden rounded-xl border border-[#E8E0D5] bg-white lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[#E8E0D5] bg-[#FCF9F5] px-4 py-3 text-xs font-medium text-[#75675C]">
              <span>רשימת לקוחות</span>
              <span className="tabular-nums">{filteredClients.length} רשומות</span>
            </div>

            {filteredClients.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-[#75675C]">
                לא נמצאו לקוחות התואמות לחיפוש &quot;{search}&quot;.
              </div>
            ) : (
              <div className="divide-y divide-[#F0E9DF] max-h-[620px] overflow-y-auto">
                {filteredClients.map((client) => {
                  const isActive = client.id === selectedClientId;
                  const stats = clientStatsMap.get(client.id);
                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => {
                        setSelectedClientId(client.id);
                        setConfirmDeleteId(null);
                      }}
                      className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-right transition-colors ${
                        isActive ? 'bg-[#FBF3EE]' : 'bg-white hover:bg-[#FAF7F2]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`truncate text-sm font-semibold ${
                            isActive ? 'text-[#9D4A2B]' : 'text-[#231B16]'
                          }`}
                        >
                          {client.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#75675C] tabular-nums">
                          {client.phone ? formatPhoneDisplay(client.phone) : 'ללא טלפון'}
                          {stats && stats.visits > 0 && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span>{stats.visits} ביקורים</span>
                            </>
                          )}
                        </div>
                        {client.colorFormula && (
                          <p className="mt-1 truncate text-xs text-[#594E46]">
                            צבע: {client.colorFormula}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Client Detail Card (Left Column in RTL) */}
          <div className="lg:col-span-7">
            {selectedClient ? (
              <div className="rounded-xl border border-[#E8E0D5] bg-white">
                {/* Client Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E0D5] px-6 py-5">
                  <div>
                    <h2 className="text-2xl font-bold text-[#231B16]">{selectedClient.name}</h2>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#75675C]">
                      {selectedClient.phone && (
                        <a
                          href={`tel:${selectedClient.phone.replace(/\D/g, '')}`}
                          className="inline-flex items-center gap-1.5 font-medium text-[#231B16] tabular-nums hover:text-[#B85D3B]"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#75675C]" />
                          {formatPhoneDisplay(selectedClient.phone)}
                        </a>
                      )}
                      <span className="tabular-nums">
                        {clientVisits.filter((v) => v.status !== 'cancelled').length} תורים
                      </span>
                      {completedRevenueForClient > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            סה״כ ביקורים שהושלמו {formatCurrency(completedRevenueForClient)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onBookForClient(selectedClient.id)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#B85D3B] px-4 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-[#9D4A2B]"
                    >
                      <CalendarPlus className="h-4 w-4" />
                      <span>קביעת תור</span>
                    </button>
                    {selectedClient.phone && (
                      <a
                        href={buildWhatsAppUrl(
                          selectedClient.phone,
                          `היי ${selectedClient.name.split(' ')[0]}, מה שלומך?`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm font-medium text-[#2F6F4E] whitespace-nowrap transition-colors hover:bg-[#ECF4EF]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>ווטסאפ</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedClient)}
                      aria-label="עריכת פרטי לקוחה"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#E8E0D5] bg-white px-3 text-sm font-medium text-[#231B16] transition-colors hover:bg-[#FAF7F2]"
                    >
                      <Edit3 className="h-4 w-4" />
                      <span>עריכה</span>
                    </button>
                  </div>
                </div>

                {/* Color Formula & Preferences */}
                <div className="space-y-4 border-b border-[#E8E0D5] px-6 py-5">
                  <div>
                    <div className="text-xs font-medium text-[#75675C]">
                      נוסחת צבע והערות טכניות
                    </div>
                    {selectedClient.colorFormula ? (
                      <p className="mt-1.5 rounded-lg bg-[#FAF7F2] px-4 py-3 text-sm leading-relaxed text-[#231B16]">
                        {selectedClient.colorFormula}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-[#9A8C80]">
                        עדיין לא נשמרה נוסחת צבע. לחצי על &quot;עריכה&quot; כדי לתעד גוון, אחוז חמצן וזמן המתנה.
                      </p>
                    )}
                  </div>

                  {selectedClient.notes && (
                    <div>
                      <div className="text-xs font-medium text-[#75675C]">העדפות אישיות והערות</div>
                      <p className="mt-1 text-sm leading-relaxed text-[#231B16]">
                        {selectedClient.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Visit History */}
                <div className="px-6 py-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#231B16]">היסטוריית תורים</h3>
                    <span className="text-xs text-[#75675C] tabular-nums">
                      {clientVisits.length} רישומים
                    </span>
                  </div>

                  {clientVisits.length === 0 ? (
                    <div className="rounded-lg bg-[#FAF7F2] px-4 py-6 text-center text-sm text-[#75675C]">
                      אין עדיין תורים רשומים ללקוחה זו.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#F0E9DF] rounded-lg border border-[#E8E0D5]">
                      {clientVisits.map((visit) => {
                        const srvNames = visit.serviceIds
                          .map((id) => serviceMap.get(id)?.name)
                          .filter(Boolean)
                          .join(' + ');
                        const isUpcoming = visit.date >= todayKey && visit.status !== 'completed';
                        return (
                          <button
                            key={visit.id}
                            type="button"
                            onClick={() => onOpenAppointment(visit)}
                            className="flex w-full items-center justify-between gap-4 px-4 py-3 text-right transition-colors hover:bg-[#FAF7F2]"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-[#231B16]">
                                {srvNames || 'טיפול כללי'}
                              </div>
                              <div className="mt-0.5 text-xs text-[#75675C] tabular-nums">
                                <span>{formatHebrewCompactDate(visit.date)}</span>
                                <span className="mx-1.5" aria-hidden="true">·</span>
                                <span>{formatMinutes(visit.startMinutes)}</span>
                                {visit.notes && (
                                  <>
                                    <span className="mx-1.5" aria-hidden="true">·</span>
                                    <span className="truncate">{visit.notes}</span>
                                  </>
                                )}
                              </div>
                            </div>
                            <div className="shrink-0 text-left tabular-nums">
                              <div className="text-sm font-semibold text-[#231B16]">
                                {formatCurrency(visit.price)}
                              </div>
                              <div
                                className={`text-xs ${
                                  visit.status === 'completed'
                                    ? 'text-[#2F6F4E]'
                                    : visit.status === 'cancelled'
                                    ? 'text-[#B9382C]'
                                    : isUpcoming
                                    ? 'text-[#B85D3B]'
                                    : 'text-[#75675C]'
                                }`}
                              >
                                {STATUS_LABELS[visit.status]}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Delete Client Section */}
                  <div className="mt-5 flex justify-end border-t border-[#F0E9DF] pt-4">
                    {confirmDeleteId !== selectedClient.id ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(selectedClient.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[#B9382C] transition-colors hover:bg-[#FCEEEB]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>מחיקת כרטיס לקוחה</span>
                      </button>
                    ) : (
                      <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FCEEEB] px-4 py-2.5">
                        <span className="text-xs font-medium text-[#B9382C]">
                          מחיקת הלקוחה תסיר גם את התורים המקושרים אליה. להמשיך?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 rounded-md bg-white px-3 text-xs font-medium text-[#231B16]"
                          >
                            ביטול
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteClient(selectedClient.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 rounded-md bg-[#B9382C] px-3 text-xs font-medium text-white"
                          >
                            כן, למחוק
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[#E8E0D5] bg-white px-6 py-16 text-center text-sm text-[#75675C]">
                בחרי לקוחה מהרשימה לצפייה בכרטיס המלא ובנוסחת הצבע שלה.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Client Create / Edit Side Drawer */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#231B16]/35 backdrop-blur-[1px]"
          onClick={() => setFormOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingClient ? 'עריכת כרטיס לקוחה' : 'הוספת לקוחה חדשה'}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-md flex-col bg-[#FAF7F2] shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8E0D5] bg-white px-6 py-4">
              <h2 className="text-xl font-bold text-[#231B16]">
                {editingClient ? 'עריכת כרטיס לקוחה' : 'לקוחה חדשה'}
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

            <form onSubmit={handleSubmitClient} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {formError && (
                  <div className="rounded-lg border border-[#E6B8B3] bg-[#FCEEEB] px-3.5 py-2.5 text-sm text-[#B9382C]">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    שם מלא *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="למשל: שירה כהן"
                    className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    טלפון נייד (לשיחות וווטסאפ)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="054-1234567"
                    className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm text-[#231B16] tabular-nums"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    נוסחת צבע והערות טכניות
                  </label>
                  <textarea
                    rows={3}
                    value={colorFormula}
                    onChange={(e) => setColorFormula(e.target.value)}
                    placeholder="למשל: שורש 7.1 + 6% חמצן ל-35 דקות, טונר 9.21"
                    className="w-full rounded-lg border border-[#E8E0D5] bg-white p-3 text-sm text-[#231B16]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                    העדפות כלליות והערות
                  </label>
                  <textarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="סוג שיער, רגישויות, אופן ייבוש מועדף..."
                    className="w-full rounded-lg border border-[#E8E0D5] bg-white p-3 text-sm text-[#231B16]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-[#E8E0D5] bg-white px-6 py-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-11 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#594E46] hover:bg-[#FAF7F2]"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  className="h-11 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white hover:bg-[#9D4A2B]"
                >
                  {editingClient ? 'שמירת שינויים' : 'שמירת לקוחה'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
