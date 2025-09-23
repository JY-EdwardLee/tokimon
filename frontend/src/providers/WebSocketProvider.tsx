import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { WebSocketSingleton } from '../services/websocket';
import type { IMessage } from '@stomp/stompjs';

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
};

const WebSocketContext = createContext<WebSocketContextType | null>(null);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState<boolean>(WebSocketSingleton.isConnected());

  useEffect(() => {
    const off = WebSocketSingleton.addConnectionListener(setConnected);
    // Try to connect when provider mounts
    void WebSocketSingleton.connect();
    return () => {
      off();
      // Do not auto-disconnect on unmount because provider likely lives for app lifetime.
    };
  }, []);

  const value = useMemo<WebSocketContextType>(() => ({
    connected,
    connect: () => WebSocketSingleton.connect(),
    disconnect: () => WebSocketSingleton.disconnect(),
    subscribe: (dest, handler, headers) => WebSocketSingleton.subscribe(dest, handler, headers),
    publish: (dest, body, headers) => WebSocketSingleton.publish(dest, body, headers),
    addTopicListener: (dest, handler, headers) => WebSocketSingleton.addTopicListener(dest, handler, headers),
    unsubscribeDestination: (dest) => WebSocketSingleton.unsubscribeDestination(dest),
  }), [connected]);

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
