import React, { createContext, useContext, useEffect, useMemo, useState, useRef } from 'react';
import { WebSocketSingleton } from '../services/websocket';
import type { IMessage } from '@stomp/stompjs';
import { getUserData } from '../utils/authStorage';
import { subscribeUserNotifications, type NotificationServerMessage } from '../services/notifications';

export type SubFn = (destination: string, handler: (msg: IMessage) => void, headers?: Record<string, string>) => Promise<() => void>;
export type PubFn = (destination: string, body: any, headers?: Record<string, string>) => Promise<void>;

export type WebSocketContextType = {
  connected: boolean;
  connect: () => Promise<void> | void;
  disconnect: () => Promise<void> | void;
  subscribe: SubFn;
  publish: PubFn;
  // topic-level listener registry helpers
  addTopicListener: (destination: string, handler: (msg: IMessage) => void, headers?: Record<string, string>) => Promise<() => void>;
  unsubscribeDestination: (destination: string) => void;
  // global notifications badge
  notificationUnread: number;
  resetNotificationUnread: () => void;
  markNotificationRead: (id: number | string) => void;
  // recent notifications buffer from WS (raw server messages)
  notificationsBuffer: NotificationServerMessage[];
  removeNotificationsFromBuffer: (ids: Array<number | string>) => void;
  // allow screens to push synthetic notifications (e.g., local level-up detection)
  pushLocalNotification: (msg: NotificationServerMessage) => void;
};

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState<boolean>(WebSocketSingleton.isConnected());
  const [notificationUnread, setNotificationUnread] = useState<number>(0);
  const notiUnsubRef = useRef<null | (() => void)>(null);
  const [userId, setUserId] = useState<number | null>(null);
  const [notificationsBuffer, setNotificationsBuffer] = useState<NotificationServerMessage[]>([]);

  useEffect(() => {
    const off = WebSocketSingleton.addConnectionListener(setConnected);
    // Try to connect when provider mounts
    void WebSocketSingleton.connect();
    return () => {
      off();
      // Do not auto-disconnect on unmount because provider likely lives for app lifetime.
      try { notiUnsubRef.current?.(); } catch {}
      notiUnsubRef.current = null;
    };
  }, []);

  // Resolve userId. Refresh it when connection state changes (e.g., after login tokens applied)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await getUserData();
        if (!cancelled) setUserId((me?.userId ?? null) as number | null);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [connected]);

  // If userId is not yet available (e.g., right after login), poll briefly until it appears
  useEffect(() => {
    if (userId != null) return;
    let alive = true;
    const timer = setInterval(async () => {
      if (!alive || userId != null) return;
      try {
        const me = await getUserData();
        if (me?.userId != null) setUserId(me.userId as number);
      } catch {}
    }, 1500);
    return () => { alive = false; clearInterval(timer); };
  }, [userId]);

  // When userId becomes available, (re)connect WS so that Authorization headers are included
  useEffect(() => {
    if (userId == null) return;
    // This connect() is idempotent: it will no-op if already connected/connecting
    void WebSocketSingleton.connect();
  }, [userId]);

  // When connected and userId available, (re)subscribe to global notifications
  useEffect(() => {
    (async () => {
      if (!connected) return;
      if (!userId) return;
      // Avoid duplicate
      try { notiUnsubRef.current?.(); } catch {}
      notiUnsubRef.current = await subscribeUserNotifications(userId, (msg: NotificationServerMessage) => {
        try { if (__DEV__) console.log('[WS][noti][badge] +1'); } catch {}
        setNotificationUnread((prev) => prev + 1);
        // push to buffer (cap to last 100)
        setNotificationsBuffer((prev) => {
          const next = [{ ...msg, read: false } as NotificationServerMessage & { read?: boolean }, ...prev];
          return next.slice(0, 100);
        });
      });
    })();
    // Cleanup on disconnect or userId change
    return () => {
      try { notiUnsubRef.current?.(); } catch {}
      notiUnsubRef.current = null;
    };
  }, [connected, userId]);

  const value = useMemo<WebSocketContextType>(() => ({
    connected,
    connect: () => WebSocketSingleton.connect(),
    disconnect: () => WebSocketSingleton.disconnect(),
    subscribe: (dest, handler, headers) => WebSocketSingleton.subscribe(dest, handler, headers),
    publish: (dest, body, headers) => WebSocketSingleton.publish(dest, body, headers),
    addTopicListener: (dest, handler, headers) => WebSocketSingleton.addTopicListener(dest, handler, headers),
    unsubscribeDestination: (dest) => WebSocketSingleton.unsubscribeDestination(dest),
    notificationUnread,
    resetNotificationUnread: () => setNotificationUnread(0),
    markNotificationRead: (id: number | string) => {
      const key = String(id);
      let didDecrement = false;
      setNotificationsBuffer((prev) => prev.map((m) => {
        if (String(m.id) !== key) return m;
        if (!(m as any).read) {
          didDecrement = true;
        }
        return { ...(m as any), read: true } as any;
      }));
      if (didDecrement) {
        setNotificationUnread((prev) => Math.max(0, prev - 1));
      }
    },
    notificationsBuffer,
    removeNotificationsFromBuffer: (ids: Array<number | string>) => {
      const idSet = new Set(ids.map((v) => String(v)));
      setNotificationsBuffer((prev) => prev.filter((m) => !idSet.has(String(m.id))));
    },
    pushLocalNotification: (msg: NotificationServerMessage) => {
      try { if (__DEV__) console.log('[WS][noti][local] push', msg?.type, msg?.id); } catch {}
      setNotificationUnread((prev) => prev + 1);
      setNotificationsBuffer((prev) => {
        const next = [{ ...msg, read: false } as NotificationServerMessage & { read?: boolean }, ...prev];
        return next.slice(0, 100);
      });
    },
  }), [connected, notificationUnread, notificationsBuffer]);

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket(): WebSocketContextType {
  const ctx = useContext(WebSocketContext);
  if (!ctx) throw new Error('useWebSocket must be used within WebSocketProvider');
  return ctx;
}
