import React from 'react';
import { View, Text, StyleSheet, Image, ImageBackground, Animated, Easing, Alert, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExitButton } from '../components/ExitButton';
import { Bubble } from '../components/Bubble';
import { LikeButton } from '../components/LikeButton';
// import { ChatField } from '../components/ChatField';
import { AllChatButton } from '../components/AllChatButton';
import { AllChatOverlay } from '../components/AllChatOverlay';
import { MeetingResultOverlay } from '../components/MeetingResultOverlay';
import { MeetingResultBox } from '../components/MeetingResultBox';
import { PromptingBox } from '../components/PromptingBox';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { resolveMonsterImage, getMonsterAssetBy } from '../utils/monsterImages';
import { useMonstersStore } from '../stores/monstersStore';
import { useUIStore } from '../stores/uiStore';
import { useWebSocket } from '../providers/WebSocketProvider';

// 데모 기본 몬스터 상수 제거: 실제 데이터(스토어/파라미터) 기반으로만 렌더링

export const MeetingRoomScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ theme?: string; topic?: string; meetingThemeIdx?: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { publish, addTopicListener } = useWebSocket();
  // Normalize theme/topic into one of the four Korean labels
  const rawTheme = (typeof params.theme === 'string' && params.theme)
    ? params.theme
    : (typeof params.topic === 'string' && params.topic)
      ? params.topic
      : undefined;
  const themeLabel: '카페' | '레스토랑' | '술집' | '공원' = (() => {
    const v = (rawTheme ?? '').toString().trim();
    const lower = v.toLowerCase();
    // Also allow numeric indices (1~4) mapping used by some APIs
    if (v === '1' || lower === 'cafe' || v === '카페') return '카페';
    if (v === '2' || lower === 'restaurant' || v === '레스토랑') return '레스토랑';
    if (v === '3' || lower === 'bar' || lower === 'pub' || v === '술집') return '술집';
    if (v === '4' || lower === 'park' || v === '공원') return '공원';
    // Fallback default
    return '카페';
  })();
  const themeImage = (() => {
    // Map theme labels to assets. Stored under assets/meeting_theme
    switch (themeLabel) {
      case '레스토랑':
        return require('../../assets/meeting_theme/restaurant.png');
      case '술집':
        return require('../../assets/meeting_theme/bar.png');
      case '공원':
        return require('../../assets/meeting_theme/park.png');
      case '카페':
      default:
        return require('../../assets/meeting_theme/cafe.png');
    }
  })();

  // Ephemeral bubble state & animations
  const [mySpeech, setMySpeech] = React.useState<string | null>(null);
  const [oppSpeech, setOppSpeech] = React.useState<string | null>(null);
  const myOpacity = React.useRef(new Animated.Value(0)).current;
  const myTranslate = React.useRef(new Animated.Value(6)).current;
  const oppOpacity = React.useRef(new Animated.Value(0)).current;
  const oppTranslate = React.useRef(new Animated.Value(6)).current;
  const [promptingVisible, setPromptingVisible] = React.useState(false);
  const [myAdvice, setMyAdvice] = React.useState<string | null>(null);
  const { allChatVisible, openAllChat, closeAllChat } = useUIStore();
  const [resultVisible, setResultVisible] = React.useState(false);
  const [resultBoxVisible, setResultBoxVisible] = React.useState(false);
  const [messages, setMessages] = React.useState<{ id: string; text: string; side: 'left' | 'right' }[]>([]);
  const [mySentCount, setMySentCount] = React.useState(0);
  const [oppSentCount, setOppSentCount] = React.useState(0);
  const [oppAffinity, setOppAffinity] = React.useState(0); // 내가 상대에게 준 호감도 (왼쪽 바)
  const [myAffinity, setMyAffinity] = React.useState(0); // 상대가 나에게 준 호감도 (오른쪽 바)
  // 소개팅 턴/평가 잠금 상태
  const [turnNumber, setTurnNumber] = React.useState(0);
  const [canRateThisTurn, setCanRateThisTurn] = React.useState(false);
  // 방 식별자 (라우트 파라미터에서 추론)
  const roomId = React.useMemo(() => {
    const rid = (params as any).roomId ?? (params as any).meetingRoomId ?? (params as any).roomid;
    const n = Number(rid);
    return Number.isFinite(n) && n > 0 ? n : null;
  }, [params]);

  // Responsive sizes
  const monsterSize = Math.min(400, Math.max(240, Math.floor(width * 0.6)));
  const topPadding = Math.max(4, Math.floor(height * 0.04));
  const inputBottom = Math.max(8, (insets.bottom || 0) + 8);
  
  // 좌/우 몬스터: monstersStore를 우선 사용, 라우트 파라미터는 폴백
  const { my, opponent } = useMonstersStore();
  const leftResolved = React.useMemo(() => {
    const typeParam = Number((params as any).leftType ?? (params as any).lftType);
    const levelParam = Number((params as any).leftLevel);
    const nameParam = ((params as any).leftName as string) || undefined;
    const imgParam = ((params as any).leftImageUrl as string) || undefined;
    const type = my?.type != null ? my.type : (Number.isFinite(typeParam) ? typeParam : undefined);
    const level = my?.level != null ? my.level : (Number.isFinite(levelParam) ? levelParam : undefined);
    const monsterName = my?.monsterName ?? nameParam;
    const imageUrl = my?.imageUrl ?? (imgParam || undefined);
    return { type, level, monsterName, imageUrl };
  }, [my, params]);
  const rightResolved = React.useMemo(() => {
    const typeParam = Number((params as any).rightType);
    const levelParam = Number((params as any).rightLevel);
    const nameParam = ((params as any).rightName as string) || undefined;
    const imgParam = ((params as any).rightImageUrl as string) || undefined;
    const type = opponent?.type != null ? opponent.type : (Number.isFinite(typeParam) ? typeParam : undefined);
    const level = opponent?.level != null ? opponent.level : (Number.isFinite(levelParam) ? levelParam : undefined);
    const monsterName = opponent?.monsterName ?? nameParam;
    const imageUrl = opponent?.imageUrl ?? (imgParam || undefined);
    return { type, level, monsterName, imageUrl };
  }, [opponent, params]);
  
  const leftImg = React.useMemo(() => {
    if (leftResolved.type != null && leftResolved.level != null) return getMonsterAssetBy(leftResolved.type, leftResolved.level);
    if (leftResolved.imageUrl) return resolveMonsterImage({ type: undefined, level: undefined, imageUrl: leftResolved.imageUrl });
    return undefined as any;
  }, [leftResolved]);
  const rightImg = React.useMemo(() => {
    if (rightResolved.type != null && rightResolved.level != null) return getMonsterAssetBy(rightResolved.type, rightResolved.level);
    if (rightResolved.imageUrl) return resolveMonsterImage({ type: undefined, level: undefined, imageUrl: rightResolved.imageUrl });
    return undefined as any;
  }, [rightResolved]);
  
  const leftDisplayName = leftResolved.monsterName;
  const rightDisplayName = rightResolved.monsterName;

  // End condition: both sides 10 turns each
  React.useEffect(() => {
    if (mySentCount >= 10 && oppSentCount >= 10) {
      // 양측 10턴 이상이면 결과 오버레이만 표시 (고정 점수 제거)
      setResultVisible(true);
    }
  }, [mySentCount, oppSentCount]);

  // When the result overlay opens, show the result box after 5 seconds
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    if (resultVisible) {
      t = setTimeout(() => {
        setResultBoxVisible(true);
      }, 5000);
    } else {
      setResultBoxVisible(false);
    }
    return () => {
      if (t) clearTimeout(t);
    };
  }, [resultVisible]);

  const runBubbleAnim = (opacity: Animated.Value, translate: Animated.Value, onDone?: () => void) => {
    // Fade/slide in
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start(() => {
      // Hold for ~4.5s, then fade out
      setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(translate, { toValue: -6, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
        ]).start(() => onDone?.());
      }, 4800);
    });
  };

  const showMyBubble = (text: string) => {
    setMySpeech(text);
    myOpacity.setValue(0); myTranslate.setValue(6);
    runBubbleAnim(myOpacity, myTranslate, () => setMySpeech(null));
  };
  const showOppBubble = (text: string) => {
    setOppSpeech(text);
    oppOpacity.setValue(0); oppTranslate.setValue(6);
    // 상대 메시지가 오면 새로운 턴 시작: 평가는 매 턴 1회만 가능
    setTurnNumber((t) => t + 1);
    setCanRateThisTurn(true);
    runBubbleAnim(oppOpacity, oppTranslate, () => setOppSpeech(null));
  };

  // 점수 전송 헬퍼
  const sendScore = React.useCallback(async (delta: 10 | -10) => {
    if (!roomId) {
      Alert.alert('방 정보 없음', 'roomId가 없어 점수를 전송할 수 없어요.');
      return;
    }
    try {
      await publish(`/app/game/dating/${roomId}/score`, {
        score: delta,
        turnNumber,
      });
    } catch (e) {
      try { console.warn('[WS] score publish failed', e); } catch {}
      Alert.alert('전송 실패', '네트워크 상태를 확인하고 다시 시도해 주세요.');
    }
  }, [publish, roomId, turnNumber]);

  // 조언 전송 헬퍼
  const sendAdvice = React.useCallback(async (advice: string) => {
    if (!roomId) {
      Alert.alert('방 정보 없음', 'roomId가 없어 조언을 전송할 수 없어요.');
      return;
    }
    try {
      await publish(`/app/game/dating/${roomId}/advice`, { advice });
    } catch (e) {
      try { console.warn('[WS] advice publish failed', e); } catch {}
      Alert.alert('전송 실패', '네트워크 상태를 확인하고 다시 시도해 주세요.');
    }
  }, [publish, roomId]);

  // (선택) 결과/알림 토픽 구독 - 로깅 및 보조 UI 업데이트 용도
  React.useEffect(() => {
    if (!roomId) return;
    let off: undefined | (() => void);
    (async () => {
      try {
        off = await addTopicListener(`/topic/game/dating/${roomId}` as string, (msg) => {
          try {
            const payload = JSON.parse(msg.body || '{}');
            if (payload?.type === 'SCORE_UPDATED') {
              // 선택적으로 메시지를 표시하거나, 필요 시 상태를 조정
              try { console.log('[WS] SCORE_UPDATED', payload); } catch {}
            } else if (payload?.type === 'ADVICE_RECEIVED') {
              try { console.log('[WS] ADVICE_RECEIVED', payload); } catch {}
            } else {
              try { console.log('[WS] dating topic', payload); } catch {}
            }
          } catch {}
        });
      } catch {}
    })();
    return () => { try { off && off(); } catch {} };
  }, [addTopicListener, roomId]);

  return (
    <View style={{ flex: 1 }}>
      {/* Full-screen background (under status bar) */}
      <ImageBackground source={themeImage} style={styles.fullBg} resizeMode="cover">
        <StatusBar translucent backgroundColor="transparent" style="light" />
        <SafeAreaView style={{ flex: 1 }}>
          {/* Content */}
          <View style={styles.headerRow}>
            <AllChatButton onPress={openAllChat} />
            <View style={styles.headerCenter}>
              <Text
                onPress={() => setPromptingVisible(true)}
                style={styles.promptBtn}
                accessibilityRole="button"
              >
                조언
              </Text>
              <Text
                onPress={() => {
                  setOppAffinity(100);
                  setMyAffinity(100);
                  setResultVisible(true);
                }}
                style={[styles.promptBtn, { marginLeft: 8 }]}
                accessibilityRole="button"
              >
                결과
              </Text>
            </View>
            <ExitButton
              onPress={() => {
                Alert.alert(
                  '대화를 종료하시겠습니까?',
                  '되돌릴 수 없어요',
                  [
                    { text: '취소', style: 'cancel' },
                    {
                      text: '나가기',
                      style: 'destructive',
                      onPress: () => router.replace('/(app)/community'),
                    },
                  ],
                  { cancelable: true }
                );
              }}
            />
          </View>

          <View style={[styles.card, { paddingBottom: inputBottom + 8 }]}> 

            {/* Monsters row */}
            <View style={[styles.monstersRow, { paddingTop: topPadding }]}>
              <View style={styles.monsterCol}>
                {mySpeech && (
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.bubbleMy, { bottom: monsterSize + 30, opacity: myOpacity, transform: [{ translateY: myTranslate }] }]}
                  >
                    <Bubble text={mySpeech} side="left" color="#ffffff" />
                  </Animated.View>
                )}
                {leftImg ? (
                  <Image source={leftImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize }]} resizeMode="contain" />
                ) : null}
                {leftDisplayName ? (<Text style={styles.monsterName}>{leftDisplayName}</Text>) : null}
              </View>
              <View style={styles.monsterCol}>
                {oppSpeech && (
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.bubbleOpp, { bottom: monsterSize + 20, opacity: oppOpacity, transform: [{ translateY: oppTranslate }] }]}
                  >
                    <Bubble text={oppSpeech} side="right" color="#ffffff" />
                  </Animated.View>
                )}
                {rightImg ? (
                  <Image source={rightImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize, transform: [{ scaleX: -1 }] }]} resizeMode="contain" />
                ) : null}
                {rightDisplayName ? (<Text style={styles.monsterName}>{rightDisplayName}</Text>) : null}
              </View>
            </View>

            {/* Like buttons */}
            <View style={styles.likesRow}>
              {/* 잠금 시 터치 차단 오버레이로 1턴 1회 제한 */}
              <View style={{ position: 'relative' }}>
                <View style={{ flexDirection: 'row' }}>
                  <LikeButton
                    type="up"
                    style={{ marginRight: 14, opacity: canRateThisTurn ? 1 : 0.5 }}
                    onPress={async () => {
                      if (!canRateThisTurn) return;
                      setCanRateThisTurn(false);
                      // 로컬 피드백 반영
                      setOppAffinity((v) => Math.min(100, v + 10));
                      await sendScore(10);
                    }}
                  />
                  <LikeButton
                    type="down"
                    style={{ opacity: canRateThisTurn ? 1 : 0.5 }}
                    onPress={async () => {
                      if (!canRateThisTurn) return;
                      setCanRateThisTurn(false);
                      // 로컬 피드백 반영 (감소, 하한 0)
                      setOppAffinity((v) => Math.max(0, v - 10));
                      await sendScore(-10);
                    }}
                  />
                </View>
                {!canRateThisTurn && (
                  <View pointerEvents="auto" style={StyleSheet.absoluteFillObject} />
                )}
              </View>
            </View>
          </View>

          {/* Prompting modal */}
          <PromptingBox
            visible={promptingVisible}
            onClose={() => setPromptingVisible(false)}
            onTimeout={() => setPromptingVisible(false)}
            onSubmit={(txt) => {
              // Store locally for my monster; do not show as speech bubble
              const v = txt?.trim();
              if (v) setMyAdvice(v);
              // 웹소켓으로 조언 전송 (10턴 이후 가이드)
              if (turnNumber >= 10 && v) {
                void sendAdvice(v);
              }
              setPromptingVisible(false);
            }}
            durationMs={15000}
            maxLength={100}
          />

          {/* All-chat overlay */}
          <AllChatOverlay
            visible={allChatVisible}
            messages={messages}
            onClose={closeAllChat}
            title="전체 대화"
          />

          {/* Result overlay */}
          <MeetingResultOverlay
            visible={resultVisible}
            leftPercent={oppAffinity}
            rightPercent={myAffinity}
            onClose={() => setResultVisible(false)}
          />

          {/* Result box modal (5s after overlay) */}
          <MeetingResultBox
            visible={resultBoxVisible}
            isSuccess={oppAffinity >= 70 && myAffinity >= 70}
            onClose={() => setResultBoxVisible(false)}
            onRequestChat={() => {
              // TODO: trigger re-match or re-open chat request
              setResultBoxVisible(false);
              setResultVisible(false);
            }}
            onAddFriend={() => {
              // TODO: trigger friend request API
              setResultBoxVisible(false);
              setResultVisible(false);
            }}
          />
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
};

