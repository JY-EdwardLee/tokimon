// app/(app)/chat-history.tsx
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Bubble } from '../components/Bubble';
import { ms } from '../utils/scale';
import { getTokens } from '../utils/authStorage';
import { getJson } from '../utils/api';

// monster image helpers (필요 시 공용 유틸로 빼도 됨)
const TYPE_KEY: Record<number, 'red' | 'yellow' | 'blue' | 'gray' | 'green'> = {
  1: 'red', 2: 'yellow', 3: 'blue', 4: 'gray', 5: 'green',
};
const MONSTER_IMAGES = {
  red: { 1: require('../../assets/monster/red_level_1.png'), 2: require('../../assets/monster/red_level_2.png'), 3: require('../../assets/monster/red_level_3.png') },
  yellow: { 1: require('../../assets/monster/yellow_level_1.png'), 2: require('../../assets/monster/yellow_level_2.png'), 3: require('../../assets/monster/yellow_level_3.png') },
  blue: { 1: require('../../assets/monster/blue_level_1.png'), 2: require('../../assets/monster/blue_level_2.png'), 3: require('../../assets/monster/blue_level_3.png') },
  gray: { 1: require('../../assets/monster/gray_level_1.png'), 2: require('../../assets/monster/gray_level_2.png'), 3: require('../../assets/monster/gray_level_3.png') },
  green: { 1: require('../../assets/monster/green_level_1.png'), 2: require('../../assets/monster/green_level_2.png'), 3: require('../../assets/monster/green_level_3.png') },
} as const;
const getMonsterImage = (type?: number, level?: number) => {
  const color = type ? TYPE_KEY[type] : undefined;
  if (!color || !level) return require('../../assets/monster/egg.png');
  return (MONSTER_IMAGES as any)[color]?.[level] ?? require('../../assets/monster/ghost_monster.png');
};

type Message = { id: string; text: string; side: 'left' | 'right' };

export default function MonsterChatHistoryScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    date: string;              // yyyy-MM-dd
    monsterId: string;         // number string
    monsterName?: string;
    monsterType?: string;      // number string
    monsterLevel?: string;     // number string
  }>();

  const listRef = useRef<FlatList<Message>>(null);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);

  const monsterId = Number(params.monsterId);
  const monsterType = params.monsterType ? Number(params.monsterType) : undefined;
  const monsterLevel = params.monsterLevel ? Number(params.monsterLevel) : undefined;
  const monsterName = params.monsterName ?? '몬스터';
  const date = params.date;

  const fetchHistoryByDate = async () => {
    try {
      setLoading(true);
      setError(null);

      const { accessToken, tokenType } = await getTokens();
      if (!accessToken) throw new Error('토큰 없음');

      // GET /api/chat/self/history/{date}?monsterId=...
      const res = await getJson<{
        success: boolean;
        message: string;
        data: Array<{
          idx: number;
          user_question: string;
          bot_response: string;
          question_time: string;
          response_time: string;
          status: string;
        }>;
      }>(
        `/chat/self/history/${encodeURIComponent(date)}`,
        { monsterId },
        { headers: { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } }
      );
      // console.log('[historyByDate]', res);

      if (!res.success) {
        setMessages([]);
        return;
      }

      const convos: Message[] = res.data.flatMap((c, i) => ([
        { id: `q-${c.idx}-${i}`, text: c.user_question, side: 'right' },
        { id: `r-${c.idx}-${i}`, text: c.bot_response, side: 'left' },
      ]));
      setMessages(convos);
    } catch (e: any) {
      console.warn('[ChatHistory] fetch failed:', e?.message ?? e);
      setError('기록을 불러오지 못했습니다.');
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHistoryByDate(); }, [date, monsterId]);

  const scrollToBottom = () => listRef.current?.scrollToEnd({ animated: false });

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 상단 헤더 (캘린더 아이콘 없음) */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#111" />
        </Pressable>

        <View style={styles.monsterInfo}>
          <Image source={getMonsterImage(monsterType, monsterLevel)} style={styles.monsterImg} resizeMode="contain" />
          <Text style={styles.monsterName}>{monsterName}</Text>
          <Text style={styles.dateLabel}>{date}</Text>
        </View>

        {/* 오른쪽 비움(아이콘 제거) */}
        <View style={{ width: 24 }} />
      </View>

      {/* 본문 */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>이 날짜의 기록이 없습니다.</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Bubble
              text={item.text}
              side={item.side}
              color={item.side === 'left' ? '#ffffff' : '#DBE4F5'}
              style={{ marginVertical: 4 }}
            />
          )}
          contentContainerStyle={{ padding: 12 }}
          onLayout={scrollToBottom}
          onContentSizeChange={scrollToBottom}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: ms(12), backgroundColor: '#fff', borderBottomWidth: ms(1), borderColor: 'rgba(0,0,0,0.08)',
  },
  monsterInfo: { alignItems: 'center' },
  monsterImg: { width: ms(100), height: ms(100) },
  monsterName: { fontWeight: 'bold', fontSize: 13, color: '#111827' },
  dateLabel: { marginTop: 2, fontSize: 11, color: '#6B7280' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { color: '#ef4444' },
  emptyText: { color: '#6B7280' },
});
