import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, ScrollView, useWindowDimensions, Alert, BackHandler, Modal, TextInput, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { colors } from '../../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { deleteJson, postJson, patchJson } from '../../../src/utils/api';
import { getJson } from '../../../src/utils/api';
import { getMyMonsters, MyMonster } from '../../../src/services/monsters';
import { MonsterSelectModal } from '../../../src/components/MonsterSelectModal';
import { resolveMonsterImage } from '../../../src/utils/monsterImages';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';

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
  // 내비 가드 해제용 ref (프로그램적으로 나갈 때만 허용)
  const allowExitRef = React.useRef(false);
  const beforeRemoveUnsubRef = React.useRef<null | (() => void)>(null);
  // 나가기 확인 대기 플래그 및 타임아웃
  const exitPendingRef = React.useRef(false);
  const exitTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // WebSocket 구독: 대기방 실시간 상태 반영
  const effectiveRoomId = React.useMemo(() => {
    // 게스트는 참가 완료 후 구독 시작
    if (role === 'guest' && !joined) {
      try { console.log('[WAITING] defer subscribe until joined'); } catch {}
      return undefined;
    }
    return roomId ?? undefined;
  }, [role, joined, roomId]);

  const { connected, readyToggle, startGame, updateSettings, updateParticipant, leaveRoom, deleteRoom } = useCommunityRoomWS(
    effectiveRoomId,
    {
      onMessage: (msg) => {
        try { console.log('[WAITING][ws][msg]', msg?.type, msg); } catch {}
        switch (msg?.type) {
          case 'READY_TOGGLED': {
            const ready = msg?.payload?.ready === true;
            const canStart = msg?.payload?.canStart === true;
            try { router.setParams({ ready: ready ? '1' : '0', canStart: String(canStart ? 1 : 0) } as any); } catch {}
            break;
          }
          case 'PARTICIPANT_JOINED': {
            const currentPlayers = msg?.payload?.currentPlayers;
            const maxPlayers = msg?.payload?.maxPlayers;
            const next: any = {};
            if (currentPlayers != null) next.currentPlayers = String(currentPlayers);
            if (maxPlayers != null) next.maxPlayers = String(maxPlayers);
            try { router.setParams(next); } catch {}
            break;
          }
          case 'PARTICIPANT_LEFT': {
            const remaining = msg?.payload?.remainingPlayers;
            const roomStatus = msg?.payload?.roomStatus;
            const next: any = {};
            if (remaining != null) next.currentPlayers = String(remaining);
            if (roomStatus != null) next.gameStatus = String(roomStatus);
            try { router.setParams(next); } catch {}
            break;
          }
          case 'ROOM_SETTINGS_UPDATED': {
            // 필요 시 상세 매핑 추가 (현재는 로깅만)
            break;
          }
          case 'PARTICIPANT_UPDATED': {
            // 소개팅 프로필/몬스터 선택 변경 등은 필요 시 반영
            break;
          }
          case 'ROOM_DELETED': {
            try { Alert.alert('알림', '방이 삭제되었습니다.'); } catch {}
            // 호스트 삭제 확인 → 이동
            if (exitPendingRef.current) {
              exitPendingRef.current = false;
              if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); exitTimeoutRef.current = null; }
            }
            try { router.replace('/community' as any); } catch { try { router.back(); } catch {} }
            break;
          }
          case 'GAME_STARTED': {
            // 백엔드 검증 통과 후 시작 신호에 따라 화면 전환
            if (isDebate) {
              const qp = new URLSearchParams({
                topic: (params as any).topic || ((params as any).topicMode === 'random' ? '랜덤 주제' : '미정'),
                mode: (params as any).mode === 'user_guided' ? 'select' : 'chat',
              }).toString();
              try { router.push(`/(stack)/comunity/debate-room?${qp}`); } catch {}
            } else {
              const themeParam = (params as any).meetingTheme as string | undefined;
              const theme = mapMeetingThemeLabel(themeParam) || themeParam || '카페';
              try { router.push({ pathname: '/(stack)/meeting-room', params: { theme } } as any); } catch {}
            }
            break;
          }
          case 'PARTICIPANT_LEFT': {
            const remaining = msg?.payload?.remainingPlayers;
            const roomStatus = msg?.payload?.roomStatus;
            const next: any = {};
            if (remaining != null) next.currentPlayers = String(remaining);
            if (roomStatus != null) next.gameStatus = String(roomStatus);
            try { router.setParams(next); } catch {}
            // 게스트 나가기 확인 → 이동
            if (exitPendingRef.current) {
              exitPendingRef.current = false;
              if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); exitTimeoutRef.current = null; }
              try { router.replace('/community' as any); } catch { try { router.back(); } catch {} }
              return;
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

  // 참가 API 페이로드 구성
  function buildJoinPayload() {
    const participantMonstersIdx = selectedUserMonsterId ?? (params.monsterIdx ? Number(params.monsterIdx) : undefined);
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
    if (roomId == null) return;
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
        if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); }
        exitTimeoutRef.current = setTimeout(() => {
          // 안전망: 일정 시간 내 확인이 없으면 이동
          if (exitPendingRef.current) {
            exitPendingRef.current = false;
            try { console.warn('[WAITING] delete confirm timeout, fallback navigate'); } catch {}
            goHome();
          }
        }, 3000);
        await deleteRoom();
      } catch (e: any) {
        try { Alert.alert('알림', e?.message || '방 삭제에 실패했습니다.'); } catch {}
      }
    } else if (role === 'guest' && roomId != null) {
      try {
        // WebSocket을 통해 방 나가기 요청. 확인 메시지(PARTICIPANT_LEFT) 수신 후 이동
        exitPendingRef.current = true;
        if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); }
        exitTimeoutRef.current = setTimeout(() => {
          if (exitPendingRef.current) {
            exitPendingRef.current = false;
            try { console.warn('[WAITING] leave confirm timeout, fallback navigate'); } catch {}
            goHome();
          }
        }, 3000);
        await leaveRoom();
      } catch (e: any) {
        // 실패해도 홈으로 이동
      }
    } else {
      goHome();
    }
  }

  // MonsterKey 기반 초기값 시딩은 제거되었습니다 (API 기반으로만 처리)

  // 렌더 순서: 호스트는 나 → 상대, 게스트는 상대 → 나
  const cards: Array<'me' | 'opponent'> = role === 'host' ? ['me', 'opponent'] : ['opponent', 'me'];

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
              <View style={styles.cardLarge}>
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
                      : '상대'
                  }</Text>
                  <Text style={styles.roleTextLarge}>{cards[0] === 'me' ? myLabel : oppLabel}</Text>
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
            </View>

            {/* 두 번째 카드 */}
            <View style={styles.cardLargeDim}>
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
                    : '상대'
                }</Text>
                <Text style={styles.roleTextLarge}>{cards[1] === 'me' ? myLabel : oppLabel}</Text>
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
              <Pressable style={styles.primaryBtn} onPress={() => { if (!joined) { joinRoom(); } else { readyToggle(); } }}>
                <Text style={styles.primaryText}>{joined ? '참가완료' : (isReady ? '준비완료' : '준비')}</Text>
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
          onSelectId={async (id) => {
            try {
              // 호스트 전용 엔드포인트로 몬스터 변경
              if (role === 'host') {
                if (roomId == null) {
                  setSelectedUserMonsterId(id);
                  setModalVisible(false);
                  return;
                }
                const body = buildHostSettingsBody(id);
                try { console.log('[WAITING][patch-host-settings] roomId=', roomId, 'body=', JSON.stringify(body)); } catch {}
                // TODO: 실제 서버 스펙에 맞춰 엔드포인트 경로를 조정하세요.
                await patchJson<any>(`/community/rooms/${roomId}/settings`, body);
                try { console.log('[WAITING][patch-host-settings] success'); } catch {}
                // 성공 시 화면 파라미터도 즉시 동기화 (옵티미스틱 업데이트)
                try {
                  const next: any = { };
                  if (body.hostMonstersIdx != null) next.monsterIdx = String(body.hostMonstersIdx);
                  if (body.roomTitle != null) next.roomTitle = String(body.roomTitle);
                  if (body.roomDetail != null) next.roomDetail = String(body.roomDetail);
                  if (body.isPrivate != null) next.isPrivate = String(!!body.isPrivate);
                  if (body.password != null) next.password = String(body.password);
                  if (body.meetingThemeIdx != null) next.meetingThemeIdx = String(body.meetingThemeIdx);
                  if (body.hostCharacterProfile) {
                    const p = body.hostCharacterProfile;
                    if (p.hobby != null) next.pHobby = String(p.hobby);
                    if (p.values != null) next.pValues = String(p.values);
                    if (p.job != null) next.pJob = String(p.job);
                    if (p.age != null) next.pAge = String(p.age);
                    if (p.gender != null) next.pGender = String(p.gender);
                  }
                  if (body.debateMode != null) next.debateMode = String(body.debateMode);
                  if (body.topicSelectionType != null) next.topicSelectionType = String(body.topicSelectionType);
                  if (body.debateTopicIdx != null) next.debateTopicIdx = String(body.debateTopicIdx);
                  if (body.hostPosition != null) next.hostPosition = String(body.hostPosition);
                  if (Object.keys(next).length > 0) router.setParams(next);
                } catch {}
                setSelectedUserMonsterId(id);
                setModalVisible(false);
                return;
              }
              // 게스트인데 아직 참가 전이면 우선 참가 시도
              if (role === 'guest' && !joined && roomId != null) {
                await joinRoom();
                if (!joined) {
                  Alert.alert('안내', '방 참가 후 몬스터를 변경할 수 있습니다.');
                  return;
                }
              }
              if (roomId == null) {
                setSelectedUserMonsterId(id);
                setModalVisible(false);
                return;
              }
              // 소개팅인지 여부에 따라 페이로드 구성
              let body: any = { monsterId: id };
              if (!isDebate) {
                const gRaw = (params as any).pGender as string | undefined;
                const gender = gRaw === '여' || gRaw === 'FEMALE' ? 'FEMALE' : 'MALE';
                const ageNum = (params as any).pAge ? Number((params as any).pAge) : undefined;
                body = {
                  monsterId: id,
                  characterProfile: {
                    hobby: (params as any).pHobby || '음악감상',
                    values: (params as any).pValues || '책임감',
                    job: (params as any).pJob || '개발자',
                    age: ageNum ?? 25,
                    gender,
                  }
                };
              }
              try { console.log('[WAITING][patch-monster] role=', role, 'roomId=', roomId, 'body=', JSON.stringify(body)); } catch {}
              await patchJson<any>(`/community/rooms/${roomId}/participants/me`, body);
              try { console.log('[WAITING][patch-monster] success'); } catch {}
              setSelectedUserMonsterId(id);
              setModalVisible(false);
            } catch (e: any) {
              try { console.log('[WAITING][patch-monster] error:', e?.status, e?.message, e?.data); } catch {}
              try { Alert.alert('변경 실패', e?.message || '몬스터 변경 중 오류가 발생했습니다.'); } catch {}
            }
          }}
          apiConfig={roomId != null ? {
            roomId,
            role,
            isDebate,
            characterProfile: !isDebate ? {
              hobby: (params as any).pHobby || '음악감상',
              values: (params as any).pValues || '책임감',
              job: (params as any).pJob || '개발자',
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
        {/* 호스트 설정 모달 */}
        <HostSettingsModal
          visible={settingsVisible}
          onClose={() => setSettingsVisible(false)}
          isDebate={isDebate}
          values={{
            fRoomTitle,
            fRoomDetail,
            fIsPrivate,
            fPassword,
            fMeetingThemeIdx,
            fPHobby,
            fPValues,
            fPJob,
            fPAge,
            fPGender,
            fDebateMode,
            fTopicSelType,
            fDebateTopicIdx,
            fHostPosition,
          }}
          onChange={(patch: any) => {
            if ('fRoomTitle' in patch) setFRoomTitle(patch.fRoomTitle);
            if ('fRoomDetail' in patch) setFRoomDetail(patch.fRoomDetail);
            if ('fIsPrivate' in patch) setFIsPrivate(!!patch.fIsPrivate);
            if ('fPassword' in patch) setFPassword(patch.fPassword);
            if ('fMeetingThemeIdx' in patch) setFMeetingThemeIdx(patch.fMeetingThemeIdx);
            if ('fPHobby' in patch) setFPHobby(patch.fPHobby);
            if ('fPValues' in patch) setFPValues(patch.fPValues);
            if ('fPJob' in patch) setFPJob(patch.fPJob);
            if ('fPAge' in patch) setFPAge(patch.fPAge);
            if ('fPGender' in patch) setFPGender(patch.fPGender);
            if ('fDebateMode' in patch) setFDebateMode(patch.fDebateMode);
            if ('fTopicSelType' in patch) setFTopicSelType(patch.fTopicSelType);
            if ('fDebateTopicIdx' in patch) setFDebateTopicIdx(patch.fDebateTopicIdx);
            if ('fHostPosition' in patch) setFHostPosition(patch.fHostPosition);
          }}
          onSave={async () => {
            if (roomId == null) { setSettingsVisible(false); return; }
            try {
              const body: any = {};
              // 공통
              if (fRoomTitle?.trim()) body.roomTitle = fRoomTitle.trim();
              if (fRoomDetail?.trim()) body.roomDetail = fRoomDetail.trim();
              body.isPrivate = !!fIsPrivate;
              if (fIsPrivate && fPassword) body.password = fPassword;
              if (!isDebate) {
                // DATE 전용
                if (fMeetingThemeIdx && !Number.isNaN(Number(fMeetingThemeIdx))) body.meetingThemeIdx = Number(fMeetingThemeIdx);
                const hostCharacterProfile: any = {};
                if (fPHobby?.trim()) hostCharacterProfile.hobby = fPHobby.trim();
                if (fPValues?.trim()) hostCharacterProfile.values = fPValues.trim();
                if (fPJob?.trim()) hostCharacterProfile.job = fPJob.trim();
                if (fPAge && Number.isFinite(Number(fPAge))) hostCharacterProfile.age = Number(fPAge);
                if (fPGender?.trim()) hostCharacterProfile.gender = fPGender.trim();
                if (Object.keys(hostCharacterProfile).length > 0) body.hostCharacterProfile = hostCharacterProfile;
              } else {
                // DEBATE 전용
                if (fDebateMode?.trim()) body.debateMode = fDebateMode.trim();
                if (fTopicSelType?.trim()) body.topicSelectionType = fTopicSelType.trim();
                if (fDebateTopicIdx && Number.isFinite(Number(fDebateTopicIdx))) body.debateTopicIdx = Number(fDebateTopicIdx);
                if (fHostPosition?.trim()) body.hostPosition = fHostPosition.trim();
              }
              try { console.log('[WAITING][host-settings-modal][PATCH] roomId=', roomId, 'body=', JSON.stringify(body)); } catch {}
              await patchJson<any>(`/community/rooms/${roomId}/settings`, body);
              // 화면 파라미터 동기화
              const next: any = {};
              if (body.roomTitle != null) next.roomTitle = String(body.roomTitle);
              if (body.roomDetail != null) next.roomDetail = String(body.roomDetail);
              if (body.isPrivate != null) next.isPrivate = String(!!body.isPrivate);
              if (body.password != null) next.password = String(body.password);
              if (body.meetingThemeIdx != null) next.meetingThemeIdx = String(body.meetingThemeIdx);
              if (body.hostCharacterProfile) {
                const p = body.hostCharacterProfile;
                if (p.hobby != null) next.pHobby = String(p.hobby);
                if (p.values != null) next.pValues = String(p.values);
                if (p.job != null) next.pJob = String(p.job);
                if (p.age != null) next.pAge = String(p.age);
                if (p.gender != null) next.pGender = String(p.gender);
              }
              if (body.debateMode != null) next.debateMode = String(body.debateMode);
              if (body.topicSelectionType != null) next.topicSelectionType = String(body.topicSelectionType);
              if (body.debateTopicIdx != null) next.debateTopicIdx = String(body.debateTopicIdx);
              if (body.hostPosition != null) next.hostPosition = String(body.hostPosition);
              if (Object.keys(next).length > 0) router.setParams(next);
              setSettingsVisible(false);
            } catch (e: any) {
              try { console.log('[WAITING][host-settings-modal][PATCH][error]', e?.status, e?.message, e?.data); } catch {}
              Alert.alert('설정 저장 실패', e?.message || '설정 저장 중 오류가 발생했습니다.');
            }
          }}
        />
      </LinearGradient>
    </SafeAreaView>
  );
}

// 호스트 설정 모달 UI
function HostSettingsModal({
  visible,
  onClose,
  isDebate,
  values,
  onChange,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  isDebate: boolean;
  values: any;
  onChange: (patch: any) => void;
  onSave: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.settingsSheet} onPress={() => {}}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>방 설정</Text>
            <Pressable hitSlop={8} onPress={onClose}><Text style={{ fontSize: 18, color: '#1F1F1F' }}>✕</Text></Pressable>
          </View>
          <ScrollView style={{ maxHeight: 520 }}>
            <Text style={styles.fieldLabel}>방 제목</Text>
            <TextInput style={styles.input} placeholder="방 제목" value={values.fRoomTitle} onChangeText={(t) => onChange({ fRoomTitle: t })} />
            <Text style={styles.fieldLabel}>방 설명</Text>
            <TextInput style={[styles.input, { height: 80 }]} placeholder="방 설명" multiline value={values.fRoomDetail} onChangeText={(t) => onChange({ fRoomDetail: t })} />
            <View style={styles.rowBetween}>
              <Text style={styles.fieldLabel}>비공개</Text>
              <Switch value={!!values.fIsPrivate} onValueChange={(v) => onChange({ fIsPrivate: v })} />
            </View>
            <Text style={styles.fieldLabel}>비밀번호(비공개 시)</Text>
            <TextInput style={styles.input} placeholder="비밀번호" secureTextEntry value={values.fPassword} onChangeText={(t) => onChange({ fPassword: t })} />

            {!isDebate ? (
              <>
                <Text style={styles.sectionLabel}>소개팅 설정</Text>
                <Text style={styles.fieldLabel}>테마 IDX</Text>
                <TextInput style={styles.input} keyboardType="number-pad" placeholder="예: 1" value={values.fMeetingThemeIdx || ''} onChangeText={(t) => onChange({ fMeetingThemeIdx: t })} />
                <Text style={styles.fieldLabel}>호스트 프로필 - 취미</Text>
                <TextInput style={styles.input} value={values.fPHobby} onChangeText={(t) => onChange({ fPHobby: t })} />
                <Text style={styles.fieldLabel}>호스트 프로필 - 가치관</Text>
                <TextInput style={styles.input} value={values.fPValues} onChangeText={(t) => onChange({ fPValues: t })} />
                <Text style={styles.fieldLabel}>호스트 프로필 - 직업</Text>
                <TextInput style={styles.input} value={values.fPJob} onChangeText={(t) => onChange({ fPJob: t })} />
                <Text style={styles.fieldLabel}>호스트 프로필 - 나이</Text>
                <TextInput style={styles.input} keyboardType="number-pad" value={values.fPAge} onChangeText={(t) => onChange({ fPAge: t })} />
                <Text style={styles.fieldLabel}>호스트 프로필 - 성별(FEMALE/MALE)</Text>
                <TextInput style={styles.input} value={values.fPGender} onChangeText={(t) => onChange({ fPGender: t })} />
              </>
            ) : (
              <>
                <Text style={styles.sectionLabel}>토론 설정</Text>
                <Text style={styles.fieldLabel}>토론 모드(MONSTER_FREE/USER_CHOICE)</Text>
                <TextInput style={styles.input} value={values.fDebateMode} onChangeText={(t) => onChange({ fDebateMode: t })} />
                <Text style={styles.fieldLabel}>주제 선택 타입(DIRECT/RANDOM)</Text>
                <TextInput style={styles.input} value={values.fTopicSelType} onChangeText={(t) => onChange({ fTopicSelType: t })} />
                <Text style={styles.fieldLabel}>주제 IDX</Text>
                <TextInput style={styles.input} keyboardType="number-pad" value={values.fDebateTopicIdx} onChangeText={(t) => onChange({ fDebateTopicIdx: t })} />
                <Text style={styles.fieldLabel}>호스트 포지션(A/B)</Text>
                <TextInput style={styles.input} value={values.fHostPosition} onChangeText={(t) => onChange({ fHostPosition: t })} />
              </>
            )}
          </ScrollView>
          <Pressable style={styles.primaryBtn} onPress={onSave}><Text style={styles.primaryText}>저장</Text></Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#1F1F1F', fontWeight: '900', fontSize: 28 },
  subTitle: { marginTop: 6, color: '#6B7280', fontWeight: '700' },
  infoBox: {
    marginTop: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  infoText: { color: '#374151', fontSize: 12, marginBottom: 4 },
  sectionLabel: { color: '#A0AEC0', fontWeight: '800', marginTop: 10, marginBottom: 6 },
  // Large participant cards
  cardLarge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    height: 170,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    marginTop: 20,
    marginBottom: 20,
  },
  cardLargeDim: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    height: 170,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 20,
    padding: 16,
    gap: 14,
    opacity: 0.9,
  },
  avatarWrap: { position: 'relative' },
  monsterImgLarge: { width: 120, height: 120 },
  nameTextLarge: { color: '#111827', fontWeight: '900', fontSize: 20 },
  roleTextLarge: { color: '#6B7280', fontWeight: '900', marginTop: 6, fontSize: 14 },
  middleCol: { flex: 1, minWidth: 0 },
  actionsCol: { gap: 8, alignItems: 'flex-end' },
  badge: {
    position: 'absolute',
    top: -5,
    left: -5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgePrimary: { backgroundColor: '#E5EDFF', borderColor: '#C7D2FE' },
  badgeSecondary: { backgroundColor: '#F3F4F6', borderColor: '#E5E7EB' },
  badgeText: { color: '#1F2937', fontWeight: '900', fontSize: 10 },
  pillBtn: {
    backgroundColor: '#E5EDFF',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  pillBtnSecondary: {
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillBtnText: { color: '#111827', fontWeight: '800', fontSize: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  cardDim: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    borderRadius: 16,
    padding: 12,
    gap: 12,
    opacity: 0.85,
  },
  monsterImg: { width: 64, height: 64 },
  nameText: { color: '#1F2937', fontWeight: '900' },
  roleText: { color: '#6B7280', fontWeight: '700', marginTop: 2 },
  smallBtn: {
    backgroundColor: '#E5EDFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  smallBtnDisabled: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  smallBtnText: { color: '#1F2937', fontWeight: '800', fontSize: 12 },
  footer: { flex: 1, justifyContent: 'flex-end', gap: 10 },
  secondaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  secondaryText: { color: '#1F2937', fontWeight: '800' },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#111827',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#fff', fontWeight: '900' },
  // Modal styles for API-based monster selector
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalSheet: {
    width: '92%',
    maxWidth: 560,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  monRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  monRowSelected: {
    backgroundColor: '#F3F4F6',
    borderColor: '#111827',
  },
  // Host settings modal styles
  settingsSheet: {
    alignSelf: 'center',
    width: '92%',
    maxWidth: 560,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalTitle: {
    color: '#1F1F1F',
    fontSize: 18,
    fontWeight: '900',
  },
  fieldLabel: {
    color: '#4B5563',
    fontWeight: '800',
    fontSize: 12,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
