import { getJson, postJson, putJson } from '../utils/api';
import { getUserData } from '../utils/authStorage';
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
  // Prefer plural first, but we will fall back to singular if server doesn't have plural route
  listPlural: '/notifications',
  listSingular: '/notification',
  readOnePlural: (id: number | string) => `/notifications/${id}/read`,
  readOneSingular: (id: number | string) => `/notification/${id}/read`,
  readAllPlural: '/notifications/read-all',
  readAllSingular: '/notification/read-all',
};

const WS_DESTINATIONS = {
  // Subscribe: /queue/user/{userId}/notification
  subscribeUser: (userId: number | string) => `/queue/user/${userId}/notification`,
  // Send ACK per backend: /app/notification.read
  ackRead: '/app/notification.read',
};

function isNotFoundLike(e: any): boolean {
  const msg = (e?.message || '').toString().toLowerCase();
  // Many Spring setups return 404 with message like "No static resource api/..."
  return e?.status === 404 || msg.includes('no static resource') || msg.includes('not found');
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  const me = await getUserData();
  const uid = String(me?.userId ?? '');
  const candidates: string[] = [
    ENDPOINTS.listPlural,
    ENDPOINTS.listSingular,
    '/community/notifications',
    '/community/notification',
    uid ? `/users/${uid}/notifications` : '',
  ].filter(Boolean) as string[];

  let lastErr: any = null;
  for (const path of candidates) {
    try {
      try { console.log('[NOTI] GET', path); } catch {}
      const res = await getJson<NotificationsResponse>(path, undefined, {
        headers: { userId: uid },
      } as any);
      if ((res as any)?.success === false && (res as any)?.message) {
        throw new Error((res as any).message);
      }
      const data = (res as any)?.data ?? (res as any) ?? [];
      return Array.isArray(data) ? data : [];
    } catch (e: any) {
      lastErr = e;
      if (!isNotFoundLike(e)) throw e;
      try { console.warn('[NOTI] path not found, trying next ->', path); } catch {}
      continue;
    }
  }
  // If all candidates were 404-like (route not found), treat as empty list rather than fatal error
  if (isNotFoundLike(lastErr)) {
    try { console.warn('[NOTI] no notification list endpoint found; returning empty list'); } catch {}
    return [];
  }
  throw lastErr || new Error('Failed to fetch notifications');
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
  // Prefer WebSocket ACK per new contract
  try {
    await ackNotifications([id]);
    return;
  } catch (e) {
    // Fallback to REST if WS fails
  }
  const me = await getUserData();
  const uid = String(me?.userId ?? '');
  const candidates: string[] = [
    ENDPOINTS.readOnePlural(id),
    ENDPOINTS.readOneSingular(id),
    `/community/notifications/${id}/read`,
  ];
  let lastErr: any = null;
  for (const path of candidates) {
    try {
      try { console.log('[NOTI] PUT', path); } catch {}
      await putJson<any>(path, {}, { headers: { userId: uid } } as any);
      return;
    } catch (e: any) {
      lastErr = e;
      if (!isNotFoundLike(e)) throw e;
      try { console.warn('[NOTI] readOne path not found, trying next ->', path); } catch {}
      continue;
    }
  }
  throw lastErr || new Error('Failed to mark notification as read');
}

export async function markAllNotificationsRead(): Promise<void> {
  // If you have all IDs in memory, prefer calling ackNotifications([...ids]) instead.
  // Keeping REST fallback for now.
  const me = await getUserData();
  const uid = String(me?.userId ?? '');
  const candidates: string[] = [
    ENDPOINTS.readAllPlural,
    ENDPOINTS.readAllSingular,
    '/community/notifications/read-all',
  ];
  let lastErr: any = null;
  for (const path of candidates) {
    try {
      try { console.log('[NOTI] POST', path); } catch {}
      await postJson<any>(path, {}, { headers: { userId: uid } } as any);
      return;
    } catch (e: any) {
      lastErr = e;
      if (!isNotFoundLike(e)) throw e;
      try { console.warn('[NOTI] readAll path not found, trying next ->', path); } catch {}
      continue;
    }
  }
  throw lastErr || new Error('Failed to mark all notifications as read');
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
  console.log('[NOTI][SUB] subscribing ->', dest);

  const unsub = await WebSocketSingleton.addTopicListener(dest, (frame) => {
    try {
      console.log('[NOTI][SUB] raw frame', frame?.body);
      const data = JSON.parse(frame.body) as NotificationServerMessage;
      console.log('[NOTI][SUB] parsed', { id: data?.id, type: data?.type, userId: data?.userId });
      handler(data);
    } catch (e) {
      console.warn('[NOTI][SUB] parse failed', e);
      // ignore malformed
    }
  });

  console.log('[NOTI][SUB] subscribed ok ->', dest);

  return () => {
    try {
      console.log('[NOTI][SUB] unsubscribing <-', dest);
      unsub();
      console.log('[NOTI][SUB] unsubscribed ok');
    } catch (e) {
      console.warn('[NOTI][SUB] unsubscribe failed', e);
    }
  };
}
