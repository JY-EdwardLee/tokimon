import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable, Keyboard, Platform } from 'react-native';
import { Bubble } from '../components/Bubble';
import { ChatField } from '../components/ChatField';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ms } from '../utils/scale';
import { IMessage } from '@stomp/stompjs';
import { getUserData, getTokens } from '../utils/authStorage';
import { postJson, getJson } from '../utils/api';
import { useWebSocket } from '../providers/WebSocketProvider';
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
    sessionId?: string;
  }>();

  const listRef = useRef<FlatList<Message>>(null); // 메시지 리스트 스크롤용

  const { connected, subscribe, publish } = useWebSocket();
  const [messages, setMessages] = useState<Message[]>([]);
  const [userId, setUserId] = useState<number | null>(null);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [typingDots, setTypingDots] = useState<string>('');
  const [sessionIdState, setSessionIdState] = useState<number | undefined>(
    params.sessionId ? Number(params.sessionId) : undefined
  );
  const [historyMessages, setHistoryMessages] = useState<Message[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [calendarVisible, setCalendarVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const monsterId = params.repMonsterIdx ? Number(params.repMonsterIdx) : 1;

  const fetchTodayHistory = async () => {
  try {
    setLoadingHistory(true);
    
    const { accessToken, tokenType } = await getTokens();
    if (!accessToken) throw new Error('토큰 없음');

    const res = await getJson<{
      success: boolean;
      message: string;
      data: {
        idx: number;
        user_question: string;
        bot_response: string;
        question_time: string;
        response_time: string;
        status: string;
      }[];
    }>(
      `/chat/self/history/today`,
      { monsterId }, // query params
      { headers: { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } }
    );
    console.log("monsterId: ", monsterId)
    console.log(res);

    if (res.success && res.data) {
      const convos = res.data.flatMap((c, idx) => [
        {
          id: `q-${idx}`,
          text: c.user_question,
          side: 'right' as const,
          createdAt: new Date(c.question_time),
        },
        {
          id: `r-${idx}`,
          text: c.bot_response,
          side: 'left' as const,
          createdAt: new Date(c.response_time),
        },
      ]);
      setHistoryMessages(convos);
    }
  } catch (e: any) {
    console.error('[Chat] fetchTodayHistory failed', e);
    setHistoryMessages([]);
  } finally {
    setLoadingHistory(false);
  }
};

  const scrollToBottom = () => {
    listRef.current?.scrollToEnd({ animated: true });
  };

  const handleSend = async (text: string) => {
    if (awaitingReply) return; // enforce turn-taking
    try {
      const sid = sessionIdState;
      const monsterId = params.friendId ? Number(params.friendId) : undefined;
      if (!sid || !monsterId || !userId) {
        console.warn('[Chat] Cannot send: missing ids', { connected, sid, monsterId, userId });
        return;
      }
      const messageId = generateUUID();
      const body = {
        content: text,
        monsterId,
        userId,
        messageId,
        sessionId: sid,
      };
      console.log('[Chat] publishing to /app/chat/self.ask', body);
      await publish('/app/chat/self.ask', body);
      // Only append locally after successful publish
      const newMsg: Message = { id: `user-${messageId}`, text, side: 'right' };
      setMessages((prev) => [...prev, newMsg]);
      setAwaitingReply(true);
    } catch (e) {
      // optionally handle publish error
      console.warn('[Chat] publish failed', e);
    }
  };

  // 파라미터 정리
  const monsterType = params.repMonsterType ? Number(params.repMonsterType) : undefined;
  const monsterLevel = params.repMonsterLevel ? Number(params.repMonsterLevel) : undefined;
  const monsterName = params.repMonsterName ?? '몬스터';
  const friendName = params.friendName ?? '친구';

  //화면 진입 후 오늘 기록 불러오기
  useEffect(() => {
    fetchTodayHistory();
  }, [monsterId]);
  const combinedMessages = [...historyMessages, ...messages];
  // Temporary typing bubble while awaiting bot response
  const messagesWithTyping: Message[] = (connected && awaitingReply)
    ? [...combinedMessages, { id: 'typing-indicator', text: typingDots || '.', side: 'left' }]
    : combinedMessages;

  // Animate typing indicator: "." -> ".." -> "..." -> "."
  useEffect(() => {
    if (connected && awaitingReply) {
      setTypingDots('.');
      const timer = setInterval(() => {
        setTypingDots((prev) => (prev.length >= 3 ? '.' : prev + '.'));
      }, 500);
      return () => clearInterval(timer);
    } else {
      setTypingDots('');
    }
  }, [connected, awaitingReply]);

  // Keep view pinned to bottom while indicator animates
  useEffect(() => {
    if (connected && awaitingReply) scrollToBottom();
  }, [typingDots]);


  // // 세션 생성: 파라미터에 sessionId가 없으면 API로 생성
  // useEffect(() => {
  //   let cancelled = false;
  //   (async () => {
  //     try {
  //       if (sessionIdState) return; // already have one
  //       const monsterId = params.friendId ? Number(params.friendId) : undefined;
  //       if (!monsterId) return;
  //       if (!userId) return; // userId 필요
  //       const nameForSession = monsterName || '몬스터';
  //       // 백엔드 응답 형태 유연 처리: { success, data: { sessionId } } 혹은 { sessionId }
  //       const resp: any = await postJson('/chat/self/session', {
  //         userId,
  //         monsterId,
  //         monsterName: nameForSession,
  //       });
  //       let sid: number | undefined = undefined;
  //       if (typeof resp === 'object' && resp) {
  //         if (typeof resp.sessionId === 'number') sid = resp.sessionId;
  //         else if (resp.data && typeof resp.data.sessionId === 'number') sid = resp.data.sessionId;
  //       }
  //       if (!sid) {
  //         try { console.warn('[Chat] session create: unexpected response', resp); } catch {}
  //         return;
  //       }
  //       if (!cancelled) setSessionIdState(sid);
  //     } catch (e) {
  //       try { console.warn('[Chat] failed to create session', e); } catch {}
  //     }
  //   })();
  //   return () => { cancelled = true; };
  // }, [params.friendId, sessionIdState, userId, monsterName]);

  useEffect(() => {
    // Load userId for sending
    (async () => {
      try {
        const data = await getUserData();
        if (data?.userId) setUserId(data.userId);
      } catch {}
    })();
  }, []);

  useEffect(() => {
    if (!sessionIdState) return;
    const dest = `/queue/chat/self/${sessionIdState}`;
    console.log('[Chat] subscribing to', dest);
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        cleanup = await subscribe(dest, (msg: IMessage) => {
          try {
            console.log('[Chat] received raw message:', msg.body);
            const payload = JSON.parse(msg.body);
            if (payload?.type === 'CHATBOT_MY_MSG_RECEIVED') {
              const text = payload?.payload?.text as string | undefined;
              if (text) {
                setMessages((prev) => [
                  ...prev,
                  { id: `bot-${payload.payload.messageId || Date.now().toString()}` , text, side: 'left' },
                ]);
                setAwaitingReply(false);
              }
            }
          } catch {}
        });
      } catch (e) {
        try { console.warn('[Chat] subscribe failed', e); } catch {}
      }
    })();
    return () => {
      try { cleanup?.(); } catch {}
      setAwaitingReply(false);
    };
  }, [sessionIdState, subscribe]);

  function generateUUID() {
    // Simple UUID v4 generator
    // Not cryptographically strong, sufficient for request/response correlation
    let d = new Date().getTime();
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      d += performance.now();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = (d + Math.random() * 16) % 16 | 0;
      d = Math.floor(d / 16);
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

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
        ref = {listRef}
        data={messagesWithTyping}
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

      {/* 입력창 */}
      <View style={styles.inputBox}>
        {/* {!connected && sessionIdState && ( */}
          {/* <Text style={styles.waitingText}>연결 중… (입력은 가능합니다)</Text> */}
        {/* )} */}
        {connected && awaitingReply && (
          <Text style={styles.waitingText}>답장 기다리는 중…</Text>
        )}
        <ChatField onSend={handleSend} placeholder="메시지를 입력하세요"  />
        {/* Optionally show connection status */}
        {/* <Text style={{ textAlign: 'center', color: connected ? 'green' : 'red' }}>{connected ? 'Connected' : 'Disconnected'}</Text> */}
      </View>

      <ChatHistoryCalendarModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        onSelectDate={(date) => {
          setCalendarVisible(false);
          setSelectedDate(date);
          router.push({
            pathname: '/monster-chat-history',
            params: {
              date,
              monsterId: String(monsterId),
              monsterName,
              monsterType: monsterType ? String(monsterType) : '',
              monsterLevel: monsterLevel ? String(monsterLevel) : '',
            },
          });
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
  friendName: { marginTop: ms(4), fontWeight: '600', fontSize: 13, color: '#374151' },
  monsterName: { fontWeight: 'bold', fontSize: 13, color: '#111827' },
  inputBox: {
    padding: ms(15),
    marginBottom: 43,
    backgroundColor: 'transparent',
  },
  waitingText: {
    textAlign: 'center',
    color: '#6B7280',
    fontSize: 12,
    marginBottom: ms(6),
  },
});
