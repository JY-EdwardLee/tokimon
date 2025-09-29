import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Image, Pressable, Alert } from 'react-native';
import { Bubble } from '../components/Bubble';
import { ChatField } from '../components/ChatField';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ms } from '../utils/scale';
import { IMessage } from '@stomp/stompjs';
import { getUserData } from '../utils/authStorage';
import { postJson } from '../utils/api';
import { useWebSocket } from '../providers/WebSocketProvider';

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

export const FriendMonsterChatScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{
    friendMonsterId?: string;
    friendMonsterName?: string;
    friendNickname?: string; // optional; we'll prefer myNickname from auth
    friendId?: string; // sometimes used to carry monsterId
    repMonsterIdx?: string;
    repMonsterType?: string;
    repMonsterLevel?: string;
    repMonsterName?: string;
    sessionId?: string;
  }>();

  const listRef = useRef<FlatList<Message>>(null);
  const { connected, subscribe, publish } = useWebSocket();

  const [messages, setMessages] = useState<Message[]>([]);
  const [awaitingReply, setAwaitingReply] = useState(false);
  const [typingDots, setTypingDots] = useState<string>('');
  const [sessionIdState, setSessionIdState] = useState<number | undefined>(
    params.sessionId ? Number(params.sessionId) : undefined
  );
  const [userId, setUserId] = useState<number | null>(null);
  const [myNickname, setMyNickname] = useState<string>('');

  const monsterId = useMemo(() => {
    return params.friendMonsterId
      ? Number(params.friendMonsterId)
      : params.friendId
      ? Number(params.friendId)
      : params.repMonsterIdx
      ? Number(params.repMonsterIdx)
      : undefined;
  }, [params.friendMonsterId, params.friendId, params.repMonsterIdx]);

  const monsterType = params.repMonsterType ? Number(params.repMonsterType) : undefined;
  const monsterLevel = params.repMonsterLevel ? Number(params.repMonsterLevel) : undefined;
  const monsterName = params.friendMonsterName || params.repMonsterName || '몬스터';

  const scrollToBottom = () => {
    listRef.current?.scrollToEnd({ animated: true });
  };

  useEffect(() => {
    if (connected && awaitingReply) {
      setTypingDots('.');
      const timer = setInterval(() => {
        setTypingDots((prev) => (prev.length >= 3 ? '.' : prev + '.'));
      }, 500);
      return () => clearInterval(timer);
    }

    setTypingDots('');
  }, [connected, awaitingReply]);

  useEffect(() => {
    if (connected && awaitingReply) scrollToBottom();
  }, [typingDots]);

  // Load current user info
  useEffect(() => {
    (async () => {
      try {
        const data = await getUserData();
        if (data?.userId) setUserId(data.userId);
        if (data?.nickname) setMyNickname(String(data.nickname));
      } catch {}
    })();
  }, []);

  // Create friend session if not provided
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (sessionIdState) return;
        if (!monsterId) return;
        if (!userId) return;
        const body: any = {
          userId,
          monsterId,
          userNickname: myNickname || '나',
        };
        if (monsterName && String(monsterName).trim().length > 0) {
          body.monsterName = monsterName;
        }
        try { console.log('[FriendChat] create session POST /chat/friend/session', body); } catch {}
        const resp: any = await postJson('/chat/friend/session', body);
        try { console.log('[FriendChat] create session response', resp); } catch {}
        let sid: number | undefined;
        if (resp) {
          const raw = typeof resp.sessionId !== 'undefined' ? resp.sessionId : resp.data?.sessionId;
          if (typeof raw === 'string') sid = Number(raw);
          else if (typeof raw === 'number') sid = raw;
        }
        if (!sid) {
          try { console.warn('[FriendChat] unexpected session create response', resp); } catch {}
          return;
        }
        if (!cancelled) setSessionIdState(sid);
      } catch (e) {
        try { console.warn('[FriendChat] session create failed', e); } catch {}
      }
    })();
    return () => { cancelled = true; };
  }, [sessionIdState, monsterId, userId, monsterName, myNickname]);

  // Subscribe to friend chat queue
  useEffect(() => {
    if (!sessionIdState) return;
    const dest = `/queue/chat/friend/${sessionIdState}`;
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        cleanup = await subscribe(dest, (msg: IMessage) => {
          try {
            const payload = JSON.parse(msg.body);
            try { console.log('[FriendChat] received payload:', payload); } catch {}
            if (payload?.type === 'CHATBOT_FRIEND_MSG_RECEIVED') {
              const text = payload?.payload?.text as string | undefined;
              if (text) {
                setMessages((prev) => [
                  ...prev,
                  { id: `bot-${payload.payload.messageId || Date.now().toString()}`, text, side: 'left' },
                ]);
                setAwaitingReply(false);
              }
            }
          } catch {}
        });
      } catch (e) {
        try { console.warn('[FriendChat] subscribe failed', e); } catch {}
      }
    })();
    return () => {
      try { cleanup?.(); } catch {}
      setAwaitingReply(false);
    };
  }, [sessionIdState, subscribe]);

  const handleSend = async (text: string) => {
    if (awaitingReply) return;
    try {
      const sid = sessionIdState;
      if (!sid) return;
      const messageId = generateUUID();
      // Include a client messageId for correlation (backend may ignore extra fields)
      const body: any = { content: text, sessionId: sid, messageId };
      try { console.log('[FriendChat] publish /app/chat/friend.ask', body); } catch {}
      await publish('/app/chat/friend.ask', body);
      setMessages((prev) => [...prev, { id: `user-${messageId}`, text, side: 'right' }]);
      setAwaitingReply(true);
    } catch (e) {
      try { console.warn('[FriendChat] publish failed', e); } catch {}
    }
  };

  function generateUUID() {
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

  const messagesWithTyping: Message[] = connected && awaitingReply
    ? [...messages, { id: 'typing-indicator', text: typingDots || '.', side: 'left' }]
    : messages;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <Pressable onPress={() => {
          Alert.alert(
            '대화 종료',
            `${monsterName}와(과) 대화를 종료하시겠습니까?\n대화 내용이 저장되지 않아요`,
            [
              { text: '취소', style: 'cancel' },
              { text: '종료', style: 'destructive', onPress: () => router.back() },
            ]
          );
        }}>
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

        <View style={{ width: 24 }} />
      </View>

      <FlatList
        ref={listRef}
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

      <View style={styles.inputBox}>
        {connected && awaitingReply && (
          <Text style={styles.waitingText}>답장 기다리는 중…</Text>
        )}
        <ChatField onSend={handleSend} placeholder="메시지를 입력하세요" />
      </View>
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