import { useCallback, useEffect, useState } from 'react';
import { createCleanInitialData, createInitialSeedData } from '../data/seedData';
import {
  Appointment,
  AppointmentStatus,
  Client,
  SalonData,
  SalonSettings,
  Service,
  ToastMessage,
} from '../types';
import { generateId, getTodayKey } from '../utils/dateUtils';

const STORAGE_KEY = 'salon_diary_data_v2';

function loadInitialData(): SalonData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createCleanInitialData();
    const parsed = JSON.parse(raw) as SalonData;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.settings &&
      Array.isArray(parsed.services) &&
      Array.isArray(parsed.clients) &&
      Array.isArray(parsed.appointments)
    ) {
      return parsed;
    }
    return createCleanInitialData();
  } catch {
    return createCleanInitialData();
  }
}

export function useSalonStore() {
  const [data, setData] = useState<SalonData>(loadInitialData);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors silently
    }
  }, [data]);

  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Appointments & breaks
  const saveAppointment = useCallback(
    (payload: Omit<Appointment, 'id' | 'createdAt'> & { id?: string }) => {
      const isEdit = Boolean(payload.id);
      const id = payload.id || generateId(payload.kind === 'break' ? 'brk' : 'apt');
      setData((prev) => {
        if (isEdit) {
          return {
            ...prev,
            appointments: prev.appointments.map((item) =>
              item.id === id ? { ...item, ...payload, id } : item
            ),
          };
        }
        const created: Appointment = {
          ...payload,
          id,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          appointments: [...prev.appointments, created],
        };
      });
      if (payload.kind === 'break') {
        notify(isEdit ? 'ההפסקה עודכנה' : 'הזמן נחסם ביומן');
      } else {
        notify(isEdit ? 'התור עודכן בהצלחה' : 'התור נקבע ונשמר ביומן');
      }
      return id;
    },
    [notify]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setData((prev) => ({
        ...prev,
        appointments: prev.appointments.map((item) =>
          item.id === id ? { ...item, status } : item
        ),
      }));
      const labels: Record<AppointmentStatus, string> = {
        scheduled: 'התור סומן כמתוכנן',
        confirmed: 'התור סומן כמאושר',
        completed: 'התור סומן כהושלם',
        cancelled: 'התור בוטל',
      };
      notify(labels[status], status === 'cancelled' ? 'info' : 'success');
    },
    [notify]
  );

  const deleteAppointment = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        appointments: prev.appointments.filter((item) => item.id !== id),
      }));
      notify('הרישום הוסר מהיומן', 'info');
    },
    [notify]
  );

  // Clients
  const saveClient = useCallback(
    (payload: Omit<Client, 'id' | 'createdAt'> & { id?: string }) => {
      const isEdit = Boolean(payload.id);
      const id = payload.id || generateId('cli');
      setData((prev) => {
        if (isEdit) {
          return {
            ...prev,
            clients: prev.clients.map((c) => (c.id === id ? { ...c, ...payload, id } : c)),
          };
        }
        const created: Client = {
          ...payload,
          id,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          clients: [created, ...prev.clients],
        };
      });
      notify(isEdit ? 'כרטיס הלקוחה עודכן' : 'לקוחה חדשה נוספה');
      return id;
    },
    [notify]
  );

  const deleteClient = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        clients: prev.clients.filter((c) => c.id !== id),
        appointments: prev.appointments.filter((a) => a.clientId !== id),
      }));
      notify('כרטיס הלקוחה נמחק', 'info');
    },
    [notify]
  );

  // Services
  const saveService = useCallback(
    (payload: Omit<Service, 'id'> & { id?: string }) => {
      const isEdit = Boolean(payload.id);
      const id = payload.id || generateId('srv');
      setData((prev) => {
        if (isEdit) {
          return {
            ...prev,
            services: prev.services.map((s) => (s.id === id ? { ...s, ...payload, id } : s)),
          };
        }
        return {
          ...prev,
          services: [...prev.services, { ...payload, id }],
        };
      });
      notify(isEdit ? 'הטיפול עודכן במחירון' : 'טיפול חדש נוסף למחירון');
      return id;
    },
    [notify]
  );

  const deleteService = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        services: prev.services.filter((s) => s.id !== id),
      }));
      notify('הטיפול הוסר מהמחירון', 'info');
    },
    [notify]
  );

  // Settings
  const updateSettings = useCallback(
    (nextSettings: SalonSettings) => {
      setData((prev) => ({
        ...prev,
        settings: nextSettings,
      }));
      notify('הגדרות המספרה נשמרו');
    },
    [notify]
  );

  // Backup / Restore / Reset
  const exportBackup = useCallback(() => {
    try {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `salon-backup-${getTodayKey()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify('קובץ הגיבוי הורד בהצלחה');
    } catch {
      notify('לא הצלחנו לייצא את קובץ הגיבוי', 'error');
    }
  }, [data, notify]);

  const importBackup = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText) as SalonData;
        if (
          !parsed ||
          typeof parsed !== 'object' ||
          !parsed.settings ||
          !Array.isArray(parsed.services) ||
          !Array.isArray(parsed.clients) ||
          !Array.isArray(parsed.appointments)
        ) {
          notify('הקובץ שנבחר אינו קובץ גיבוי תקין', 'error');
          return false;
        }
        setData(parsed);
        notify('הנתונים שוחזרו בהצלחה מהגיבוי');
        return true;
      } catch {
        notify('שגיאה בקריאת קובץ הגיבוי', 'error');
        return false;
      }
    },
    [notify]
  );

  const clearDemoData = useCallback(() => {
    setData((prev) => ({
      ...prev,
      clients: [],
      appointments: [],
    }));
    notify('התורים והלקוחות נוקו — מוכן להתחלה נקייה', 'info');
  }, [notify]);

  const restoreDemoData = useCallback(() => {
    setData(createInitialSeedData());
    notify('נתוני הדוגמה שוחזרו');
  }, [notify]);

  return {
    data,
    toasts,
    notify,
    dismissToast,
    saveAppointment,
    updateAppointmentStatus,
    deleteAppointment,
    saveClient,
    deleteClient,
    saveService,
    deleteService,
    updateSettings,
    exportBackup,
    importBackup,
    clearDemoData,
    restoreDemoData,
  };
}
