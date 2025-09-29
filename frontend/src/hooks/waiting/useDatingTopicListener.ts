import React from 'react';
import { Alert } from 'react-native';
import { useWebSocket } from '../../providers/WebSocketProvider';

export type DatingTopicListenerOptions = {
  enabled?: boolean;
  lastGameStartRef: React.MutableRefObject<number | null>;
  pendingErrorTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  startingTimeoutRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  setStarting: (v: boolean) => void;
  showToast: (msg: string) => void;
};

/**
 * Subscribe to /topic/game/dating/{roomId} to pre-handle DATING_ERROR, ADVICE_TIME in waiting screen.
 */
export function useDatingTopicListener(roomId: number | null | undefined, opts: DatingTopicListenerOptions) {
  const ws = useWebSocket();
  const { enabled = true, lastGameStartRef, pendingErrorTimeoutRef, startingTimeoutRef, setStarting, showToast } = opts;

  React.useEffect(() => {
    const rid = roomId ?? undefined;
    if (!enabled || rid == null) return;
    let removeListener: (() => void) | null = null;
    (async () => {
      try {
        const destination = `/topic/game/dating/${rid}`;
        try { console.log('[useDatingTopicListener][addTopicListener] ->', destination); } catch {}
        removeListener = await ws.addTopicListener(destination, (msg) => {
          try {
            const raw = msg.body;
            let parsed: any = null;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            console.log('[useDatingTopicListener][recv]', { body: raw?.slice?.(0, 200), parsed });
            if (parsed && typeof parsed === 'object') {
              const t = String(parsed.type || parsed.event || '').toUpperCase();
              if (t === 'DATING_ERROR') {
                const msgText = String(parsed.message || '게임 시작 중 오류가 발생했습니다.').replace(/\s+/g, ' ').trim();
                if (pendingErrorTimeoutRef.current) { clearTimeout(pendingErrorTimeoutRef.current); }
                pendingErrorTimeoutRef.current = setTimeout(() => {
                  const now = Date.now();
                  const startedAt = lastGameStartRef.current;
                  if (startedAt && now - startedAt < 3000) {
                    // suppress if just started
                  } else {
                    showToast(String(msgText));
                    try { Alert.alert('알림', String(msgText)); } catch {}
                    try { setStarting(false); } catch {}
                    if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
                  }
                  pendingErrorTimeoutRef.current = null;
                }, 2000);
              }
              if (t === 'ADVICE_TIME') {
                showToast('조언 타임! 30초 동안 몬스터에게 조언을 남겨주세요.');
              }
            }
          } catch {}
        });
      } catch (e) {
        try { console.warn('[useDatingTopicListener][error]', e); } catch {}
      }
    })();
    return () => {
      try {
        if (typeof removeListener === 'function') {
          removeListener();
          try { console.log('[useDatingTopicListener][removeListener] for /topic/game/dating/' + rid); } catch {}
        }
      } catch {}
      if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
    };
  }, [enabled, roomId, ws.connected]);
}
