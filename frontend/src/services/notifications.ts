import { getJson, postJson, putJson } from '../utils/api';
import { getUserData } from '../utils/authStorage';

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

const ENDPOINTS = {
  list: '/notifications',
  readOne: (id: number | string) => `/notifications/${id}/read`,
  readAll: '/notifications/read-all',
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

export async function markNotificationRead(id: number | string): Promise<void> {
  const me = await getUserData();
  await putJson<any>(ENDPOINTS.readOne(id), {}, { headers: { userId: String(me?.userId ?? '') } } as any);
}

export async function markAllNotificationsRead(): Promise<void> {
  const me = await getUserData();
  await postJson<any>(ENDPOINTS.readAll, {}, { headers: { userId: String(me?.userId ?? '') } } as any);
}
