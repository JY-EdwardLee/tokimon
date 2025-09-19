import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { getTokens } from '../utils/authStorage';

export type UnsubscribeFn = () => void;
export type MessageHandler = (msg: IMessage) => void;
export type ConnectionListener = (connected: boolean) => void;

class WebSocketService {
  private static _instance: WebSocketService | null = null;
  static get instance(): WebSocketService {
    if (!WebSocketService._instance) WebSocketService._instance = new WebSocketService();
    return WebSocketService._instance;
  }

  private client: Client | null = null;
  private connected = false;
  private wsUrlIdx: 0 | 1 = 0;
  private wsCandidates = [
    'https://j13a401.p.ssafy.io/ws',
    'https://j13a401.p.ssafy.io/ws/',
  ] as const;

  private connListeners = new Set<ConnectionListener>();
  private pendingSubscriptions: Array<{ destination: string; handler: MessageHandler; headers?: Record<string, string> }> = [];
  private lastAccessToken: string | null = null;

  addConnectionListener(listener: ConnectionListener) {
    this.connListeners.add(listener);
    // emit current state immediately
    try { listener(this.connected); } catch {}
    return () => this.connListeners.delete(listener);
  }

  private emitConnection(connected: boolean) {
    this.connected = connected;
    for (const l of this.connListeners) {
      try { l(connected); } catch {}
    }
  }

  async connect() {
    if (this.client && this.connected) return; // already connected

    // Ensure old client is deactivated
    try { await this.client?.deactivate(); } catch {}

    const { accessToken } = await getTokens();
    this.lastAccessToken = accessToken;
    const wsUrl = this.wsCandidates[this.wsUrlIdx];
    const sockFactory = () => new SockJS(wsUrl);

    const c = new Client({
      connectHeaders: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      webSocketFactory: sockFactory as any,
      reconnectDelay: 0, // manual retry
      connectionTimeout: 60000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      debug: () => {},
      onConnect: async () => {
        this.emitConnection(true);
        // Flush any pending subscriptions queued before connection
        if (this.pendingSubscriptions.length) {
          const pendings = [...this.pendingSubscriptions];
          this.pendingSubscriptions = [];
          for (const p of pendings) {
            try { this._subscribeInternal(p.destination, p.handler, p.headers); } catch {}
          }
        }
      },
      onStompError: (frame) => {
        try { console.error('[WS] STOMP error', frame.headers, frame.body); } catch {}
      },
      onWebSocketClose: (evt?: any) => {
        try { console.warn('[WS] WebSocket closed', evt?.code, evt?.reason || ''); } catch {}
        this.emitConnection(false);
        // Fallback once between '/ws' and '/ws/'
        if (this.wsUrlIdx === 0) {
          this.wsUrlIdx = 1;
        }
      },
      onWebSocketError: (evt: any) => {
        try { console.error('[WS] WebSocket error', evt?.message || evt); } catch {}
      },
    });
    this.client = c;
    c.activate();
  }

  async disconnect() {
    try {
      await this.client?.deactivate();
    } catch {}
    this.client = null;
    this.emitConnection(false);
  }

  isConnected() {
    return this.connected;
  }

  async publish(destination: string, body: any, headers?: Record<string, string>) {
    if (!this.client) await this.connect();
    const { accessToken } = await getTokens();
    const mergedHeaders: Record<string, string> = {
      'content-type': 'application/json',
      ...(headers || {}),
    };
    if (accessToken) mergedHeaders['Authorization'] = `Bearer ${accessToken}`;
    try {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      try { console.log('[WS][publish]', destination, 'len=', payload?.length ?? 0); } catch {}
      this.client!.publish({ destination, body: payload, headers: mergedHeaders });
    } catch (e) {
      try { console.warn('[WS] publish failed', e); } catch {}
      throw e;
    }
  }

  subscribe(destination: string, handler: MessageHandler, headers?: Record<string, string>): UnsubscribeFn {
    if (!this.client || !this.connected) {
      // queue until connected, then auto-subscribe
      this.pendingSubscriptions.push({ destination, handler, headers });
      // Also try to connect if not already
      void this.connect();
      // Return a no-op unsubscribe for now; once real subscription is created, it cannot be auto-removed via this handle.
      // To keep API predictable, we return a function that removes from pending queue if still pending.
      let removed = false;
      return () => {
        if (removed) return;
        removed = true;
        this.pendingSubscriptions = this.pendingSubscriptions.filter((p) => !(p.destination === destination && p.handler === handler));
      };
    }
    return this._subscribeInternal(destination, handler, headers);
  }

  private _subscribeInternal(destination: string, handler: MessageHandler, headers?: Record<string, string>): UnsubscribeFn {
    const subHeaders: Record<string, string> = { ...(headers || {}) };
    // Inject token header synchronously using last known token
    if (this.lastAccessToken) {
      subHeaders['Authorization'] = `Bearer ${this.lastAccessToken}`;
    }

    const sub: StompSubscription = this.client!.subscribe(destination, handler, subHeaders);
    return () => {
      try { sub.unsubscribe(); } catch {}
    };
  }
}

export const WebSocketSingleton = WebSocketService.instance;
