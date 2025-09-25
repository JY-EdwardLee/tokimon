import React from 'react';
import { Alert } from 'react-native';
import { useWebSocket } from '../../providers/WebSocketProvider';

export type DebateTopicListenerOptions = {
  enabled?: boolean;
  lastGameStartRef: React.MutableRefObject<number | null>;
  pendingDebateErrorTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  startingTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  setStarting: (v: boolean) => void;
  showToast: (msg: string) => void;
};

/**
 * Subscribe to /topic/game/debate/{roomId} in waiting screen to pre-handle DEBATE_ERROR, etc.
 */
export function useDebateTopicListener(roomId: number | null | undefined, opts: DebateTopicListenerOptions) {
  const ws = useWebSocket();
  const { enabled = true, lastGameStartRef, pendingDebateErrorTimeoutRef, startingTimeoutRef, setStarting, showToast } = opts;

  React.useEffect(() => {
    const rid = roomId ?? undefined;
    if (!enabled || rid == null) return;
    let removeListener: (() => void) | null = null;
    (async () => {
      try {
        const destination = `/topic/game/debate/${rid}`;
        try { console.log('[useDebateTopicListener][addTopicListener] ->', destination); } catch {}
        removeListener = await ws.addTopicListener(destination, (msg) => {
          try {
            const raw = msg.body;
            let parsed: any = null;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            console.log('[useDebateTopicListener][recv]', { body: raw?.slice?.(0, 200), parsed });
            if (parsed && typeof parsed === 'object') {
              const t = String(parsed.type || parsed.event || '').toUpperCase();
              if (t === 'DEBATE_ERROR') {
                const msgText = String(parsed.message || '게임 시작 중 오류가 발생했습니다.').replace(/\s+/g, ' ').trim();
                if (pendingDebateErrorTimeoutRef.current) { clearTimeout(pendingDebateErrorTimeoutRef.current); }
                pendingDebateErrorTimeoutRef.current = setTimeout(() => {
                  const now = Date.now();
                  const startedAt = lastGameStartRef.current;
                  if (startedAt && now - startedAt < 3000) {
                    // suppress immediate error after GAME_STARTED
                  } else {
                    showToast(String(msgText));
                    try { Alert.alert('알림', String(msgText)); } catch {}
                    try { setStarting(false); } catch {}
                    if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
                  }
                  pendingDebateErrorTimeoutRef.current = null;
                }, 2000);
              }
            }
          } catch {}
        });
      } catch (e) {
        try { console.warn('[useDebateTopicListener][error]', e); } catch {}
      }
    })();
    return () => {
      try {
        if (typeof removeListener === 'function') {
          removeListener();
          try { console.log('[useDebateTopicListener][removeListener] for /topic/game/debate/' + rid); } catch {}
        }
      } catch {}
      if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
    };
  }, [enabled, roomId, ws.connected]);
}
