import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable } from 'react-native';
import { Bubble } from '../components/Bubble';
import { ChatField } from '../components/ChatField';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ms } from '../utils/scale';
import { getTokens } from '../utils/authStorage';
import { getJson } from '../utils/api';
import { ChatHistoryCalendarModal } from '../components/ChatHistoryCalendarModal';

// Friend 타입에서 몬스터 관련만 추출해서 사용
const TYPE_KEY: Record<number, 'red' | 'yellow' | 'blue' | 'gray' | 'green'> = {
  1: 'red',
  2: 'yellow',
  3: 'blue',
  4: 'gray',
  5: 'green',
};

const MONSTER_IMAGES = {
  red: {
    1: require('../../assets/monster/red_level_1.png'),
    2: require('../../assets/monster/red_level_2.png'),
    3: require('../../assets/monster/red_level_3.png'),
  },
  yellow: {
    1: require('../../assets/monster/yellow_level_1.png'),
    2: require('../../assets/monster/yellow_level_2.png'),
    3: require('../../assets/monster/yellow_level_3.png'),
  },
  blue: {
    1: require('../../assets/monster/blue_level_1.png'),
    2: require('../../assets/monster/blue_level_2.png'),
    3: require('../../assets/monster/blue_level_3.png'),
  },
  gray: {
    1: require('../../assets/monster/gray_level_1.png'),
    2: require('../../assets/monster/gray_level_2.png'),
    3: require('../../assets/monster/gray_level_3.png'),
  },
  green: {
    1: require('../../assets/monster/green_level_1.png'),
    2: require('../../assets/monster/green_level_2.png'),
    3: require('../../assets/monster/green_level_3.png'),
  },
} as const;

const getMonsterImage = (type?: number, level?: number) => {
  const color = type ? TYPE_KEY[type] : undefined;
  if (!color || !level) return require('../../assets/monster/egg.png');
  return (MONSTER_IMAGES as any)[color]?.[level] ?? require('../../assets/monster/ghost_monster.png');
};

type Message = {
  id: string;
  text: string;
  side: 'left' | 'right'; // left: 몬스터, right: 사용자
};

export const MonsterChatScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    friendId: string;
    friendName: string;
    repMonsterIdx?: string;
    repMonsterType?: string;
    repMonsterLevel?: string;
    repMonsterName?: string;
    imageUrl?: string;
  }>();

  const [historyMessages, setHistoryMessages] = useState<Message[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [calendarVisible, setCalendarVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monsterId = params.repMonsterIdx ? Number(params.repMonsterIdx) : 1;

  const fetchHistory = async (date: string) => {
    try {
      setLoadingHistory(true);

      const { accessToken, tokenType } = await getTokens();
      if (!accessToken) throw new Error('토큰 없음');

      const res = await getJson<{
        success: boolean;
        data: {
          date: string;
          sessionId: number;
          totalMessages: number;
          conversations: {
            question: string;
            response: string;
            questionTime: string;
            responseTime: string;
          }[];
        };
      }>(
        `/chat/personal/history`,
        { date, monsterId },
        { headers: { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } }
      );

      if (res.success && res.data) {
        const convos = res.data.conversations.flatMap((c, idx) => [
          {
            id: `q-${idx}`,
            text: c.question,
            side: 'right' as const,
            createdAt: new Date(c.questionTime),
          },
          {
            id: `r-${idx}`,
            text: c.response,
            side: 'left' as const,
            createdAt: new Date(c.responseTime),
          },
        ]);
        setHistoryMessages(convos);
      }
    } catch (e: any) {
      console.error(e);
      setHistoryMessages([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  const [messages, setMessages] = useState<Message[]>([
    { id: '1', text: '심심해심심해심\n심해심심해심해', side: 'left' },
    { id: '2', text: '나도나도나도나도\n나도나도나도나도', side: 'right' },
    { id: '3', text: '자소서자소서자소서', side: 'left' },
    { id: '4', text: '삼성전자 lg cns 한화\n시스템 lig 넥스원', side: 'right' },
  ]);

  const handleSend = (text: string) => {
    const newMsg: Message = {
      id: Date.now().toString(),
      text,
      side: 'right',
    };
    setMessages((prev) => [...prev, newMsg]);

    // TODO: 여기서 API 호출 후 몬스터 답변 push 가능
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), text: '몬스터 답변 예시', side: 'left' },
      ]);
    }, 1200);
  };

  // 파라미터 정리
  const monsterType = params.repMonsterType ? Number(params.repMonsterType) : undefined;
  const monsterLevel = params.repMonsterLevel ? Number(params.repMonsterLevel) : undefined;
  const monsterName = params.repMonsterName ?? '몬스터';
  const friendName = params.friendName ?? '친구';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 상단 헤더 */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color="#111" />
        </Pressable>

        <View style={styles.monsterInfo}>
          <Image
            source={getMonsterImage(monsterType, monsterLevel)}
            style={styles.monsterImg}
            resizeMode="contain"
          />
          <Text style={styles.monsterName}>{monsterName}</Text>
        </View>

        <Pressable onPress={()=> setCalendarVisible(true)}>
          <Ionicons name="calendar-outline" size={22} color="#111" />
        </Pressable>
      </View>

      {/* 채팅 목록 */}
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Bubble
            text={item.text}
            side={item.side}
            color={item.side === 'left' ? '#ffffff' : '#93C5FD'}
            style={{ marginVertical: 4 }}
          />
        )}
        contentContainerStyle={{ padding: 12 }}
      />

      {/* 입력창 */}
      <View style={styles.inputBox}>
        <ChatField onSend={handleSend} placeholder="메시지를 입력하세요" />
      </View>

      <ChatHistoryCalendarModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        onSelectDate={(date) => {
          setSelectedDate(date);
          fetchHistory(date);
        }}
      />

    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: ms(12),
    backgroundColor: '#fff',
    borderBottomWidth: ms(1),
    borderColor: 'rgba(0,0,0,0.08)',
  },
  monsterInfo: { alignItems: 'center' },
  monsterImg: { width: ms(100), height: ms(100) },
  friendName: { marginTop: ms(4), fontWeight: '600', fontSize: 14, color: '#374151' },
  monsterName: { fontWeight: 'bold', fontSize: 16, color: '#111827' },
  inputBox: {
    padding: ms(10),
    marginBottom: 68,
    backgroundColor: '#F3F4F6',
  },
});
