import React from 'react';
import { View, Text, StyleSheet, Image, ImageBackground, Animated, Easing, Alert, useWindowDimensions, Vibration } from 'react-native';
import * as Speech from 'expo-speech';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExitButton } from '../components/ExitButton';
// debate-room 스타일의 말풍선과 유사한 로컬 컴포넌트 (꼬리 포함)
const SpeechBubble: React.FC<{ text?: string; side?: 'left' | 'right' }> = ({ text, side = 'left' }) => {
  return (
    <View style={side === 'left' ? styles.bubbleLeft : styles.bubbleRight}>
      <Text style={styles.bubbleText}>{text}</Text>
      {side === 'left' ? <View style={styles.bubbleTailLeft} /> : <View style={styles.bubbleTailRight} />}
    </View>
  );
};
import { LikeButton } from '../components/LikeButton';
import { AllChatButton } from '../components/AllChatButton';
import { AllChatOverlay } from '../components/AllChatOverlay';
import { MeetingResultOverlay } from '../components/MeetingResultOverlay';
import { MeetingResultBox } from '../components/MeetingResultBox';
import { PromptingBox } from '../components/PromptingBox';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Audio } from 'expo-av';
import { resolveMonsterImage, getMonsterAssetBy } from '../utils/monsterImages';
import { useMonstersStore } from '../stores/monstersStore';
import { useUIStore } from '../stores/uiStore';
import { useWebSocket } from '../providers/WebSocketProvider';
import { useWaitingStore } from '../stores/waitingStore';
import { useDatingStore } from '../stores/datingStore';

