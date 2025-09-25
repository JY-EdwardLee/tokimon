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

// 데모 기본값: 왼쪽(호스트)=blue Lv.3, 오른쪽(상대)=red Lv.3
const blueMonster = resolveMonsterImage({ type: 3, level: 3 });
const redMonster = resolveMonsterImage({ type: 1, level: 3 });

export const MeetingRoomScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ theme?: string; topic?: string; meetingThemeIdx?: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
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
  const [allChatVisible, setAllChatVisible] = React.useState(false);
  const [resultVisible, setResultVisible] = React.useState(false);
  const [resultBoxVisible, setResultBoxVisible] = React.useState(false);
  const [messages, setMessages] = React.useState<{ id: string; text: string; side: 'left' | 'right' }[]>([
    { id: 'm1', text: '안녕하세요!', side: 'left' },
    { id: 'm2', text: '반가워요 😊', side: 'right' },
  ]);
  const [mySentCount, setMySentCount] = React.useState(1); // seeded with one left message
  const [oppSentCount, setOppSentCount] = React.useState(1); // seeded with one right message
  const [oppAffinity, setOppAffinity] = React.useState(0); // 내가 상대에게 준 호감도 (왼쪽 바)
  const [myAffinity, setMyAffinity] = React.useState(0); // 상대가 나에게 준 호감도 (오른쪽 바)

  // Responsive sizes
  const monsterSize = Math.min(400, Math.max(240, Math.floor(width * 0.6)));
  const topPadding = Math.max(4, Math.floor(height * 0.04));
  const inputBottom = Math.max(8, (insets.bottom || 0) + 8);
  
  // 좌/우 몬스터: 대기방에서 전달된 파라미터(type/level/name)를 사용
  const leftType = (() => { const n = Number((params as any).lftType); return Number.isFinite(n) ? n : undefined; })();
  const leftLevel = (() => { const n = Number((params as any).leftLevel); return Number.isFinite(n) ? n : undefined; })();
  const rightType = (() => { const n = Number((params as any).rightType); return Number.isFinite(n) ? n : undefined; })();
  const rightLevel = (() => { const n = Number((params as any).rightLevel); return Number.isFinite(n) ? n : undefined; })();
  const leftNameParam = ((params as any).leftName as string) || undefined;
  const rightNameParam = ((params as any).rightName as string) || undefined;
  
  const leftImg = React.useMemo(() => {
    if (leftType != null && leftLevel != null) return getMonsterAssetBy(leftType, leftLevel);
    return resolveMonsterImage({ type: 3, level: 3 });
  }, [leftType, leftLevel]);
  const rightImg = React.useMemo(() => {
    if (rightType != null && rightLevel != null) return getMonsterAssetBy(rightType, rightLevel);
    return resolveMonsterImage({ type: 1, level: 3 });
  }, [rightType, rightLevel]);
  
  const leftDisplayName = leftNameParam || '마루';
  const rightDisplayName = rightNameParam || '꿍이';

  // End condition: both sides 10 turns each
  React.useEffect(() => {
    if (mySentCount >= 10 && oppSentCount >= 10) {
      // Show result overlay when both sides sent 10 messages
      // DEMO: host(왼쪽)=100%, opponent(오른쪽)=50%
      setOppAffinity(100);
      setMyAffinity(70);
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
    runBubbleAnim(oppOpacity, oppTranslate, () => setOppSpeech(null));
  };

  return (
    <View style={{ flex: 1 }}>
      {/* Full-screen background (under status bar) */}
      <ImageBackground source={themeImage} style={styles.fullBg} resizeMode="cover">
        <StatusBar translucent backgroundColor="transparent" style="light" />
        <SafeAreaView style={{ flex: 1 }}>
          {/* Content */}
          <View style={styles.headerRow}>
            <AllChatButton
              onPress={() => {
                setAllChatVisible(true);
              }}
            />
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
                <Image source={leftImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize }]} resizeMode="contain" />
                <Text style={styles.monsterName}>{leftDisplayName}</Text>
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
                <Image source={rightImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize, transform: [{ scaleX: -1 }] }]} resizeMode="contain" />
                <Text style={styles.monsterName}>{rightDisplayName}</Text>
              </View>
            </View>

            {/* Like buttons */}
            <View style={styles.likesRow}>
              <LikeButton
                type="up"
                style={{ marginRight: 14 }}
                onPress={() => {
                  // +10 up to 100; allow max 10 ratings
                  setOppAffinity((v) => Math.min(100, v + 10));
                }}
              />
              <LikeButton
                type="down"
                onPress={() => {
                  // 회색하트는 0% 증가(변화 없음). 시각적 피드백만.
                }}
              />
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
              // TODO: send to server or apply to monster behavior prompt
              setPromptingVisible(false);
            }}
            durationMs={15000}
            maxLength={100}
          />

          {/* All-chat overlay */}
          <AllChatOverlay
            visible={allChatVisible}
            messages={messages}
            onClose={() => setAllChatVisible(false)}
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
