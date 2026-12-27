import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { SalonSettings } from '../types';
import {
  formatMinutes,
  getTimeOptions,
  getTodayKey,
  HEBREW_DAY_NAMES,
} from '../utils/dateUtils';
import { buildReminderMessage } from '../utils/whatsapp';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: SalonSettings;
  onSaveSettings: (next: SalonSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => boolean;
  onClearDemoData: () => void;
  onRestoreDemoData: () => void;
}

const TEMPLATE_TOKENS = [
  { token: '{שם}', label: 'שם פרטי' },
  { token: '{מספרה}', label: 'שם המספרה' },
  { token: '{תאריך}', label: 'תאריך' },
  { token: '{שעה}', label: 'שעה' },
  { token: '{טיפול}', label: 'שם הטיפול' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onClearDemoData,
  onRestoreDemoData,
}) => {
  const [draft, setDraft] = useState<SalonSettings>(settings);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDemo, setConfirmDemo] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const timeOptions = getTimeOptions(6 * 60, 23 * 60, 30);

  const handleDayChange = (
    dayIndex: number,
    patch: Partial<{ enabled: boolean; startMinutes: number; endMinutes: number }>
  ) => {
    setDraft((prev) => ({
      ...prev,
      workingHours: {
        ...prev.workingHours,
        [dayIndex]: {
          ...prev.workingHours[dayIndex],
          ...patch,
        },
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...draft,
      salonName: draft.salonName.trim() || 'המספרה שלי',
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const ok = onImportBackup(reader.result);
        if (ok) {
          try {
            const parsed = JSON.parse(reader.result);
            if (parsed?.settings) setDraft(parsed.settings);
          } catch {
            // handled by store
          }
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const previewMessage = buildReminderMessage(draft.whatsappTemplate, {
    clientName: 'שירה כהן',
    salonName: draft.salonName || 'המספרה של אמא',
    dateKey: getTodayKey(),
    startMinutes: 11 * 60 + 30,
    servicesLabel: 'תספורת + פן',
  });

  return (
    <div className="space-y-8 max-w-4xl">
      <PWAInstallButton variant="card" />

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Salon Identity */}
        <section className="rounded-xl border border-[#E8E0D5] bg-white p-6 space-y-5">
          <div>
            <h2 className="text-xl font-bold text-[#231B16]">פרטי המספרה</h2>
            <p className="text-sm text-[#75675C]">
              השם והפרטים כאן יופיעו בראש האפליקציה ובהודעות התזכורת ללקוחות
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                שם המספרה
              </label>
              <input
                type="text"
                value={draft.salonName}
                onChange={(e) => setDraft({ ...draft, salonName: e.target.value })}
                className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3.5 text-sm text-[#231B16]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                טלפון המספרה
              </label>
              <input
                type="tel"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3.5 text-sm text-[#231B16] tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#231B16]">כתובת</label>
              <input
                type="text"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
                className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3.5 text-sm text-[#231B16]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#231B16]">
                מרווח בחירת שעות ביומן
              </label>
              <select
                value={draft.slotStepMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, slotStepMinutes: Number(e.target.value) as 15 | 30 })
                }
                className="h-11 w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-3.5 text-sm text-[#231B16]"
              >
                <option value={15}>כל 15 דקות (גמיש)</option>
                <option value={30}>כל 30 דקות (עגול)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Working Hours */}
        <section className="rounded-xl border border-[#E8E0D5] bg-white p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[#231B16]">ימי ושעות פעילות</h2>
            <p className="text-sm text-[#75675C]">
              היומן יציג אוטומטית את שעות הפעילות ויתריע אם קובעים תור מחוץ לשעות אלה
            </p>
          </div>

          <div className="divide-y divide-[#F0E9DF] rounded-lg border border-[#E8E0D5]">
            {HEBREW_DAY_NAMES.map((dayName, idx) => {
              const day = draft.workingHours[idx] || {
                enabled: false,
                startMinutes: 9 * 60,
                endMinutes: 18 * 60,
              };
              return (
                <div
                  key={dayName}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <label className="inline-flex min-w-[110px] cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={day.enabled}
                      onChange={(e) => handleDayChange(idx, { enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-[#D6C9B9] accent-[#B85D3B]"
                    />
                    <span className="text-sm font-medium text-[#231B16]">יום {dayName}</span>
                  </label>

                  {day.enabled ? (
                    <div className="flex items-center gap-2 text-sm tabular-nums">
                      <select
                        value={day.startMinutes}
                        onChange={(e) =>
                          handleDayChange(idx, { startMinutes: Number(e.target.value) })
                        }
                        aria-label={`שעת פתיחה יום ${dayName}`}
                        className="h-9 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-2.5 text-sm text-[#231B16]"
                      >
                        {timeOptions.map((m) => (
                          <option key={m} value={m}>
                            {formatMinutes(m)}
                          </option>
                        ))}
                      </select>
                      <span className="text-[#75675C]">עד</span>
                      <select
                        value={day.endMinutes}
                        onChange={(e) =>
                          handleDayChange(idx, { endMinutes: Number(e.target.value) })
                        }
                        aria-label={`שעת סגירה יום ${dayName}`}
                        className="h-9 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-2.5 text-sm text-[#231B16]"
                      >
                        {timeOptions.map((m) => (
                          <option key={m} value={m}>
                            {formatMinutes(m)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="text-sm text-[#9A8C80]">סגור</span>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* WhatsApp Template */}
        <section className="rounded-xl border border-[#E8E0D5] bg-white p-6 space-y-4">
          <div>
            <h2 className="text-xl font-bold text-[#231B16]">נוסח הודעת תזכורת בווטסאפ</h2>
            <p className="text-sm text-[#75675C]">
              ניתן להתאים את הנוסח הקבוע שייפתח כששולחים תזכורת ללקוחה מתוך היומן
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_TOKENS.map((item) => (
              <button
                key={item.token}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    whatsappTemplate: `${prev.whatsappTemplate} ${item.token}`,
                  }))
                }
                className="h-8 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-2.5 text-xs font-medium text-[#594E46] transition-colors hover:border-[#B85D3B] hover:text-[#9D4A2B]"
              >
                + {item.label}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={draft.whatsappTemplate}
            onChange={(e) => setDraft({ ...draft, whatsappTemplate: e.target.value })}
            className="w-full rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] p-3 text-sm text-[#231B16]"
          />

          <div className="rounded-lg bg-[#ECF4EF] px-4 py-3 text-sm text-[#234B35]">
            <div className="text-xs font-medium text-[#2F6F4E]">תצוגה מקדימה:</div>
            <p className="mt-1 leading-relaxed">{previewMessage}</p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#B85D3B] px-6 text-sm font-medium text-white transition-colors hover:bg-[#9D4A2B]"
            >
              <Save className="h-4 w-4" />
              <span>שמירת כל ההגדרות</span>
            </button>
          </div>
        </section>
      </form>

      {/* Backup & Data Reset */}
      <section className="rounded-xl border border-[#E8E0D5] bg-white p-6 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[#231B16]">גיבוי ושמירת נתונים במכשיר</h2>
          <p className="text-sm text-[#75675C]">
            הנתונים נשמרים מקומית בדפדפן של מכשיר זה. מומלץ להוריד קובץ גיבוי פעם בשבוע לשמירה בטוחה.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#E8E0D5] bg-[#FAF7F2] px-4 text-sm font-medium text-[#231B16] transition-colors hover:border-[#B85D3B]"
          >
            <Download className="h-4 w-4 text-[#B85D3B]" />
            <span>הורדת קובץ גיבוי (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#231B16] transition-colors hover:bg-[#FAF7F2]"
          >
            <Upload className="h-4 w-4 text-[#75675C]" />
            <span>שחזור מקובץ גיבוי</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <div className="border-t border-[#F0E9DF] pt-5 space-y-3">
          <div className="text-sm font-semibold text-[#231B16]">התחלה נקייה או נתוני דוגמה</div>
          <div className="flex flex-wrap items-center gap-3">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(true);
                  setConfirmDemo(false);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E6B8B3] bg-white px-4 text-sm font-medium text-[#B9382C] transition-colors hover:bg-[#FCEEEB]"
              >
                <Trash2 className="h-4 w-4" />
                <span>ניקוי תורים ולקוחות (התחלה מדף חלק)</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#FCEEEB] px-4 py-2.5">
                <span className="text-xs font-medium text-[#B9382C]">
                  למחוק את כל התורים והלקוחות? (המחירון ושעות הפעילות יישמרו)
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-8 rounded-md bg-white px-3 text-xs font-medium text-[#231B16]"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearDemoData();
                    setConfirmClear(false);
                  }}
                  className="h-8 rounded-md bg-[#B9382C] px-3 text-xs font-medium text-white"
                >
                  כן, לנקות הכל
                </button>
              </div>
            )}

            {!confirmDemo ? (
              <button
                type="button"
                onClick={() => {
                  setConfirmDemo(true);
                  setConfirmClear(false);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E8E0D5] bg-white px-4 text-sm font-medium text-[#594E46] transition-colors hover:bg-[#FAF7F2]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>שחזור נתוני דוגמה</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#FBF3E8] px-4 py-2.5">
                <span className="text-xs font-medium text-[#8F5216]">
                  פעולה זו תחזיר את נתוני הדוגמה הראשוניים ותחליף נתונים קיימים.
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmDemo(false)}
                  className="h-8 rounded-md bg-white px-3 text-xs font-medium text-[#231B16]"
                >
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDemoData();
                    setConfirmDemo(false);
                  }}
                  className="h-8 rounded-md bg-[#B4691E] px-3 text-xs font-medium text-white"
                >
                  אישור
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