const styles = StyleSheet.create({
  fullBg: {
    flex: 1,
  },
  headerRow: {
    height: 48,
    paddingHorizontal: 12,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerCenter: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    pointerEvents: 'box-none',
  },
  card: {
    flex: 1,
    marginTop: 0,
    marginHorizontal: 0,
    backgroundColor: 'transparent',
    borderRadius: 0,
    overflow: 'hidden',
    borderWidth: 0,
  },
  bgImage: {
    borderRadius: 0,
    width: '100%',
    height: '100%',
  },
  monstersRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    marginTop: 0,
  },
  monsterCol: {
    alignItems: 'center',
    position: 'relative',
    marginHorizontal: -40,
  },
  monsterImg: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'contain',
    marginHorizontal: -1,
    marginBottom: 1,
    marginTop: 280,
  },
  monsterName: {
    marginTop: 6,
    marginBottom: 10,
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  likesRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    marginTop: 10,
  },
  inputRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bubbleMy: {
    position: 'absolute',
    bottom: 230, // will be overridden dynamically
    left: 25,
    right: 0,
    alignItems: 'flex-start',
  },
  bubbleOpp: {
    position: 'absolute',
    bottom: 220, // will be overridden dynamically
    left: 0,
    right: 0,
    alignItems: 'flex-end',
  },
  promptBtn: {
    marginLeft: 10,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 10,
    textAlignVertical: 'center',
    textAlign: 'center',
    overflow: 'hidden',
    color: '#111827',
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    fontWeight: '900',
    lineHeight: 36,
  },
});