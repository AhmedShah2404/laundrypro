import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppNotification = {
  id: string;
  /** Display title — short, like a push notification. */
  title: string;
  /** Body copy — one or two lines. */
  message: string;
  /** Visual category for icon + colour. */
  kind: 'order' | 'promo' | 'driver' | 'system';
  /** Unix ms when this was created. */
  createdAt: number;
  /** Optional deep-link route when tapped. */
  href?: string;
  /** Optional params for deep link. */
  params?: Record<string, string>;
  read: boolean;
};

type NotificationsContextValue = {
  notifications: AppNotification[];
  unread: number;
  pushNotification: (n: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  remove: (id: string) => void;
  clearAll: () => void;
};

const STORAGE_KEY = 'laundrypro.notifications.v1';

const SEED: AppNotification[] = [
  {
    id: 'seed-1',
    title: 'Welcome to Loomi 👋',
    message: 'Tap "Schedule a pickup" — we\'ll wash, press and bring it back fresh.',
    kind: 'system',
    createdAt: Date.now() - 1000 * 60 * 60 * 24,
    href: '/(tabs)',
    read: false,
  },
  {
    id: 'seed-2',
    title: '25 SAR off your first order',
    message: 'Use code WELCOME at checkout. Tap to apply now.',
    kind: 'promo',
    createdAt: Date.now() - 1000 * 60 * 60 * 5,
    href: '/offers',
    read: false,
  },
  {
    id: 'seed-3',
    title: 'Express pickup is live',
    message: 'A driver can be at your door in under 25 min — try it tonight.',
    kind: 'driver',
    createdAt: Date.now() - 1000 * 60 * 60 * 18,
    href: '/schedule',
    read: true,
  },
];

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

function newNotificationId(): string {
  return `n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<AppNotification[]>(SEED);

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as AppNotification[];
          if (Array.isArray(parsed)) setNotifications(parsed);
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const persist = useCallback(async (next: AppNotification[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const pushNotification = useCallback<NotificationsContextValue['pushNotification']>(
    (n) => {
      setNotifications((prev) => {
        const next: AppNotification[] = [
          {
            ...n,
            id: newNotificationId(),
            createdAt: Date.now(),
            read: false,
          },
          ...prev,
        ].slice(0, 100);
        void persist(next);
        return next;
      });
    },
    [persist],
  );

  const markRead = useCallback<NotificationsContextValue['markRead']>(
    (id) => {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
        void persist(next);
        return next;
      });
    },
    [persist],
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      void persist(next);
      return next;
    });
  }, [persist]);

  const remove = useCallback<NotificationsContextValue['remove']>(
    (id) => {
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id);
        void persist(next);
        return next;
      });
    },
    [persist],
  );

  const clearAll = useCallback(() => {
    setNotifications([]);
    void persist([]);
  }, [persist]);

  const unread = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value = useMemo<NotificationsContextValue>(
    () => ({ notifications, unread, pushNotification, markRead, markAllRead, remove, clearAll }),
    [notifications, unread, pushNotification, markRead, markAllRead, remove, clearAll],
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
}
