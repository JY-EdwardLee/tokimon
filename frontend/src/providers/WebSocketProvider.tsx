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
};

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState<boolean>(WebSocketSingleton.isConnected());
  const [notificationUnread, setNotificationUnread] = useState<number>(0);
  const notiUnsubRef = useRef<null | (() => void)>(null);
  const userIdRef = useRef<number | null>(null);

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

  // Resolve userId once (or if storage changes you can enhance this to listen)
  useEffect(() => {
    (async () => {
      try {
        const me = await getUserData();
        userIdRef.current = (me?.userId ?? null) as number | null;
      } catch {}
    })();
  }, []);

  // When connected and userId available, (re)subscribe to global notifications
  useEffect(() => {
    (async () => {
      if (!connected) return;
      if (!userIdRef.current) return;
      // Avoid duplicate
      try { notiUnsubRef.current?.(); } catch {}
      notiUnsubRef.current = await subscribeUserNotifications(userIdRef.current, (_msg: NotificationServerMessage) => {
        try { console.log('[WS][noti][badge] +1'); } catch {}
        setNotificationUnread((prev) => prev + 1);
      });
    })();
    // Cleanup on disconnect
    return () => {
      try { notiUnsubRef.current?.(); } catch {}
      notiUnsubRef.current = null;
    };
  }, [connected]);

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
  }), [connected, notificationUnread]);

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
