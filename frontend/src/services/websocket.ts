import { Client, IMessage, StompSubscription, Versions } from '@stomp/stompjs';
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

  private client: Client | null = null
  private connected = false;
  private wsUrlIdx: number = 0;
  private wsCandidates = [
    'https://j13a401.p.ssafy.io/ws',
  ] as const;

  private connListeners = new Set<ConnectionListener>();
  private pendingSubscriptions: Array<{ destination: string; handler: MessageHandler; headers?: Record<string, string> }> = [];
  private lastAccessToken: string | null = null;
  private connecting = false;
  private flushDelayMs = 500;
  private reconnectTimer: any = null;

  // Topic-level listener registry: maintain one underlying subscription per destination
  private topicHandlers = new Map<string, Set<MessageHandler>>();
  private topicUnsubMap = new Map<string, UnsubscribeFn>();
  // Desired topic registry to allow auto re-subscribe after reconnects
  private topicDesired = new Set<string>();

  // Basic subscribe reference counting to avoid duplicate underlying subs
  private basicUnsubMap = new Map<string, UnsubscribeFn>();
  private basicSubCount = new Map<string, number>();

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

  private waitForConnection(timeoutMs = 15000): Promise<void> {
    if (this.connected) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let timeout: any;
      const off = this.addConnectionListener((c) => {
        if (c) {
          clearTimeout(timeout);
          off();
          resolve();
        }
      });
      timeout = setTimeout(() => {
        off();
        reject(new Error('WebSocket connect timeout'));
      }, timeoutMs);
    });
  }

  async connect() {
    if (this.client && this.connected) return; // already connected
    if (this.connecting) return; // connection attempt in progress

    // Ensure old client is deactivated
    try { await this.client?.deactivate(); } catch {}

    const { accessToken } = await getTokens();
    this.lastAccessToken = accessToken;
    const wsUrl = this.wsCandidates[this.wsUrlIdx];
    const sockFactory = () => new SockJS(wsUrl);

    try { console.log('[WS][connect] initializing', { wsUrl, hasToken: !!accessToken }); } catch {}

    const c = new Client({
      connectHeaders: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      webSocketFactory: sockFactory as any,
      stompVersions: new Versions(['1.2']),
      reconnectDelay: 3000, // enable auto-retry with delay
      connectionTimeout: 60000,
      // NOTE: temporarily disable heartbeats to avoid protocol-level 1002 issues behind proxies
      heartbeatIncoming: 0,
      heartbeatOutgoing: 0,
      debug: (msg) => { try { console.log('[WS][stomp]', msg); } catch {} },
      onConnect: async () => {
        try { console.log('[WS][onConnect] connected to', wsUrl); } catch {}
        this.emitConnection(true);
        // Slight delay before flushing pending subscriptions to allow backend to stabilize after reboot
        if (this.reconnectTimer) { try { clearTimeout(this.reconnectTimer); } catch {} this.reconnectTimer = null; }
        setTimeout(() => {
          if (this.pendingSubscriptions.length) {
            const pendings = [...this.pendingSubscriptions];
            this.pendingSubscriptions = [];
            for (const p of pendings) {
              try {
                try { console.log('[WS][flush][subscribe] ->', p.destination); } catch {}
                this._subscribeInternal(p.destination, p.handler, p.headers);
              } catch (e) {
                try { console.warn('[WS][flush][subscribe] failed', p.destination, e); } catch {}
              }
            }
          }
          // Re-subscribe topic listeners after reconnect if needed
          try {
            for (const dest of this.topicDesired) {
              if (!this.topicUnsubMap.has(dest)) {
                try { console.log('[WS][topics][resubscribe] ->', dest); } catch {}
                (async () => {
                  const dispatch = (msg: IMessage) => {
                    const hs = this.topicHandlers.get(dest);
                    if (!hs || hs.size === 0) return;
                    for (const h of hs) {
                      try { h(msg); } catch (e) { try { console.warn('[WS][dispatch][error]', e); } catch {} }
                    }
                  };
                  const unsub = await this.subscribe(dest, dispatch);
                  this.topicUnsubMap.set(dest, unsub);
                })();
              }
            }
          } catch {}
        }, this.flushDelayMs);
      },
      onStompError: (frame) => {
        try { console.error('[WS][stompError]', { headers: frame.headers, body: frame.body }); } catch {}
        // schedule a reconnect attempt in case broker is not ready yet
        try {
          if (!this.connecting) {
            if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); }
            this.reconnectTimer = setTimeout(() => {
              try { console.log('[WS][reconnect][stompError] retrying connect'); } catch {}
              this.connect();
            }, 1500);
          }
        } catch {}
      },
      onWebSocketClose: (evt?: any) => {
        try { console.warn('[WS][close]', { code: evt?.code, reason: evt?.reason || '', wsUrl }); } catch {}
        this.emitConnection(false);
        // Rotate through all candidate URLs
        this.wsUrlIdx = (this.wsUrlIdx + 1) % this.wsCandidates.length;
        // schedule reconnect with small delay
        try {
          if (!this.connecting) {
            if (this.reconnectTimer) { clearTimeout(this.reconnectTimer); }
            this.reconnectTimer = setTimeout(() => {
              try { console.log('[WS][reconnect][close] retrying connect'); } catch {}
              this.connect();
            }, 1500);
          }
        } catch {}
      },
      onWebSocketError: (evt: any) => {
        try { console.error('[WS][error]', evt?.message || evt); } catch {}
      },
    });
    this.client = c;
    try { console.log('[WS][activate] starting client'); } catch {}
    this.connecting = true;
    try {
      c.activate();
    } finally {
      // stompjs sets state asynchronously; we'll release the flag after a short tick
      setTimeout(() => { this.connecting = false; }, 0);
    }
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
    if (!this.client || !this.connected) {
      await this.connect();
      try { await this.waitForConnection(15000); } catch {}
    }
    const { accessToken } = await getTokens();
    const mergedHeaders: Record<string, string> = {
      'content-type': 'application/json',
      ...(headers || {}),
    };
    if (accessToken) mergedHeaders['Authorization'] = `Bearer ${accessToken}`;
    try {
      const payload = typeof body === 'string' ? body : JSON.stringify(body);
      try { console.log('[WS][publish] ->', destination, { len: payload?.length ?? 0 }); } catch {}
      if (!this.client || !this.connected) {
        throw new Error('WebSocket not connected');
      }
      this.client.publish({ destination, body: payload, headers: mergedHeaders });
      try { console.log('[WS][publish] ok', destination); } catch {}
    } catch (e) {
      try { console.warn('[WS][publish] failed', destination, e); } catch {}
      // one-time retry after reconnection attempt
      try {
        await this.connect();
        await new Promise(res => setTimeout(res, this.flushDelayMs));
        await this.waitForConnection(5000).catch(() => {});
        if (this.client && this.connected) {
          const payload = typeof body === 'string' ? body : JSON.stringify(body);
          this.client.publish({ destination, body: payload, headers: mergedHeaders });
          try { console.log('[WS][publish] ok(after retry)', destination); } catch {}
          return;
        }
      } catch {}
      throw e;
    }
  }

  async subscribe(destination: string, handler: MessageHandler, headers?: Record<string, string>): Promise<UnsubscribeFn> {
    // 연결 보장 및 연결 완료까지 대기
    if (!this.client || !this.connected) {
      await this.connect();
      // 연결 완료를 기다리되, 실패 시 pendings로 큐잉
      try {
        await this.waitForConnection(15000);
      } catch (e) {
        // 연결 대기 실패: onConnect에서 flush되도록 Pendings에 추가하고, 해제 함수는 no-op 반환
        this.pendingSubscriptions.push({ destination, handler, headers });
        try { console.warn('[WS][subscribe] queued (not connectred yet):', destination); } catch {}
        return () => { try { console.log('[WS][unsubscribe] noop (never subscribed)', destination); } catch {} };
      }
    }
    // 항상 최신 토큰을 사용해 구독 수행
    return await this._subscribeInternal(destination, handler, headers);
  }

  private async _subscribeInternal(destination: string, handler: MessageHandler, headers?: Record<string, string>): Promise<UnsubscribeFn> {
    const subHeaders: Record<string, string> = { ...(headers || {}) };
    // Reference-counted basic subscriptions per destination
    if (this.basicUnsubMap.has(destination)) {
      const prev = this.basicSubCount.get(destination) || 0;
      this.basicSubCount.set(destination, prev + 1);
      try { console.log('[WS][subscribe][rc] reuse', destination, 'count=', prev + 1); } catch {}
      return () => {
        const cur = (this.basicSubCount.get(destination) || 1) - 1;
        if (cur <= 0) {
          // last consumer unsubscribes: perform underlying unsubscribe
          const unsub = this.basicUnsubMap.get(destination);
          try { unsub && unsub(); } catch {}
          this.basicUnsubMap.delete(destination);
          this.basicSubCount.delete(destination);
          try { console.log('[WS][unsubscribe][rc] last -> unsub', destination); } catch {}
        } else {
          this.basicSubCount.set(destination, cur);
          try { console.log('[WS][unsubscribe][rc] dec', destination, 'count=', cur); } catch {}
        }
      };
    }

    try { console.log('[WS][subscribe] ->', destination); } catch {}
    const sub: StompSubscription = this.client!.subscribe(destination, handler, subHeaders);
    try { console.log('[WS][subscribe] ok', destination); } catch {}
    const underlyingUnsub = () => {
      try {
        sub.unsubscribe();
        try { console.log('[WS][unsubscribe] done', destination); } catch {}
      } catch {}
    };
    // first subscriber
    this.basicUnsubMap.set(destination, underlyingUnsub);
    this.basicSubCount.set(destination, 1);
    return () => {
      const cur = (this.basicSubCount.get(destination) || 1) - 1;
      if (cur <= 0) {
        try { underlyingUnsub(); } catch {}
        this.basicUnsubMap.delete(destination);
        this.basicSubCount.delete(destination);
        try { console.log('[WS][unsubscribe][rc] last -> unsub', destination); } catch {}
      } else {
        this.basicSubCount.set(destination, cur);
        try { console.log('[WS][unsubscribe][rc] dec', destination, 'count=', cur); } catch {}
      }
    };
  }

  /**
   * Ensure a single underlying subscription per destination and allow multiple UI listeners.
   * Returns a disposer that removes only the attached handler. Use unsubscribeDestination to fully detach.
   */
  async addTopicListener(destination: string, handler: MessageHandler, headers?: Record<string, string>): Promise<UnsubscribeFn> {
    // Attach handler to registry first
    if (!this.topicHandlers.has(destination)) {
      this.topicHandlers.set(destination, new Set());
    }
    const set = this.topicHandlers.get(destination)!;
    set.add(handler);
    this.topicDesired.add(destination);

    // If no underlying subscription exists, create one that dispatches to handlers
    if (!this.topicUnsubMap.has(destination)) {
      const dispatch = (msg: IMessage) => {
        const hs = this.topicHandlers.get(destination);
        if (!hs || hs.size === 0) return;
        for (const h of hs) {
          try { h(msg); } catch (e) { try { console.warn('[WS][dispatch][error]', e); } catch {} }
        }
      };
      const unsub = await this.subscribe(destination, dispatch, headers);
      this.topicUnsubMap.set(destination, unsub);
    }

    // Return disposer for this handler only
    return () => {
      const hs = this.topicHandlers.get(destination);
      if (hs) {
        hs.delete(handler);
        if (hs.size === 0) {
          // No handlers left: fully unsubscribe destination
          const unsub = this.topicUnsubMap.get(destination);
          try { unsub && unsub(); } catch {}
          this.topicUnsubMap.delete(destination);
          this.topicHandlers.delete(destination);
          this.topicDesired.delete(destination);
          try { console.log('[WS][topics] fully unsubscribed', destination); } catch {}
        }
      }
    };
  }

  /**
   * Explicitly unsubscribe a destination and clear all attached listeners.
   */
  unsubscribeDestination(destination: string) {
    const unsub = this.topicUnsubMap.get(destination);
    if (unsub) {
      try { unsub(); } catch {}
      this.topicUnsubMap.delete(destination);
    }
    this.topicHandlers.delete(destination);
    this.topicDesired.delete(destination);
  }
}

export const WebSocketSingleton = WebSocketService.instance;
