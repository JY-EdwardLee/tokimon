import { WebSocketSingleton } from './websocket';

export type NotificationItem = {
  id: number | string;
  message: string;
  createdAt?: string;
  read?: boolean;
  // optional event metadata from server push to enable navigation
  eventType?: NotificationType;
  eventPayload?: any;
};

// NOTE: REST 기반 목록/읽음 API는 사용하지 않습니다. (WS-only)
export type NotificationsResponse = never;

// Server push types (WebSocket)
export type NotificationType =
  | 'FRIEND_REQUEST_RECEIVED'
  | 'FRIEND_REQUEST_ACCEPTED'
  | 'FRIEND_REQUEST_REJECTED'
  | 'MONSTER_EVOLVED';

export type FriendRequestReceivedPayload = {
  fromUserId: number;
  fromNickname: string;
};

export type FriendRequestAcceptedPayload = {
  toUserId: number;
  toNickname: string;
};

export type FriendRequestRejectedPayload = {
  fromUserId: number;
  fromNickname: string;
};

export type MonsterEvolvedPayload = {
  monsterId: number;
  type: number;
  level: number;
  monsterName: string;
};

export type NotificationServerMessage = {
  id: number; // notifications PK (읽음 ACK용)
  type: NotificationType;
  userId: number; // 수신자 userId
  timestamp: string; // ISO timestamp
  payload:
    | FriendRequestReceivedPayload
    | FriendRequestAcceptedPayload
    | FriendRequestRejectedPayload
    | MonsterEvolvedPayload;
};

// No REST endpoints (WS-only)

const WS_DESTINATIONS = {
  // Subscribe: /queue/user/{userId}/notification
  subscribeUser: (userId: number | string) => `/queue/user/${userId}/notification`,
  // Send ACK per backend: /app/notification.read
  ackRead: '/app/notification.read',
};

// No REST error helpers required

export async function fetchNotifications(): Promise<NotificationItem[]> {
  // WS 전용: 서버 푸시 기반으로만 알림을 수신합니다.
  // 목록 조회 REST는 사용하지 않으므로, 빈 배열을 반환합니다.
  try { console.log('[NOTI] fetchNotifications (WS-only) -> returning empty list'); } catch {}
  return [];
}

// WebSocket 기반 읽음 ACK: { "notificationIdx": [7] }
export async function ackNotifications(ids: Array<number | string>): Promise<void> {
  const idxs = ids.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  try {
    console.log('[NOTI][ACK] preparing to send (per-id)', idxs);
    if (idxs.length === 0) {
      console.log('[NOTI][ACK] nothing to send');
      return;
    }
    // Backend spec: client sends { "notificationIdx": 7 } for each id
    for (const id of idxs) {
      try {
        await WebSocketSingleton.publish(WS_DESTINATIONS.ackRead, { notificationIdx: id });
        try { console.log('[NOTI][ACK] sent ok', id); } catch {}
      } catch (e) {
        try { console.warn('[NOTI][ACK] send failed for', id, e); } catch {}
        throw e;
      }
    }
  } catch (e) {
    console.warn('[NOTI][ACK] failed', e);
    throw e;
  }
}

export async function markNotificationRead(id: number | string): Promise<void> {
  // WS 전용: 개별 읽음도 WS ACK로 처리
  await ackNotifications([id]);
}

export async function markAllNotificationsRead(): Promise<void> {
  // WS 전용: 일괄 읽음 REST 삭제. 필요 시 호출부에서 모든 ID를 모아 ackNotifications([...])을 사용하세요.
  try { console.log('[NOTI] markAllNotificationsRead (WS-only) -> no-op'); } catch {}
}

// Helper: format server push message to UI item (best-effort message text)
export function formatServerMessageToItem(msg: NotificationServerMessage): NotificationItem {
  const ts = msg.timestamp;
  let text = '';
  switch (msg.type) {
    case 'FRIEND_REQUEST_RECEIVED': {
      const p = msg.payload as FriendRequestReceivedPayload;
      text = `${p.fromNickname}님이 친구 요청을 보냈습니다`;
      break;
    }
    case 'FRIEND_REQUEST_ACCEPTED': {
      const p = msg.payload as FriendRequestAcceptedPayload;
      // Prefer friend's nickname; if missing, avoid showing my own nickname (toNickname)
      const name = (p as any).toNickname;
      text = name ? `${name}님이 친구를 수락하였습니다` : `친구 요청이 수락되었습니다`;
      break;
    }
    case 'FRIEND_REQUEST_REJECTED': {
      const p = msg.payload as FriendRequestRejectedPayload;
      const name = (p as any).toNickname;
      text = name ? `${name}님이 친구를 거절하였습니다` : `친구 요청이 거절되었습니다`;
      break;
    }
    case 'MONSTER_EVOLVED': {
      const p = msg.payload as MonsterEvolvedPayload;
      text = `몬스터 ${p.monsterName}가 ${p.level}레벨로 진화했어요!`;
      break;
    }
    default:
      text = '새 알림이 도착했어요.';
  }
  return {
    id: msg.id,
    message: text,
    createdAt: ts,
    read: false,
    eventType: msg.type,
    eventPayload: msg.payload,
  };
}

// Subscribe to user's notification queue
export async function subscribeUserNotifications(
  userId: number,
  handler: (serverMsg: NotificationServerMessage) => void
): Promise<() => void> {
  const dest = WS_DESTINATIONS.subscribeUser(userId);

  const unsub = await WebSocketSingleton.addTopicListener(dest, (frame) => {
    try {
      const data = JSON.parse(frame.body) as NotificationServerMessage;
      handler(data);
    } catch (e) {
      // ignore malformed
    }
  });

  return () => {
    try {
      unsub();
    } catch (e) {
      // ignore
    }
  };
}
