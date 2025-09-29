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
import { resolveMonsterImage } from '../../../src/utils/monsterImages';
import { TopInsetBackground } from '../../../src/components/common/TopInsetBackground';
import { useUIStore } from '../../../src/stores/uiStore';
import { useMonstersStore } from '../../../src/stores/monstersStore';
import { useWaitingStore } from '../../../src/stores/waitingStore';
import { DebateResultModal } from '../../../src/components/DebateResultModal';
import { useDebateStore, DebateMessage } from '../../../src/stores/debateStore';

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
  const H_PADDING = 40;
  const BETWEEN_GAP = 10;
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

  // --- Zustand 스토어 및 로컬 UI 상태 ---
  const { messageQueue, currentMessage, isPlaying, addMessage, playNextMessage, finishCurrentMessage } = useDebateStore();
  const [history, setHistory] = React.useState<DebateMessage[]>([]);
  const [currentSentence, setCurrentSentence] = React.useState<DebateMessage | null>(null);
  const [typingSide, setTypingSide] = React.useState<'left' | 'right' | null>(null);
  const typingTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstMessageArrivedRef = React.useRef(false);
  const isPlayingRef = React.useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const ws = useWebSocket();
  const enableTTS = true;
  
  // BGM
  const bgmRef = React.useRef<any>(null);
  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await Audio.setAudioModeAsync({ playsInSilentModeIOS: true, allowsRecordingIOS: false, staysActiveInBackground: false, shouldDuckAndroid: true });
        const { sound } = await Audio.Sound.createAsync(require('../../../assets/bgm/debate.mp3'), { isLooping: true, volume: 0.4, shouldPlay: true });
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
      if (s) { s.unloadAsync().catch(() => {}); bgmRef.current = null; }
    };
  }, []);

  // 라벨, 모달, 결과 데이터 등
  const hostPos = (params.hostPosition === 'A' || params.hostPosition === 'B') ? params.hostPosition : undefined;
  const positionA = (params.positionA as string) || undefined;
  const positionB = (params.positionB as string) || undefined;
  const leftLabel = hostPos === 'A' ? (positionA || 'A') : hostPos === 'B' ? (positionB || 'B') : undefined;
  const rightLabel = hostPos === 'A' ? (positionB || 'B') : hostPos === 'B' ? (positionA || 'A') : undefined;
  const { selectVisible, setSelectVisible, resultVisible, setResultVisible, allChatVisible, setAllChatVisible } = useUIStore();
  const [resultData, setResultData] = React.useState<any>(null);
  const [pendingResultData, setPendingResultData] = React.useState<any>(null);

  // 결과 모달이 열리면 5초 후 커뮤니티 홈으로 이동
  React.useEffect(() => {
    if (!resultVisible) return;
    const t = setTimeout(() => {
      try { router.replace('/(app)/community'); } catch {}
    }, 8000);
    return () => { clearTimeout(t); };
  }, [resultVisible, router]);

  // --- 음성 및 문장 처리 관련 함수 (변경 없음) ---
  type CharVoiceProfile = { name: string; basePitch: number; baseRate: number; prefix?: string[]; suffix?: string[]; questionBoost?: number; exclaimBoost?: number; };
  const leftProfile: CharVoiceProfile = React.useMemo(() => ({ name: '온화한 조언자', basePitch: 1.25, baseRate: 1.35, prefix: ['음…', '흠…', '있잖아, '], suffix: [' 말이야', ' 라고 생각해'], questionBoost: 0.05, exclaimBoost: 0.08 }), []);
  const rightProfile: CharVoiceProfile = React.useMemo(() => ({ name: '빠른 라이벌', basePitch: 1.45, baseRate: 1.60, prefix: ['야, ', '솔직히, '], suffix: [' 라고!', ' 알겠지?'], questionBoost: 0.07, exclaimBoost: 0.10 }), []);
  const [voiceId, setVoiceId] = React.useState<string | undefined>(undefined);
  const [leftVoiceId, setLeftVoiceId] = React.useState<string | undefined>(undefined);
  const [rightVoiceId, setRightVoiceId] = React.useState<string | undefined>(undefined);
  const splitSentences = React.useCallback((s: string): string[] => { try { const text = (s || '').replace(/\s+/g, ' ').trim(); if (!text) return []; const parts = text.match(/[^.!?…。！？]+[.!?…。！？]?/g) || [text]; return parts.map(p => p.trim()).filter(p => p.length > 0); } catch { return [s]; } }, []);
  const getSafeRate = React.useCallback((r: number) => Math.max(0.1, Math.min(2.0, r)), []);
  const applyMannerisms = React.useCallback((text: string, profile: CharVoiceProfile) => { try { const trimmed = (text || '').trim(); if (!trimmed) return trimmed; const pick = (arr?: string[]) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : ''); const addPrefix = Math.random() < 0.45 ? pick(profile.prefix) : ''; let base = trimmed; const addSuffix = Math.random() < 0.45 ? pick(profile.suffix) : ''; if (addSuffix) { if (/[.!?]$/.test(base)) base = base.replace(/([.!?])$/, `${addSuffix}$1`); else base = `${base}${addSuffix}`; } if (addPrefix) base = `${addPrefix}${base}`; return base; } catch { return text; } }, []);
  const speakChunks = React.useCallback((text: string, lang: string, basePitch: number, baseRate: number, overrideVoiceId?: string, onAllDone?: () => void, doStop: boolean = true) => { try { const Speech: any = require('expo-speech'); if (!Speech?.speak) { onAllDone?.(); return; } const tokens = (text || '').split(/\s+/).filter(Boolean); if (tokens.length === 0) { onAllDone?.(); return; } const chunkSize = tokens.length > 30 ? 10 : 8; const chunks: string[] = []; for (let i = 0; i < tokens.length; i += chunkSize) { chunks.push(tokens.slice(i, i + chunkSize).join(' ')); } let idx = 0; const speakNext = () => { if (idx >= chunks.length) { onAllDone?.(); return; } const part = chunks[idx]; const progress = chunks.length <= 1 ? 0.5 : idx / (chunks.length - 1); const pitchOffset = progress < 0.33 ? +0.04 : progress > 0.66 ? -0.04 : 0.0; const opts: any = { language: lang, pitch: Math.max(0.5, Math.min(2.0, basePitch + pitchOffset)), rate: getSafeRate(baseRate) }; const chosen = overrideVoiceId || voiceId; if (chosen) opts.voice = chosen; idx += 1; Speech.speak(part, { ...opts, onDone: speakNext, onStopped: undefined, onError: speakNext }); }; if (doStop) Speech.stop?.(); speakNext(); } catch { onAllDone?.(); } }, [getSafeRate, voiceId]);

  // --- 음성 로딩 ---
  React.useEffect(() => { try { const Speech: any = require('expo-speech'); if (Speech?.getAvailableVoicesAsync) { (async () => { try { const v = await Speech.getAvailableVoicesAsync(); if (Array.isArray(v) && v.length) { const findByKey = (key: string) => v.find((x: any) => (x?.identifier || '').toLowerCase() === key.toLowerCase() || (x?.name || '').toLowerCase() === key.toLowerCase()) || v.find((x: any) => (x?.identifier || '').toLowerCase().includes(key.toLowerCase()) || (x?.name || '').toLowerCase().includes(key.toLowerCase())); const ko = v.find((x: any) => (x?.language || '').toLowerCase().startsWith('ko')) || v[0]; const left = findByKey('ko-kr-x-ism-local') || ko; const right = findByKey('ko-kr-x-koc-local') || ko; setLeftVoiceId(left?.identifier || left?.name); setRightVoiceId(right?.identifier || right?.name); setVoiceId(left?.identifier || left?.name || ko?.identifier || ko?.name); } } catch {} })(); } } catch {} }, []);

  // --- 핵심 로직: 메시지 큐 컨트롤러 ---
  React.useEffect(() => {
    if (!isPlaying && messageQueue.length > 0) {
      playNextMessage();
    }
  }, [isPlaying, messageQueue.length, playNextMessage]);

  // --- 핵심 로직: 메시지 재생 실행기 ---
  React.useEffect(() => {
    if (!currentMessage) return;

    const { text, side } = currentMessage;
    const profile = side === 'right' ? rightProfile : leftProfile;
    const t = applyMannerisms(text, profile);
    const sentences = splitSentences(t);

    if (sentences.length === 0) {
      finishCurrentMessage();
      return;
    }

    const hasQuestion = /\?/.test(t);
    const hasExclaim = /!/.test(t);
    const basePitch = Math.max(0.5, Math.min(2.0, profile.basePitch + (hasQuestion ? (profile.questionBoost || 0) : 0) + (hasExclaim ? (profile.exclaimBoost || 0) : 0)));
    const rate = profile.baseRate - 0.2;
    const override = side === 'right' ? rightVoiceId : leftVoiceId;

    let sentenceIndex = 0;
    const chain = () => {
      if (sentenceIndex >= sentences.length) {
        setHistory(prev => [...prev, currentMessage]);
        setCurrentSentence(null);
        finishCurrentMessage();
        return;
      }

      const sentenceText = sentences[sentenceIndex];
      const sentenceId = `${currentMessage.id}_s${sentenceIndex}`;
      setCurrentSentence({ ...currentMessage, id: sentenceId, text: sentenceText });
      sentenceIndex += 1;

      if (enableTTS) {
        speakChunks(sentenceText, 'ko-KR', basePitch, rate, override, chain, true);
      } else {
        setTimeout(chain, 1000);
      }
    };

    chain();
  }, [currentMessage]);

  // 현재 말풍선 애니메이션
  React.useEffect(() => {
    if (currentSentence) {
      fadeAnim.setValue(0);
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }
  }, [currentSentence]);

  // 몬스터 정보
  const { my, opponent } = useMonstersStore();
  const roleFromStore = useWaitingStore((s: any) => s?.role) as ('host' | 'guest' | undefined);
  const amHost = roleFromStore ? (roleFromStore === 'host') : ((params as any)?.role === 'host');
  const hostIsLeft = hostPos !== 'B';
  const leftResolved = React.useMemo(() => { let base = amHost === hostIsLeft ? my : opponent; const p = params as any; return { type: base?.type ?? Number(p?.leftType), level: base?.level ?? Number(p?.leftLevel), monsterName: base?.monsterName ?? p?.leftName, imageUrl: base?.imageUrl ?? p?.leftImageUrl }; }, [amHost, hostIsLeft, my, opponent, params]);
  const rightResolved = React.useMemo(() => { let base = amHost !== hostIsLeft ? my : opponent; const p = params as any; return { type: base?.type ?? Number(p?.rightType), level: base?.level ?? Number(p?.rightLevel), monsterName: base?.monsterName ?? p?.rightName, imageUrl: base?.imageUrl ?? p?.rightImageUrl }; }, [amHost, hostIsLeft, my, opponent, params]);
  const leftImg = React.useMemo(() => resolveMonsterImage(leftResolved), [leftResolved]);
  const rightImg = React.useMemo(() => resolveMonsterImage(rightResolved), [rightResolved]);
  const leftDisplayName = leftResolved.monsterName || leftLabel || '마루';
  const rightDisplayName = rightResolved.monsterName || rightLabel || '꽁이';

  // 초기 타이핑 인디케이터
  React.useEffect(() => {
    if (!firstMessageArrivedRef.current) {
      let firstSide: 'left' | 'right' = hostIsLeft ? 'left' : 'right';
      if (positionA && leftLabel && rightLabel) {
        if (leftLabel === positionA) firstSide = 'left';
        else if (rightLabel === positionA) firstSide = 'right';
      }
      setTypingSide(firstSide);
    }
  }, [hostIsLeft, positionA, leftLabel, rightLabel]);

  // 주제 변경 감지
  React.useEffect(() => { setTopic(params.topic || '부먹 vs 찍먹'); }, [params.topic]);

  // 보류된 결과 처리
  React.useEffect(() => {
    if (!isPlaying && pendingResultData) {
      try { console.log('[debate-room] show pending result now'); } catch {}
      setResultData(pendingResultData);
      setResultVisible(true);
      try { setAllChatVisible(false); } catch {}
      setPendingResultData(null); // 처리 후 초기화
    }
  }, [isPlaying, pendingResultData]);


  // --- 웹소켓 메시지 리스너 (리팩토링) ---
  React.useEffect(() => {
    if (!roomId || !ws.connected) return;
    const dests = [
      `/topic/game/debate/${roomId}`,
      `/topic/game/debate/${roomId}/result`,
      `/topic/game/debate/result/${roomId}`,
      `/topic/game/debate/${roomId}/finished`,
    ];
    let removeListeners: Array<(() => void) | null> = [];
    
    // 비동기로 리스너 등록
    (async () => {
      try {
        for (const dest of dests) {
          const rm = await ws.addTopicListener(dest, (frame: any) => {
            try { console.log('[debate-room][topic][frame]', { dest, body: frame?.body }); } catch {}
            let payload: any = null;
            try { payload = frame?.body ? JSON.parse(frame.body) : null; } catch { payload = frame?.body; }
            try { console.log('[debate-room][topic][payload]', { dest, payload }); } catch {}
            if (!payload) return;

            // 종료 메시지 처리 (유연하게 감지)
            const t = String(payload.type || '').toUpperCase();
            const looksLikeResult = !!(
              payload.result ||
              payload.winnerMonsterId ||
              payload.winnerMonsterIdx ||
              payload.gameResults ||
              (payload.left && payload.right)
            );
            const isFinished = t.includes('FINISH') || t.includes('RESULT') || looksLikeResult;
            if (isFinished) {
              try { console.log('[debate-room] finished payload:', { type: payload.type, hasResult: !!payload.result, winner: payload.winnerMonsterId || payload.winnerMonsterIdx }); } catch {}
              const normalized = {
                ...payload,
                left: payload.left ?? {
                  name: leftDisplayName,
                  avatar: leftImg,
                  scores: payload.gameResults?.monster1 ?? payload.left?.scores,
                },
                right: payload.right ?? {
                  name: rightDisplayName,
                  avatar: rightImg,
                  scores: payload.gameResults?.monster2 ?? payload.right?.scores,
                },
              };
              if (isPlayingRef.current) {
                // TTS 재생 중이면 결과 보류
                setPendingResultData(normalized);
              } else {
                // 즉시 결과 표시하고 전체 채팅은 닫기
                setResultData(normalized);
                setResultVisible(true);
                try { setAllChatVisible(false); } catch {}
              }
              return;
            }

            // 일반 메시지 처리
            const text = payload.message || payload.response || payload.content || payload.text;
            if (!text) return;

            const turn = payload.turn ?? payload.turnNumber;
            const positionName = payload.positionName ?? payload.position;
            const monsterName = payload.monsterName;
            const side: 'left' | 'right' = (positionName && rightLabel && positionName === rightLabel) ? 'right' : 'left';
            const id = `t${Date.now()}_${turn ?? Math.random()}`;

            if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
            firstMessageArrivedRef.current = true;
            setTypingSide(side);

            typingTimerRef.current = setTimeout(() => {
              setTypingSide(null);
              addMessage({ id, text, side, turn, monsterName, positionName });
            }, 700);
          });
          removeListeners.push(rm);
        }
      } catch (error) {
        try { console.error('웹소켓 리스너 등록 실패:', error); } catch {}
      }
    })();

    return () => {
      for (const d of dests) {
        try { ws.unsubscribeDestination(d); } catch {}
      }
      for (const rm of removeListeners) {
        try { rm?.(); } catch {}
      }
      removeListeners = [];
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [roomId, ws.connected, addMessage, leftLabel, rightLabel, setPendingResultData, setResultData, setResultVisible, setAllChatVisible]);

  const choiceItems: ChoiceItem[] = [ { id: 'A', label: 'A.', text: '찍먹이 더 맛있어!' }, { id: 'B', label: 'B.', text: '맛알못녀석. 당연히 찍먹이지!' }, { id: 'C', label: 'C.', text: '네 말이 맞아' } ];
  const sendUserChoice = React.useCallback(async (choiceId: string) => { if (!roomId) return; try { await ws.publish(`/app/game/debate/${roomId}/select`, { choiceId }); } catch (e) { console.warn('[debate-room][select][error]', e); } }, [roomId, ws]);

  const bubblesScrollRef = React.useRef<ScrollView | null>(null);
  React.useEffect(() => {
    bubblesScrollRef.current?.scrollToEnd({ animated: true });
  }, [history.length, currentSentence]);

  return (
    <MainScreenContainer colors={getBackgroundColors('waitingRoom')}>
      <TopInsetBackground backgroundColor={getBackgroundColors('waitingRoom')[0] as any} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.headerRow}>
          <AllChatButton onPress={() => setAllChatVisible(true)} />
          <Pressable style={[styles.exitPill, { marginLeft: 'auto' }]} onPress={() => { try { router.replace('/(app)/community'); } catch {} }}><Text style={styles.exitPillText}>나가기</Text></Pressable>
        </View>

        <View style={styles.content}>
          <View style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
              <View style={styles.topicWrap}>
                <Text style={styles.topicLabel}>토론 주제</Text>
                <Text style={styles.topicTitle}>{topic}</Text>
              </View>
            </ScrollView>
          </View>
        </View>

          <View style={[styles.monstersArea, { marginBottom: 14 }] }>
            <View style={styles.bubblesArea }>
              <ScrollView ref={bubblesScrollRef} style={styles.bubblesScroll} contentContainerStyle={styles.bubblesContent} showsVerticalScrollIndicator>
                {currentSentence ? (
                  <Animated.View style={{ opacity: fadeAnim }} key={currentSentence.id}>
                    <View style={styles.bubbleRowHoriz}>
                      <View style={currentSentence.side === 'left' ? styles.bubbleColLeft : styles.bubbleColRightPad}>
                        <View style={currentSentence.side === 'left' ? styles.bubbleHolderLeft : styles.bubbleHolderRight}>
                          <SpeechBubble text={currentSentence.text} side={currentSentence.side} />
                        </View>
                      </View>
                    </View>
                  </Animated.View>
                ) : (
                  (() => {
                    const last = history.length > 0 ? history[history.length - 1] : null;
                    return last ? (
                      <View style={styles.bubbleRowHoriz} key={last.id}>
                        <View style={last.side === 'left' ? styles.bubbleColLeft : styles.bubbleColRightPad}>
                          <View style={last.side === 'left' ? styles.bubbleHolderLeft : styles.bubbleHolderRight}>
                            <SpeechBubble text={last.text} side={last.side} />
                          </View>
                        </View>
                      </View>
                    ) : null;
                  })()
                )}

                {typingSide === 'left' && (
                  <View style={styles.bubbleRowHoriz}>
                    <View style={styles.bubbleColLeft}>
                      <View style={styles.bubbleHolderLeft}><SpeechBubble side="left" typing /></View>
                    </View>
                  </View>
                )}
                {typingSide === 'right' && (
                  <View style={styles.bubbleRowHoriz}>
                    <View style={styles.bubbleColRightPad}>
                      <View style={styles.bubbleHolderRight}><SpeechBubble side="right" typing /></View>
                    </View>
                  </View>
                )}
              </ScrollView>
            </View>

            <View style={[styles.charactersArea, { paddingTop: 0 }]}>
              <View style={[styles.monsterRow, { marginTop: 0 }]}>
              <View style={styles.monsterCol}>
                <Image source={leftImg} style={{ width: imgSize, height: imgSize, resizeMode: 'contain' }} />
                <Text style={styles.monsterName}>{leftDisplayName}</Text>
                {leftLabel && <Text style={styles.positionLabel}>{leftLabel}</Text>}
              </View>
              <View style={styles.monsterCol}>
                <Image source={rightImg} style={{ width: imgSize, height: imgSize, resizeMode: 'contain', transform: [{ scaleX: -1 }] }} />
                <Text style={styles.monsterName}>{rightDisplayName}</Text>
                {rightLabel && <Text style={styles.positionLabel}>{rightLabel}</Text>}
              </View>
            </View>
          </View>

          <AnswerSelectModal visible={selectVisible} title="답변을 선택하세요!" choices={choiceItems} onSelect={(c) => { sendUserChoice(c.id); setSelectVisible(false); }} onClose={() => setSelectVisible(false)} />
          <DebateResultModal visible={resultVisible} onClose={() => setResultVisible(false)} left={{ name: resultData?.left?.name || leftDisplayName, avatar: resultData?.left?.avatar || leftImg, scores: resultData?.left?.scores }} right={{ name: resultData?.right?.name || rightDisplayName, avatar: resultData?.right?.avatar || rightImg, scores: resultData?.right?.scores }} />
          <AllChatOverlay visible={allChatVisible} messages={history} onClose={() => setAllChatVisible(false)} title="전체 대화" />
        </View>
      </SafeAreaView>
    </MainScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 6 },
  testPill: { marginLeft: 12, paddingHorizontal: 12, height: 28, borderRadius: 14, backgroundColor: '#3B82F6', alignItems: 'center', justifyContent: 'center' },
  testPillText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  exitPill: { paddingHorizontal: 12, height: 28, borderRadius: 14, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center' },
  exitPillText: { color: 'white', fontWeight: '800', fontSize: 12 },
  content: { flex: 1, paddingHorizontal: 20 },
  topicWrap: { alignItems: 'center', marginTop: 24, gap: 6 },
  topicLabel: { color: '#374151', fontWeight: '800' },
  topicTitle: { color: '#111827', fontSize: 24, fontWeight: '900' },
  monstersArea: { alignItems: 'center', marginTop: 0, marginBottom: 8 },
  bubblesArea: { width: '90%', paddingBottom: 0 },
  charactersArea: { width: '100%', paddingTop: 0 },
  bubblesScroll: { maxHeight: 220 },
  bubblesContent: { paddingBottom: 0 },
  bubbleLeft: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 22, paddingVertical: 10, borderWidth: 3, borderColor: 'rgba(0,0,0,0.06)', maxWidth: '100%' },
  bubbleRight: { backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 22, paddingVertical: 10, borderWidth: 3, borderColor: 'rgba(0,0,0,0.06)', maxWidth: '100%' },
  bubbleText: { color: '#111827', fontWeight: '700', fontSize: 14 },
  bubbleTailLeft: { position: 'absolute', bottom: -6, left: 18, width: 12, height: 12, backgroundColor: '#FFFFFF', borderLeftWidth: 2, borderBottomWidth: 2, borderColor: 'rgba(0,0,0,0.06)', transform: [{ rotate: '45deg' }] },
  bubbleTailRight: { position: 'absolute', bottom: -6, right: 18, width: 12, height: 12, backgroundColor: '#FFFFFF', borderRightWidth: 2, borderBottomWidth: 2, borderColor: 'rgba(0,0,0,0.06)', transform: [{ rotate: '-45deg' }] },
  bubbleRowHoriz: { flexDirection: 'row', justifyContent: 'center', width: '100%' },
  bubbleColLeft: { width: '100%' },
  bubbleColRightPad: { width: '100%', paddingRight: 5 },
  bubbleHolderLeft: { alignSelf: 'center', marginBottom: 8 },
  bubbleHolderRight: { alignSelf: 'center', marginBottom: 8 },
  monsterRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginTop: 8 },
  monsterCol: { width: '45%', alignItems: 'center' },
  monsterName: { marginTop: 10, fontSize: 15, fontWeight: '800', color: '#1F2937', textAlign: 'center' },
  positionLabel: { marginTop: 4, fontSize: 11, fontWeight: '600', color: '#6B7280', textAlign: 'center' },
});