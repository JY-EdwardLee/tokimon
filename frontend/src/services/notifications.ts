import { getJson, postJson, putJson } from '../utils/api';
import { getUserData } from '../utils/authStorage';
import { WebSocketSingleton } from './websocket';

export type NotificationItem = {
  id: number | string;
  message: string;
  createdAt?: string;
  read?: boolean;
};

export type NotificationsResponse = {
  success: boolean;
  message?: string;
  data: NotificationItem[];
};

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

const ENDPOINTS = {
  list: '/notifications',
  readOne: (id: number | string) => `/notifications/${id}/read`,
  readAll: '/notifications/read-all',
};

const WS_DESTINATIONS = {
  // Subscribe: /queue/user/{userId}/notification
  subscribeUser: (userId: number | string) => `/queue/user/${userId}/notification`,
  // Send ACK per backend: /app/notification.read
  ackRead: '/app/notification.read',
};

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const me = await getUserData();
  const res = await getJson<NotificationsResponse>(ENDPOINTS.list, undefined, {
    headers: { userId: String(me?.userId ?? '') },
  } as any);
  if ((res as any)?.success === false && (res as any)?.message) {
    throw new Error((res as any).message);
  }
  // some backends return array directly
  const data = (res as any)?.data ?? (res as any) ?? [];
  return Array.isArray(data) ? data : [];
}

// WebSocket 기반 읽음 ACK: { "notificationIdx": [7] }
export async function ackNotifications(ids: Array<number | string>): Promise<void> {
  const idxs = ids.map((v) => Number(v)).filter((n) => Number.isFinite(n));
  if (idxs.length === 0) return;
  await WebSocketSingleton.publish(WS_DESTINATIONS.ackRead, { notificationIdx: idxs });
}

export async function markNotificationRead(id: number | string): Promise<void> {
  // Prefer WebSocket ACK per new contract
  try {
    await ackNotifications([id]);
    return;
  } catch (e) {
    // Fallback to REST if WS fails
  }
  const me = await getUserData();
  await putJson<any>(ENDPOINTS.readOne(id), {}, { headers: { userId: String(me?.userId ?? '') } } as any);
}

export async function markAllNotificationsRead(): Promise<void> {
  // If you have all IDs in memory, prefer calling ackNotifications([...ids]) instead.
  // Keeping REST fallback for now.
  const me = await getUserData();
  await postJson<any>(ENDPOINTS.readAll, {}, { headers: { userId: String(me?.userId ?? '') } } as any);
}

// Helper: format server push message to UI item (best-effort message text)
export function formatServerMessageToItem(msg: NotificationServerMessage): NotificationItem {
  const ts = msg.timestamp;
  let text = '';
  switch (msg.type) {
    case 'FRIEND_REQUEST_RECEIVED': {
      const p = msg.payload as FriendRequestReceivedPayload;
      text = `${p.fromNickname}님이 친구 요청을 보냈어요.`;
      break;
    }
    case 'FRIEND_REQUEST_ACCEPTED': {
      const p = msg.payload as FriendRequestAcceptedPayload;
      text = `${p.toNickname}님이 친구 요청을 수락했어요.`;
      break;
    }
    case 'FRIEND_REQUEST_REJECTED': {
      const p = msg.payload as FriendRequestRejectedPayload;
      text = `${p.fromNickname}님이 친구 요청을 거절했어요.`;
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
  return unsub;
}
