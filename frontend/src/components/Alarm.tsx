// components/Alarm.tsx
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { StyleSheet, Image, View, Text, Pressable, ActivityIndicator, FlatList } from 'react-native';
import { markAllNotificationsRead, markNotificationRead, type NotificationItem, ackNotifications, subscribeUserNotifications, formatServerMessageToItem, fetchNotifications } from '../services/notifications';
import { getUserData } from '../utils/authStorage';
import { useWebSocket } from '../providers/WebSocketProvider';
import { useRouter } from 'expo-router';
import { formatRelativeTime } from '../utils/time';

type AlarmProps = {
  size?: number; // icon/container size in px
  dropdownMaxHeight?: number;
};

export const Alarm: React.FC<AlarmProps> = ({ size = 70, dropdownMaxHeight = 280 }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const unsubRef = useRef<null | (() => void)>(null);
  const { notificationUnread, resetNotificationUnread } = useWebSocket();
  const router = useRouter();

  const badgeCount = notificationUnread;

  const badgeSize = Math.max(16, Math.round(size * 0.26));
  const badgeRight = Math.round(size * 0.23);
  const badgeTop = Math.round(size * 0.24);
  const fontSize = Math.max(10, Math.round(size * 0.17));

  const toggleOpen = async () => {
    const next = !open;
    console.log('[ALARM] toggleOpen ->', next);
    setOpen(next);
    if (next) {
      setLoading(true);
      setError(null);
      console.log('[ALARM] open: fetching existing notifications and waiting for WS pushes...');
      try {
        const list = await fetchNotifications();
        const sorted = [...(list ?? [])].sort((a, b) => {
          const ta = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });
        setItems(sorted);
        try { resetNotificationUnread(); } catch {}
      } catch (e: any) {
        console.warn('[ALARM] fetchNotifications failed', e?.message || e);
        setError(e?.message ?? '알림을 불러오지 못했어요.');
      } finally {
        setLoading(false);
      }
    } else {
      try { console.log('[ALARM] close: unsubscribing'); unsubRef.current?.(); } catch (e) { console.warn('[ALARM] unsubscribe error', e); }
      unsubRef.current = null;
    }
  };

  const handleMarkAll = async () => {
    try {
      const idsToAck = items.filter((it) => !it.read).map((it) => it.id);
      console.log('[ALARM] markAll -> idsToAck', idsToAck);
      if (idsToAck.length > 0) {
        await ackNotifications(idsToAck);
        setItems((prev) => prev.map((it) => ({ ...it, read: true })));
      }
      try { resetNotificationUnread(); } catch {}
    } catch (e: any) {
      console.warn('[ALARM] markAll WS failed, fallback to REST', e?.message || e);
      try {
        await markAllNotificationsRead();
        setItems((prev) => prev.map((it) => ({ ...it, read: true })));
        try { resetNotificationUnread(); } catch {}
      } catch (err: any) {
        console.error('[ALARM] markAll REST failed', err?.message || err);
        setError(err?.message ?? '전체 읽음 처리에 실패했어요.');
      }
    }
  };

  const handleItemPress = async (item: NotificationItem) => {
    const id = item.id;
    console.log('[ALARM] itemPress ->', id, item?.eventType);
    try {
      await ackNotifications([id]);
      setItems((prev) => prev.map((it) => (String(it.id) === String(id) ? { ...it, read: true } : it)));
    } catch (e: any) {
      console.warn('[ALARM] itemPress WS failed, fallback to REST', e?.message || e);
      try {
        await markNotificationRead(id);
        setItems((prev) => prev.map((it) => (String(it.id) === String(id) ? { ...it, read: true } : it)));
      } catch (err: any) {
        console.error('[ALARM] itemPress REST failed', err?.message || err);
        setError(err?.message ?? '읽음 처리에 실패했어요.');
      }
    }

    if (item?.eventType === 'FRIEND_REQUEST_RECEIVED') {
      try {
        setOpen(false);
        try { unsubRef.current?.(); } catch {}
        unsubRef.current = null;
        router.push({ pathname: '/friends', params: { tab: 'incoming' } });
      } catch (e) {
        console.warn('[ALARM] navigate to friends incoming failed', e);
      }
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!open) return;
      try {
        const me = await getUserData();
        const uid = me?.userId;
        console.log('[ALARM] effect(open) -> uid', uid);
        if (!uid) return;
        if (cancelled) return;
        unsubRef.current = await subscribeUserNotifications(uid, (serverMsg) => {
          console.log('[ALARM] push received', serverMsg?.type, serverMsg);
          const uiItem = formatServerMessageToItem(serverMsg);
          setItems((prev) => {
            const map = new Map<string, NotificationItem>();
            for (const it of prev) map.set(String(it.id), it);
            map.set(String(uiItem.id), uiItem);
            const merged = Array.from(map.values()).sort((a, b) => {
              const ta = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
              const tb = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
              return tb - ta;
            });
            console.log('[ALARM] list updated -> count', merged.length);
            return merged;
          });
        });
      } catch (e) {
        console.warn('[ALARM] subscribe failed', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Pressable onPress={toggleOpen} hitSlop={8} accessibilityRole="button" style={styles.iconWrap}>
        <Image source={require('../../assets/icons/bell-icon.png')} style={{ width: size, height: size }} />
        {badgeCount > 0 && (
          <View style={[styles.badge, { right: badgeRight, top: badgeTop, minWidth: badgeSize, height: badgeSize }]}>
            <Text style={[styles.badgeText, { fontSize }]}>{badgeCount}</Text>
          </View>
        )}
      </Pressable>

      {open && (
        <View style={[styles.dropdown, { maxHeight: dropdownMaxHeight }]}>
          <View style={styles.dropdownHeader}>
            <Text style={styles.dropdownTitle}>알림</Text>
            <Pressable onPress={handleMarkAll} hitSlop={8}>
              <Text style={styles.markAll}>전체 읽음</Text>
            </Pressable>
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator />
            </View>
          ) : error ? (
            <View style={styles.loadingBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : items.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>알림이 없습니다.</Text>
            </View>
          ) : (
            <FlatList
              data={items}
              keyExtractor={(it) => String(it.id)}
              ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
              renderItem={({ item }) => (
                <Pressable onPress={() => handleItemPress(item)} style={[styles.itemRow, !item.read ? styles.itemUnread : null]}>
                  {item.eventType === 'FRIEND_REQUEST_RECEIVED' ? (
                    <>
                      {/* Avatar + Nickname + Time for friend request */}
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.itemName} numberOfLines={1}>
                          {(item.eventPayload && (item.eventPayload as any).fromNickname) ? (item.eventPayload as any).fromNickname : '알 수 없음'}
                        </Text>
                        {item.createdAt ? (
                          <Text style={styles.itemTime}>{formatRelativeTime(item.createdAt)}</Text>
                        ) : null}
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemText} numberOfLines={2}>{item.message}</Text>
                        {item.createdAt ? <Text style={styles.itemTime}>{formatRelativeTime(item.createdAt)}</Text> : null}
                      </View>
                    </>
                  )}
                  {!item.read && <View style={styles.unreadDot} />}
                </Pressable>
              )}
              style={{ maxHeight: dropdownMaxHeight - 44 }}
              showsVerticalScrollIndicator
            />
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    backgroundColor: '#FF0000',
    borderRadius: 30,
    textAlign: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: 'white',
    fontWeight: '700',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 6,
    width: 280,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
    zIndex: 1000,
  },
  dropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  dropdownTitle: { fontWeight: '800', color: '#1F2937' },
  markAll: { color: '#4B5563', fontWeight: '700' },
  loadingBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  emptyBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24 },
  emptyText: { color: '#6B7280' },
  errorText: { color: '#EF4444' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 10,
    padding: 10,
  },
  itemUnread: { backgroundColor: '#EEF2FF' },
  itemText: { color: '#1F2937', fontSize: 13, fontWeight: '600' },
  itemTime: { color: '#6B7280', fontSize: 11, marginTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#6366F1', marginLeft: 8 },
  itemAvatar: { width: 36, height: 36, borderRadius: 18 },
  itemName: { color: '#111827', fontSize: 14, fontWeight: '700' },
});
