import { useEffect, useMemo, useRef } from 'react';
import type { IMessage } from '@stomp/stompjs';
import { useWebSocket } from '../providers/WebSocketProvider';

export type RoomEventType =
  | 'PARTICIPANT_JOINED'
  | 'PARTICIPANT_LEFT'
  | 'READY_TOGGLED'
  | 'ROOM_CREATED'
  | 'ROOM_DELETED'
  | 'ROOM_SETTINGS_UPDATED'
  | 'PARTICIPANT_UPDATED'
  | 'GAME_STARTED';

export type RoomEventMessage = {
  type: RoomEventType | string;
  roomId: number;
  senderId?: number;
  payload?: any;
  timestamp?: string | number;
};

export type UseCommunityRoomWSOptions = {
  onMessage?: (msg: RoomEventMessage, raw: IMessage) => void;
  // 에러/예외 메시지(Log용)
  onError?: (error: unknown) => void;
  enabled?: boolean;
  // 구독 해제 시 호출 (상태 초기화 등)
  onUnsubscribe?: () => void;
};

/**
 * 대기방 STOMP 구독 및 액션 발행을 위한 커스텀 훅
 * - 구독: /topic/room/{roomId}
 * - 발행: /app/room/{roomId}/ready|start|settings/update|participant/update|leave|delete
 */
export function useCommunityRoomWS(roomId?: number | string, opts?: UseCommunityRoomWSOptions) {
  const { subscribe, publish, connect, connected } = useWebSocket();
  const lastRoomIdRef = useRef<number | string | undefined>(undefined);

  useEffect(() => {
    if (!roomId) return;
    if (opts && opts.enabled === false) return;

    let unsubscribe: (() => void) | null = null;

    const run = async () => {
      try {
        // 연결은 내부에서 큐잉되므로, 비차단으로 트리거만 호출
        try { if (__DEV__) console.log('[WS][waiting][connect] try connect (non-blocking)'); } catch {}
        try { Promise.resolve(connect()); } catch {}
        const destination = `/topic/room/${roomId}`;
        try { if (__DEV__) console.log('[WS][waiting][subscribe] ->', destination); } catch {}
        unsubscribe = await subscribe(destination, (msg) => {
          let parsed: RoomEventMessage | null = null;
          try {
            parsed = JSON.parse(msg.body);
          } catch {
            // 백엔드에서 DTO를 Map으로 내려줄 경우 프레임이 객체일 수 있으므로 방어
            parsed = {
              type: 'UNKNOWN',
              roomId: Number(roomId),
              payload: msg.body,
            } as any;
          }
          try { opts?.onMessage?.(parsed as RoomEventMessage, msg); } catch {}
        });
        if (typeof unsubscribe === 'function') {
          try { if (__DEV__) console.log('[WS][waiting][subscribe] ok for', destination); } catch {}
        }
      } catch (e) {
        try { opts?.onError?.(e); } catch {}
      }
    };

    // 동일 roomId로의 중복 실행 방지
    if (lastRoomIdRef.current !== roomId) {
      run();
      lastRoomIdRef.current = roomId;
    }

    return () => {
      try {
        if (typeof unsubscribe === 'function') {
          unsubscribe();
          try { if (__DEV__) console.log('[WS][waiting][unsubscribe] from /topic/room/' + roomId); } catch {}
        }
        try { opts?.onUnsubscribe?.(); } catch {}
      } catch {}
    };
  }, [roomId, opts?.enabled]);

  const actions = useMemo(() => {
    const rid = roomId;
    return {
      // 준비 상태 토글
      readyToggle: async () => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] readyToggle -> /app/room/' + rid + '/ready'); } catch {}
        await publish(`/app/room/${rid}/ready`, {});
      },
      // 게임 시작
      startGame: async () => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] startGame -> /app/room/' + rid + '/start'); } catch {}
        await publish(`/app/room/${rid}/start`, {});
      },
      // 방 설정 수정
      updateSettings: async (changes: Record<string, any>) => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] updateSettings -> /app/room/' + rid + '/settings/update', changes); } catch {}
        await publish(`/app/room/${rid}/settings/update`, changes ?? {});
      },
      // 참가자 정보 수정
      updateParticipant: async (updateData: Record<string, any>) => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] updateParticipant -> /app/room/' + rid + '/participant/update', updateData); } catch {}
        await publish(`/app/room/${rid}/participant/update`, updateData ?? {});
      },
      // 방 나가기
      leaveRoom: async () => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] leaveRoom -> /app/room/' + rid + '/leave'); } catch {}
        await publish(`/app/room/${rid}/leave`, {});
      },
      // 방 삭제
      deleteRoom: async () => {
        if (rid == null) return;
        try { if (__DEV__) console.log('[WS][waiting][send] deleteRoom -> /app/room/' + rid + '/delete'); } catch {}
        await publish(`/app/room/${rid}/delete`, {});
      },
    } as const;
  }, [roomId, publish]);

  return {
    connected,
    ...actions,
  } as const;
}