export const MeetingRoomScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<{ theme?: string; topic?: string; meetingThemeIdx?: string; leftType?: string; leftLevel?: string; leftName?: string; rightType?: string; rightLevel?: string; rightName?: string }>();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { publish, addTopicListener } = useWebSocket();
  // 테마는 Zustand(datingStore) 우선. 파라미터는 폴백만 유지
  const dsMeetingTheme = useDatingStore((s) => s.meetingTheme);
  const rawTheme = React.useMemo(() => {
    if (dsMeetingTheme) return dsMeetingTheme;
    const byParam = (typeof params.theme === 'string' && params.theme)
      ? params.theme
      : (typeof params.topic === 'string' && params.topic)
        ? params.topic
        : undefined;
    return byParam;
  }, [dsMeetingTheme, params.theme, params.topic]);
  const themeLabel: '카페' | '레스토랑' | '술집' | '공원' = React.useMemo(() => {
    const v = (rawTheme ?? '').toString().trim();
    const lower = v.toLowerCase();
    if (v === '카페' || lower === 'cafe' || v === '1') return '카페';
    if (v === '레스토랑' || lower === 'restaurant' || v === '2') return '레스토랑';
    if (v === '술집' || lower === 'bar' || lower === 'pub' || v === '3') return '술집';
    if (v === '공원' || lower === 'park' || v === '4') return '공원';
    return '카페';
  }, [rawTheme]);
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
  const [messageQueue, setMessageQueue] = React.useState<Array<{ id: string; text: string; side: 'left' | 'right' }>>([]);
  const [currentMessage, setCurrentMessage] = React.useState<{ id: string; text: string; side: 'left' | 'right' } | null>(null);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [activeSide, setActiveSide] = React.useState<'left' | 'right' | null>(null);
  const [pendingResult, setPendingResult] = React.useState<any | null>(null);
  const [adviceBanner, setAdviceBanner] = React.useState<{ visible: boolean; text: string }>({ visible: false, text: '' });
  // canRate 전환 감지용 ref
  const prevCanRateRef = React.useRef<boolean>(false);
  const [oppAffinity, setOppAffinity] = React.useState(0); // 내가 상대에게 준 호감도 (왼쪽 바)
  const [myAffinity, setMyAffinity] = React.useState(0); // 상대가 나에게 준 호감도 (오른쪽 바)
  // 소개팅 턴/평가 잠금 상태
  const [turnNumber, setTurnNumber] = React.useState(0);
  const [canRateThisTurn, setCanRateThisTurn] = React.useState(false);
  // 4회 평가 제한 카운트
  const [rateCount, setRateCount] = React.useState(0);
  const clickLockRef = React.useRef(false);
  // fallback for side alternation when payload doesn't specify speaker side
  const lastSideRef = React.useRef<'left' | 'right'>('right');
  // 방 식별자: Zustand에서 우선 읽기 (waitingStore -> datingStore), 파라미터는 더 이상 사용하지 않음
  const zsRoomId = useWaitingStore((s) => s.roomId);
  const dsRoomId = useDatingStore((s) => s.roomId);
  const roomId = zsRoomId ?? dsRoomId ?? null;
  React.useEffect(() => {
    try { console.log('[MEETING] roomId=', roomId, 'zsRoomId=', zsRoomId, 'dsRoomId=', dsRoomId); } catch {}
  }, [roomId, zsRoomId, dsRoomId]);

  // Responsive sizes
  const monsterSize = Math.min(400, Math.max(240, Math.floor(width * 0.6)));
  const topPadding = Math.max(4, Math.floor(height * 0.02));
  const inputBottom = Math.max(8, (insets.bottom || 0) + 8);
  const stageHeight = Math.round(height * 0.72);
  const monsterYOffset = Math.round(height * 0.12);
  
  // BGM: dating.mp3 자동 재생(루프)
  const bgmRef = React.useRef<any>(null);
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // iOS 무음 모드에서도 재생되도록 설정
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          allowsRecordingIOS: false,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
        });
        const { sound } = await Audio.Sound.createAsync(
          require('../../assets/bgm/dating.mp3'),
          { isLooping: true, volume: 0.7, shouldPlay: true }
        );
        if (!mounted) {
          try { await sound.unloadAsync(); } catch {}
          return;
        }
        bgmRef.current = sound;
        try { await sound.playAsync(); } catch {}
      } catch (e) {
        try { console.warn('[BGM] load/play failed', e); } catch {}
      }
    })();
    return () => {
      mounted = false;
      const s = bgmRef.current;
      if (s) {
        s.unloadAsync().catch(() => {});
        bgmRef.current = null;
      }
    };
  }, []);
  
  // 좌/우 몬스터: Zustand 스토어만 사용 (파라미터 폴백 제거)
  // 토론 방식과 동일하게 "호스트는 항상 왼쪽"이 되도록 매핑
  const { my, opponent } = useMonstersStore();
  const role = useDatingStore((s) => s.role);
  React.useEffect(() => {
    try { console.log('[MEETING][mount] role=', role); } catch {}
  }, [role]);
  const leftResolved = React.useMemo(() => {
    const src = role === 'host' ? my : opponent;
    let type = src?.type;
    let level = src?.level; // level 0 그대로 유지
    let monsterName = src?.monsterName;
    const imageUrl = src?.imageUrl ?? undefined;
    // 파라미터 폴백 (스토어 비어있을 때만)
    if (type == null && (params as any)?.leftType != null) type = Number((params as any).leftType);
    if (level == null && (params as any)?.leftLevel != null) level = Number((params as any).leftLevel);
    if (!monsterName && (params as any)?.leftName) monsterName = String((params as any).leftName);
    return { type, level, monsterName, imageUrl };
  }, [my, opponent, role, params]);
  React.useEffect(() => {
    try { console.log('[MEETING][store] my=', my, 'opponent=', opponent); } catch {}
  }, [my, opponent]);
  const rightResolved = React.useMemo(() => {
    const src = role === 'host' ? opponent : my;
    let type = src?.type;
    let level = src?.level; // level 0 그대로 유지
    let monsterName = src?.monsterName;
    const imageUrl = src?.imageUrl ?? undefined;
    // 파라미터 폴백 (스토어 비어있을 때만)
    if (type == null && (params as any)?.rightType != null) type = Number((params as any).rightType);
    if (level == null && (params as any)?.rightLevel != null) level = Number((params as any).rightLevel);
    if (!monsterName && (params as any)?.rightName) monsterName = String((params as any).rightName);
    return { type, level, monsterName, imageUrl };
  }, [my, opponent, role, params]);
  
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

  // End condition: 4회의 평가가 완료되면 결과 pending으로 저장 (TTS 종료 후 표시)
  React.useEffect(() => {
    if (rateCount >= 4) {
      setPendingResult((prev: any) => prev ?? { reason: 'RATE_LIMIT' });
    }
  }, [rateCount]);

  // 상대 메시지가 와서 평가 가능해졌을 때 토스트 표시
  React.useEffect(() => {
    const prev = prevCanRateRef.current;
    if (!prev && canRateThisTurn) {
      setAdviceBanner({ visible: true, text: '호감을 표시하세요!' });
      // 즉시 이전 상태 갱신하여 반복 토스트 방지
      prevCanRateRef.current = canRateThisTurn;
      const t = setTimeout(() => {
        setAdviceBanner((s) => ({ ...s, visible: false }));
      }, 2000);
      return () => clearTimeout(t);
    }
    prevCanRateRef.current = canRateThisTurn;
  }, [canRateThisTurn]);

  // When the result overlay opens, show the result box after 5 seconds
  // and navigate to community home after 5 seconds as requested
  React.useEffect(() => {
    let boxTimer: ReturnType<typeof setTimeout> | undefined;
    let navTimer: ReturnType<typeof setTimeout> | undefined;
    if (resultVisible) {
      boxTimer = setTimeout(() => {
        setResultBoxVisible(true);
      }, 8000);
      navTimer = setTimeout(() => {
        try { router.replace('/(app)/community'); } catch {}
      }, 5000);
    } else {
      setResultBoxVisible(false);
    }
    return () => {
      if (boxTimer) clearTimeout(boxTimer);
      if (navTimer) clearTimeout(navTimer);
    };
  }, [resultVisible, router]);

  const runBubbleAnim = (opacity: Animated.Value, translate: Animated.Value, onDone?: () => void, holdMs: number = 4800) => {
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
      }, Math.max(2800, Math.min(12000, holdMs)));
    });
  };

  // Typing effect helpers
  const myTypeTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const oppTypeTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const clearTimer = (ref: React.MutableRefObject<any>) => { if (ref.current) { try { clearInterval(ref.current); } catch {} ref.current = null; } };
  const typeOut = (full: string, setText: (s: string) => void, ref: React.MutableRefObject<any>, onDone?: () => void) => {
    clearTimer(ref);
    const txt = String(full ?? '');
    let i = 0;
    setText('');
    const step = () => {
      i++;
      setText(txt.slice(0, i));
      if (i >= txt.length) { clearTimer(ref); onDone?.(); }
    };
    // 한글자씩 타이핑 (한글 포함 평균 35ms, 최소 15ms)
    ref.current = setInterval(step, Math.max(15, Math.min(60, 35)));
    // 첫 글자 즉시 출력
    step();
  };

  // 간단 문장 분할 유틸 (한/영 구두점 대응)
  const splitSentences = React.useCallback((s: string): string[] => {
    try {
      const text = (s || '').replace(/\s+/g, ' ').trim();
      if (!text) return [];
      const parts = text.match(/[^.!?…。！？]+[.!?…。！？]?/g) || [text];
      return parts.map(p => p.trim()).filter(p => p.length > 0);
    } catch { return [s]; }
  }, []);

  const speakSentences = React.useCallback((full: string, onAllDone?: () => void) => {
    try {
      const parts = splitSentences(full);
      if (!parts.length) { onAllDone?.(); return; }
      let i = 0;
      const next = () => {
        if (i >= parts.length) { onAllDone?.(); return; }
        const sentence = parts[i++];
        const onDone = i >= parts.length ? onAllDone : next;
        try { Speech.stop?.(); } catch {}
        try { Speech.speak(String(sentence), { language: 'ko-KR', pitch: 1.0, rate: 1.0, onDone, onError: onDone }); } catch {}
      };
      next();
    } catch {}
  }, [splitSentences]);

  // helpers: fade in/out only
  const fadeIn = (opacity: Animated.Value, translate: Animated.Value) => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translate, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  };
  const fadeOut = (opacity: Animated.Value, translate: Animated.Value, cb?: () => void) => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(translate, { toValue: -6, duration: 250, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
    ]).start(() => cb?.());
  };

  const showMyBubble = (text: string, onDone?: () => void) => {
  try { console.log('[MEETING][bubble][my]', { len: (text ?? '').length }); } catch {}
    // ensure opposite bubble is cleared
    setOppSpeech(null);
    myOpacity.setValue(0); myTranslate.setValue(6);
    // 타이핑 시작과 동시에 버블 표시(페이드-인)
    fadeIn(myOpacity, myTranslate);
    // TTS: 문장 단위 체이닝 -> 완료 시 페이드아웃
    const MIN_HOLD = 500; // 빠른 문장 깜빡임 방지용 최소 노출
    const startTime = Date.now();
    speakSentences(String(text), () => {
      const elapsed = Date.now() - startTime;
      const rest = Math.max(0, MIN_HOLD - elapsed);
      setTimeout(() => {
        fadeOut(myOpacity, myTranslate, () => { setMySpeech(null); onDone?.(); });
      }, rest);
    });
    // 타이핑 진행 (완료 시에는 애니메이션을 다시 호출하지 않음)
    typeOut(String(text), setMySpeech, myTypeTimerRef);
  };
  const showOppBubble = (text: string, onDone?: () => void) => {
  try { console.log('[MEETING][bubble][opp]', { len: (text ?? '').length }); } catch {}
    // ensure opposite bubble is cleared
    setMySpeech(null);
    oppOpacity.setValue(0); oppTranslate.setValue(6);
    // 타이핑 시작과 동시에 버블 표시(페이드-인)
    fadeIn(oppOpacity, oppTranslate);
    // TTS: 문장 단위 체이닝 -> 완료 시 페이드아웃
    const MIN_HOLD = 500;
    const startTime = Date.now();
    speakSentences(String(text), () => {
      const elapsed = Date.now() - startTime;
      const rest = Math.max(0, MIN_HOLD - elapsed);
      setTimeout(() => {
        fadeOut(oppOpacity, oppTranslate, () => { setOppSpeech(null); onDone?.(); });
      }, rest);
    });
    // 타이핑 진행 (완료 시에는 애니메이션을 다시 호출하지 않음)
    typeOut(String(text), setOppSpeech, oppTypeTimerRef);
  };

  // 메시지 큐 플레이어: 한 번에 하나씩만 말풍선 표시 (side 기반 채널 사용)
  React.useEffect(() => {
    if (isPlaying || currentMessage || messageQueue.length === 0) return;
    const next = messageQueue[0];
    setCurrentMessage(next);
    setActiveSide(next.side);
    setIsPlaying(true);
    // 큐에서 제거
    setMessageQueue((prev) => prev.slice(1));
    const finish = () => {
      setIsPlaying(false);
      setCurrentMessage(null);
    };
    // 내 몬스터가 말하는 턴인지 판정 (host=left, guest=right)
    const mine = (role === 'host') ? (next.side === 'left') : (next.side === 'right');
    // 평가 가능 상태 업데이트: 상대가 말할 때만 가능, 내 턴이면 즉시 비활성화
    if (!mine) {
      clickLockRef.current = false;
      setCanRateThisTurn(true);
    } else {
      setCanRateThisTurn(false);
    }
    // 좌/우에 따라 해당 버블 채널 실행 (left=my channel, right=opp channel)
    if (next.side === 'left') {
      showMyBubble(next.text, finish);
    } else {
      showOppBubble(next.text, finish);
    }
  }, [isPlaying, currentMessage, messageQueue]);

  // 점수 전송 헬퍼
  const sendScore = React.useCallback(async (delta: 25 | -25) => {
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
      console.log('[MEETING][advice] sent', advice);
    } catch (e) {
      try { console.warn('[WS] advice publish failed', e); } catch {}
      Alert.alert('전송 실패', '네트워크 상태를 확인하고 다시 시도해 주세요.');
    }
  }, [publish, roomId]);

  // (선택) 결과/알림 토픽 구독 - 로깅 및 보조 UI 업데이트 용도
  React.useEffect(() => {
    if (!roomId) return;
    const offs: Array<() => void> = [];
    const topics = [
      `/topic/game/dating/${roomId}`,
      `/topic/dating/${roomId}`,
    ];
    (async () => {
      for (const topic of topics) {
        try {
          console.log('[MEETING][subscribe] ->', topic);
          const off = await addTopicListener(topic as string, (msg) => {
            try {
              const payload = JSON.parse(msg.body || '{}');
              if (payload?.turnNumber != null) {
                setTurnNumber(Number(payload.turnNumber));
              }
              console.log('[MEETING][recv]', topic, payload);
              // 점수 업데이트 브로드캐스트 처리 (백엔드: type=SCORE_UPDATED, message, turnNumber)
              if (payload?.type === 'SCORE_UPDATED') {
                const bannerText = String(payload?.message || '점수가 갱신되었습니다.');
                setAdviceBanner({ visible: true, text: bannerText });
                try { Vibration.vibrate(50); } catch {}
                setTimeout(() => setAdviceBanner((s) => ({ ...s, visible: false })), 2000);
                return;
              }
              // 조언 수신 브로드캐스트 처리 (백엔드: type=ADVICE_RECEIVED, message, userId)
              if (payload?.type === 'ADVICE_RECEIVED') {
                const bannerText = String(payload?.message || '조언이 전달되었습니다!');
                setAdviceBanner({ visible: true, text: bannerText });
                console.log('[MEETING][advice] received', bannerText);
                try { Vibration.vibrate(50); } catch {}
                setTimeout(() => setAdviceBanner((s) => ({ ...s, visible: false })), 2200);
                return;
              }
              // 조언 타임: 중앙 배너 표시 + PromptingBox 열기
              if (payload?.type === 'ADVICE_TIME') {
                const bannerText = String(payload?.message || '조언 타임! 30초 동안 몬스터에게 조언을 남겨주세요.');
                setAdviceBanner({ visible: true, text: bannerText });
                setPromptingVisible(true);
                try { Vibration.vibrate(80); } catch {}
                setTimeout(() => setAdviceBanner((s) => ({ ...s, visible: false })), 3000);
                return;
              }
              // 결과 수신 처리: monster1Result/monster2Result/resultMessage/success 등을 사용
              if (payload?.monster1Result || payload?.monster2Result || payload?.resultMessage != null || payload?.success != null) {
                try {
                  const r1 = payload?.monster1Result;
                  const r2 = payload?.monster2Result;
                  const nameTrim = (v: any) => (v != null ? String(v).trim() : undefined);
                  const lName = nameTrim(leftResolved.monsterName);
                  const rName = nameTrim(rightResolved.monsterName);
                  const r1Name = nameTrim(r1?.monsterName);
                  const r2Name = nameTrim(r2?.monsterName);
                  // 기본 점수 계산: totalScore가 있으면 0~100로 클램프, 없으면 passed boolean으로 0/100
                  const scoreOf = (res: any) => {
                    if (!res) return 0;
                    if (typeof res.totalScore === 'number') {
                      const n = Math.max(0, Math.min(100, Number(res.totalScore)));
                      return n;
                    }
                    if (typeof res.passed === 'boolean') return res.passed ? 100 : 0;
                    return 0;
                  };
                  let leftScore = 0;
                  let rightScore = 0;
                  if (lName && r1Name && lName === r1Name) {
                    leftScore = scoreOf(r1);
                    rightScore = scoreOf(r2);
                  } else if (lName && r2Name && lName === r2Name) {
                    leftScore = scoreOf(r2);
                    rightScore = scoreOf(r1);
                  } else {
                    // 이름 매칭 실패 시 success로만 일괄 처리
                    if (payload?.success === true) { leftScore = 100; rightScore = 100; }
                    else { leftScore = 0; rightScore = 0; }
                  }
                  setOppAffinity(leftScore);
                  setMyAffinity(rightScore);
                  try { Vibration.vibrate(60); } catch {}
                  // 결과는 TTS/버블 종료 후 노출되도록 pending에 저장
                  setPendingResult((prev: any) => prev ?? { reason: 'BACKEND_RESULT' });
                  // MeetingResultOverlay의 후속 모달은 effect에서 5초 후 표시됨
                } catch (e) {
                  try { console.warn('[MEETING][result][error]', e); } catch {}
                }
                return;
              }
              // 텍스트 키 대응: content | text | message
              const rawText = payload?.content ?? payload?.text ?? payload?.message;
              if (rawText != null) {
                const text: string = String(rawText);
                // 화자 식별 키 대응: monsterName | speakerName | speakerId/isHost/speaker
                const speakerName: string | undefined = payload.monsterName ? String(payload.monsterName) : (payload.speakerName ? String(payload.speakerName) : undefined);
                let isLeft = false;
                let determined = false;
                if (speakerName && (leftResolved.monsterName || rightResolved.monsterName)) {
                  const s = String(speakerName).trim();
                  const l = leftResolved.monsterName ? String(leftResolved.monsterName).trim() : undefined;
                  const r = rightResolved.monsterName ? String(rightResolved.monsterName).trim() : undefined;
                  if (l && s === l) { isLeft = true; determined = true; }
                  else if (r && s === r) { isLeft = false; determined = true; }
                } else if (payload?.speakerSide === 'LEFT' || payload?.side === 'LEFT') {
                  isLeft = true; determined = true;
                } else if (payload?.speakerSide === 'RIGHT' || payload?.side === 'RIGHT') {
                  isLeft = false; determined = true;
                } else if (payload?.speaker === 'HOST' || payload?.isHost === true) {
                  isLeft = true; determined = true; // host는 화면상 항상 왼쪽
                } else if (payload?.speaker === 'GUEST' || payload?.isHost === false) {
                  isLeft = false; determined = true; // guest는 화면상 항상 오른쪽
                }
                if (!determined) {
                  // 번갈아가며 기본값을 토글하여 게스트에서도 버블이 보이도록 함
                  isLeft = lastSideRef.current === 'right';
                  lastSideRef.current = isLeft ? 'left' : 'right';
                }
                try { console.log('[MEETING][bubble-debug]', { role, speakerName, leftName: leftResolved.monsterName, rightName: rightResolved.monsterName, isLeft, isMine: (role === 'host' ? isLeft : !isLeft) }); } catch {}

                // 좌/우 측을 결정하여 큐에 추가 (번갈아가며 표시)
                const side: 'left' | 'right' = isLeft ? 'left' : 'right';
                const id = `t${Date.now()}_${Math.floor(Math.random()*1000)}`;
                setMessageQueue((q) => [...q, { id, text, side }]);
                // 화면에 좌/우 버블과 로그 스택 갱신
                if (isLeft) {
                  setMySentCount((c) => c + 1);
                  setMessages((prev) => [{ id: `${Date.now()}-L`, text, side: 'left' as 'left' }, ...prev].slice(0, 200));
                } else {
                  setOppSentCount((c) => c + 1);
                  setMessages((prev) => [{ id: `${Date.now()}-R`, text, side: 'right' as 'right' }, ...prev].slice(0, 200));
                }
              }
            } catch (e) {
              try { console.log('[MEETING][recv][parse-error]', topic, e, msg.body); } catch {}
            }
          });
          offs.push(off);
        } catch (e) {
          try { console.log('[MEETING][subscribe][error]', topic, e); } catch {}
        }
      }
    })();
    return () => { try { offs.forEach((fn) => fn && fn()); } catch {} };
  }, [addTopicListener, roomId, leftResolved.monsterName, rightResolved.monsterName]);

  // 결과 오버레이는 TTS/말풍선/큐가 모두 끝났을 때만 열기
  React.useEffect(() => {
    if (!pendingResult) return;
    const idle = !isPlaying && !currentMessage && messageQueue.length === 0 && !mySpeech && !oppSpeech;
    if (idle) {
      setResultVisible(true);
      setPendingResult(null);
    }
  }, [pendingResult, isPlaying, currentMessage, messageQueue.length, mySpeech, oppSpeech]);

  return (
    <View style={{ flex: 1 }}>
      {/* Full-screen background (under status bar) */}
      <ImageBackground source={themeImage} style={styles.fullBg} resizeMode="cover">
        <SafeAreaView style={{ flex: 1 }}>
          {/* Content */}
          <View style={styles.headerRow}>
            <AllChatButton onPress={openAllChat} />
            <View style={styles.headerCenter}>
              {/* <Text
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
              </Text> */}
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

            {/* 중앙 버블 영역 제거: 중복 노출 방지 (몬스터 위 버블만 사용) */}
            {/* Monsters row */}
            <View style={[styles.monstersRow, { paddingTop: topPadding, minHeight: stageHeight, paddingBottom: 12 }]}>
              <View style={styles.monsterCol}>
                {(activeSide === 'left') && (
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.bubbleMy, { bottom: Math.round(monsterSize * 0.95), opacity: myOpacity, transform: [{ translateY: myTranslate }] }]}
                  >
                    {leftDisplayName ? (
                      <Text style={styles.bubbleNameLeft}>{leftDisplayName}</Text>
                    ) : null}
                    <SpeechBubble text={(mySpeech ?? oppSpeech) || ''} side="left" />
                  </Animated.View>
                )}
                {leftImg ? (
                  <Image source={leftImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize, marginTop: monsterYOffset }]} resizeMode="contain" />
                ) : null}
                {leftDisplayName ? (<Text style={styles.monsterName}>{leftDisplayName}</Text>) : null}
              </View>
              <View style={styles.monsterCol}>
                {(activeSide === 'right') && (
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.bubbleOpp, { bottom: Math.round(monsterSize * 0.95), opacity: oppOpacity, transform: [{ translateY: oppTranslate }] }]}
                  >
                    {rightDisplayName ? (
                      <Text style={styles.bubbleNameRight}>{rightDisplayName}</Text>
                    ) : null}
                    <SpeechBubble text={(mySpeech ?? oppSpeech) || ''} side="right" />
                  </Animated.View>
                )}
                {rightImg ? (
                  <Image source={rightImg} style={[styles.monsterImg, { width: monsterSize, height: monsterSize, marginTop: monsterYOffset, transform: [{ scaleX: -1 }] }]} resizeMode="contain" />
                ) : null}
                {rightDisplayName ? (<Text style={styles.monsterName}>{rightDisplayName}</Text>) : null}
              </View>
            </View>

            {/* Like buttons: 평가 가능할 때만 렌더링 */}
            {canRateThisTurn && (
              <View style={styles.likesRow}>
                <View style={{ position: 'relative' }}>
                  <View style={{ flexDirection: 'row' }}>
                    <LikeButton
                      type="up"
                      style={{ marginRight: 14, opacity: 1 }}
                      onPress={async (delta) => {
                        if (!canRateThisTurn) return;
                        // 턴 파리티 가드: 호스트=짝수턴, 게스트=홀수턴
                        if ((role === 'host' && (turnNumber % 2) !== 0) || (role !== 'host' && (turnNumber % 2) !== 1)) {
                          return;
                        }
                        // 중복 클릭 락(한 번만)
                        if (clickLockRef.current) return;
                        clickLockRef.current = true;

                        setCanRateThisTurn(false);
                        // 로컬 피드백 반영 (+25/-25)
                        setOppAffinity((v) => Math.max(0, Math.min(100, v + delta)));
                        await sendScore(delta);
                        setRateCount((c) => c + 1);
                      }}
                    />
                    <LikeButton
                      type="down"
                      style={{ opacity: 1 }}
                      onPress={async (delta) => {
                        if (!canRateThisTurn) return;
                        // 턴 파리티 가드: 호스트=짝수턴, 게스트=홀수턴
                        if ((role === 'host' && (turnNumber % 2) !== 0) || (role !== 'host' && (turnNumber % 2) !== 1)) {
                          return;
                        }
                        // 중복 클릭 락
                        if (clickLockRef.current) return;
                        clickLockRef.current = true;

                        setCanRateThisTurn(false);
                        // 로컬 피드백 반영 (+25/-25)
                        setOppAffinity((v) => Math.max(0, Math.min(100, v + delta)));
                        await sendScore(delta);
                        setRateCount((c) => c + 1);
                      }}
                    />
                  </View>
                </View>
              </View>
            )}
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
              if (turnNumber >= 4 && v) {
                void sendAdvice(v);
              }
              setPromptingVisible(false);
            }}
            durationMs={30000}
            maxLength={100}
          />

          {/* All-chat overlay */}
          <AllChatOverlay
            visible={allChatVisible}
            messages={messages}
            onClose={closeAllChat}
            title="전체 대화"
          />

          {/* Advice-time centered banner */}
          {adviceBanner.visible && (
            <View style={{ position: 'absolute', top: '36%', left: 16, right: 16, alignItems: 'center' }} pointerEvents="none">
              <View style={{ backgroundColor: 'rgba(17,24,39,0.9)', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 12 }}>
                <Text style={{ color: '#fff', fontWeight: '900', textAlign: 'center' }}>{adviceBanner.text}</Text>
              </View>
            </View>
          )}

          {/* Result overlay */}
          <MeetingResultOverlay
            visible={resultVisible}
            leftPercent={oppAffinity}
            rightPercent={myAffinity}
            leftImage={leftImg}
            rightImage={rightImg}
            leftName={leftDisplayName}
            rightName={rightDisplayName}
            onClose={() => setResultVisible(false)}
          />

          {/* Result box modal (5s after overlay) */}
          <MeetingResultBox
            visible={resultBoxVisible}
            isSuccess={oppAffinity >= 75 && myAffinity >= 75}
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
    position: 'relative',
    flex: 1,
    marginTop: 0,
    marginHorizontal: 0,
    backgroundColor: 'transparent',
    borderRadius: 0,
    overflow: 'visible',
    borderWidth: 0,
  },
  bgImage: {
    borderRadius: 0,
    width: '100%',
    height: '100%',
  },
  monstersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 0,
    width: '100%',
    paddingHorizontal: 28,
      },
  monsterCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
    marginHorizontal: 0,
  },
  monsterImg: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    resizeMode: 'contain',
    marginHorizontal: 0,
    marginBottom: -40,
    marginTop: 0,
  },
  monsterName: {
    marginTop: 16,
    marginBottom: -10,
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 15,
    fontFamily: 'Poppins_600SemiBold',
    textAlign: 'center',
  },
  likesRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    marginTop: 5,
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
    left: 0,
    right: 0,
    alignItems: 'flex-start',
    zIndex: 3,
    elevation: 3,
  },
  bubbleOpp: {
    position: 'absolute',
    bottom: 220, // will be overridden dynamically
    left: 0,
    right: 0,
    alignItems: 'flex-end',
    zIndex: 3,
    elevation: 3,
  },
  // debate-room 스타일 말풍선
  dbBubbleLeft: {
    maxWidth: '72%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    alignSelf: 'flex-start',
    position: 'relative',
  },
  dbBubbleRight: {
    maxWidth: '72%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
    alignSelf: 'flex-end',
    position: 'relative',
  },
  dbBubbleText: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Poppins_700SemiBold',
  },
  dbBubbleTailLeft: {
    position: 'absolute',
    right: -6,
    bottom: 8,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderLeftWidth: 6,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#FFFFFF',
  },
  dbBubbleTailRight: {
    position: 'absolute',
    left: -6,
    bottom: 8,
    width: 0,
    height: 0,
    borderTopWidth: 6,
    borderBottomWidth: 6,
    borderRightWidth: 6,
    borderStyle: 'solid',
    backgroundColor: 'transparent',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: '#FFFFFF',
  },
  // debate-room 스타일: 중앙 말풍선 영역 및 말풍선 모양
  bubblesArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    pointerEvents: 'none',
    zIndex: 2,
    width: '90%',
    alignSelf: 'center',
    paddingTop: 4,
    paddingBottom: 6,
  },
  bubbleLeft: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 3,
    borderColor: 'rgba(0,0,0,0.06)',
    width: '96%',
  },
  bubbleRight: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 3,
    borderColor: 'rgba(0,0,0,0.06)',
    width: '96%',
  },
  bubbleText: {
    color: '#111827',
    fontWeight: '700',
    fontSize: 14,
  },
  bubbleTailLeft: {
    position: 'absolute',
    bottom: -6,
    left: 18,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(0,0,0,0.06)',
    transform: [{ rotate: '45deg' }],
  },
  bubbleTailRight: {
    position: 'absolute',
    bottom: -6,
    right: 18,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(0,0,0,0.06)',
    transform: [{ rotate: '-45deg' }],
  },
  bubbleRowHoriz: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
  },
  bubbleHolderLeft: {
    alignSelf: 'center',
    marginBottom: 8,
  },
  bubbleHolderRight: {
    alignSelf: 'center',
    marginBottom: 8,
  },
  bubbleNameLeft: {
    marginBottom: 6,
    color: '#111827',
    fontWeight: '900',
    fontSize: 12,
    textAlign: 'left',
  },
  bubbleNameRight: {
    marginBottom: 6,
    color: '#111827',
    fontWeight: '900',
    fontSize: 12,
    textAlign: 'right',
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