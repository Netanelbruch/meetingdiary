import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coffee,
  Copy,
  Edit3,
  ExternalLink,
  MessageCircle,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import { Appointment, AppointmentStatus, Client, SalonSettings, Service } from '../types';
import {
  formatCurrency,
  formatDurationHebrew,
  formatHebrewFullDate,
  formatMinutes,
} from '../utils/dateUtils';
import { buildReminderMessage, buildWhatsAppUrl, formatPhoneDisplay } from '../utils/whatsapp';

interface AppointmentDetailDrawerProps {
  appointment: Appointment | null;
  client?: Client;
  services: Service[];
  settings: SalonSettings;
  onClose: () => void;
  onEdit: (appointment: Appointment) => void;
  onChangeStatus: (id: string, status: AppointmentStatus) => void;
  onDelete: (id: string) => void;
  onOpenClient: (clientId: string) => void;
  onCopiedMessage: () => void;
}

const STATUS_ITEMS: { value: AppointmentStatus; label: string }[] = [
  { value: 'scheduled', label: 'מתוכנן' },
  { value: 'confirmed', label: 'מאושר' },
  { value: 'completed', label: 'הושלם' },
  { value: 'cancelled', label: 'בוטל' },
];

export const AppointmentDetailDrawer: React.FC<AppointmentDetailDrawerProps> = ({
  appointment,
  client,
  services,
  settings,
  onClose,
  onEdit,
  onChangeStatus,
  onDelete,
  onOpenClient,
  onCopiedMessage,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showWhatsAppBox, setShowWhatsAppBox] = useState(false);
  const [customMessage, setCustomMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const selectedServices = useMemo(() => {
    if (!appointment) return [];
    const map = new Map(services.map((s) => [s.id, s]));
    return appointment.serviceIds
      .map((id) => map.get(id))
      .filter((s): s is Service => Boolean(s));
  }, [appointment, services]);

  const servicesLabel =
    selectedServices.length > 0
      ? selectedServices.map((s) => s.name).join(' + ')
      : 'טיפול במספרה';

  useEffect(() => {
    setConfirmDelete(false);
    setShowWhatsAppBox(false);
    setCopied(false);
    if (appointment && appointment.kind === 'appointment' && client) {
      setCustomMessage(
        buildReminderMessage(settings.whatsappTemplate, {
          clientName: client.name,
          salonName: settings.salonName,
          dateKey: appointment.date,
          startMinutes: appointment.startMinutes,
          servicesLabel,
        })
      );
    }
  }, [appointment, client, settings.whatsappTemplate, settings.salonName, servicesLabel]);

  if (!appointment) return null;

  const isBreak = appointment.kind === 'break';
  const waUrl = buildWhatsAppUrl(client?.phone || '', customMessage);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(customMessage);
      setCopied(true);
      onCopiedMessage();
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored gracefully
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#231B16]/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="פרטי תור"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-[#FAF7F2] shadow-xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E8E0D5] bg-white px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {isBreak && <Coffee className="h-4 w-4 text-[#B4691E]" />}
              <h2 className="truncate text-xl font-bold text-[#231B16]">
                {isBreak ? appointment.breakTitle || 'הפסקה' : client?.name || 'לקוחה'}
              </h2>
            </div>
            <p className="mt-0.5 text-sm text-[#75675C] tabular-nums">
              {formatHebrewFullDate(appointment.date)} · {formatMinutes(appointment.startMinutes)}–
              {formatMinutes(appointment.startMinutes + appointment.durationMinutes)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="סגירה"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#75675C] transition-colors hover:bg-[#FAF7F2] hover:text-[#231B16]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {!isBreak && (
            <>
              {/* Quick Status Switcher */}
              <div>
                <div className="mb-2 text-xs font-medium text-[#75675C]">סטטוס התור</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {STATUS_ITEMS.map((item) => {
                    const active = appointment.status === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => onChangeStatus(appointment.id, item.value)}
                        className={`h-10 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? item.value === 'completed'
                              ? 'border-[#2F6F4E] bg-[#ECF4EF] text-[#2F6F4E]'
                              : item.value === 'cancelled'
                              ? 'border-[#B9382C] bg-[#FCEEEB] text-[#B9382C]'
                              : 'border-[#B85D3B] bg-[#F7EBE5] text-[#9D4A2B]'
                            : 'border-[#E8E0D5] bg-white text-[#594E46] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Services & Price */}
              <div className="rounded-xl border border-[#E8E0D5] bg-white p-4">
                <div className="flex items-center justify-between text-xs text-[#75675C]">
                  <span>פירוט טיפולים</span>
                  <span className="tabular-nums">
                    {formatDurationHebrew(appointment.durationMinutes)}
                  </span>
                </div>
                <div className="mt-2 divide-y divide-[#F2ECE3]">
                  {selectedServices.length > 0 ? (
                    selectedServices.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between py-2 text-sm text-[#231B16]"
                      >
                        <span>{s.name}</span>
                        <span className="text-[#75675C] tabular-nums">
                          {formatCurrency(s.price)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="py-2 text-sm text-[#231B16]">טיפול מותאם אישית</div>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-[#E8E0D5] pt-2.5 text-sm font-semibold text-[#231B16]">
                  <span>סה״כ לתשלום</span>
                  <span className="tabular-nums">{formatCurrency(appointment.price)}</span>
                </div>
              </div>

              {/* Client Info & Color Formula */}
              {client && (
                <div className="rounded-xl border border-[#E8E0D5] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-medium text-[#75675C]">פרטי לקוחה וצבע</div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenClient(client.id);
                      }}
                      className="text-xs font-medium text-[#B85D3B] hover:text-[#9D4A2B]"
                    >
                      לכרטיס המלא
                    </button>
                  </div>

                  {client.phone && (
                    <a
                      href={`tel:${client.phone.replace(/\D/g, '')}`}
                      className="inline-flex items-center gap-2 text-sm font-medium text-[#231B16] tabular-nums hover:text-[#B85D3B]"
                    >
                      <Phone className="h-4 w-4 text-[#75675C]" />
                      <span>{formatPhoneDisplay(client.phone)}</span>
                    </a>
                  )}

                  {client.colorFormula ? (
                    <div className="rounded-lg bg-[#FAF7F2] px-3 py-2.5 text-sm text-[#231B16]">
                      <div className="text-xs font-medium text-[#75675C]">נוסחת צבע קבועה</div>
                      <p className="mt-0.5 leading-relaxed">{client.colorFormula}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#75675C]">לא הוזנה עדיין נוסחת צבע ללקוחה זו.</p>
                  )}

                  {client.notes && (
                    <p className="text-xs text-[#75675C]">העדפות: {client.notes}</p>
                  )}
                </div>
              )}

              {/* WhatsApp Reminder Box */}
              {client && (
                <div className="rounded-xl border border-[#E8E0D5] bg-white p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#231B16]">
                      <MessageCircle className="h-4 w-4 text-[#2F6F4E]" />
                      <span>תזכורת בווטסאפ</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowWhatsAppBox((v) => !v)}
                      className="text-xs font-medium text-[#B85D3B] hover:text-[#9D4A2B]"
                    >
                      {showWhatsAppBox ? 'הסתר עריכה' : 'עריכת הודעה'}
                    </button>
                  </div>

                  {showWhatsAppBox && (
                    <textarea
                      rows={3}
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="mt-3 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] p-2.5 text-sm text-[#231B16]"
                    />
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2F6F4E] px-4 text-sm font-medium text-white transition-colors hover:bg-[#25593E]"
                    >
                      <span>שליחה בווטסאפ</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#E8E0D5] bg-white px-3.5 text-sm font-medium text-[#231B16] transition-colors hover:bg-[#FAF7F2]"
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4 text-[#2F6F4E]" />
                          <span>הועתק</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 text-[#75675C]" />
                          <span>העתקה</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Appointment/Break Notes */}
          {appointment.notes && (
            <div className="rounded-xl border border-[#E8E0D5] bg-white p-4">
              <div className="text-xs font-medium text-[#75675C]">הערה לביקור</div>
              <p className="mt-1 text-sm text-[#231B16]">{appointment.notes}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-[#E8E0D5] bg-white px-6 py-4">
          {!confirmDelete ? (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#B9382C] transition-colors hover:bg-[#FCEEEB]"
              >
                <Trash2 className="h-4 w-4" />
                <span>מחיקה</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(appointment)}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#B85D3B] px-5 text-sm font-medium text-white transition-colors hover:bg-[#9D4A2B]"
              >
                <Edit3 className="h-4 w-4" />
                <span>עריכת פרטים</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FCEEEB] px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#B9382C]">למחוק לצמיתות מהיומן?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="h-8 rounded-md bg-white px-3 text-xs font-medium text-[#231B16]"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(appointment.id);
                    onClose();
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
  );
};
