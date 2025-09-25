import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, useWindowDimensions, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MainScreenContainer } from '../../../src/components/MainScreenContainer';
import { getBackgroundColors } from '../../../src/components/BackgroundColor';
import { colors } from '../../../src/theme/colors';
import { AnswerSelectModal, ChoiceItem } from '../../../src/components/AnswerSelectModal';
import { AllChatButton } from '../../../src/components/AllChatButton';
import { DebateResultModal } from '../../../src/components/DebateResultModal';
import { AllChatOverlay } from '../../../src/components/AllChatOverlay';
import { useWebSocket } from '../../../src/providers/WebSocketProvider';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';
import { getMonsterAssetBy, resolveMonsterImage } from '../../../src/utils/monsterImages';
import { TopInsetBackground } from '../../../src/components/common/TopInsetBackground';

// 간단한 말풍선 뷰 (좌/우 꼬리 방향 지원)
const SpeechBubble: React.FC<{ text: string; side?: 'left' | 'right' }>= ({ text, side = 'left' }) => {
  return (
    <View style={side === 'left' ? styles.bubbleLeft : styles.bubbleRight}>
      <Text style={styles.bubbleText}>{text}</Text>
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
  // 좌/우 라벨: 호스트 포지션이 왼쪽, 반대가 오른쪽이라고 가정
  const hostPos = (params.hostPosition === 'A' || params.hostPosition === 'B') ? params.hostPosition : undefined;
  const positionA = (params.positionA as string) || undefined;
  const positionB = (params.positionB as string) || undefined;
  const leftLabel = hostPos === 'A' ? (positionA || 'A') : hostPos === 'B' ? (positionB || 'B') : undefined;
  const rightLabel = hostPos === 'A' ? (positionB || 'B') : hostPos === 'B' ? (positionA || 'A') : undefined;
  // 선택형 모달 자동 표시
  const [selectVisible, setSelectVisible] = React.useState(mode === 'select');
  // 테스트용: 토론 결과 모달 표시 상태
  const [resultVisible, setResultVisible] = React.useState(false);
  // 서버에서 내려온 결과 데이터 보관
  const [resultData, setResultData] = React.useState<{
    left?: { name?: string; avatar?: any; scores?: { logic?: number|null; delivery?: number|null; attitude?: number|null; speed?: number|null; total?: number|null } };
    right?: { name?: string; avatar?: any; scores?: { logic?: number|null; delivery?: number|null; attitude?: number|null; speed?: number|null; total?: number|null } };
  } | null>(null);
  // 전체 채팅 모달 상태 및 메시지
  const [allChatVisible, setAllChatVisible] = React.useState(false);
  const [messages, setMessages] = React.useState<{ id: string; text: string; side: 'left' | 'right'; turn?: number; monsterName?: string; positionName?: string }[]>([]);
  const ws = useWebSocket();

  // 대기방에서 전달된 좌/우 몬스터 정보 파라미터 적용
  const leftTypeParam = React.useMemo(() => Number((params as any).leftType), [params]);
  const leftLevelParam = React.useMemo(() => Number((params as any).leftLevel), [params]);
  const leftNameParam = ((params as any).leftName as string) || undefined;
  const rightTypeParam = React.useMemo(() => Number((params as any).rightType), [params]);
  const rightLevelParam = React.useMemo(() => Number((params as any).rightLevel), [params]);
  const rightNameParam = ((params as any).rightName as string) || undefined;
  const leftImageUrlParam = ((params as any).leftImageUrl as string) || undefined;
  const rightImageUrlParam = ((params as any).rightImageUrl as string) || undefined;

  const leftImg = React.useMemo(() => {
    const type = Number.isFinite(leftTypeParam) ? leftTypeParam : undefined;
    const level = Number.isFinite(leftLevelParam) ? leftLevelParam : undefined;
    const imageUrl = typeof leftImageUrlParam === 'string' && leftImageUrlParam.length > 0 ? leftImageUrlParam : undefined;
    return resolveMonsterImage({ type, level, imageUrl });
  }, [leftTypeParam, leftLevelParam, leftImageUrlParam]);
  const rightImg = React.useMemo(() => {
    const type = Number.isFinite(rightTypeParam) ? rightTypeParam : undefined;
    const level = Number.isFinite(rightLevelParam) ? rightLevelParam : undefined;
    const imageUrl = typeof rightImageUrlParam === 'string' && rightImageUrlParam.length > 0 ? rightImageUrlParam : undefined;
    return resolveMonsterImage({ type, level, imageUrl });
  }, [rightTypeParam, rightLevelParam, rightImageUrlParam]);
  const leftDisplayName = leftNameParam || leftLabel || '마루';
  const rightDisplayName = rightNameParam || rightLabel || '꽁이';

  React.useEffect(() => {
    try {
      console.log('[debate-room][params]', {
        roomId,
        topic,
        mode,
        positionA,
        positionB,
        hostPos,
        leftTypeParam,
        leftLevelParam,
        leftNameParam,
        leftImageUrlParam: leftImageUrlParam ? '[url]' : undefined,
        rightTypeParam,
        rightLevelParam,
        rightNameParam,
        rightImageUrlParam: rightImageUrlParam ? '[url]' : undefined,
      });
    } catch {}
  }, [roomId, topic, mode, positionA, positionB, hostPos, leftTypeParam, leftLevelParam, leftNameParam, leftImageUrlParam, rightTypeParam, rightLevelParam, rightNameParam, rightImageUrlParam]);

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
          const isFinished = payload && (payload.type === 'DEBATE_FINISHED' || payload.winnerMonsterId != null || payload.winnerMonsterName != null || payload.result != null);
          if (isFinished) {
            // 서버 결과 데이터 표준화해서 모달에 전달
            try {
              // 다양한 스키마 대응: payload.result 우선, 그 외 보조 키들 활용
              const resultObj: any = payload?.result ?? payload?.results ?? null;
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
              const lScores = mapScores(lRaw || {});
              const rScores = mapScores(rRaw || {});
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
          setMessages((prev) => [...prev, { id, text, side, turn, monsterName, positionName }]);
        });
      } catch (e) {
        try { console.warn('[debate-room][debate][error]', e); } catch {}
      }
    })();
    return () => {
      // debate-room 종료 시 전체 구독 해제
      try { ws.unsubscribeDestination(dest); } catch {}
      try { if (typeof removeListener === 'function') removeListener(); } catch {}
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
              <ScrollView style={styles.bubblesScroll} contentContainerStyle={styles.bubblesContent} showsVerticalScrollIndicator>
                <View style={styles.bubbleRowHoriz}>
                  {messages.length > 0 && messages[messages.length - 1].side === 'left' ? (
                    <View style={styles.bubbleColLeft}>
                      <View style={styles.bubbleHolderLeft}>
                        <SpeechBubble text={messages[messages.length - 1].text} side="left" />
                      </View>
                    </View>
                  ) : null}
                  {messages.length > 0 && messages[messages.length - 1].side === 'right' ? (
                    <View style={styles.bubbleColRightPad}>
                      <View style={styles.bubbleHolderRight}>
                        <SpeechBubble text={messages[messages.length - 1].text} side="right" />
                      </View>
                    </View>
                  ) : null}
                </View>
              </ScrollView>
            </View>

            {/* 캐릭터(몬스터) 영역 */}
            <View style={styles.charactersArea}>
              <View style={[styles.monsterRow, { marginTop: 8 }]}>
                <View style={styles.monsterCol}>
                  <Image source={leftImg} style={{ width: imgSize, height: imgSize, resizeMode: 'contain' }} />
                  <Text style={styles.monsterName}>{leftDisplayName}</Text>
                </View>
                <View style={styles.monsterCol}>
                  <Image
                    source={rightImg}
                    style={{ width: imgSize, height: imgSize, resizeMode: 'contain', transform: [{ scaleX: -1 }] }}
                  />
                  <Text style={styles.monsterName}>{rightDisplayName}</Text>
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
  monsterName: { marginTop: 6, color: '#4B5563', fontSize: 12, fontWeight: '700' },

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
