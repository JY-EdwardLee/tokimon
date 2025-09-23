import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, useWindowDimensions, Alert, BackHandler, Modal, TextInput, Switch, ActivityIndicator, Platform, ToastAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { colors } from '../../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { postJson } from '../../../src/utils/api';
import { getJson } from '../../../src/utils/api';
import { getMyMonsters, MyMonster } from '../../../src/services/monsters';
import { MonsterSelectModal } from '../../../src/components/MonsterSelectModal';
import { resolveMonsterImage } from '../../../src/utils/monsterImages';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';
import { useWebSocket } from '../../../src/providers/WebSocketProvider';
import { getTopicByIdx } from '../../../src/data/debateTopics';

// create.tsx의 MONSTERS 순서와 동일하게 맞춤: blue, green, yellow
const MONSTERS = [
  require('../../../assets/monster/blue_level_3.png'),
  require('../../../assets/monster/green_level_3.png'),
  require('../../../assets/monster/yellow_level_3.png'),
];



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

  // 대기방: 토론방 기본 이미지(색상 세트) 선택은 MONSTERS 배열로 처리
  const [modalVisible, setModalVisible] = React.useState(false);
  // 소개팅방에서만 사용: 내 몬스터의 페르소나 편집
  // 모달 제거: 별도 화면으로 분리

  // 소개팅방: 내 몬스터 목록 및 선택 (API 기반)
  const [myMonsters, setMyMonsters] = React.useState<MyMonster[]>([]);
  const [selectedUserMonsterId, setSelectedUserMonsterId] = React.useState<number | undefined>(undefined);
  // 호스트 설정 모달 상태
  const [settingsVisible, setSettingsVisible] = React.useState(false);
  const [fRoomTitle, setFRoomTitle] = React.useState<string>((params as any).roomTitle || (params.title as any) || '');
  const [fRoomDetail, setFRoomDetail] = React.useState<string>((params as any).roomDetail || '');
  const [fIsPrivate, setFIsPrivate] = React.useState<boolean>(((params as any).isPrivate === 'true') || (params as any).isPrivate === true || false);
  const [fPassword, setFPassword] = React.useState<string>((params as any).password || '');
  // DATE 전용
  const [fMeetingThemeIdx, setFMeetingThemeIdx] = React.useState<string | undefined>((params as any).meetingThemeIdx);
  const [fPHobby, setFPHobby] = React.useState<string>((params as any).pHobby || '');
  const [fPValues, setFPValues] = React.useState<string>((params as any).pValues || '');
  const [fPJob, setFPJob] = React.useState<string>((params as any).pJob || '');
  const [fPAge, setFPAge] = React.useState<string>((params as any).pAge || '');
  const [fPGender, setFPGender] = React.useState<string>((params as any).pGender || '');
  // DEBATE 전용
  const [fDebateMode, setFDebateMode] = React.useState<string>((params as any).debateMode || '');
  const [fTopicSelType, setFTopicSelType] = React.useState<string>((params as any).topicSelectionType || '');
  const [fDebateTopicIdx, setFDebateTopicIdx] = React.useState<string>((params as any).debateTopicIdx || '');
  const [fHostPosition, setFHostPosition] = React.useState<string>((params as any).hostPosition || '');

  // 선택된 내 몬스터 객체 (소개팅 전용 표시용)
  const mySelectedMonster = React.useMemo(() => {
    if (!myMonsters || myMonsters.length === 0) return undefined;
    const fromId = selectedUserMonsterId != null ? myMonsters.find(m => m.userMonsterId === selectedUserMonsterId) : undefined;
    return fromId || myMonsters[0];
  }, [myMonsters, selectedUserMonsterId]);

  // 카테고리별 라벨
  const category = params.category || '1:1 토론배틀';
  const isDebate = category === '1:1 토론배틀' || category === '토론방';
  // 응답 기반 토론 레이블 계산 (fallback 포함)
  const rawA = (params as any).positionA as string | undefined;
  const rawB = (params as any).positionB as string | undefined;
  const hostPos = (params as any).hostPosition as ('A' | 'B' | undefined);
  const role = params.role === 'guest' ? 'guest' : 'host';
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
    // 기존 기본값 유지 + 소개팅일 때 pGender 기반 라벨 지정
    if (!isDebate) {
      const g = (params as any).pGender as string | undefined;
      const my = g === '여' || g === '여자' ? '여자' : g === '남' || g === '남자' ? '남자' : undefined;
      myLabel = my ?? '여자';
      oppLabel = my === '여자' ? '남자' : '여자';
    } else {
      myLabel = '부먹';
      oppLabel = '찍먹';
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
  const [joined, setJoined] = React.useState(false);
  const [exiting, setExiting] = React.useState(false);
  // 내비 가드 해제용 ref (프로그램적으로 나갈 때만 허용)
  const allowExitRef = React.useRef(false);
  const beforeRemoveUnsubRef = React.useRef<null | (() => void)>(null);
  // 나가기 확인 대기 플래그 및 타임아웃
  const exitPendingRef = React.useRef(false);
  const exitTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  // 토론방 전환 중복 방지
  const debateStartedRef = React.useRef(false);

  // WebSocket 구독: 대기방 실시간 상태 반영
  const effectiveRoomId = React.useMemo(() => {
    // 참가 여부와 무관하게 항상 구독하여 실시간 변경(ROOM_UPDATED)을 반영
    const id = roomId ?? undefined;
    try { console.log('[WAITING] effectiveRoomId =', id); } catch {}
    return id;
  }, [roomId]);

  const { connected, readyToggle, startGame, updateSettings, updateParticipant, leaveRoom, deleteRoom } = useCommunityRoomWS(
    effectiveRoomId,
    {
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
            try { router.setParams({ ready: ready ? '1' : '0', canStart: String(canStart ? 1 : 0) } as any); } catch {}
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
            try { router.setParams(next); } catch {}
            // 토스트: 참가자 입장 알림
            showToast(`${userName || '상대'} 입장 (${currentPlayers ?? ''}/${maxPlayers ?? 2})`);
            break;
          }
          case 'PARTICIPANT_LEFT': {
            const remaining = msg?.payload?.remainingPlayers;
            const roomStatus = msg?.payload?.roomStatus;
            const userName = msg?.payload?.userName as string | undefined;
            const next: any = {};
            if (remaining != null) next.currentPlayers = String(remaining);
            if (roomStatus != null) next.gameStatus = String(roomStatus);
            try { router.setParams(next); } catch {}
            // 토스트: 참가자 퇴장 알림
            showToast(`${userName || '참가자'} 퇴장 (${remaining ?? ''}/2)`);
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
                router.setParams(nextParams as any);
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
            if (isDebate) {
              if (debateStartedRef.current) { break; }
              debateStartedRef.current = true;
              // 좌/우 매핑 기준: hostPosition이 왼쪽
              const hp = (params as any).hostPosition as ('A'|'B'|undefined);
              const my = mySelectedMonster;
              const myType = my?.type != null ? String(my.type) : '';
              const myLevel = my?.level != null ? String(my.level) : '';
              const myName = my?.monsterName || '';
              // hostPosition과 내 role에 따라 내 몬스터를 좌/우 어디로 보낼지 결정
              let leftType = '', leftLevel = '', leftName = '';
              let rightType = '', rightLevel = '', rightName = '';
              if (hp === 'A' || hp === 'B') {
                const hostIsLeft = hp === 'A';
                const amHost = role === 'host';
                if (hostIsLeft) {
                  if (amHost) { leftType = myType; leftLevel = myLevel; leftName = myName; }
                  else { rightType = myType; rightLevel = myLevel; rightName = myName; }
                } else {
                  // host is right
                  if (amHost) { rightType = myType; rightLevel = myLevel; rightName = myName; }
                  else { leftType = myType; leftLevel = myLevel; leftName = myName; }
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
                // 좌/우 몬스터 이미지 매핑 정보(대기방 선택값 기준)
                leftType, leftLevel, leftName,
                rightType, rightLevel, rightName,
              }).toString();
              try { router.push(`/(stack)/comunity/debate-room?${qp}`); } catch {}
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

  // 추가 구독: 토론 게임 채널 (/topic/game/debate/{roomId}) —
  // 대기방에서 지속 구독하고, 화면 전환으로 언마운트되어도 underlying 구독은 유지되도록 addTopicListener 사용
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
    };
  }, [effectiveRoomId, ws.connected]);

  // 게스트 자동 준비 토글 제거: 사용자가 직접 버튼으로 준비 상태를 전환합니다.
  React.useEffect(() => {
    // no-op: keep explicit user action for readiness
  }, [role, joined, effectiveRoomId]);

  // 참가 API 페이로드 구성
  function buildJoinPayload() {
    const participantMonstersIdx =
      selectedUserMonsterId
      ?? ((params as any).userMonsterId ? Number((params as any).userMonsterId) : undefined)
      ?? ((params as any).monsterIdx ? Number((params as any).monsterIdx) : undefined);
    const password = (params as any).password ? String((params as any).password) : undefined;
    if (isDebate) {
      return {
        participantMonstersIdx,
        ...(password ? { password } : {}),
      };
    }
    // 소개팅 방: 캐릭터 프로필 포함
    const pGender = (params as any).pGender;
    const gender = pGender === '남' ? 'MALE' : pGender === '여' ? 'FEMALE' : (pGender || 'MALE');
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

  // 호스트가 설정 변경 시 서버 스키마에 맞춰 페이로드 구성 (카테고리 제외 모두 가능)
  function buildHostSettingsBody(selectedMonsterId: number) {
    const base: any = {} as any;
    // 공통: 호스트 몬스터 변경
    base.hostMonstersIdx = selectedMonsterId;
    // 공통: 방 메타(있으면 보냄)
    if ((params as any).roomTitle) base.roomTitle = String((params as any).roomTitle);
    if ((params as any).roomDetail) base.roomDetail = String((params as any).roomDetail);
    if ((params as any).isPrivate != null) base.isPrivate = String((params as any).isPrivate) === 'true' || (params as any).isPrivate === true;
    if ((params as any).password) base.password = String((params as any).password);
    // 소개팅(DATE) 전용
    if (!isDebate) {
      const themeIdxRaw = (params as any).meetingThemeIdx;
      if (themeIdxRaw != null && !Number.isNaN(Number(themeIdxRaw))) base.meetingThemeIdx = Number(themeIdxRaw);
      const gRaw = (params as any).pGender as string | undefined;
      const gender = gRaw === '여' || gRaw === 'FEMALE' ? 'FEMALE' : gRaw === '남' || gRaw === 'MALE' ? 'MALE' : undefined;
      const ageNum = (params as any).pAge ? Number((params as any).pAge) : undefined;
      const hostCharacterProfile: any = {};
      if ((params as any).pHobby) hostCharacterProfile.hobby = (params as any).pHobby;
      if ((params as any).pValues) hostCharacterProfile.values = (params as any).pValues;
      if ((params as any).pJob) hostCharacterProfile.job = (params as any).pJob;
      if (ageNum != null && Number.isFinite(ageNum)) hostCharacterProfile.age = ageNum;
      if (gender) hostCharacterProfile.gender = gender;
      if (Object.keys(hostCharacterProfile).length > 0) base.hostCharacterProfile = hostCharacterProfile;
    } else {
      // 토론(DEBATE) 전용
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
  }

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
      // 소개팅방에서는 몬스터 선택이 필수
      if (!isDebate && !payload.participantMonstersIdx) {
        Alert.alert('안내', '입장할 몬스터를 선택해주세요.');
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
        }
      } catch (e) {
        try { console.log('[WAITING][join] setParams error:', e); } catch {}
      }
      setJoined(true);
      // 게스트는 자동 참가 흐름에서도 준비 토글을 바로 발행하여 로그를 남김
      if (role === 'guest' && roomId != null) {
        try {
          try { console.log('[WAITING][join] success, triggering readyToggle for guest'); } catch {}
          await readyToggle();
          try { console.log('[WAITING][ready][guest] auto after join (joinRoom) success'); } catch {}
        } catch (e) {
          try { console.warn('[WAITING][ready][guest] auto after join (joinRoom) failed', e); } catch {}
        }
      }
    } catch (e: any) {
      try { console.log('[WAITING][join] error:', e?.status, e?.message, e?.data); } catch {}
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
        try {
          const resp = await getMyMonsters();
          const list = resp?.data ?? [];
          setMyMonsters(list);
          // 기본 선택: 파라미터 우선 → 대표 몬스터 → 첫 번째
          const fromParam = paramUserMonsterId;
          if (fromParam) {
            setSelectedUserMonsterId(fromParam);
          } else {
            const rep = list.find(m => m.isRepcharacter);
            if (rep) setSelectedUserMonsterId(rep.userMonsterId);
            else if (list[0]) setSelectedUserMonsterId(list[0].userMonsterId);
          }
        } catch {}
        if (role === 'guest' && roomId != null && !joined) {
          setTimeout(() => { joinRoom(); }, 0);
        }
      };
      run();
      return () => { fetchedRef.current = true; };
    }, [role, roomId, joined, isDebate, paramUserMonsterId])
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
          try { router.setParams(nextParams); } catch {}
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
    }, [roomId, role, category, params])
  );

  // 모달이 열릴 때 카테고리와 무관하게 내 몬스터 목록을 지연 로딩
  React.useEffect(() => {
    if (!modalVisible) return;
    if (myMonsters.length > 0) return;
    (async () => {
      try {
        const resp = await getMyMonsters();
        const list = resp?.data ?? [];
        setMyMonsters(list);
        // 선택값이 없다면 대표 몬스터 또는 첫 번째로 기본 설정
        if (selectedUserMonsterId == null) {
          const rep = list.find(m => m.isRepcharacter);
          if (rep) setSelectedUserMonsterId(rep.userMonsterId);
          else if (list[0]) setSelectedUserMonsterId(list[0].userMonsterId);
        }
      } catch (e) {
        try { console.log('[WAITING][getMyMonsters][onModalOpen] error:', e); } catch {}
      }
    })();
  }, [modalVisible, myMonsters.length, selectedUserMonsterId]);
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
        await leaveRoom();
      } catch (e: any) {
        // 실패해도 홈으로 이동 가능하지만, 현재는 WS 확인 대기 정책 유지
      }
    } else {
      goHome();
    }
  }

  // MonsterKey 기반 초기값 시딩은 제거되었습니다 (API 기반으로만 처리)

  // 렌더 순서: 호스트는 나 → 상대, 게스트는 상대 → 나
  const cards: Array<'me' | 'opponent'> = role === 'host' ? ['me', 'opponent'] : ['opponent', 'me'];
  // WS 파라미터로부터 현재 참가자 수를 파생하여 상대 존재 여부 계산
  const currentPlayers = React.useMemo(() => {
    const raw = (params as any)?.currentPlayers;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : 1; // 기본값 1명(나)
  }, [params]);
  const opponentPresent = currentPlayers >= 2;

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
                    주제: {params.topic || (params.topicMode === 'random' ? '랜덤 주제' : '미정')}
                  </Text>
                  <Text style={styles.infoText}>방식: {params.mode === 'user_guided' ? '사용자 응답 선택' : '몬스터 자유 토론'}</Text>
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
              {/* 첫 카드 */}
              {cards[0] === 'opponent' && !opponentPresent ? (
                <View style={[styles.cardPlaceholder, { height: imgSize + 24 }]} />
              ) : (
                <View style={cards[0] === 'opponent' && !opponentPresent ? styles.cardLargeDim : styles.cardLarge}>
                  <View style={styles.avatarWrap}>
                    <Image
                      source={
                        cards[0] === 'me'
                          ? (mySelectedMonster
                              ? resolveMonsterImage({ type: mySelectedMonster?.type, level: mySelectedMonster?.level, imageUrl: (mySelectedMonster as any)?.imageUrl })
                              : MONSTERS[monsterIdx % MONSTERS.length])
                          : (mySelectedMonster
                              ? resolveMonsterImage({ type: mySelectedMonster?.type, level: mySelectedMonster?.level, imageUrl: (mySelectedMonster as any)?.imageUrl })
                              : MONSTERS[(monsterIdx + 1) % MONSTERS.length])
                      }
                      style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]}
                    />
                    <View style={[styles.badge, cards[0] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                      <Text style={[styles.badgeText, cards[0] === 'me' ? null : { color: '#111827' }]}>{cards[0] === 'me' ? '나' : '상대'}</Text>
                    </View>
                  </View>
                  <View style={styles.middleCol}>
                    <Text style={styles.nameTextLarge} numberOfLines={1}>{
                      cards[0] === 'me'
                        ? (mySelectedMonster?.monsterName || (isDebate ? '마루' : ((params as any).pNickname || '나')))
                        : (opponentPresent ? '상대' : '상대를 기다리는 중...')
                    }</Text>
                    <Text style={styles.roleTextLarge}>{
                      cards[0] === 'me' ? myLabel : (opponentPresent ? oppLabel : '')
                    }</Text>
                  </View>
                  <View style={styles.actionsCol}>
                    <Pressable
                      style={cards[0] === 'me' ? styles.pillBtn : styles.pillBtnSecondary}
                      disabled={cards[0] !== 'me'}
                      onPress={() => {
                        if (cards[0] === 'me') setModalVisible(true);
                      }}
                      accessibilityLabel="몬스터 변경"
                    >
                      <Text style={styles.pillBtnText}>{cards[0] === 'me' ? '몬스터 변경' : '상세정보'}</Text>
                    </Pressable>
                    {/* 소개팅방이면 페르소나 설정 버튼 노출 */}
                    {cards[0] === 'me' && !isDebate && (
                      <Pressable
                        style={styles.pillBtnSecondary}
                        onPress={() => {
                          router.push({
                            pathname: '/(stack)/comunity/persona-edit',
                            params: {
                              ...params
                            },
                          });
                        }}
                        accessibilityLabel="페르소나 설정"
                      >
                        <Text style={styles.pillBtnText}>페르소나 설정</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
            </View>

            {/* 두 번째 카드 */}
            {cards[1] === 'opponent' && !opponentPresent ? (
              <View style={[styles.cardPlaceholder, { height: imgSize + 24 }]} />
            ) : (
              <View style={cards[1] === 'opponent' && !opponentPresent ? styles.cardLargeDim : styles.cardLarge}>
                <View style={styles.avatarWrap}>
                  <Image
                    source={
                      cards[1] === 'me'
                        ? (mySelectedMonster
                            ? resolveMonsterImage({ type: mySelectedMonster?.type, level: mySelectedMonster?.level, imageUrl: (mySelectedMonster as any)?.imageUrl })
                            : MONSTERS[monsterIdx % MONSTERS.length])
                        : MONSTERS[(monsterIdx + 1) % MONSTERS.length]
                    }
                    style={[styles.monsterImgLarge, { width: imgSize, height: imgSize }]}
                  />
                  <View style={[styles.badge, cards[1] === 'me' ? styles.badgePrimary : styles.badgeSecondary]}>
                    <Text style={[styles.badgeText, cards[1] === 'me' ? null : { color: '#111827' }]}>{cards[1] === 'me' ? '나' : '상대'}</Text>
                  </View>
                </View>
                <View style={styles.middleCol}>
                  <Text style={styles.nameTextLarge}>{
                    cards[1] === 'me'
                      ? (mySelectedMonster?.monsterName || (isDebate ? '마루' : String((params as any).pNickname || '나')))
                      : (opponentPresent ? '상대' : '상대를 기다리는 중...')
                  }</Text>
                  <Text style={styles.roleTextLarge}>{
                    cards[1] === 'me' ? myLabel : (opponentPresent ? oppLabel : '')
                  }</Text>
                </View>
                <View style={styles.actionsCol}>
                  {cards[1] === 'me' ? (
                    <>
                      <Pressable
                        style={styles.pillBtn}
                        onPress={() => setModalVisible(true)}
                        accessibilityLabel="몬스터 변경"
                      >
                        <Text style={styles.pillBtnText}>몬스터 변경</Text>
                      </Pressable>
                      {!isDebate && (
                        <Pressable
                          style={styles.pillBtnSecondary}
                          onPress={() => {
                            router.push({
                              pathname: '/(stack)/comunity/persona-edit',
                              params: {
                                ...params,
                              },
                            });
                          }}
                          accessibilityLabel="페르소나 설정"
                        >
                          <Text style={styles.pillBtnText}>페르소나 설정</Text>
                        </Pressable>
                      )}
                    </>
                  ) : (
                    <Pressable style={styles.pillBtnSecondary} disabled>
                      <Text style={[styles.pillBtnText, { color: '#6B7280' }]}>상세정보</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            )}
          </ScrollView>

          {/* 하단 버튼 */}
          <View style={styles.footer}>
            {role === 'host' ? (
              <>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => {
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
                >
                  <Text style={styles.secondaryText}>설정변경</Text>
                </Pressable>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={async () => {
                    try {
                      // canStart 파라미터가 내려오는 경우 가드
                      const canStart = String((params as any).canStart || '') === '1' || (params as any).canStart === true;
                      if (!canStart) {
                        Alert.alert('시작 불가', '모든 참가자가 준비되지 않았거나 인원이 부족합니다.');
                        return;
                      }
                      await startGame();
                      // 실제 화면 전환은 GAME_STARTED 수신 시(onMessage) 수행
                    } catch (e: any) {
                      try { Alert.alert('시작 실패', e?.message || '게임 시작 중 오류가 발생했습니다.'); } catch {}
                    }
                  }}
                >
                  <Text style={styles.primaryText}>대화시작</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                style={styles.primaryBtn}
                onPress={async () => {
                  if (!joined) {
                    await joinRoom();
                  } else {
                    // 사용자가 직접 준비 토글
                    try { console.log('[WAITING][ready][manual] trigger'); } catch {}
                    try {
                      await readyToggle();
                      try { console.log('[WAITING][ready][manual] success'); } catch {}
                    } catch (e) {
                      try { console.warn('[WAITING][ready][manual] failed', e); } catch {}
                    }
                  }
                }}
              >
                <Text style={styles.primaryText}>{!joined ? '참가하기' : (isReady ? '준비 완료' : '준비 대기')}</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* 몬스터 선택 모달: API 아이템 모드 */}
        <MonsterSelectModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          // API 기반 아이템 전달 (이미지는 모달 내부에서 resolve)
          items={myMonsters.map(m => ({ id: m.userMonsterId, name: m.monsterName, type: m.type as any, level: m.level as any, imageUrl: (m as any).imageUrl }))}
          selectedId={selectedUserMonsterId}
          wsUpdateParticipant={updateParticipant}
          wsUpdateSettings={updateSettings}
          onSelectId={async (id) => {
            // 모달 내부에서 WS 처리됨. 여기서는 로컬 선택 상태만 동기화.
            setSelectedUserMonsterId(id);
          }}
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
            onPatched: (next) => { if (next && Object.keys(next).length > 0) router.setParams(next as any); },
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
  cardLarge: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  cardLargeDim: { flexDirection: 'row', backgroundColor: '#F9FAFB', borderRadius: 16, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)', marginTop: 12 },
  cardPlaceholder: { backgroundColor: 'transparent' },
  avatarWrap: { alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  monsterImgLarge: { width: 100, height: 100, borderRadius: 12 },
  badge: { position: 'absolute', bottom: -6, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgePrimary: { backgroundColor: '#3B82F6' },
  badgeSecondary: { backgroundColor: '#E5E7EB' },
  badgeText: { color: '#fff', fontWeight: '700', fontSize: 10 },
  middleCol: { flex: 1, justifyContent: 'center' },
  nameTextLarge: { color: '#111827', fontWeight: '900', fontSize: 16 },
  roleTextLarge: { color: '#6B7280' },
  actionsCol: { justifyContent: 'center', alignItems: 'flex-end', gap: 8 },
  pillBtn: { backgroundColor: '#111827', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  pillBtnSecondary: { backgroundColor: '#F3F4F6', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  pillBtnText: { color: '#fff', fontWeight: '700' },
  footer: { padding: 16, flexDirection: 'row', gap: 12, justifyContent: 'space-between' },
  secondaryBtn: { flex: 1, backgroundColor: '#F3F4F6', height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  primaryBtn: { flex: 1, backgroundColor: '#111827', height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: '#111827', fontWeight: '800' },
  primaryText: { color: '#fff', fontWeight: '800' },
  exitOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)', alignItems: 'center', justifyContent: 'center' },
  exitBox: { backgroundColor: 'white', borderRadius: 12, paddingVertical: 20, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', minWidth: 160 },
});
