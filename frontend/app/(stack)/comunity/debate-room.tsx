import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, useWindowDimensions, ScrollView, Animated, Easing } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import { MainScreenContainer } from '../../../src/components/MainScreenContainer';
import { getBackgroundColors } from '../../../src/components/BackgroundColor';
import { colors } from '../../../src/theme/colors';
import { AnswerSelectModal, ChoiceItem } from '../../../src/components/AnswerSelectModal';
import { AllChatButton } from '../../../src/components/AllChatButton';
import { AllChatOverlay } from '../../../src/components/AllChatOverlay';
import { useWebSocket } from '../../../src/providers/WebSocketProvider';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';
import { getMonsterAssetBy, resolveMonsterImage } from '../../../src/utils/monsterImages';
import { TopInsetBackground } from '../../../src/components/common/TopInsetBackground';
import { useUIStore } from '../../../src/stores/uiStore';
import { useMonstersStore } from '../../../src/stores/monstersStore';
import { useWaitingStore } from '../../../src/stores/waitingStore';
import { DebateResultModal } from '../../../src/components/DebateResultModal';

// 간단한 말풍선 뷰 (좌/우 꼬리 방향 + 타이핑 인디케이터 지원)
const SpeechBubble: React.FC<{ text?: string; side?: 'left' | 'right'; typing?: boolean }> = ({ text, side = 'left', typing = false }) => {
  const dot1 = React.useRef(new Animated.Value(0)).current;
  const dot2 = React.useRef(new Animated.Value(0)).current;
  const dot3 = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!typing) return;
    const mk = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ])
      ).start();
    mk(dot1, 0);
    mk(dot2, 110);
    mk(dot3, 220);
    return () => {
      dot1.stopAnimation();
      dot2.stopAnimation();
      dot3.stopAnimation();
    };
  }, [typing, dot1, dot2, dot3]);

  const renderDot = (val: Animated.Value, key: string) => (
    <Animated.View
      key={key}
      style={{
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#6B7280',
        marginHorizontal: 3,
        transform: [{ translateY: val.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
        opacity: val.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
      }}
    />
  );

  return (
    <View style={side === 'left' ? styles.bubbleLeft : styles.bubbleRight}>
      {typing ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minWidth: 42 }}>
          {renderDot(dot1, 'd1')}
          {renderDot(dot2, 'd2')}
          {renderDot(dot3, 'd3')}
        </View>
      ) : (
        <Text style={styles.bubbleText}>{text}</Text>
      )}
      {side === 'left' ? <View style={styles.bubbleTailLeft} /> : <View style={styles.bubbleTailRight} />}
    </View>
  );
};

