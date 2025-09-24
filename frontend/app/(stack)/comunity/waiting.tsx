import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions, Alert, BackHandler, ActivityIndicator, Platform, ToastAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
// colors 사용 제거
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { postJson } from '../../../src/utils/api';
import { getJson } from '../../../src/utils/api';
import { MyMonster } from '../../../src/services/monsters';
import { MonsterSelectModal } from '../../../src/components/MonsterSelectModal';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';
import { useWebSocket } from '../../../src/providers/WebSocketProvider';
import { getTopicByIdx } from '../../../src/data/debateTopics';
import { useMyMonsters } from '../../../src/hooks/useMyMonsters';
import { ParticipantCard } from '../../../src/components/ParticipantCard';
import { WaitingFooter } from '../../../src/components/WaitingFooter';


export default function DebateWaitingScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{
    roomId?: string;
    title?: string;
    topic?: string;
    topicMode?: 'manual' | 'random' | string;
    mode?: 'monster_free' | 'user_guided' | string;
    monsterIdx?: string;
    category?: string; // '1:1 토론배틀' | '소개팅' | ...
    role?: 'host' | 'guest';
    ready?: '0' | '1';
    // dating-join에서 시딩
    monKey?: string;
    pNickname?: string; pHobby?: string; pValues?: string; pJob?: string; pAge?: string; pGender?: string;
  }>();

  const monsterIdx = params.monsterIdx ? Number(params.monsterIdx) : 0;
  const { width } = useWindowDimensions();
  // 화면 너비 기준으로 몬스터 이미지 크기 동적 조절 (96~120 범위)
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  // 간단한 토스트 유틸 (Android: ToastAndroid, 기타: 콘솔)
  const showToast = React.useCallback((message: string) => {
    if (!message) return;
    if (Platform.OS === 'android') {
      try { ToastAndroid.show(message, ToastAndroid.SHORT); } catch {}
    } else {
      try { console.log('[TOAST]', message); } catch {}
    }
  }, []);

  const [modalVisible, setModalVisible] = React.useState(false);

  // 소개팅방: 내 몬스터 목록 및 선택 (훅 기반)
  const { myMonsters, selectedUserMonsterId, setSelectedUserMonsterId, loading: loadingMonsters, load: loadMonsters } = useMyMonsters(
    React.useMemo(() => {
      const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
      const n = raw != null ? Number(raw) : NaN;
      return Number.isFinite(n) ? n : undefined;
    }, [params])
  );
  // 불필요한 로컬 설정 상태 제거 (별도 설정 화면 사용)

  // 선택된 내 몬스터 객체 (소개팅 전용 표시용)
  const mySelectedMonster = React.useMemo(() => {
    if (!myMonsters || myMonsters.length === 0) return undefined;
    const fromId = selectedUserMonsterId != null ? myMonsters.find((m: MyMonster) => m.userMonsterId === selectedUserMonsterId) : undefined;
    return fromId || myMonsters[0];
  }, [myMonsters, selectedUserMonsterId]);

  // 카테고리별 라벨
  const category = params.category || '1:1 토론배틀';
  const isDebate = category === '1:1 토론배틀' || category === '토론방';
  // 응답 기반 토론 레이블 계산 (fallback 포함)
  const rawA = (params as any).positionA as string | undefined;
  const rawB = (params as any).positionB as string | undefined;
  const hostPos = (params as any).hostPosition as ('A' | 'B' | undefined);
  const role = params.role === 'host' ? 'host' : 'guest';
  let myLabel: string;
  let oppLabel: string;
  if (isDebate && rawA && rawB && hostPos) {
    if (role === 'host') {
      myLabel = hostPos === 'A' ? rawA : rawB;
      oppLabel = hostPos === 'A' ? rawB : rawA;
    } else {
      // 게스트는 호스트의 반대 입장
      myLabel = hostPos === 'A' ? rawB : rawA;
      oppLabel = hostPos === 'A' ? rawA : rawB;
    }
  } else {
    // 토론방: 서버 데이터 도착 전에는 기본값을 표시하지 않음 (공백)
    if (isDebate) {
      myLabel = '';
      oppLabel = '';
    } else {
      // 소개팅일 때 pGender 기반 라벨 지정
      const g = (params as any).pGender as string | undefined;
      const my = g === '여' || g === '여자' ? '여자' : g === '남' || g === '남자' ? '남자' : undefined;
      myLabel = my ?? '여자';
      oppLabel = my === '여자' ? '남자' : '여자';
    }
  }

  const isReady = params.ready === '1';

  // 안전하게 roomId 확보 (roomId 또는 roomIdx 어느 쪽이든 허용)
  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId ?? (params as any).roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  }, [params]);

  // 소개팅: URL에서 넘어온 userMonsterId를 안정적으로 추출 (deps 최소화)
  const paramUserMonsterId = React.useMemo(() => {
    const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : undefined;
  }, [params]);

  // 참가/내비 관련 상태와 가드 (effectiveRoomId에서 참조되므로 먼저 선언)
  const [joinSubmitting, setJoinSubmitting] = React.useState(false);
  const [readySubmitting, setReadySubmitting] = React.useState(false);
  const [joined, setJoined] = React.useState<boolean>(() => {
    try {
      const j = (params as any)?.joined;
      return j === '1' || j === 1 || j === true;
    } catch { return false; }
  });
  const [exiting, setExiting] = React.useState(false);
  // 내비 가드 해제용 ref (프로그램적으로 나갈 때만 허용)
  const allowExitRef = React.useRef(false);
  const beforeRemoveUnsubRef = React.useRef<null | (() => void)>(null);
  // 나가기 확인 대기 플래그 및 타임아웃
  const exitPendingRef = React.useRef(false);
  const exitTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 토론방 전환 중복 방지
  const debateStartedRef = React.useRef(false);
  // GAME_STARTED 직후 들어오는 DEBATE_ERROR를 억제하기 위한 최근 시작시각 & 지연 알림 핸들
  const lastGameStartRef = React.useRef<number | null>(null);
  const pendingDebateErrorTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 게임 시작 진행 표시용 상태 및 타임아웃 핸들
  const [starting, setStarting] = React.useState(false);
  const startingTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 초기 로딩 표시용: loadingMonsters는 useMyMonsters 훅에서 제공
  // 상대 참가자 표시용 닉네임 상태 (WS PARTICIPANT_UPDATED로 갱신)
  const [opponentNickname, setOpponentNickname] = React.useState<string | undefined>(undefined);
  // 상대 몬스터 표시용 (이미지/이름). 서버가 monsterName만 줄 수도 있음
  const [opponentMonster, setOpponentMonster] = React.useState<{ monsterName?: string; type?: number; level?: number; imageUrl?: string | null } | undefined>(undefined);
  // 토론방 표시용 로컬 상태: 서버 값이 올 때 즉시 반영되도록 함
  const [debateInfo, setDebateInfo] = React.useState<{ topic?: string; positionA?: string; positionB?: string; hostPosition?: 'A'|'B'|string | undefined; mode?: 'user_guided'|'monster_free'|string | undefined }>({});

  // 초기 진입 시 URL 파라미터로 넘어온 상대 정보 시딩 (한 번만)
  React.useEffect(() => {
    try {
      const p: any = params;
      const nick = p?.opponentNickname as (string | undefined);
      const monName = p?.oppMonsterName as (string | undefined);
      const typeRaw = p?.oppType;
      const levelRaw = p?.oppLevel;
      const type = typeRaw != null && !Number.isNaN(Number(typeRaw)) ? Number(typeRaw) : undefined;
      const level = levelRaw != null && !Number.isNaN(Number(levelRaw)) ? Number(levelRaw) : undefined;
      if (nick) setOpponentNickname((prev) => prev ?? nick);
      if (monName || type != null || level != null) {
        setOpponentMonster((prev) => prev ?? { monsterName: monName, type, level });
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // WebSocket 구독: 대기방 실시간 상태 반영
  const effectiveRoomId = React.useMemo(() => {
    // 참가 여부와 무관하게 항상 구독하여 실시간 변경(ROOM_UPDATED)을 반영
    const id = roomId ?? undefined;
    try { console.log('[WAITING] effectiveRoomId =', id); } catch {}
    return id;
  }, [roomId]);

  // 최신 params 스냅샷과 안전한 setParams 유틸: 변경된 값만 반영하여 루프 방지
  const latestParamsRef = React.useRef<any>(params);
  React.useEffect(() => { latestParamsRef.current = params; }, [params]);
  const setParamsIfChanged = React.useCallback((next: any) => {
    try {
      if (!next || typeof next !== 'object') return;
      const current: any = latestParamsRef.current || {};
      const changed: any = {};
      let has = false;
      for (const k of Object.keys(next)) {
        const ns = next[k] == null ? undefined : String(next[k]);
        const cs = current[k] == null ? undefined : String(current[k]);
        if (ns !== cs) { changed[k] = next[k]; has = true; }
      }
      if (has) {
        try { console.log('[WAITING][setParamsIfChanged]', changed); } catch {}
        router.setParams(changed as any);
      }
    } catch {}
  }, [router]);

  const { connected, readyToggle, startGame, updateSettings, updateParticipant, leaveRoom, deleteRoom } = useCommunityRoomWS(
    effectiveRoomId,
    {
      // 구독 허용: 호스트는 즉시, 게스트는 join 이후
      enabled: role === 'host' || joined === true,
      onMessage: (msg, frame) => {
        try {
          const brief = (() => {
            try { return JSON.stringify(msg?.payload)?.slice(0, 300); } catch { return String(msg?.payload)?.slice?.(0,300); }
          })();
          console.log('[WAITING][ws][msg]', msg?.type, { roomId: msg?.roomId, senderId: msg?.senderId, brief });
        } catch {}
        switch (msg?.type) {
          case 'READY_TOGGLED': {
            const ready = msg?.payload?.ready === true;
            const canStart = msg?.payload?.canStart === true;
            setParamsIfChanged({ ready: ready ? '1' : '0', canStart: String(canStart ? 1 : 0) } as any);
            // 토스트: 내/상대 구분 없이 준비 상태 변경 알림
            showToast(ready ? '준비 완료' : '준비 해제');
            break;
          }
          case 'PARTICIPANT_JOINED': {
            const currentPlayers = msg?.payload?.currentPlayers;
            const maxPlayers = msg?.payload?.maxPlayers;
            const userName = msg?.payload?.userName as string | undefined;
            const next: any = {};
            if (currentPlayers != null) next.currentPlayers = String(currentPlayers);
            if (maxPlayers != null) next.maxPlayers = String(maxPlayers);
            setParamsIfChanged(next);
            // 토스트: 참가자 입장 알림
            showToast(`${userName || '상대'} 입장 (${currentPlayers ?? ''}/${maxPlayers ?? 2})`);
            // 참가자 상세 정보 파싱: allParticipants에서 senderId(입장한 사용자)를 우선 추출
            try {
              const all = (msg as any)?.payload?.allParticipants;
              const senderId = (msg as any)?.senderId;
              if (all && typeof all === 'object') {
                const entry = all?.[String(senderId)] || all?.[senderId];
                const pick = entry || Object.values(all as any).find((v: any) => v && (v.userNickname || v.nickname));
                if (pick) {
                  const nick = pick.userNickname || pick.nickname;
                  if (nick) setOpponentNickname(String(nick));
                  const monName = pick.monsterName;
                  const monType = pick.type != null ? Number(pick.type) : (pick.monsterType != null ? Number(pick.monsterType) : undefined);
                  const monLevel = pick.level != null ? Number(pick.level) : undefined;
                  const imageUrl = pick.imageUrl != null ? String(pick.imageUrl) : undefined;
                  if (monName || monType != null || monLevel != null || imageUrl) {
                    setOpponentMonster({ monsterName: monName, type: monType, level: monLevel, imageUrl: imageUrl as any });
                  }
                }
              }
            } catch {}
            break;
          }
          case 'PARTICIPANT_LEFT': {
            const remaining = msg?.payload?.remainingPlayers;
            const roomStatus = msg?.payload?.roomStatus;
            const userName = msg?.payload?.userName as string | undefined;
            const next: any = {};
            if (remaining != null) next.currentPlayers = String(remaining);
            if (roomStatus != null) next.gameStatus = String(roomStatus);
            setParamsIfChanged(next);
            // 토스트: 참가자 퇴장 알림
            showToast(`${userName || '참가자'} 퇴장 (${remaining ?? ''}/2)`);
            // 상대가 나가면 카드 정보를 빈 상태로 초기화
            setOpponentNickname(undefined);
            setOpponentMonster(undefined);
            // 게스트 나가기 확인 → 이동 (중복 케이스 제거하고 여기서 처리)
            if (exitPendingRef.current) {
              exitPendingRef.current = false;
              setExiting(false);
              if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); exitTimeoutRef.current = null; }
              try { router.replace('/community' as any); } catch { try { router.back(); } catch {} }
              return;
            }
            break;
          }
          case 'ROOM_SETTINGS_UPDATED':
          case 'ROOM_UPDATED': {
            try {
              const rawBody = (frame as any)?.body;
              if (rawBody) {
                const preview = typeof rawBody === 'string' ? rawBody.slice(0, 800) : undefined;
                console.log('[WAITING][ws][ROOM_UPDATED][raw]', preview);
              }
            } catch {}
            // payload 형태: { changes: { ...fields }, updatedAt }
            const raw = (msg as any)?.payload?.changes ?? (msg as any)?.payload ?? {};
            const full = (msg as any)?.payload?.fullRoomInfo ?? {};
            const nextParams: any = {};
            // title/desc
            if (raw.roomTitle != null) nextParams.title = String(raw.roomTitle);
            if (raw.roomDetail != null) nextParams.roomDetail = String(raw.roomDetail);
            // privacy
            if (raw.isPrivate != null) nextParams.isPrivate = raw.isPrivate ? '1' : '0';
            // theme idx -> label
            if (raw.meetingThemeIdx != null) {
              const idx = Number(raw.meetingThemeIdx);
              nextParams.meetingThemeIdx = String(idx);
              const name = idx === 1 ? '카페' : idx === 2 ? '레스토랑' : idx === 3 ? '술집' : idx === 4 ? '공원' : undefined;
              if (name) nextParams.meetingTheme = name;
            }
            // host monster selection
            if (raw.hostMonstersIdx != null) {
              const hm = Number(raw.hostMonstersIdx);
              if (Number.isFinite(hm)) {
                nextParams.userMonsterId = String(hm);
                if (role === 'host') setSelectedUserMonsterId(hm);
              }
            }
            // 보조: fullRoomInfo.hostMonsterId만 온 경우도 처리
            if (nextParams.userMonsterId == null && full.hostMonsterId != null) {
              const hm2 = Number(full.hostMonsterId);
              if (Number.isFinite(hm2)) {
                nextParams.userMonsterId = String(hm2);
                if (role === 'host') setSelectedUserMonsterId(hm2);
              }
            }
            // debate 전용 필드 반영
            if (raw.debateMode != null) {
              const dm = String(raw.debateMode).toUpperCase();
              nextParams.debateMode = dm;
              // UI에서 사용하는 mode 파라미터로 매핑
              nextParams.mode = dm === 'USER_CHOICE' ? 'user_guided' : 'monster_free';
            }
            if (raw.topicSelectionType != null) {
              const ts = String(raw.topicSelectionType).toUpperCase();
              nextParams.topicSelectionType = ts;
              // UI에서 사용하는 topicMode 파라미터로 매핑
              nextParams.topicMode = ts === 'RANDOM' ? 'random' : 'manual';
            }
            if (raw.debateTopicIdx != null) {
              const dti = Number(raw.debateTopicIdx);
              if (Number.isFinite(dti)) nextParams.debateTopicIdx = String(dti);
            }
            if (raw.hostPosition != null) {
              const hp = String(raw.hostPosition).toUpperCase();
              if (hp === 'A' || hp === 'B') nextParams.hostPosition = hp;
            }
            // persona
            const p = raw.hostCharacterProfile || raw.characterProfile || raw.profile;
            if (p) {
              if (p.hobby != null) nextParams.pHobby = String(p.hobby);
              if (p.values != null) nextParams.pValues = String(p.values);
              if (p.job != null) nextParams.pJob = String(p.job);
              if (p.age != null && !Number.isNaN(Number(p.age))) nextParams.pAge = String(p.age);
              if (p.gender) {
                const g = String(p.gender).toUpperCase();
                nextParams.pGender = g === 'FEMALE' || g === '여' ? '여' : '남';
              }
            }
            // fullRoomInfo에서 보조 정보 보강 (토픽 타이틀 등)
            if (full && typeof full === 'object') {
              if (full.roomTitle != null && nextParams.title == null) nextParams.title = String(full.roomTitle);
              if (full.roomDetail != null && nextParams.roomDetail == null) nextParams.roomDetail = String(full.roomDetail);
              if (full.debateMode != null && nextParams.debateMode == null) {
                const dm2 = String(full.debateMode).toUpperCase();
                nextParams.debateMode = dm2;
                nextParams.mode = dm2 === 'USER_CHOICE' ? 'user_guided' : 'monster_free';
              }
              if (full.topicSelectionType != null && nextParams.topicSelectionType == null) {
                const ts2 = String(full.topicSelectionType).toUpperCase();
                nextParams.topicSelectionType = ts2;
                nextParams.topicMode = ts2 === 'RANDOM' ? 'random' : 'manual';
              }
              if (full.debateTopicIdx != null && nextParams.debateTopicIdx == null) {
                const dti2 = Number(full.debateTopicIdx);
                if (Number.isFinite(dti2)) nextParams.debateTopicIdx = String(dti2);
              }
              if (full.hostPosition != null && nextParams.hostPosition == null) {
                const hp2 = String(full.hostPosition).toUpperCase();
                if (hp2 === 'A' || hp2 === 'B') nextParams.hostPosition = hp2;
              }
              const dt = (full as any)?.debateTopic;
              if (dt && typeof dt === 'object') {
                const title = (dt as any).title || (dt as any).name || (dt as any).topicTitle;
                if (title && (nextParams.topic == null)) {
                  nextParams.topic = String(title);
                  try { console.log('[WAITING][ws][ROOM_UPDATED][topic-picked]', nextParams.topic); } catch {}
                }
                // position A/B from server object if present
                const posA = (dt as any).positionA;
                const posB = (dt as any).positionB;
                if (posA && nextParams.positionA == null) nextParams.positionA = String(posA);
                if (posB && nextParams.positionB == null) nextParams.positionB = String(posB);
              }
              // 서버가 debateTopic 객체 대신 topicTitle을 최상위에 줄 수도 있으므로 보조 추출
              if (nextParams.topic == null && (full as any)?.topicTitle) {
                nextParams.topic = String((full as any).topicTitle);
              }
              // 최종 보강: 서버가 제목을 안 줄 때 로컬 토픽 테이블로 매핑
              if (nextParams.topic == null) {
                const idxForMap = Number(nextParams.debateTopicIdx ?? (full as any)?.debateTopicIdx ?? (raw as any)?.debateTopicIdx);
                if (Number.isFinite(idxForMap)) {
                  const t = getTopicByIdx(idxForMap);
                  if (t) {
                    nextParams.topic = t.title;
                    if (nextParams.positionA == null) nextParams.positionA = t.positionA;
                    if (nextParams.positionB == null) nextParams.positionB = t.positionB;
                    try { console.log('[WAITING][ws][ROOM_UPDATED][topic-mapped]', { idx: idxForMap, title: t.title }); } catch {}
                  }
                }
              }
            }
            // 적용
            try {
              if (Object.keys(nextParams).length > 0) {
                try { console.log('[WAITING][ws][ROOM_UPDATED][apply]', nextParams); } catch {}
                setParamsIfChanged(nextParams);
                // 로컬 debateInfo도 동기화하여 즉시 렌더링 보장
                setDebateInfo((prev) => ({
                  topic: (nextParams as any).topic ?? prev.topic,
                  positionA: (nextParams as any).positionA ?? prev.positionA,
                  positionB: (nextParams as any).positionB ?? prev.positionB,
                  hostPosition: (nextParams as any).hostPosition ?? prev.hostPosition,
                  mode: (nextParams as any).mode ?? prev.mode,
                }));
                // UI 피드백
                showToast('방 설정이 업데이트되었습니다');
              } else {
                try { console.log('[WAITING][ws][ROOM_UPDATED][noop] no applicable fields'); } catch {}
              }
            } catch {}
            break;
          }
          case 'PARTICIPANT_UPDATED': {
            // 소개팅 프로필/몬스터 선택 변경 등은 필요 시 반영
            try {
              const updatedBy = (msg as any)?.payload?.updatedBy;
              const all = (msg as any)?.payload?.allParticipants;
              if (all && typeof all === 'object') {
                // updatedBy 사용자 닉네임을 우선 표시 (상대가 변경했을 가능성이 큼)
                const entry = all[String(updatedBy)] || all[updatedBy];
                const nick = entry?.userNickname || entry?.nickname || undefined;
                if (nick) setOpponentNickname(String(nick));
                if (entry && (entry.monsterName || entry.monsterId)) {
                  setOpponentMonster((prev) => ({
                    ...prev,
                    monsterName: entry.monsterName || prev?.monsterName,
                  }));
                }
                // 보조: 참가자 수가 2명 이상이면, 나 아닌 다른 한 명의 닉네임을 추정
                if (!nick) {
                  const values = Object.values(all as any);
                  if (Array.isArray(values) && values.length > 0) {
                    const other = values.find((v: any) => v && (v.userNickname || v.nickname)) as any;
                    const otherNick = other?.userNickname || other?.nickname;
                    if (otherNick) setOpponentNickname(String(otherNick));
                    if (other && (other.monsterName || other.monsterId)) {
                      setOpponentMonster((prev) => ({
                        ...prev,
                        monsterName: other.monsterName || prev?.monsterName,
                      }));
                    }
                  }
                }
              }
            } catch {}
            break;
          }
          case 'ROOM_DELETED': {
            try { console.log('[WAITING][ws][ROOM_DELETED][recv]', { roomId: msg?.roomId, ts: Date.now(), payload: msg?.payload }); } catch {}
            try { Alert.alert('알림', '방이 삭제되었습니다.'); } catch {}
            // 호스트 삭제 확인 → 이동
            if (exitPendingRef.current) {
              exitPendingRef.current = false;
              setExiting(false);
              if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); exitTimeoutRef.current = null; }
            }
            try { router.replace('/community' as any); } catch { try { router.back(); } catch {} }
            break;
          }
          case 'GAME_STARTED': {
            // 백엔드 검증 통과 후 시작 신호에 따라 화면 전환
            lastGameStartRef.current = Date.now();
            // 모든 역할에서 시작 오버레이 표시 (라우팅 준비 동안)
            setStarting(true);
            if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
            if (pendingDebateErrorTimeoutRef.current) { clearTimeout(pendingDebateErrorTimeoutRef.current); pendingDebateErrorTimeoutRef.current = null; }
            if (isDebate) {
              if (debateStartedRef.current) { break; }
              debateStartedRef.current = true;
              (async () => {
                // 좌/우 매핑 기준: hostPosition이 왼쪽
                const hp = (params as any).hostPosition as ('A'|'B'|undefined);
                // 내 몬스터 정보가 없다면 즉시 로드 시도 (상태 경합 방지: loadMonsters() 반환값으로 즉시 사용)
                let mine = mySelectedMonster;
                if (!mine) {
                  try {
                    const res = await loadMonsters?.();
                    const selId = res?.selectedId ?? selectedUserMonsterId;
                    const list = res?.list ?? myMonsters;
                    if (selId != null && Array.isArray(list)) {
                      mine = list.find((m: MyMonster) => m.userMonsterId === selId) || mine;
                    }
                    if (!mine && Array.isArray(list) && list.length > 0) {
                      mine = list[0];
                    }
                  } catch {}
                }
                // 상대 몬스터 정보(가능한 경우)도 함께 사용
                let opp = opponentMonster;
                // 문자열 변환은 최종 쿼리 빌드 시점에만 수행
                let myType = mine?.type;
                let myLevel = mine?.level;
                let myName = mine?.monsterName;
                let oppType = opp?.type;
                let oppLevel = opp?.level;
                let oppName = opp?.monsterName;

                // 백필: 시작 직전까지 상대/호스트 몬스터 정보가 비어 있으면 상세 조회로 보강
                try {
                  const needOpp = oppType == null || oppLevel == null || !oppName;
                  const needMine = myType == null || myLevel == null || !myName;
                  if ((needOpp || needMine) && roomId != null) {
                    const detailResp: any = await getJson<any>(`/community/rooms/${roomId}/detail`);
                    const d = detailResp?.data ?? detailResp;
                    const full = d || {};
                    // 참가자 스냅샷 추출
                    const participants: any[] = (() => {
                      const all = full.participants || full.allParticipants;
                      if (all && typeof all === 'object') return Object.values(all as any) as any[];
                      if (Array.isArray(all)) return all as any[];
                      return [] as any[];
                    })();
                    const hostUserId = full.hostUserId;
                    const hostEntry = participants.find((v: any) => v?.userId === hostUserId || v?.isHost === true);
                    const oppEntry = participants.find((v: any) => v && v !== hostEntry);
                    // 타입/레벨/이름 키 보정
                    const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
                    const pickLevel = (e: any) => (e?.level != null ? Number(e.level) : undefined);
                    const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
                    // 내/상대 판별: role 및 hostPosition 기준
                    const hostIsLeftNow = (hp === 'B') ? false : true;
                    const iAmHost = role === 'host';
                    const myEntry = iAmHost ? hostEntry : oppEntry;
                    const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
                    if (needMine && myEntry) {
                      myType = myType ?? pickType(myEntry);
                      myLevel = myLevel ?? pickLevel(myEntry);
                      myName = myName ?? pickName(myEntry);
                    }
                    if (needOpp && oppEntryFinal) {
                      oppType = oppType ?? pickType(oppEntryFinal);
                      oppLevel = oppLevel ?? pickLevel(oppEntryFinal);
                      oppName = oppName ?? pickName(oppEntryFinal);
                    }
                  }
                } catch {}

                // hostPosition과 내 role에 따라 좌/우 배치
                // 호스트 포지션 정보가 없을 경우 기본적으로 호스트가 왼쪽이라고 가정하여 초기 렌더 품질 보장
                let leftType: string = '', leftLevel: string = '', leftName: string = '';
                let rightType: string = '', rightLevel: string = '', rightName: string = '';
                const amHost = role === 'host';
                const hostIsLeft = (hp === 'B') ? false : true; // default: A 또는 미지정 -> 왼쪽
                if (hostIsLeft) {
                  if (amHost) {
                    if (myType != null) leftType = String(myType);
                    if (myLevel != null) leftLevel = String(myLevel);
                    if (myName) leftName = myName;
                    if (oppType != null) rightType = String(oppType);
                    if (oppLevel != null) rightLevel = String(oppLevel);
                    if (oppName) rightName = oppName;
                  } else {
                    if (myType != null) rightType = String(myType);
                    if (myLevel != null) rightLevel = String(myLevel);
                    if (myName) rightName = myName;
                    if (oppType != null) leftType = String(oppType);
                    if (oppLevel != null) leftLevel = String(oppLevel);
                    if (oppName) leftName = oppName;
                  }
                } else {
                  // host is right
                  if (amHost) {
                    if (myType != null) rightType = String(myType);
                    if (myLevel != null) rightLevel = String(myLevel);
                    if (myName) rightName = myName;
                    if (oppType != null) leftType = String(oppType);
                    if (oppLevel != null) leftLevel = String(oppLevel);
                    if (oppName) leftName = oppName;
                  } else {
                    if (myType != null) leftType = String(myType);
                    if (myLevel != null) leftLevel = String(myLevel);
                    if (myName) leftName = myName;
                    if (oppType != null) rightType = String(oppType);
                    if (oppLevel != null) rightLevel = String(oppLevel);
                    if (oppName) rightName = oppName;
                  }
                }

                const qp = new URLSearchParams({
                  // 식별자
                  roomId: String((params as any).roomId ?? (params as any).roomIdx ?? ''),
                  // 주제/모드
                  topic: (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정'),
                  mode: (params as any).mode === 'user_guided' ? 'select' : 'chat',
                  // 토론 포지션 정보(좌/우 매핑을 위해 전달)
                  positionA: (params as any).positionA ?? '',
                  positionB: (params as any).positionB ?? '',
                  hostPosition: (params as any).hostPosition ?? '',
                  // 좌/우 몬스터 이미지 매핑 정보(대기방 선택값 기준 + 상대 정보)
                  ...((leftType !== '') ? { leftType } : {} as any),
                  ...((leftLevel !== '') ? { leftLevel } : {} as any),
                  ...((leftName !== '') ? { leftName } : {} as any),
                  ...((rightType !== '') ? { rightType } : {} as any),
                  ...((rightLevel !== '') ? { rightLevel } : {} as any),
                  ...((rightName !== '') ? { rightName } : {} as any),
                }).toString();
                try { router.push(`/(stack)/comunity/debate-room?${qp}`); } catch {}
              })();
            } else {
              const themeParam = (params as any).meetingTheme as string | undefined;
              const theme = mapMeetingThemeLabel(themeParam) || themeParam || '카페';
              try { router.push({ pathname: '/(stack)/meeting-room', params: { theme } } as any); } catch {}
            }
            break;
          }
          default:
            break;
        }
      },
      onError: (e) => { try { console.warn('[WAITING][ws][error]', e); } catch {} },
    }
  );

  // (위로 이동하여 stable 버전으로 교체됨)

  // 추가 구독: 토론 게임 채널 (/topic/game/debate/{roomId})
  const ws = useWebSocket();
  React.useEffect(() => {
    const rid = effectiveRoomId;
    if (rid == null) return;
    let removeListener: (() => void) | null = null;
    (async () => {
      try {
        const destination = `/topic/game/debate/${rid}`;
        try { console.log('[WAITING][debate][addTopicListener] ->', destination); } catch {}
        removeListener = await ws.addTopicListener(destination, (msg) => {
          // JSON 필드 확인용 상세 로그
          try {
            const raw = msg.body;
            let parsed: any = null;
            try { parsed = JSON.parse(raw); } catch { parsed = raw; }
            console.log('[WAITING][debate][recv]', { body: raw?.slice?.(0, 200), parsed });
            // 에러 신호(DEBATE_ERROR) 수신 시 사용자에게 안내
            if (parsed && typeof parsed === 'object') {
              const t = String(parsed.type || parsed.event || '').toUpperCase();
              if (t === 'DEBATE_ERROR') {
                // 공백 깨짐/이상 공백 정규화
                const msgText = String(parsed.message || '게임 시작 중 오류가 발생했습니다.').replace(/\s+/g, ' ').trim();
                // 즉시 알림 대신 충분히 지연 후, 최근 GAME_STARTED가 있었다면 억제
                if (pendingDebateErrorTimeoutRef.current) { clearTimeout(pendingDebateErrorTimeoutRef.current); }
                pendingDebateErrorTimeoutRef.current = setTimeout(() => {
                  const now = Date.now();
                  const startedAt = lastGameStartRef.current;
                  // 최근 일정 시간 내 GAME_STARTED가 수신되었다면 에러 알림 억제
                  if (startedAt && now - startedAt < 3000) {
                    // 최근에 게임이 시작되었으면 에러 알림 억제
                  } else {
                    showToast(String(msgText));
                    try { Alert.alert('알림', String(msgText)); } catch {}
                    // 시작 진행 표시 해제
                    try { setStarting(false); } catch {}
                    if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
                  }
                  pendingDebateErrorTimeoutRef.current = null;
                }, 2000);
              }
            }
          } catch {}
        });
      } catch (e) {
        try { console.warn('[WAITING][debate][error]', e); } catch {}
      }
    })();
    return () => {
      // 대기방에서는 underlying 구독을 종료하지 않음. 리스너만 제거.
      try {
        if (typeof removeListener === 'function') {
          removeListener();
          try { console.log('[WAITING][debate][removeListener] for /topic/game/debate/' + rid); } catch {}
        }
      } catch {}
      // 시작 대기 타임아웃 정리
      if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
    };
  }, [effectiveRoomId, ws.connected]);

  // 게스트 자동 준비 토글 제거: 사용자가 직접 버튼으로 준비 상태를 전환
  React.useEffect(() => {
    // no-op: keep explicit user action for readiness
  }, [role, joined, effectiveRoomId]);

  // 참가 API 페이로드 구성
  function buildJoinPayload() {
    // participantMonstersIdx 우선순위: 명시 선택 > URL 파라미터 > 현재 선택된 객체 > 목록 첫 번째
    const fromParamUser = (params as any).userMonsterId ? Number((params as any).userMonsterId) : undefined;
    const fromParamIdx = (params as any).monsterIdx ? Number((params as any).monsterIdx) : undefined;
    const fromSelectedObj = mySelectedMonster?.userMonsterId;
    const fromListFirst = myMonsters && myMonsters[0]?.userMonsterId;
    const participantMonstersIdx =
      (selectedUserMonsterId != null ? selectedUserMonsterId : undefined)
      ?? (Number.isFinite(fromParamUser) ? fromParamUser : undefined)
      ?? (Number.isFinite(fromParamIdx) ? fromParamIdx : undefined)
      ?? (Number.isFinite(fromSelectedObj as any) ? (fromSelectedObj as any) : undefined)
      ?? (Number.isFinite(fromListFirst as any) ? (fromListFirst as any) : undefined);
    const password = (params as any).password ? String((params as any).password) : undefined;
    if (isDebate) {
      return {
        participantMonstersIdx,
        ...(password ? { password } : {}),
      };
    }
    // 소개팅 방: 캐릭터 프로필 포함
    const rawG = (params as any).pGender as string | undefined;
    const upG = typeof rawG === 'string' ? rawG.toUpperCase() : undefined;
    let gender: 'MALE' | 'FEMALE' = 'MALE';
    if (upG === '남' || upG === '남자' || upG === 'MALE') gender = 'MALE';
    else if (upG === '여' || upG === '여자' || upG === 'FEMALE') gender = 'FEMALE';
    const ageNum = (params as any).pAge ? Number((params as any).pAge) : undefined;
    return {
      participantMonstersIdx,
      ...(password ? { password } : {}),
      characterProfile: {
        hobby: (params as any).pHobby || '음악감상',
        values: (params as any).pValues || '책임감',
        job: (params as any).pJob || '개발자',
        age: ageNum ?? 25,
        gender,
      },
    };
  }


  // 서버 meetingTheme 코드 -> 화면 라벨 매핑
  const mapMeetingThemeLabel = React.useCallback((code?: string | null): string | undefined => {
    switch ((code || '').toLowerCase()) {
      case 'cafe':
        return '카페';
      case 'restaurant':
        return '레스토랑';
      case 'park':
        return '공원';
      case 'bar':
      case 'pub':
        return '술집';
      default:
        return undefined;
    }
  }, []);

  // 서버 roomType -> 화면 카테고리 라벨 매핑
  const mapCategoryLabel = React.useCallback((roomType?: string | null): string | undefined => {
    switch (roomType) {
      case 'DEBATE':
        return '토론방';
      case 'DATE':
        return '소개팅';
      case 'GOSSIP':
        return '뒷담화';
      default:
        return undefined;
    }
  }, []);

  // 호스트 설정 페이로드 빌더는 이 화면에서 사용하지 않으므로 제거

  async function joinRoom() {
    if (joinSubmitting || joined) return;
    if (roomId == null) {
      try { console.warn('[WAITING][join] aborted: roomId is null'); } catch {}
      try { Alert.alert('입장 실패', '방 정보를 찾을 수 없습니다. (roomId 누락)'); } catch {}
      return;
    }
    try {
      setJoinSubmitting(true);
      const payload = buildJoinPayload();
      try { console.log('[WAITING][join] role=', role, 'roomId=', roomId, 'isDebate=', isDebate, 'payload=', JSON.stringify(payload)); } catch {}
      // 모든 방 타입에서 participantMonstersIdx 없으면 참가 불가 (서버 요구사항 대응)
      if (!payload.participantMonstersIdx) {
        Alert.alert('안내', '입장할 몬스터를 선택하거나 보유 몬스터를 먼저 생성해주세요.');
        return;
      }
      const resp = await postJson<any>(`/community/rooms/${roomId}/join`, payload);
      try { console.log('[WAITING][join] success'); } catch {}
      // 응답 기반 파라미터 업데이트
      try {
        const d = resp?.data ?? resp?.data?.data ?? undefined;
        if (d) {
          const nextCategory = mapCategoryLabel(d.roomType) || category;
          const themeLabel = mapMeetingThemeLabel(d.meetingTheme);
          // expo-router: 현재 스크린의 search params 업데이트
          router.setParams({
            // 식별자
            roomIdx: String(d.roomIdx ?? roomId),
            // 타이틀 및 카테고리
            title: d.roomTitle ?? params.title ?? '',
            category: nextCategory,
            // 토론 전용 필드
            topic: d.topicTitle ?? params.topic ?? undefined,
            positionA: d.positionA ?? (params as any).positionA ?? undefined,
            positionB: d.positionB ?? (params as any).positionB ?? undefined,
            hostPosition: d.hostPosition ?? (params as any).hostPosition ?? undefined,
            // 소개팅 전용 필드
            meetingTheme: themeLabel ?? (params as any).meetingTheme ?? undefined,
            // 부가 정보 (필요 시 확장)
            canStart: String(d.canStart ?? ''),
            currentPlayers: String(d.currentPlayers ?? ''),
            maxPlayers: String(d.maxPlayers ?? ''),
            gameStatus: d.gameStatus ?? '',
          } as any);
          // 로컬 debateInfo 즉시 반영
          setDebateInfo({
            topic: d.topicTitle ?? (params as any).topic,
            positionA: d.positionA ?? (params as any).positionA,
            positionB: d.positionB ?? (params as any).positionB,
            hostPosition: d.hostPosition ?? (params as any).hostPosition,
            mode: (params as any).mode,
          });
        }
      } catch (e) {
        try { console.log('[WAITING][join] setParams error:', e); } catch {}
      }
      setJoined(true);
    } catch (e: any) {
      try { console.log('[WAITING][join] error:', e?.status, e?.message, e?.data); } catch {}
      // 이미 참가한 상태면 성공으로 간주하고 진행
      const msg = String(e?.message || '').toLowerCase();
      if (e?.status === 409 || msg.includes('이미 참가') || msg.includes('already')) {
        try { console.log('[WAITING][join] treat as success (already joined)'); } catch {}
        setJoined(true);
        // 조건부 최신 방 정보 동기화: 핵심 필드가 비어 있을 때만 조회
        const needsDetail = (() => {
          try {
            const p: any = params;
            const di = debateInfo as any;
            // 공통 핵심 필드
            if (!p?.title) return true;
            if (!p?.currentPlayers || !p?.maxPlayers) return true;
            // 토론방 핵심 필드
            if (isDebate) {
              if (!di?.topic || !di?.positionA || !di?.positionB || !p?.hostPosition) return true;
            }
            return false;
          } catch { return true; }
        })();
        if (needsDetail) {
          try {
            const resp: any = await getJson<any>(`/community/rooms/${roomId}/detail`);
            const d = resp?.data ?? resp;
            if (d) {
              const next: any = {};
              if (d.roomTitle != null) next.title = String(d.roomTitle);
              if (d.roomType) next.category = d.roomType === 'DEBATE' ? '토론방' : d.roomType === 'DATE' ? '소개팅' : '뒷담화';
              if (d.currentPlayers != null) next.currentPlayers = String(d.currentPlayers);
              if (d.maxPlayers != null) next.maxPlayers = String(d.maxPlayers);
              // 토론 정보도 함께 반영하여 즉시 렌더링
              if (d.topicTitle != null) next.topic = String(d.topicTitle);
              if (d.positionA != null) next.positionA = String(d.positionA);
              if (d.positionB != null) next.positionB = String(d.positionB);
              if (d.hostPosition != null) next.hostPosition = String(d.hostPosition).toUpperCase();
              if (Object.keys(next).length > 0) router.setParams(next as any);
              // 로컬 debateInfo 동기화
              setDebateInfo((prev) => ({
                topic: next.topic ?? prev.topic,
                positionA: next.positionA ?? prev.positionA,
                positionB: next.positionB ?? prev.positionB,
                hostPosition: next.hostPosition ?? prev.hostPosition,
                mode: prev.mode,
              }));
            }
          } catch {}
        }
        return;
      }
      try { Alert.alert('참가 실패', e?.message || '방 참가 중 오류가 발생했습니다.'); } catch {}
    } finally {
      setJoinSubmitting(false);
    }
  }

  // 게스트는 자동 참가 시도
  // 한 번의 포커스 주기 내에서만 실행되도록 가드
  const fetchedRef = React.useRef(false);
  useFocusEffect(
    React.useCallback(() => {
      fetchedRef.current = false;
      const run = async () => {
        if (fetchedRef.current) return;
        fetchedRef.current = true;
        // 토론방 여부와 무관하게 내 몬스터 목록 로드 (내 카드에 실제 내 몬스터를 렌더링)
        try { await loadMonsters(); } catch {}
        // URL 파라미터 joined=1이면 자동 참가를 생략 (이미 참가한 방 경고 회피)
        const joinedParam = (() => { try { return (params as any)?.joined; } catch { return undefined; } })();
        const suppressAutoJoin = joinedParam === '1' || joinedParam === 1 || joinedParam === true;
        if (role === 'guest' && roomId != null && !joined && !suppressAutoJoin && (selectedUserMonsterId != null || paramUserMonsterId != null)) {
          setTimeout(() => { joinRoom(); }, 0);
        }
      };
      run();
      return () => { fetchedRef.current = true; };
    }, [role, roomId, joined, isDebate, paramUserMonsterId, selectedUserMonsterId, loadMonsters])
  );

  // 설정 화면에서 돌아왔을 때 서버의 최신 방 정보를 다시 반영
  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      const syncRoom = async () => {
        if (roomId == null) return;
        try {
          const resp: any = await getJson<any>(`/community/rooms/${roomId}`);
          const d = resp?.data ?? resp;
          if (!d || cancelled) return;
          // 카테고리/테마/토론 필드 동기화
          const nextCategory = mapCategoryLabel(d.roomType) || category;
          const themeLabel = mapMeetingThemeLabel(d.meetingTheme);
          const nextParams: any = {
            // 식별자
            roomIdx: String(d.roomIdx ?? roomId),
            // 공통
            title: d.roomTitle ?? params.title ?? '',
            category: nextCategory,
            // 토론 전용
            topic: d.topicTitle ?? (params as any).topic ?? undefined,
            positionA: d.positionA ?? (params as any).positionA ?? undefined,
            positionB: d.positionB ?? (params as any).positionB ?? undefined,
            hostPosition: d.hostPosition ?? (params as any).hostPosition ?? undefined,
            debateMode: d.debateMode ?? (params as any).debateMode ?? undefined,
            topicSelectionType: d.topicSelectionType ?? (params as any).topicSelectionType ?? undefined,
            debateTopicIdx: d.debateTopicIdx != null ? String(d.debateTopicIdx) : (params as any).debateTopicIdx ?? undefined,
            // 소개팅 전용
            meetingTheme: themeLabel ?? (params as any).meetingTheme ?? undefined,
            meetingThemeIdx: d.meetingThemeIdx != null ? String(d.meetingThemeIdx) : (params as any).meetingThemeIdx ?? undefined,
          };
          // 변경된 값만 반영하여 파라미터 변경 루프 방지
          try { setParamsIfChanged(nextParams); } catch {}
          // 로컬 debateInfo 즉시 반영
          setDebateInfo((prev) => ({
            topic: nextParams.topic ?? prev.topic,
            positionA: nextParams.positionA ?? prev.positionA,
            positionB: nextParams.positionB ?? prev.positionB,
            hostPosition: nextParams.hostPosition ?? prev.hostPosition,
            mode: nextParams.mode ?? prev.mode,
          }));
          // 호스트 대표 몬스터 변경이 있으면 선택값도 동기화
          if (d.hostMonstersIdx && role === 'host') {
            setSelectedUserMonsterId(Number(d.hostMonstersIdx));
          }
        } catch (e) {
          // 네트워크 오류 시 무시 (대기방 표시에는 영향 없음)
        }
      };
      syncRoom();
      return () => { cancelled = true; };
    }, [roomId, role, category])
  );

  // 모달 열릴 때 목록 지연 로딩
  React.useEffect(() => {
    if (!modalVisible) return;
    if (myMonsters.length > 0) return;
    loadMonsters().catch(() => {});
  }, [modalVisible, myMonsters.length, loadMonsters]);
  async function handleExit() {
    // 내비가드 해제
    allowExitRef.current = true;
    if (beforeRemoveUnsubRef.current) {
      beforeRemoveUnsubRef.current();
      beforeRemoveUnsubRef.current = null;
    }
    const goHome = () => {
      try { router.replace('/community' as any); } catch { try { router.back(); } catch {}
      }
    };
    if (role === 'host' && roomId != null) {
      try {
        // WebSocket을 통해 방 삭제 요청 (방장만 가능). 확인 메시지(ROOM_DELETED) 수신 후 이동
        exitPendingRef.current = true;
        setExiting(true);
        if (!exitTimeoutRef.current) {
          exitTimeoutRef.current = setTimeout(() => {
            exitPendingRef.current = false;
            setExiting(false);
            goHome();
          }, 3000);
        }
        await deleteRoom();
        try { console.log('[WAITING][exit] deleteRoom publish done', { roomId, ts: Date.now() }); } catch {}
      } catch (e: any) {
        try { Alert.alert('알림', e?.message || '방 삭제에 실패했습니다.'); } catch {}
      }
    } else if (role === 'guest' && roomId != null) {
      try {
        // WebSocket을 통해 방 나가기 요청. 확인 메시지(PARTICIPANT_LEFT) 수신 후 이동
        exitPendingRef.current = true;
        setExiting(true);
        if (!exitTimeoutRef.current) {
          exitTimeoutRef.current = setTimeout(() => {
            exitPendingRef.current = false;
            setExiting(false);
            goHome();
          }, 3000);
        }
        await leaveRoom();
      } catch (e: any) {
        // 실패해도 홈으로 이동 가능하지만, 현재는 WS 확인 대기 정책 유지
      }
    } else {
      goHome();
    }
  }

  // MonsterKey 기반 초기값 시딩 제거 (API 기반)

  // 렌더 순서: 호스트는 나 → 상대, 게스트는 상대 → 나
  const cards: Array<'me' | 'opponent'> = role === 'host' ? ['me', 'opponent'] : ['opponent', 'me'];
  // WS 파라미터로부터 현재 참가자 수를 파생하여 상대 존재 여부 계산
  const currentPlayers = React.useMemo(() => {
    const raw = (params as any)?.currentPlayers;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : 1; // 기본값 1명(나)
  }, [params]);
  const opponentPresent = currentPlayers >= 2;

  // ParticipantCard에서 사용하는 플레이스홀더 이미지 배열 (빈/상대 자리에 사용)
  // 최소 1개 이미지는 필요하므로 avatar_default를 사용합니다.
  const placeholderSources = React.useMemo(() => [
    require('../../../assets/avatar_default.jpg'),
  ], []);

  // 뒤로가기(하드웨어/제스처) 방지
  useFocusEffect(
    React.useCallback(() => {
      const backSub = BackHandler.addEventListener('hardwareBackPress', () => true);
      const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
        if (allowExitRef.current) return; // 프로그램적 종료는 허용
        e.preventDefault();
      });
      beforeRemoveUnsubRef.current = unsubscribe;
      return () => {
        backSub.remove();
        if (beforeRemoveUnsubRef.current) {
          beforeRemoveUnsubRef.current();
          beforeRemoveUnsubRef.current = null;
        }
      };
    }, [navigation])
  );

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient colors={['#EEF2FF', '#F8FAFF']} style={{ flex: 1 }}>
        <View style={styles.container}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {params.title || '토론방'}
            </Text>
            <Pressable
              hitSlop={8}
              onPress={() => {
                Alert.alert('나가기', role === 'host' ? '호스트는 방이 삭제됩니다. 나가시겠습니까?' : '대기방을 나가시겠습니까?', [
                  { text: '취소', style: 'cancel' },
                  { text: '나가기', style: 'destructive', onPress: () => handleExit() },
                ]);
              }}
              accessibilityLabel="나가기"
              style={{ paddingLeft: 8 }}
            >
              <Ionicons name="exit-outline" size={22} color="#1F2937" />
            </Pressable>
          </View>
          <Text style={styles.subTitle}>{isDebate ? '토론방' : category}</Text>
          
          {/* 소개팅방: 내 몬스터 선택 UI는 제거, '몬스터 변경' 버튼에서 모달로 선택 */}

          <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {/* 주제/모드 정보 */}
            <View style={styles.infoBox}>
              {isDebate ? (
                <>
                  <Text style={styles.infoText}>
                    주제: {debateInfo.topic || (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정')}
                  </Text>
                  <Text style={styles.infoText}>방식: {(debateInfo.mode || (params as any).mode) === 'user_guided' ? '사용자 응답 선택' : '몬스터 자유 토론'}</Text>
                  {/* 서버 기준 입장 정보: A/B 정의만 표기 (role 비사용) */}
                  {/* A/B 정의(서버 제공 positionA/positionB) 보조 표기 */}
                  {(debateInfo.positionA || (params as any).positionA) && (
                    <Text style={[styles.infoText, { color: '#6B7280' }]}>A: {debateInfo.positionA || (params as any).positionA}</Text>
                  )}
                  {(debateInfo.positionB || (params as any).positionB) && (
                    <Text style={[styles.infoText, { color: '#6B7280' }]}>B: {debateInfo.positionB || (params as any).positionB}</Text>
                  )}
                  {(debateInfo.hostPosition || (params as any).hostPosition) && (
                    <Text style={[styles.infoText, { color: '#6B7280' }]}>호스트 포지션: {debateInfo.hostPosition || (params as any).hostPosition}</Text>
                  )}
                </>
              ) : (
                <>
                  <Text style={styles.infoText}>테마: {mapMeetingThemeLabel((params as any).meetingTheme) || (params as any).meetingTheme || '카페'}</Text>
                  {/* 소개팅: 페르소나 정보 미리보기 */}
                  <View style={{ marginTop: 6, gap: 4 }}>
                    {!!(params as any).pNickname && (
                      <Text style={styles.infoText}>닉네임: {(params as any).pNickname}</Text>
                    )}
                    {!!(params as any).pGender && (
                      <Text style={styles.infoText}>성별: {(params as any).pGender}</Text>
                    )}
                    {!!(params as any).pAge && (
                      <Text style={styles.infoText}>나이: {(params as any).pAge}</Text>
                    )}
                    {!!(params as any).pJob && (
                      <Text style={styles.infoText}>직업: {(params as any).pJob}</Text>
                    )}
                    {!!(params as any).pHobby && (
                      <Text style={styles.infoText}>취미: {(params as any).pHobby}</Text>
                    )}
                    {!!(params as any).pValues && (
                      <Text style={styles.infoText}>가치관: {(params as any).pValues}</Text>
                    )}
                  </View>
                </>
              )}
            </View>

            {/* 참가자 카드 */}
            <View style={{ gap: 16, marginTop: 12 }}>
              <ParticipantCard
                variant={cards[0]}
                isDebate={isDebate}
                opponentPresent={opponentPresent}
                mySelectedMonster={mySelectedMonster}
                monsterIdx={monsterIdx}
                imgSize={imgSize}
                myLabel={myLabel}
                oppLabel={oppLabel}
                params={params}
                placeholderSources={placeholderSources}
                opponentNickname={opponentNickname}
                opponentMonster={opponentMonster}
                onOpenMonsterModal={() => setModalVisible(true)}
                onOpenPersona={() => {
                  router.push({ pathname: '/(stack)/comunity/persona-edit', params: { ...params } } as any);
                }}
              />
            </View>
            <ParticipantCard
              variant={cards[1]}
              isDebate={isDebate}
              opponentPresent={opponentPresent}
              mySelectedMonster={mySelectedMonster}
              monsterIdx={monsterIdx}
              imgSize={imgSize}
              myLabel={myLabel}
              oppLabel={oppLabel}
              params={params}
              placeholderSources={placeholderSources}
              opponentNickname={opponentNickname}
              opponentMonster={opponentMonster}
              onOpenMonsterModal={() => setModalVisible(true)}
              onOpenPersona={() => {
                router.push({ pathname: '/(stack)/comunity/persona-edit', params: { ...params } } as any);
              }}
            />
          </ScrollView>

          <WaitingFooter
            role={role}
            isDebate={isDebate}
            canStart={String((params as any).canStart || '') === '1' || (params as any).canStart === true}
            joined={joined}
            isReady={isReady}
            joinSubmitting={joinSubmitting}
            readySubmitting={readySubmitting}
            onHostEdit={() => {
              const base: any = {
                edit: '1',
                roomIdx: String(roomId ?? (params as any).roomIdx ?? ''),
                title: (params as any).roomTitle || (params as any).title || '',
                desc: (params as any).roomDetail || (params as any).desc || '',
                isPrivate: ((params as any).isPrivate === true || String((params as any).isPrivate) === 'true' || (params as any).isPrivate === '1') ? '1' : '0',
                password: (params as any).password || '',
                userMonsterId: String(selectedUserMonsterId ?? ''),
              };
              if (isDebate) {
                router.push({
                  pathname: '/(stack)/comunity/debate-settings',
                  params: {
                    ...base,
                    debateMode: (params as any).debateMode || undefined,
                    topicSelectionType: (params as any).topicSelectionType || undefined,
                    debateTopicIdx: (params as any).debateTopicIdx || undefined,
                    hostPosition: (params as any).hostPosition || undefined,
                  },
                } as any);
              } else {
                router.push({
                  pathname: '/(stack)/comunity/dating-settings',
                  params: {
                    ...base,
                    meetingThemeIdx: (params as any).meetingThemeIdx || undefined,
                    pHobby: (params as any).pHobby || '',
                    pValues: (params as any).pValues || '',
                    pJob: (params as any).pJob || '',
                    pAge: (params as any).pAge || '',
                    pGender: (params as any).pGender || '',
                  },
                } as any);
              }
            }}
            onHostStart={async () => {
              try {
                // 호스트: 시작 명령 직후 오버레이 표시 및 타임아웃 가드
                setStarting(true);
                if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} }
                startingTimeoutRef.current = setTimeout(() => {
                  // 일정 시간 내 시작 신호 미수신 시 해제 및 안내
                  setStarting(false);
                  try { Alert.alert('지연 안내', '게임 시작 신호가 지연되고 있습니다. 잠시 후 다시 시도해주세요.'); } catch {}
                }, 15000);
                await startGame();
              } catch (e: any) {
                try { Alert.alert('시작 실패', e?.message || '게임 시작 중 오류가 발생했습니다.'); } catch {}
                try { setStarting(false); } catch {}
                if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
              }
            }}
            onGuestPress={async () => {
              if (!joined) {
                await joinRoom();
              } else {
                try { console.log('[WAITING][ready][manual] trigger'); } catch {}
                try {
                  setReadySubmitting(true);
                  await readyToggle();
                  try { console.log('[WAITING][ready][manual] success'); } catch {}
                } catch (e) {
                  try { console.warn('[WAITING][ready][manual] failed', e); } catch {}
                } finally { setReadySubmitting(false); }
              }
            }}
          />

          {/* 몬스터 선택 모달 */}
          <MonsterSelectModal
            visible={modalVisible}
            onClose={() => setModalVisible(false)}
            items={myMonsters.map((m: MyMonster) => ({ id: m.userMonsterId, name: m.monsterName, type: m.type as any, level: m.level as any, imageUrl: (m as any).imageUrl }))}
            selectedId={selectedUserMonsterId}
            wsUpdateParticipant={updateParticipant}
            wsUpdateSettings={updateSettings}
            onSelectId={async (id: number) => { setSelectedUserMonsterId(id); }}
            apiConfig={roomId != null ? {
              roomId,
              role,
              isDebate,
              characterProfile: !isDebate ? {
                hobby: (params as any).pHobby || '',
                values: (params as any).pValues || '',
                job: (params as any).pJob || '',
                age: (params as any).pAge ? Number((params as any).pAge) : 25,
                gender: ((params as any).pGender === '여' || (params as any).pGender === 'FEMALE') ? 'FEMALE' : 'MALE',
              } : undefined,
              hostSettingsPatch: role === 'host' ? (() => {
                const base: any = {};
                if ((params as any).roomTitle) base.roomTitle = String((params as any).roomTitle);
                if ((params as any).roomDetail) base.roomDetail = String((params as any).roomDetail);
                if ((params as any).isPrivate != null) base.isPrivate = String((params as any).isPrivate) === 'true' || (params as any).isPrivate === true;
                if ((params as any).password) base.password = String((params as any).password);
                if (!isDebate) {
                  const themeIdxRaw = (params as any).meetingThemeIdx;
                  if (themeIdxRaw != null && !Number.isNaN(Number(themeIdxRaw))) base.meetingThemeIdx = Number(themeIdxRaw);
                } else {
                  const debateMode = (params as any).debateMode as ('MONSTER_FREE' | 'USER_CHOICE' | undefined);
                  const topicSelectionType = (params as any).topicSelectionType as ('DIRECT' | 'RANDOM' | undefined);
                  const debateTopicIdxRaw = (params as any).debateTopicIdx;
                  const hostPosition = (params as any).hostPosition as ('A' | 'B' | undefined);
                  if (debateMode) base.debateMode = debateMode;
                  if (topicSelectionType) base.topicSelectionType = topicSelectionType;
                  if (debateTopicIdxRaw != null && !Number.isNaN(Number(debateTopicIdxRaw))) base.debateTopicIdx = Number(debateTopicIdxRaw);
                  if (hostPosition) base.hostPosition = hostPosition;
                }
                return base;
              })() : undefined,
              onPatched: (next: any) => { if (next && Object.keys(next).length > 0) router.setParams(next as any); },
            } : undefined}
          />

        {/* 페르소나 편집: 별도 화면으로 분리됨 */}
        {/* 호스트 설정 모달은 나중에 별도 컴포넌트로 재도입 예정 */}
        {exiting && (
          <View style={styles.exitOverlay} pointerEvents="auto">
            <View style={styles.exitBox}>
              <ActivityIndicator size="large" color="#111827" />
              <Text style={{ marginTop: 10, color: '#111827', fontWeight: '700' }}>나가는 중...</Text>
            </View>
          </View>
        )}
        {/* 초기 로딩 오버레이 */}
        {(!exiting && (loadingMonsters || joinSubmitting)) && (
          <View style={styles.exitOverlay} pointerEvents="auto">
            <View style={styles.exitBox}>
              <ActivityIndicator size="large" color="#111827" />
              <Text style={{ marginTop: 10, color: '#111827', fontWeight: '700' }}>로딩 중...</Text>
            </View>
          </View>
        )}
        </View>
      </LinearGradient>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#1F2937', fontSize: 20, fontWeight: '900' },
  subTitle: { color: '#6B7280', marginTop: 2 },
  infoBox: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  infoText: { color: '#1F2937' },
  exitOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  exitBox: { backgroundColor: 'white', borderRadius: 12, paddingVertical: 20, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', minWidth: 160 },
});