export default function DebateRoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ topic?: string; mode?: 'chat' | 'select'; roomId?: string; positionA?: string; positionB?: string; hostPosition?: 'A' | 'B' | string }>();
  const { width, height } = useWindowDimensions();
  // 몬스터 크기: 가로 기준(두 마리 나란히)과 세로 기준(뷰포트의 28%) 중 작은 값을 사용해 화면 덮는 현상 방지
  const H_PADDING = 40; // content 좌우 padding 20 + 20
  const BETWEEN_GAP = 10; // 몬스터 간 간격
  const maxByWidth = Math.floor((width - H_PADDING - BETWEEN_GAP) / 2);
  const maxByHeight = Math.floor(height * 0.28);
  const imgSize = Math.max(270, Math.min(300, Math.min(maxByWidth, maxByHeight)));

  const [topic, setTopic] = React.useState<string>(params.topic || '부먹 vs 찍먹');
  const mode = params.mode === 'select' ? 'select' : 'chat';
  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : undefined;
  }, [params]);
  
  // BGM: debate.mp3 자동 재생(루프)
  const bgmRef = React.useRef<any>(null);
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          allowsRecordingIOS: false,
          staysActiveInBackground: false,
          shouldDuckAndroid: true,
        });
        const { sound } = await Audio.Sound.createAsync(
          require('../../../assets/bgm/debate.mp3'),
          { isLooping: true, volume: 0.4, shouldPlay: true }
        );
        if (!mounted) { try { await sound.unloadAsync(); } catch {} return; }
        bgmRef.current = sound;
        try { await sound.playAsync(); } catch {}
      } catch (e) {
        try { console.warn('[debate-room][BGM] load/play failed', e); } catch {}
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
  // 좌/우 라벨: 호스트 포지션이 왼쪽, 반대가 오른쪽이라고 가정
  const hostPos = (params.hostPosition === 'A' || params.hostPosition === 'B') ? params.hostPosition : undefined;
  const positionA = (params.positionA as string) || undefined;
  const positionB = (params.positionB as string) || undefined;
  const leftLabel = hostPos === 'A' ? (positionA || 'A') : hostPos === 'B' ? (positionB || 'B') : undefined;
  const rightLabel = hostPos === 'A' ? (positionB || 'B') : hostPos === 'B' ? (positionA || 'A') : undefined;
  // 선택형 모달 자동 표시
  const { selectVisible, setSelectVisible, resultVisible, setResultVisible, allChatVisible, setAllChatVisible, openAllChat, openResult } = useUIStore();
  // 서버에서 내려온 결과 데이터 보관
  const [resultData, setResultData] = React.useState<{
    left?: { name?: string; avatar?: any; scores?: { logic?: number|null; delivery?: number|null; attitude?: number|null; speed?: number|null; total?: number|null } };
    right?: { name?: string; avatar?: any; scores?: { logic?: number|null; delivery?: number|null; attitude?: number|null; speed?: number|null; total?: number|null } };
  } | null>(null);
  // 전체 채팅 모달 상태 및 메시지
  const [messages, setMessages] = React.useState<{ id: string; text: string; side: 'left' | 'right'; turn?: number; monsterName?: string; positionName?: string }[]>([]);
  // 화면에 표시할 현재 문장 인덱스(한 줄씩 순서대로)
  const [visibleIdx, setVisibleIdx] = React.useState<number>(-1);
  // 타자기 효과용 누적 텍스트
  const [typedText, setTypedText] = React.useState<string>('');
  const typeTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const ws = useWebSocket();
  // 타이핑 인디케이터 상태(수신 측 시뮬레이션)
  const [typingSide, setTypingSide] = React.useState<'left' | 'right' | null>(null);
  const typingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 첫 메시지 도착 전까지 초기 타이핑 말풍선 유지
  const firstMessageArrivedRef = React.useRef(false);
  // TTS 토글(필요 시 설정화 가능)
  const enableTTS = true;
  // 현재 표시 중인 말풍선 페이드 인/아웃 애니메이션
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    // visibleIdx가 갱신될 때마다 한 줄만 페이드 인/아웃으로 표시
    if (visibleIdx < 0) return;
    try { fadeAnim.stopAnimation?.(() => {}); } catch {}
    fadeAnim.setValue(0);
    // 문장이 시작될 때는 페이드 인만 수행하고, 자동 숨김은 수행하지 않음.
    // 숨김은 다음 문장 시작 시 교체되거나, TTS 완료 시 명시적으로 처리한다.
    Animated.timing(fadeAnim, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [visibleIdx, fadeAnim]);
  // 캐릭터 톤 TTS만 사용합니다 (애니멀리즈 경로 제거)
  // 캐릭터 보이스 프로필(좌/우): pitch/rate/말버릇
  type CharVoiceProfile = {
    name: string;
    basePitch: number;
    baseRate: number;
    prefix?: string[]; // 문장 앞 추임새 후보
    suffix?: string[]; // 문장 끝 말버릇 후보
    questionBoost?: number; // 물음표 시 pitch 가산
    exclaimBoost?: number;  // 느낌표 시 pitch 가산
  };
  const leftProfile: CharVoiceProfile = React.useMemo(() => ({
    name: '온화한 조언자',
    basePitch: 1.25,
    baseRate: 1.35,
    prefix: ['음…', '흠…', '있잖아, '],
    suffix: [' 말이야', ' 라고 생각해'],
    questionBoost: 0.05,
    exclaimBoost: 0.08,
  }), []);
  const rightProfile: CharVoiceProfile = React.useMemo(() => ({
    name: '빠른 라이벌',
    basePitch: 1.45,
    baseRate: 1.60,
    prefix: ['야, ', '솔직히, '],
    suffix: [' 라고!', ' 알겠지?'],
    questionBoost: 0.07,
    exclaimBoost: 0.10,
  }), []);
  // 보이스 목록 + 좌/우 고정 보이스 ID
  const [voices, setVoices] = React.useState<any[]>([]);
  const [voiceId, setVoiceId] = React.useState<string | undefined>(undefined); // 글로벌 기본(좌측 기준 폴백)
  const [leftVoiceId, setLeftVoiceId] = React.useState<string | undefined>(undefined);
  const [rightVoiceId, setRightVoiceId] = React.useState<string | undefined>(undefined);
  const FIXED_LEFT_ID = 'ko-kr-x-ism-local';
  const FIXED_RIGHT_ID = 'ko-kr-x-koc-local';

  // 문장 단위 분할 유틸: 구두점 포함하여 분할, 공백/빈문장 제거
  const splitSentences = React.useCallback((s: string): string[] => {
    try {
      const text = (s || '').replace(/\s+/g, ' ').trim();
      if (!text) return [];
      const parts = text.match(/[^.!?…。！？]+[.!?…。！？]?/g) || [text];
      return parts.map(p => p.trim()).filter(p => p.length > 0);
    } catch { return [s]; }
  }, []);

  React.useEffect(() => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Speech: any = require('expo-speech');
      if (Speech?.getAvailableVoicesAsync) {
        (async () => {
          try {
            const v = await Speech.getAvailableVoicesAsync();
            if (Array.isArray(v) && v.length) {
              setVoices(v);
              // finder: identifier/name 완전일치 → 부분일치
              const findByKey = (key: string) => {
                const lower = key.toLowerCase();
                const eqId = v.find((x: any) => (x?.identifier || '').toLowerCase() === lower);
                if (eqId) return eqId;
                const eqName = v.find((x: any) => (x?.name || '').toLowerCase() === lower);
                if (eqName) return eqName;
                const incId = v.find((x: any) => (x?.identifier || '').toLowerCase().includes(lower));
                if (incId) return incId;
                const incName = v.find((x: any) => (x?.name || '').toLowerCase().includes(lower));
                if (incName) return incName;
                return undefined;
              };
              const ko = v.find((x: any) => (x?.language || '').toLowerCase().startsWith('ko')) || v[0];
              const left = findByKey(FIXED_LEFT_ID) || ko;
              const right = findByKey(FIXED_RIGHT_ID) || ko;
              const leftId = left?.identifier || left?.name || undefined;
              const rightId = right?.identifier || right?.name || undefined;
              setLeftVoiceId(leftId);
              setRightVoiceId(rightId);
              // 글로벌 기본은 좌측 기준
              setVoiceId(leftId || (ko?.identifier || ko?.name || undefined));
            }
          } catch {}
        })();
      }
    } catch {}
  }, []);

  // 플랫폼 별 안전 속도 클램프
  const getSafeRate = React.useCallback((r: number) => {
    const min = 0.1;
    // 간단한 런타임 플랫폼 판별
    const os = (typeof navigator !== 'undefined' && (navigator as any).product === 'ReactNative') ? (typeof (globalThis as any).HermesInternal === 'object' ? 'android_or_ios' : 'native') : 'native';
    // expo-speech는 내부에서 플랫폼에 맞게 처리하지만, 대략적 상한 보정
    // iOS는 1.0 전후, Android는 3.0까지 비교적 허용
    // 여기선 과도한 속도 방지를 위해 2.0으로 1차 클램프 후, 실제 speak 시 엔진이 재클램프
    const capped = Math.max(min, Math.min(2.0, r));
    return capped;
  }, []);

  // 문장을 여러 토막으로 나눠 순차 재생하며 억양을 부여하는 헬퍼
  const speakChunks = React.useCallback((text: string, lang: string, basePitch: number, baseRate: number, overrideVoiceId?: string, onAllDone?: () => void, doStop: boolean = true) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Speech: any = require('expo-speech');
      if (!Speech?.speak) return;
      // 공백 기준 토큰화 후 적당한 크기(예: 8~12토큰)로 청크화
      const tokens = (text || '').split(/\s+/).filter(Boolean);
      if (tokens.length === 0) return;
      const chunkSize = tokens.length > 30 ? 10 : 8;
      const chunks: string[] = [];
      for (let i = 0; i < tokens.length; i += chunkSize) {
        chunks.push(tokens.slice(i, i + chunkSize).join(' '));
      }
      let idx = 0;
      const speakNext = () => {
        if (idx >= chunks.length) return;
        const part = chunks[idx];
        // 시작↑, 중간 기준, 끝↓ 느낌으로 피치 변조
        const progress = chunks.length <= 1 ? 0.5 : idx / (chunks.length - 1);
        const pitchOffset = progress < 0.33 ? +0.04 : progress > 0.66 ? -0.04 : 0.0;
        const opts: any = {
          language: lang,
          pitch: Math.max(0.5, Math.min(2.0, basePitch + pitchOffset)),
          rate: getSafeRate(baseRate),
        };
        const chosen = overrideVoiceId || voiceId;
        if (chosen) opts.voice = chosen;
        idx += 1;
        const isLast = idx >= chunks.length;
        const onDone = isLast
          ? () => { try { onAllDone && onAllDone(); } catch {} }
          : speakNext;
        Speech.speak(part, { ...opts, onDone, onStopped: undefined, onError: onDone });
      };
      // 연속 재생 전 기존 발화 정지 후 첫 토막부터 시작
      if (doStop) Speech.stop?.();
      speakNext();
    } catch {}
  }, [getSafeRate, voiceId]);

  // 문장에 캐릭터 말버릇을 가볍게 주입
  const applyMannerisms = React.useCallback((text: string, profile: CharVoiceProfile) => {
    try {
      const trimmed = (text || '').trim();
      if (!trimmed) return trimmed;
      const hasQuestion = /\?/.test(trimmed);
      const hasExclaim = /!/.test(trimmed);
      const pick = (arr?: string[]) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : '');
      const addPrefix = Math.random() < 0.45 ? pick(profile.prefix) : '';
      const addSuffix = Math.random() < 0.45 ? pick(profile.suffix) : '';
      // 간단한 규칙: 구두점이 이미 끝에 있으면 접미어를 앞에 붙이거나 공백으로 조절
      let base = trimmed;
      if (addSuffix) {
        if (/[.!?]$/.test(base)) base = base.replace(/([.!?])$/, `${addSuffix}$1`);
        else base = `${base}${addSuffix}`;
      }
      if (addPrefix) base = `${addPrefix}${base}`;
      // 억양 힌트를 위해 특수 기호는 그대로 둠
      return base;
    } catch { return text; }
  }, []);

  // 캐릭터 스타일로 재생(동물의숲 모드 대신 사용)
  const speakCharacter = React.useCallback((text: string, side: 'left' | 'right') => {
    const profile = side === 'right' ? rightProfile : leftProfile;
    const t = applyMannerisms(text, profile);
    const sentences = splitSentences(t);
    if (sentences.length === 0) return;
    const hasQuestion = /\?/.test(t);
    const hasExclaim = /!/.test(t);
    const basePitch = Math.max(0.5, Math.min(2.0, profile.basePitch + (hasQuestion ? (profile.questionBoost || 0) : 0) + (hasExclaim ? (profile.exclaimBoost || 0) : 0)));
    const rate = profile.baseRate;
    const override = side === 'right' ? rightVoiceId : leftVoiceId;
    let i = 0;
    const chain = () => {
      if (i >= sentences.length) return;
      const s = sentences[i++];
      // 첫 문장만 stop, 이후 문장은 stop 없이 연쇄
      speakChunks(s, 'ko-KR', basePitch, rate, override, chain, i === 1);
    };
    chain();
  }, [leftProfile, rightProfile, applyMannerisms, splitSentences, speakChunks, leftVoiceId, rightVoiceId]);

  const speak = React.useCallback((text: string, lang: string = 'ko-KR') => {
    try {
      // expo-speech가 설치되어 있으면 사용, 없으면 무시
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const Speech: any = require('expo-speech');
      if (Speech?.speak) {
        Speech.stop?.();
        const opts: any = { language: lang, pitch: 1.0, rate: getSafeRate(1.0) };
        if (voiceId) opts.voice = voiceId;
        Speech.speak(text, opts);
      }
    } catch {}
  }, [voiceId, getSafeRate]);

  // 애니멀리즈 관련 로직은 제거되었습니다.

  // TTS와 화면 표시를 문장 단위로 동기화하여 재생
  const playMessageSentences = React.useCallback((text: string, side: 'left' | 'right', baseIndex: number) => {
    const profile = side === 'right' ? rightProfile : leftProfile;
    const t = applyMannerisms(text, profile);
    const sentences = splitSentences(t);
    if (sentences.length === 0) return;
    const hasQuestion = /\?/.test(t);
    const hasExclaim = /!/.test(t);
    const basePitch = Math.max(0.5, Math.min(2.0, profile.basePitch + (hasQuestion ? (profile.questionBoost || 0) : 0) + (hasExclaim ? (profile.exclaimBoost || 0) : 0)));
    const rate = profile.baseRate;
    const override = side === 'right' ? rightVoiceId : leftVoiceId;
    let i = 0;
    const chain = () => {
      if (i >= sentences.length) {
        // 모든 문장 재생이 끝난 뒤에는 약간의 여유 후 말풍선을 숨김
        try { setTimeout(() => { setVisibleIdx(-1); }, 800); } catch {}
        return;
      }
      const s = sentences[i];
      // 문장이 시작될 때 화면에 해당 문장 표시
      try { setVisibleIdx(baseIndex + i); } catch {}
      i += 1;
      speakChunks(s, 'ko-KR', basePitch, rate, override, chain, i === 1);
    };
    chain();
  }, [rightProfile, leftProfile, applyMannerisms, splitSentences, speakChunks, rightVoiceId, leftVoiceId]);

  // 타자기(타이프라이터) 효과: messages가 바뀔 때 누적 텍스트를 한 글자씩 채움
  const getAllText = React.useCallback(() => (messages.length ? messages.map(m => m.text).join(' ') : ''), [messages]);
  React.useEffect(() => {
    const target = getAllText();
    // 기존에 진행 중인 타이핑 중지
    try { if (typeTimerRef.current) { clearInterval(typeTimerRef.current); typeTimerRef.current = null; } } catch {}
    // 시작 위치: 기존 typedText가 target의 접두라면 이어서 진행, 아니면 처음부터
    const start = (typedText && target.startsWith(typedText)) ? typedText.length : 0;
    if (start === target.length) return; // 이미 최신
    if (start === 0) setTypedText('');
    let idx = start;
    typeTimerRef.current = setInterval(() => {
      idx += 1;
      setTypedText(target.slice(0, Math.min(idx, target.length)));
      if (idx >= target.length) {
        try { if (typeTimerRef.current) { clearInterval(typeTimerRef.current); typeTimerRef.current = null; } } catch {}
      }
    }, 18); // 속도 조절 (ms)
    return () => {
      try { if (typeTimerRef.current) { clearInterval(typeTimerRef.current); typeTimerRef.current = null; } } catch {}
    };
  }, [getAllText]);

  // 채팅 영역 자동 스크롤
  const bubblesScrollRef = React.useRef<ScrollView | null>(null);
  React.useEffect(() => {
    try {
      // visibleIdx가 증가하면 하단으로 스크롤
      if (bubblesScrollRef.current) {
        bubblesScrollRef.current.scrollToEnd({ animated: true });
      }
    } catch {}
  }, [visibleIdx, messages.length]);

  // 전역 몬스터 스토어 기반 좌/우 매핑 (파라미터는 폴백)
  const { my, opponent } = useMonstersStore();
  // 대기방과 동일한 기준으로 역할을 가져와 좌/우 매핑 뒤바뀜을 방지
  const roleFromStore = useWaitingStore((s: any) => s.role) as ('host' | 'guest' | undefined);
  const amHost = roleFromStore ? (roleFromStore === 'host') : ((params as any)?.role === 'host');
  const hostIsLeft = hostPos === 'B' ? false : true;

  const leftResolved = React.useMemo(() => {
    // 우선 전역 스토어 값 사용
    let base = amHost === true
      ? (hostIsLeft ? my : opponent)
      : (hostIsLeft ? opponent : my);
    // 폴백: 라우트 파라미터의 left*
    const typeParam = Number((params as any).leftType);
    const levelParam = Number((params as any).leftLevel);
    const nameParam = ((params as any).leftName as string) || undefined;
    const imgParam = ((params as any).leftImageUrl as string) || undefined;
    const type = base?.type != null ? base.type : (Number.isFinite(typeParam) ? typeParam : undefined);
    const level = base?.level != null ? base.level : (Number.isFinite(levelParam) ? levelParam : undefined);
    const monsterName = base?.monsterName ?? nameParam;
    const imageUrl = base?.imageUrl ?? (imgParam || undefined);
    return { type, level, monsterName, imageUrl };
  }, [amHost, hostIsLeft, my, opponent, params]);

  const rightResolved = React.useMemo(() => {
    let base = amHost === true
      ? (hostIsLeft ? opponent : my)
      : (hostIsLeft ? my : opponent);
    const typeParam = Number((params as any).rightType);
    const levelParam = Number((params as any).rightLevel);
    const nameParam = ((params as any).rightName as string) || undefined;
    const imgParam = ((params as any).rightImageUrl as string) || undefined;
    const type = base?.type != null ? base.type : (Number.isFinite(typeParam) ? typeParam : undefined);
    const level = base?.level != null ? base.level : (Number.isFinite(levelParam) ? levelParam : undefined);
    const monsterName = base?.monsterName ?? nameParam;
    const imageUrl = base?.imageUrl ?? (imgParam || undefined);
    return { type, level, monsterName, imageUrl };
  }, [amHost, hostIsLeft, my, opponent, params]);

  const leftImg = React.useMemo(() => resolveMonsterImage({ type: leftResolved.type, level: leftResolved.level, imageUrl: leftResolved.imageUrl }), [leftResolved]);
  const rightImg = React.useMemo(() => resolveMonsterImage({ type: rightResolved.type, level: rightResolved.level, imageUrl: rightResolved.imageUrl }), [rightResolved]);
  const leftDisplayName = leftResolved.monsterName || leftLabel || '마루';
  const rightDisplayName = rightResolved.monsterName || rightLabel || '꽁이';

  React.useEffect(() => {
  }, [roomId, topic, mode, positionA, positionB, hostPos, amHost, hostIsLeft, leftResolved, rightResolved]);

  // 초기 진입 시: 첫 메시지가 올 때까지 예상 첫 화자(규칙: positionA)가 있는 쪽에 타이핑(...) 표시
  React.useEffect(() => {
    try {
      if (!firstMessageArrivedRef.current) {
        let firstSide: 'left' | 'right' = hostIsLeft ? 'left' : 'right';
        if (positionA && leftLabel && rightLabel) {
          if (leftLabel === positionA) firstSide = 'left';
          else if (rightLabel === positionA) firstSide = 'right';
        }
        setTypingSide(firstSide);
      }
    } catch {}
  }, [hostIsLeft, positionA, leftLabel, rightLabel]);

  // sync local topic state if route param changes (e.g., navigation supplied newer topic)
  React.useEffect(() => {
    const next = params.topic || '부먹 vs 찍먹';
    setTopic(next);
  }, [params.topic]);

  // Subscribe to room updates so that topic/labels can change in real-time while in debate-room
  useCommunityRoomWS(roomId, {
    onMessage: (msg) => {
      if (msg?.type === 'ROOM_UPDATED' || msg?.type === 'ROOM_SETTINGS_UPDATED') {
        try {
          const raw: any = (msg as any)?.payload?.changes ?? (msg as any)?.payload ?? {};
          const full: any = (msg as any)?.payload?.fullRoomInfo ?? {};
          // debate topic: prefer explicit object then fallback to index mapping
          const dt = raw?.debateTopic || full?.debateTopic;
          const title: string | undefined = dt?.title || dt?.name || (typeof raw?.debateTopicIdx === 'number' ? String(raw.debateTopicIdx) : undefined);
          if (title) setTopic(String(title));
          // 좌/우 라벨도 실시간 반영 (hostPosition + positionA/B 조합)
          const hp = (raw?.hostPosition ?? full?.hostPosition) as ('A'|'B'|undefined);
          const pa = (raw?.positionA ?? full?.positionA ?? positionA) as (string|undefined);
          const pb = (raw?.positionB ?? full?.positionB ?? positionB) as (string|undefined);
          if (hp === 'A' || hp === 'B') {
            const lLabel = hp === 'A' ? (pa || 'A') : (pb || 'B');
            const rLabel = hp === 'A' ? (pb || 'B') : (pa || 'A');
            try { (router as any).setParams?.({ positionA: pa, positionB: pb, hostPosition: hp }); } catch {}
            // set via state proxies by mutating derived labels through params change
          }
        } catch {}
      }
    },
  });

  // debate topic subscribe via topic-level registry
  React.useEffect(() => {
    if (!roomId) return;
    let removeListener: null | (() => void) = null;
    const dest = `/topic/game/debate/${roomId}`;
    (async () => {
      try {
        removeListener = await ws.addTopicListener(dest, (frame) => {
          let payload: any = null;
          const raw = (frame && (frame as any).body) || undefined;
          try { payload = raw ? JSON.parse(raw) : null; } catch { payload = raw; }
          try {
            const preview = typeof raw === 'string' ? raw.slice(0, 500) : undefined;
            const textCandidate = payload?.message ?? payload?.response ?? payload?.content ?? payload?.text;
            const posCandidate = payload?.positionName ?? payload?.position;
            const turnCandidate = payload?.turn ?? payload?.turnNumber;
            console.log('[debate-room][debate][recv]', { preview, textCandidate, posCandidate, turnCandidate, keys: payload && typeof payload === 'object' ? Object.keys(payload) : undefined });
          } catch {}

          // Finished message heuristic
          const isFinished = payload && (payload.type === 'DEBATE_FINISHED' || payload.winnerMonsterId != null || payload.winnerMonsterName != null || payload.result != null || payload.gameResults != null);
          if (isFinished) {
            // 서버 결과 데이터 표준화해서 모달에 전달
            try {
              // 다양한 스키마 대응: payload.result 우선, 그 외 보조 키들 활용
              const resultObj: any = payload?.result ?? payload?.results ?? null;
              const gameResults: any = payload?.gameResults ?? null; // { monster1:{...}, monster2:{...}, winnerPosition:'A'|'B', ... }
              const leftObj: any = resultObj?.left ?? payload?.left ?? payload?.sides?.left ?? null;
              const rightObj: any = resultObj?.right ?? payload?.right ?? payload?.sides?.right ?? null;

              const leftName = (leftObj?.name || leftObj?.monsterName || payload?.leftMonsterName || leftLabel || '마루');
              const rightName = (rightObj?.name || rightObj?.monsterName || payload?.rightMonsterName || rightLabel || '꽁이');

              const lRaw = leftObj?.scores ?? payload?.scores?.left ?? payload?.leftScores ?? resultObj?.leftScores ?? {};
              const rRaw = rightObj?.scores ?? payload?.scores?.right ?? payload?.rightScores ?? resultObj?.rightScores ?? {};
              // 새로운/구 키 모두 수용. 공백 문자열은 null 처리.
              const toNum = (v: any) => (v === null || v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v);
              const mapScores = (s: any) => ({
                wit: toNum(s?.wit ?? s?.wittiness ?? s?.logic),
                engagement: toNum(s?.engagement ?? s?.delivery),
                persuasion: toNum(s?.persuasion ?? s?.attitude),
                persona: toNum(s?.persona ?? s?.charisma ?? s?.speed),
                total: toNum(s?.total ?? s?.sum ?? s?.scoreTotal),
              });
              let lScores = mapScores(lRaw || {});
              let rScores = mapScores(rRaw || {});

              // 보조 스키마: gameResults(monster1/monster2)를 A/B로 가정하여 좌/우에 매핑
              // monster1 -> A, monster2 -> B
              if (gameResults && (gameResults.monster1 || gameResults.monster2)) {
                const sA = mapScores(gameResults?.monster1 || {});
                const sB = mapScores(gameResults?.monster2 || {});
                // 좌측이 A인지 판단: 현재 화면의 좌측 라벨(leftLabel)이 positionA 텍스트와 일치하면 좌=A
                let leftIsA: boolean | undefined = undefined;
                try {
                  if (positionA && leftLabel && leftLabel === positionA) leftIsA = true;
                  else if (positionB && leftLabel && leftLabel === positionB) leftIsA = false;
                  else if (hostPos === 'A') leftIsA = true;
                  else if (hostPos === 'B') leftIsA = false;
                } catch {}
                if (leftIsA === true) {
                  lScores = sA; rScores = sB;
                } else if (leftIsA === false) {
                  lScores = sB; rScores = sA;
                } else {
                  // 최후의 폴백: 기존 값이 모두 비어있다면 기본으로 A를 좌, B를 우로 둠
                  const hasL = Object.values(lScores).some((v) => v != null && v !== '');
                  const hasR = Object.values(rScores).some((v) => v != null && v !== '');
                  if (!hasL && !hasR) { lScores = sA; rScores = sB; }
                }
              }
              setResultData({
                left: { name: String(leftName), avatar: leftImg, scores: lScores },
                right: { name: String(rightName), avatar: rightImg, scores: rScores },
              });
            } catch {}
            try { setResultVisible(true); } catch {}
            return;
          }

          // Debate message normalization
          const text: string | undefined = (payload && (payload.message || payload.response || payload.content || payload.text)) ?? undefined;
          const turn: number | undefined = payload?.turn ?? payload?.turnNumber ?? undefined;
          const positionName: string | undefined = payload?.positionName ?? payload?.position ?? undefined;
          const monsterName: string | undefined = payload?.monsterName ?? undefined;
          if (!text) return;

          // side mapping: compare payload.positionName with labels
          let side: 'left' | 'right' = 'left';
          if (positionName && leftLabel && rightLabel) {
            if (positionName === rightLabel) side = 'right';
            else side = 'left';
          }
          const id = `t${Date.now()}_${turn ?? Math.random()}`;
          // 타이핑 인디케이터를 잠깐 보여준 뒤 메시지 표시
          try { if (typingTimerRef.current) { clearTimeout(typingTimerRef.current); typingTimerRef.current = null; } } catch {}
          firstMessageArrivedRef.current = true;
          setTypingSide(side);
          typingTimerRef.current = setTimeout(() => {
            const sentences = splitSentences(text);
            const items = sentences.map((s, idx) => ({ id: `${id}_s${idx}`, text: s, side, turn, monsterName, positionName }));
            let baseIndex = -1;
            setMessages((prev) => {
              baseIndex = prev.length;
              return [...prev, ...items];
            });
            setTypingSide(null);
            // 첫 문장은 즉시 표시 (이후 문장은 TTS 완료 후 전환)
            if (baseIndex >= 0) {
              try { setVisibleIdx(baseIndex); } catch {}
            }
            if (enableTTS) playMessageSentences(text, side, baseIndex);
          }, 700);
        });
      } catch (e) {
        try { console.warn('[debate-room][debate][error]', e); } catch {}
      }
    })();
    return () => {
      // debate-room 종료 시 전체 구독 해제
      try { ws.unsubscribeDestination(dest); } catch {}
      try { if (typeof removeListener === 'function') removeListener(); } catch {}
      // 타이핑 타이머 정리
      try { if (typingTimerRef.current) { clearTimeout(typingTimerRef.current); typingTimerRef.current = null; } } catch {}
    };
  }, [roomId, ws.connected]);
  React.useEffect(() => {
    setSelectVisible(mode === 'select');
  }, [mode]);
  const choiceItems: ChoiceItem[] = [
    { id: 'A', label: 'A.', text: '찍먹이 더 맛있어!' },
    { id: 'B', label: 'B.', text: '맛알못녀석. 당연히 찍먹이지!' },
    { id: 'C', label: 'C.', text: '네 말이 맞아' },
  ];

  // 선택 발행 유틸
  const sendUserChoice = React.useCallback(async (choiceId: string) => {
    if (!roomId) return;
    try {
      // 백엔드 매핑: /app/game/debate/{roomId}/select 또는 /choose 중 하나일 수 있음
      // 우선 순서대로 시도하고 실패 시 대체 경로로 재시도
      const body = { choiceId };
      try { await ws.publish(`/app/game/debate/${roomId}/select`, body as any); }
      catch {
        try { await ws.publish(`/app/game/debate/${roomId}/choose`, body as any); } catch {}
      }
      try { console.log('[debate-room][select] sent', body); } catch {}
    } catch (e) {
      try { console.warn('[debate-room][select][error]', e); } catch {}
    }
  }, [roomId, ws]);

  return (
    <MainScreenContainer colors={getBackgroundColors('waitingRoom')}>
      {/* 상태바 뒤 배경색을 실제로 깔아줌 (edge-to-edge 대응) */}
      <TopInsetBackground backgroundColor={getBackgroundColors('waitingRoom')[0] as any} />
      <SafeAreaView style={{ flex: 1 }}>
        {/* 헤더 */}
        <View style={styles.headerRow}>
          <AllChatButton onPress={() => setAllChatVisible(true)} />
          <Pressable
            style={styles.testPill}
            onPress={() => setResultVisible(true)}
            accessibilityLabel="결과 보기"
          >
            <Text style={styles.testPillText}>결과 보기</Text>
          </Pressable>
          <Pressable style={[styles.exitPill, { marginLeft: 'auto' }]} onPress={() => router.back()} accessibilityLabel="나가기">
            <Text style={styles.exitPillText}>나가기</Text>
          </Pressable>
        </View>

        {/* 본문 (풀스크린) */}
        <View style={styles.content}>
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
              {/* 주제 */}
              <View style={styles.topicWrap}>
                <Text style={styles.topicLabel}>토론 주제</Text>
                <Text style={styles.topicTitle}>{topic}</Text>
              </View>
            </ScrollView>
          </View>

          {/* 말풍선/캐릭터 영역 분리 블록 */}
          <View style={[styles.monstersArea, { marginBottom: 14 }] }>
            {/* 말풍선 영역 */}
            <View style={styles.bubblesArea}>
              <ScrollView ref={bubblesScrollRef} style={styles.bubblesScroll} contentContainerStyle={styles.bubblesContent} showsVerticalScrollIndicator>
                {messages.length > 0 && visibleIdx >= 0 ? (
                  (() => {
                    const m = messages[visibleIdx];
                    if (!m) return null;
                    return (
                      <Animated.View style={{ opacity: fadeAnim }} key={m.id}>
                        <View style={styles.bubbleRowHoriz}>
                          <View style={m.side === 'left' ? styles.bubbleColLeft : styles.bubbleColRightPad}>
                            <View style={m.side === 'left' ? styles.bubbleHolderLeft : styles.bubbleHolderRight}>
                              <SpeechBubble text={m.text} side={m.side} />
                            </View>
                          </View>
                        </View>
                      </Animated.View>
                    );
                  })()
                ) : null}
                {typingSide === 'left' ? (
                  <View style={styles.bubbleRowHoriz}>
                    <View style={styles.bubbleColLeft}>
                      <View style={styles.bubbleHolderLeft}>
                        <SpeechBubble side="left" typing />
                      </View>
                    </View>
                  </View>
                ) : null}
                {typingSide === 'right' ? (
                  <View style={styles.bubbleRowHoriz}>
                    <View style={styles.bubbleColRightPad}>
                      <View style={styles.bubbleHolderRight}>
                        <SpeechBubble side="right" typing />
                      </View>
                    </View>
                  </View>
                ) : null}
              </ScrollView>
            </View>

            {/* 캐릭터(몬스터) 영역 */}
            <View style={styles.charactersArea}>
              <View style={[styles.monsterRow, { marginTop: 8 }]}>
                <View style={styles.monsterCol}>
                  <Image source={leftImg} style={{ width: imgSize, height: imgSize, resizeMode: 'contain' }} />
                  <Text style={styles.monsterName}>{leftDisplayName}</Text>
                  {leftLabel ? <Text style={styles.positionLabel}>{leftLabel}</Text> : null}
                </View>
                <View style={styles.monsterCol}>
                  <Image
                    source={rightImg}
                    style={{ width: imgSize, height: imgSize, resizeMode: 'contain', transform: [{ scaleX: -1 }] }}
                  />
                  <Text style={styles.monsterName}>{rightDisplayName}</Text>
                  {rightLabel ? <Text style={styles.positionLabel}>{rightLabel}</Text> : null}
                </View>
              </View>
            </View>
          </View>

          {/* 선택형 응답 모달: mode === 'select' 진입 시 자동 표시 */}
          <AnswerSelectModal
            visible={selectVisible}
            title="답변을 선택하세요!"
            choices={choiceItems}
            onSelect={(c) => {
              // 선택 결과를 서버에 발행하고 모달 닫기
              try { sendUserChoice(c.id); } catch {}
              setSelectVisible(false);
            }}
            onClose={() => setSelectVisible(false)}
          />
          {/* 토론 결과 모달 (테스트용 버튼으로 열림) */}
          <DebateResultModal
            visible={resultVisible}
            onClose={() => setResultVisible(false)}
            left={{
              name: resultData?.left?.name || leftDisplayName,
              avatar: resultData?.left?.avatar || leftImg,
              scores: resultData?.left?.scores || { wit: null, engagement: null, persuasion: null, persona: null, total: null },
            }}
            right={{
              name: resultData?.right?.name || rightDisplayName,
              avatar: resultData?.right?.avatar || rightImg,
              scores: resultData?.right?.scores || { wit: null, engagement: null, persuasion: null, persona: null, total: null },
            }}
          />
          {/* 전체 채팅 모달 */}
          <AllChatOverlay
            visible={allChatVisible}
            messages={messages}
            onClose={() => setAllChatVisible(false)}
            title="전체 대화"
          />
        </View>
      </SafeAreaView>
    </MainScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
  },
  headerTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 20,
  },
  testPill: {
    marginLeft: 12,
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3B82F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  testPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  exitPill: {
    paddingHorizontal: 12,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  exitPillText: { color: 'white', fontWeight: '800', fontSize: 12 },

  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  topicWrap: {
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
  },
  topicLabel: { color: '#374151', fontWeight: '800' },
  topicTitle: { color: '#111827', fontSize: 24, fontWeight: '900' },

  choiceCard: {
    marginHorizontal: 0,
    marginTop: 14,
    backgroundColor: '#F9FAFB',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  choiceHeader: { marginBottom: 8 },
  choiceGuide: { color: '#6B7280', fontSize: 12, fontWeight: '700', marginBottom: 8 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.08)' },
  progressThumb: { width: '40%', height: 6, borderRadius: 3, backgroundColor: '#9CA3AF' },
  choiceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 8,
  },
  choiceBullet: { color: '#111827', fontWeight: '800', marginRight: 8 },
  choiceText: { color: '#111827', fontWeight: '700' },

  monstersArea: { alignItems: 'center', marginTop: 8, marginBottom: 8 },
  // 상단 말풍선 영역
  bubblesArea: {
    width: '100%',
    paddingBottom: 8,
  },
  // 말풍선/캐릭터 시각적 구분선
  separator: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
    marginVertical: 6,
  },
  // 하단 캐릭터 영역
  charactersArea: {
    width: '100%',
    paddingTop: 6,
  },
  bubbleRow: { alignItems: 'center', marginBottom: 10 },
  // 말풍선 영역 스크롤 컨테이너 (유연 분리)
  bubblesScroll: {
    maxHeight: 300,
  },
  bubblesContent: {
    paddingBottom: 4,
  },
  bubble: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    maxWidth: '100%',
  },
  // 좌/우 분리된 말풍선 스타일
  bubbleLeft: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    maxWidth: '100%',
  },
  bubbleRight: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    maxWidth: '100%',
  },
  bubbleText: { color: '#111827', fontWeight: '700', fontSize: 14 },
  bubbleTail: {
    position: 'absolute',
    bottom: -6,
    left: 18,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    transform: [{ rotate: '45deg' }],
  },
  // 좌/우 말풍선 꼬리
  bubbleTailLeft: {
    position: 'absolute',
    bottom: -6,
    left: 18,
    width: 12,
    height: 12,
    backgroundColor: '#FFFFFF',
    borderLeftWidth: 1,
    borderBottomWidth: 1,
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
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    transform: [{ rotate: '-45deg' }],
  },
  // 말풍선 2열 레이아웃
  bubbleRowHoriz: {
    flexDirection: 'row',
    justifyContent: 'center',
    width: '100%',
  },
  bubbleCol: {
    width: '90%',
  },
  bubbleColLeft: {
    width: '100%',
  },
  bubbleColRightPad: {
    width: '100%',
    paddingRight: 5,
  },
  // 말풍선 홀더: 중앙 정렬 (꼬리만 좌/우로 구분)
  bubbleHolderLeft: { alignSelf: 'center', marginBottom: 8 },
  bubbleHolderRight: { alignSelf: 'center', marginBottom: 8 },
  monsterRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 8 },
  monsterCol: { width: '48%', alignItems: 'center' },
  monsterName: {
    marginTop: 10,
    fontSize: 18,
    fontWeight: '800',
    color: '#1F2937',
    textAlign: 'center',
  },
  positionLabel: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    textAlign: 'center',
  },
  chatPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    margin: 14,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderText: { color: '#6B7280', fontSize: 12 },
  placeholderRightIcons: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 },
  roundIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.06)' },
});
