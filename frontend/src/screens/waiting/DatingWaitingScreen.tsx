import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, Text, useWindowDimensions, BackHandler, Platform, ToastAndroid, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, usePathname } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useMyMonsters } from '../../hooks/useMyMonsters';
import { MyMonster } from '../../services/monsters';
import { ParticipantCard } from '../../components/ParticipantCard';
import { WaitingFooter } from '../../components/WaitingFooter';
import { DatingWaitingInfo } from '../../components/waiting/DatingWaitingInfo';
import { TopInsetBackground } from '../../components/common/TopInsetBackground';
import { useWaitingStore } from '../../stores/waitingStore';
import { useMonstersStore, MonsterInfo } from '../../stores/monstersStore';
import { useDatingStore } from '../../stores/datingStore';
import { postJson } from '../../utils/api';
import { useCommunityRoomWS } from '../../hooks/useCommunityRoomWS';
import { MonsterSelectModal, MonsterItem } from '../../components/MonsterSelectModal';
import { useDatingWaiting } from '../../hooks/waiting/useDatingWaiting';
import { getUserData } from '../../utils/authStorage';

function mapMeetingThemeLabel(code?: string | null): string | undefined {
  switch ((code || '').toLowerCase()) {
    case 'cafe': return '카페';
    case 'restaurant': return '레스토랑';
    case 'park': return '공원';
    case 'bar':
    case 'pub': return '술집';
    default: return undefined;
  }
}

export const DatingWaitingScreen: React.FC = () => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useLocalSearchParams<any>();

  // PATCH: 모든 Zustand selector 훅은 최상단에서만 호출
  const ready = useWaitingStore((s) => s.ready);
  const canStart = useWaitingStore((s) => s.canStart);
  const zsSetReady = useWaitingStore((s) => s.setReady);
  const zsSetCanStart = useWaitingStore((s) => s.setCanStart);
  const zsSetJoinedFlag = useWaitingStore((s) => s.setJoined);
  const { setOpponentMonster, setRole, setRoomId: zsSetRoomId } = useWaitingStore.getState(); // setters는 getState로 참조해도 무방
  const opponentNickname = useWaitingStore((s) => s.opponentNickname);
  const zsJoined = useWaitingStore((s) => s.joined);

  const { setOpponent: zsSetOpp, setMy: zsSetMy } = useMonstersStore.getState();

  const { setMeetingTheme, setPartnerNickname } = useDatingStore.getState();

  // PATCH: 라우트 로그 - 릴리즈에서는 비활성화
  const lastRouteLogRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    if (!__DEV__) return;
    try {
      const signature = `${pathname}|${JSON.stringify(params || {})}`;
      if (lastRouteLogRef.current === signature) return;
      lastRouteLogRef.current = signature;
      console.log('[ROUTE][DatingWaitingScreen] pathname=', pathname, 'params=', params);
    } catch {}
  }, [pathname, params]);

  // joined 상태
  const [joined, setJoined] = React.useState<boolean>(() => {
    try {
      const j = (params as any)?.joined;
      return j === '1' || j === 1 || j === true;
    } catch { return false; }
  });

  const joinAttemptRef = React.useRef(false);
  const allowExitRef = React.useRef(false);
  const showingExitAlertRef = React.useRef(false);
  const { width } = useWindowDimensions();
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  const showToast = React.useCallback((message: string) => {
    if (!message) return;
    if (Platform.OS === 'android') { try { ToastAndroid.show(message, ToastAndroid.SHORT); } catch {} }
    else { try { console.log('[TOAST]', message); } catch {} }
  }, []);

  const { myMonsters, selectedUserMonsterId, setSelectedUserMonsterId, loading: loadingMonsters, load: loadMonsters } = useMyMonsters(
    React.useMemo(() => {
      const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
      const n = raw != null ? Number(raw) : NaN;
      return Number.isFinite(n) ? n : undefined;
    }, [params])
  );

  const { onGameStarted } = useDatingWaiting();
  const onGameStartedRef = React.useRef(onGameStarted);
  React.useEffect(() => { onGameStartedRef.current = onGameStarted; }, [onGameStarted]);

  const paramsRef = React.useRef(params);
  React.useEffect(() => { paramsRef.current = params; }, [params]);

  const latestParamsRef = React.useRef<any>(params);
  React.useEffect(() => { latestParamsRef.current = params; }, [params]);

  // Debounced router.setParams
  const paramsDebounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingParamsRef = React.useRef<Record<string, any>>({});
  const setParamsIfChanged = React.useCallback((next: any) => {
    try {
      if (!__DEV__ && Platform.OS === 'android') return; // 릴리즈에서 파라미터 churn 억제
      if (!next || typeof next !== 'object') return;
      const current: any = latestParamsRef.current || {};
      let has = false;
      const buf = { ...pendingParamsRef.current } as Record<string, any>;
      for (const k of Object.keys(next)) {
        const ns = next[k] == null ? undefined : String(next[k]);
        const csPending = buf[k] == null ? undefined : String(buf[k]);
        const cs = csPending ?? (current[k] == null ? undefined : String(current[k]));
        if (ns !== cs) { buf[k] = next[k]; has = true; }
      }
      if (!has) return;
      pendingParamsRef.current = buf;
      if (paramsDebounceTimerRef.current) {
        clearTimeout(paramsDebounceTimerRef.current);
        paramsDebounceTimerRef.current = null;
      }
      paramsDebounceTimerRef.current = setTimeout(() => {
        const payload = pendingParamsRef.current;
        pendingParamsRef.current = {};
        try { router.setParams(payload as any); } catch {}
      }, 250);
    } catch {}
  }, [router]);

  // cleanup: debounce 타이머 정리
  React.useEffect(() => {
    return () => {
      try {
        if (paramsDebounceTimerRef.current) {
          clearTimeout(paramsDebounceTimerRef.current);
          paramsDebounceTimerRef.current = null;
        }
      } catch {}
    };
  }, []);

  // 현재 로그인 유저 ID
  const currentUserIdRef = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    (async () => {
      try {
        const ud = await getUserData();
        if (ud && typeof ud.userId === 'number') currentUserIdRef.current = ud.userId;
      } catch {}
    })();
  }, []);

  const role: 'host' | 'guest' = useWaitingStore((s) => s.role);

  const mySelectedMonster = React.useMemo(() => {
    if (!myMonsters || myMonsters.length === 0) return undefined;
    const fromId = myMonsters.find((m: MyMonster) => m.userMonsterId === selectedUserMonsterId);
    return fromId || myMonsters[0];
  }, [myMonsters, selectedUserMonsterId]);

  // 게스트/호스트: 선택 몬스터를 전역 'my'로
  React.useEffect(() => {
    if (!mySelectedMonster) return;
    try {
      const mm = mySelectedMonster;
      zsSetMy({ type: mm.type, level: mm.level, monsterName: mm.monsterName, imageUrl: (mm as any)?.imageUrl });
      console.log('[DATING][MY][seed-from-selection]', { type: mm.type, level: mm.level, monsterName: mm.monsterName, role });
    } catch {}
  }, [role, mySelectedMonster, zsSetMy]);

  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId ?? (params as any).roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  }, [params]);

  // Seed meetingTheme
  React.useEffect(() => {
    try {
      const p: any = paramsRef.current || params;
      const idxRaw = p?.meetingThemeIdx != null ? Number(p.meetingThemeIdx) : undefined;
      const idxToLabel: Record<number, '카페' | '레스토랑' | '술집' | '공원'> = { 1: '카페', 2: '레스토랑', 3: '술집', 4: '공원' };
      const byIdx = (idxRaw && Number.isFinite(idxRaw)) ? idxToLabel[idxRaw as 1|2|3|4] : undefined;
      const byTheme = mapMeetingThemeLabel(p?.meetingTheme);
      const byTopic = mapMeetingThemeLabel(p?.topic);
      const byLabel = (s?: string) => (s === '카페' || s === '레스토랑' || s === '술집' || s === '공원') ? (s as any) : undefined;
      const label = byIdx || byTheme || byTopic || byLabel(p?.theme);
      if (label) { try { setMeetingTheme(label as any); } catch {} }
    } catch {}
  }, [params, setMeetingTheme]);

  // 초기 진입 시 role 파라미터 반영
  React.useEffect(() => {
    try {
      const pr = (params as any)?.role;
      const currentRole = useWaitingStore.getState().role;
      if ((pr === 'host' || pr === 'guest') && pr !== currentRole) {
        setRole(pr);
      }
    } catch {}
  }, [(params as any)?.role, setRole]);

  // 호스트: host* 파라미터를 'my'로 시드
  React.useEffect(() => {
    if (role !== 'host') return;
    try {
      const ht = (params as any).hostType != null ? Number((params as any).hostType) : undefined;
      const hl = (params as any).hostLevel != null ? Math.max(1, Number((params as any).hostLevel)) : undefined;
      const hn = (params as any).hostMonsterName ? String((params as any).hostMonsterName) : undefined;
      if (ht != null || hl != null || hn) {
        zsSetMy({ type: ht, level: hl, monsterName: hn });
        console.log('[DATING][MY][seed-from-host-params]', { type: ht, level: hl, monsterName: hn });
      }
    } catch {}
  }, [role, (params as any)?.hostType, (params as any)?.hostLevel, (params as any)?.hostMonsterName, zsSetMy]);

  // roomId -> 전역 동기화
  React.useEffect(() => { zsSetRoomId(roomId); }, [roomId, zsSetRoomId]);

  const [modalVisible, setModalVisible] = React.useState(false);
  const g = (params as any).pGender as string | undefined;
  const my = g === '여' || g === '여자' ? '여자' : g === '남' || g === '남자' ? '남자' : undefined;
  const myLabel = my ?? '여자';
  const oppLabel = my === '여자' ? '남자' : '여자';

  // PATCH: placeholderSources 메모 유지 & 사용
  const placeholderSources = React.useMemo(() => [ require('../../../assets/avatar_default.jpg') ], []);

  const [seededOpponent, setSeededOpponent] = React.useState<MonsterInfo | undefined>(undefined);
  const opponentFromZs = useMonstersStore((s) => s.opponent);
  const opponentEffective = opponentFromZs ?? seededOpponent;
  const opponentPresent = React.useMemo(() => {
    const om = opponentEffective;
    if (!om) return false;
    return (om.type != null) || !!om.monsterName;
  }, [opponentEffective]);

  // 호스트: 방 입장 시 상대 초기화
  React.useEffect(() => {
    if (role !== 'host') return;
    try {
      zsSetOpp(undefined);
      setSeededOpponent(undefined);
      setOpponentMonster(undefined as any);
    } catch {}
  }, [role, zsSetOpp, setOpponentMonster]);

  function buildJoinPayload() {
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
    const rawG = (params as any).pGender as string | undefined;
    const upG = typeof rawG === 'string' ? rawG.toUpperCase() : undefined;
    let gender: 'MALE' | 'FEMALE' = 'MALE';
    if (upG === '남' || upG === '남자' || upG === 'MALE') gender = 'MALE';
    else if (upG === '여' || upG === '여자' || upG === 'FEMALE') gender = 'FEMALE';
    const ageNum = (params as any).pAge ? Number((params as any).pAge) : undefined;
    return {
      participantMonstersIdx,
      characterProfile: {
        hobby: (params as any).pHobby || '음악감상',
        values: (params as any).pValues || '책임감',
        job: (params as any).pJob || '개발자',
        age: ageNum ?? 25,
        gender,
      },
    };
  }

  async function joinRoom() {
    if (roomId == null) { Alert.alert('입장 실패', '방 정보를 찾을 수 없습니다.'); return; }
    if (joined || joinAttemptRef.current) return;
    joinAttemptRef.current = true;
    const payload = buildJoinPayload();
    if (!payload.participantMonstersIdx) { Alert.alert('안내', '입장할 몬스터를 선택하거나 생성해주세요.'); joinAttemptRef.current = false; return; }
    try {
      const resp = await postJson<any>(`/community/rooms/${roomId}/join`, payload);
      const envelope = resp?.data ?? resp;
      const d = envelope?.data ?? envelope;
      if (d) {
        try { console.log('[DATING][JOIN][debug] role@join=', role, 'host*=', { hostType: d.hostType, hostLevel: d.hostLevel, hostMonsterName: d.hostMonsterName }); } catch {}
        const themeLabel = mapMeetingThemeLabel(d.meetingTheme);
        if (themeLabel) setMeetingTheme(themeLabel as any);
        if (d.hostNickname) {
          try { useWaitingStore.getState().setOpponentNickname(String(d.hostNickname)); } catch {}
          try { setPartnerNickname(String(d.hostNickname)); } catch {}
        }
        const hostType = d.hostType != null ? Number(d.hostType) : undefined;
        const hostLevelRaw = d.hostLevel != null ? Number(d.hostLevel) : undefined;
        const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
        const hostName = d.hostMonsterName ? String(d.hostMonsterName) : undefined;
        if (hostType != null || hostLevel != null || hostName) {
          setOpponentMonster({ type: hostType, level: hostLevel, monsterName: hostName });
          zsSetOpp({ type: hostType, level: hostLevel, monsterName: hostName });
          try { console.log('[DATING][JOIN][seed-opponent-from-host*]', { type: hostType, level: hostLevel, monsterName: hostName }); } catch {}
          setSeededOpponent({ type: hostType, level: hostLevel, monsterName: hostName });
        }
        try {
          const prof = d.hostCharacterProfile || {};
          const pGender = (prof.gender || '').toUpperCase() === 'FEMALE' ? '여자' : (prof.gender ? '남자' : undefined);
          setParamsIfChanged({
            meetingTheme: d.meetingTheme,
            pNickname: d.hostNickname,
            pGender,
            pAge: prof.age != null ? String(prof.age) : undefined,
            pJob: prof.job != null ? String(prof.job) : undefined,
            pHobby: prof.hobby != null ? String(prof.hobby) : undefined,
            pValues: prof.values != null ? String(prof.values) : undefined,
            hostType: d.hostType != null ? Number(d.hostType) : undefined,
            hostLevel: d.hostLevel != null ? (Number(d.hostLevel) === 0 ? 1 : Number(d.hostLevel)) : undefined,
            hostMonsterName: d.hostMonsterName ? String(d.hostMonsterName) : undefined,
          } as any);
        } catch {}
        try { setRole('guest'); } catch {}
        try { if (d.roomIdx != null) zsSetRoomId(Number(d.roomIdx)); } catch {}
        setJoined(true);
        try { zsSetJoinedFlag(true); } catch {}
        try { setParamsIfChanged({ joined: '1' } as any); } catch {}
      }
    } catch (e: any) {
      const msg = String(e?.message || '').toLowerCase();
      if (e?.status === 409 || msg.includes('already') || msg.includes('이미 참가')) {
        try { setRole('guest'); } catch {}
        setJoined(true);
        try { zsSetJoinedFlag(true); } catch {}
        try { setParamsIfChanged({ joined: '1' } as any); } catch {}
      } else {
        try { Alert.alert('참가 실패', e?.message || '방 참가 중 오류가 발생했습니다.'); } catch {}
      }
    }
    finally { joinAttemptRef.current = false; }
  }

  React.useEffect(() => {
    if (!myMonsters || myMonsters.length === 0) { loadMonsters().catch(() => {}); }
  }, [myMonsters, loadMonsters]);

  // PATCH: BackHandler를 단일 경로로만 처리 (beforeRemove 제거)
  const handleExit = React.useCallback(async () => {
    try {
      allowExitRef.current = true;
      if (role === 'host' && roomId != null) {
        await (ws as any)?.deleteRoom?.();
      } else if (role === 'guest' && roomId != null) {
        await (ws as any)?.leaveRoom?.();
      }
    } catch {}
    try { router.replace('/community' as any); } catch {}
    finally { showingExitAlertRef.current = false; }
  }, [role, roomId, router]);

  useFocusEffect(
    React.useCallback(() => {
      const onBack = () => {
        if (allowExitRef.current) return false; // 뒤로가기 진행
        if (showingExitAlertRef.current) return true;

        showingExitAlertRef.current = true;
        Alert.alert('나가기', '대기방을 나가시겠어요?', [
          { text: '취소', style: 'cancel', onPress: () => { showingExitAlertRef.current = false; } },
          { text: '나가기', style: 'destructive', onPress: handleExit },
        ]);
        return true; // 이벤트 소비
      };
      const sub = BackHandler.addEventListener('hardwareBackPress', onBack);
      return () => sub.remove();
    }, [handleExit])
  );

  React.useEffect(() => {
    if (role === 'guest' && roomId != null && mySelectedMonster && !joined) {
      let t: ReturnType<typeof setTimeout> | null = null;
      t = setTimeout(() => { joinRoom(); }, 350);
      return () => { if (t) clearTimeout(t); };
    }
  }, [role, roomId, mySelectedMonster, joined]);

  const [wsEnabled, setWsEnabled] = React.useState(false);
  React.useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    t = setTimeout(() => setWsEnabled(true), 300);
    return () => { if (t) clearTimeout(t); setWsEnabled(false); };
  }, [roomId]);
  const lastMsgAtRef = React.useRef<number>(0);

  // PATCH: 변경 있을 때만 set 하는 헬퍼
  const setIfChanged = <T,>(prev: T, next: T, setter: (v: T) => void) => {
    if (Object.is(prev, next)) return;
    setter(next);
  };

  const ws = useCommunityRoomWS(roomId ?? undefined, {
    enabled: wsEnabled && roomId != null,
    onMessage: (msg) => {
      const now = Date.now();
      const critical = msg?.type === 'GAME_STARTED';
      if (!critical && now - lastMsgAtRef.current < 120) {
        return;
      }
      lastMsgAtRef.current = now;

      switch (msg?.type) {
        case 'READY_TOGGLED': {
          try {
            console.log('[DATING][WS] READY_TOGGLED', msg?.payload);
            const nextReady = msg?.payload?.ready === true;
            const nextCanStart = !!(msg?.payload?.canStart === true || msg?.payload?.allReady === true);
            setIfChanged(useWaitingStore.getState().ready, nextReady, zsSetReady);
            setIfChanged(useWaitingStore.getState().canStart, nextCanStart, zsSetCanStart);

            const userName = (msg as any)?.payload?.userName as (string | undefined);
            // 간단 쿨다운: 같은 유저/같은 상태 스팸 방지는 필요 시 추가
            showToast(`${userName || '참가자'}: ${nextReady ? '준비 완료' : '준비 해제'}`);
          } catch {}
          break;
        }
        case 'PARTICIPANT_JOINED': {
          try {
            console.log('[DATING][WS] PARTICIPANT_JOINED', msg?.payload);
            const p = (msg as any)?.payload || {};
            const all = p.allParticipants as (Record<string, any> | undefined);
            if (all && typeof all === 'object') {
              const entries = Object.values(all) as any[];
              for (const item of entries) {
                const t = item?.type != null ? Number(item.type) : (item?.monsterType != null ? Number(item.monsterType) : undefined);
                const lRaw = item?.level != null ? Number(item.level) : (item?.monsterLevel != null ? Number(item.monsterLevel) : undefined);
                const l = lRaw === 0 ? 1 : lRaw;
                const n = item?.monsterName != null ? String(item.monsterName) : (item?.name != null ? String(item.name) : undefined);
                const uid = item?.userId as (number | undefined);
                if (t != null || l != null || n) {
                  if (uid && currentUserIdRef.current && uid === currentUserIdRef.current) {
                    const prev = useMonstersStore.getState().my;
                    const next = { type: t, level: l, monsterName: n };
                    if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                      useMonstersStore.getState().setMy(next);
                    }
                  } else {
                    const prev = useMonstersStore.getState().opponent;
                    const next = { type: t, level: l, monsterName: n };
                    if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                      useMonstersStore.getState().setOpponent(next);
                      setSeededOpponent(next);
                    }
                  }
                }
              }
            } else {
              const hostType = p.hostType != null ? Number(p.hostType) : undefined;
              const hostLevelRaw = p.hostLevel != null ? Number(p.hostLevel) : undefined;
              const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
              const hostName = p.hostMonsterName ? String(p.hostMonsterName) : undefined;
              if (hostType != null || hostLevel != null || hostName) {
                const prev = useMonstersStore.getState().opponent;
                const next = { type: hostType, level: hostLevel, monsterName: hostName };
                if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                  zsSetOpp(next);
                  console.log('[DATING][WS][seed-opponent-from-join]', next);
                  setSeededOpponent(next);
                }
              }
            }
          } catch {}
          break;
        }
        case 'PARTICIPANT_LEFT': {
          try {
            console.log('[DATING][WS] PARTICIPANT_LEFT', msg?.payload);
            const prev = useMonstersStore.getState().opponent;
            if (prev) {
              zsSetOpp(undefined);
              setSeededOpponent(undefined);
              setOpponentMonster(undefined as any);
            }
          } catch {}
          break;
        }
        case 'PARTICIPANT_UPDATED': {
          try {
            console.log('[DATING][WS] PARTICIPANT_UPDATED', msg?.payload);
            const p = (msg as any)?.payload || {};
            const changes = p.changes || {};
            const full = p.fullRoomInfo || {};
            const updatedBy = p.updatedBy as (number | undefined);
            const hostUserId = full?.hostUserId;

            const type = changes.type != null ? Number(changes.type) : (changes.monsterType != null ? Number(changes.monsterType) : undefined);
            const levelRaw = changes.level != null ? Number(changes.level) : (changes.monsterLevel != null ? Number(changes.monsterLevel) : undefined);
            const level = levelRaw === 0 ? 1 : levelRaw;
            const name = changes.monsterName != null ? String(changes.monsterName) : (changes.name != null ? String(changes.name) : undefined);

            const apply = (which: 'my' | 'opponent') => {
              const prev = useMonstersStore.getState()[which];
              const next = { type, level, monsterName: name };
              if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                if (which === 'my') useMonstersStore.getState().setMy(next);
                else { useMonstersStore.getState().setOpponent(next); setSeededOpponent(next); }
              }
            };

            const changedIsHost = (typeof hostUserId === 'number' && typeof updatedBy === 'number') ? (updatedBy === hostUserId) : undefined;
            if (changedIsHost === true) {
              if (role === 'host') apply('my'); else apply('opponent');
            } else if (changedIsHost === false) {
              if (role === 'host') apply('opponent'); else apply('my');
            } else {
              if (typeof updatedBy === 'number' && currentUserIdRef.current) {
                if (updatedBy === currentUserIdRef.current) apply('my');
                else apply('opponent');
              } else {
                if (role === 'host') apply('opponent'); else apply('my');
              }
            }
          } catch {}
          break;
        }
        case 'ROOM_UPDATED': {
          try {
            console.log('[DATING][WS] ROOM_UPDATED', msg?.payload);
            const r = (msg as any)?.payload || {};
            const full = r.fullRoomInfo || {};
            const changes = r.changes || {};
            const hostType = (changes.hostType ?? full.hostType);
            const hostLevelRaw = (changes.hostLevel ?? full.hostLevel);
            const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
            const hostName = (changes.hostMonsterName ?? full.hostMonsterName);

            if (hostType != null || hostLevel != null || hostName) {
              const next = { type: Number(hostType), level: Number(hostLevel), monsterName: hostName ? String(hostName) : undefined };
              if (role === 'host') {
                const prev = useMonstersStore.getState().my;
                if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                  useMonstersStore.getState().setMy(next);
                  console.log('[DATING][WS][seed-my-from-room-updated][host]', next);
                }
              } else {
                const prev = useMonstersStore.getState().opponent;
                if (!prev || prev.type !== next.type || prev.level !== next.level || prev.monsterName !== next.monsterName) {
                  useMonstersStore.getState().setOpponent(next);
                  console.log('[DATING][WS][seed-opponent-from-room-updated][guest]', next);
                  setSeededOpponent(next);
                }
              }
            }

            const canStartWS = (changes.canStart === true) || (full.canStart === true) || (r?.canStart === true);
            setIfChanged(useWaitingStore.getState().canStart, !!canStartWS, zsSetCanStart);

            try {
              const meetingTheme = (changes.meetingTheme ?? full.meetingTheme) as (string | undefined);
              if (meetingTheme) {
                const label = mapMeetingThemeLabel(meetingTheme);
                if (label) setMeetingTheme(label as any);
              }
              const hostNickname = (changes.hostNickname ?? full.hostNickname) as (string | undefined);
              if (hostNickname) {
                const cur = useWaitingStore.getState().opponentNickname;
                if (cur !== hostNickname) {
                  try { useWaitingStore.getState().setOpponentNickname(String(hostNickname)); } catch {}
                  try { setPartnerNickname(String(hostNickname)); } catch {}
                }
              }
            } catch {}
          } catch {}
          break;
        }
        case 'GAME_STARTED': {
          try { console.log('[DATING][WS] GAME_STARTED payload=', msg?.payload); } catch {}
          try { onGameStartedRef.current({ params, payload: (msg as any)?.payload }); } catch {}
          break;
        }
        default:
          break;
      }
    },
    onUnsubscribe: () => {
      try {
        if (allowExitRef.current) {
          useMonstersStore.getState().reset();
          useWaitingStore.getState().reset();
          useDatingStore.getState().setMeetingTheme(undefined as any);
        } else {
          try { console.log('[WS][waiting] skip reset on transient unsubscribe'); } catch {}
        }
      } catch {}
    },
  });

  React.useEffect(() => {
    try { console.log('[DATING][ZS][opponent-changed]', opponentFromZs); } catch {}
  }, [opponentFromZs]);

  // 게스트 폴백: params host*로 seed
  React.useEffect(() => {
    if (role !== 'guest') return;
    const op = opponentFromZs ?? seededOpponent;
    if (op && (op.type != null || op.monsterName)) return;
    const ht = (params as any).hostType != null ? Number((params as any).hostType) : undefined;
    const hl = (params as any).hostLevel != null ? Math.max(1, Number((params as any).hostLevel)) : undefined;
    const hn = (params as any).hostMonsterName ? String((params as any).hostMonsterName) : undefined;
    if (ht != null || hl != null || hn) {
      const next = { type: ht, level: hl, monsterName: hn };
      zsSetOpp(next);
      setSeededOpponent(next);
      console.log('[DATING][FALLBACK][seed-from-params-host*]', next);
    }
  }, [role, opponentFromZs, seededOpponent, (params as any)?.hostType, (params as any)?.hostLevel, (params as any)?.hostMonsterName, zsSetOpp]);

  const items: MonsterItem[] = React.useMemo(() => {
    return (myMonsters || []).map((m) => ({
      id: m.userMonsterId as number,
      name: m.monsterName || `몬스터 ${m.userMonsterId}`,
      type: m.type,
      level: m.level,
      imageUrl: undefined,
    }));
  }, [myMonsters]);

  const categoryLabel = React.useMemo(() => {
    const cat = (params as any).category as string | undefined;
    if (cat) return cat;
    return '소개팅';
  }, [params]);

  const roomTitle = React.useMemo(() => {
    const t = (params as any).title as string | undefined;
    if (t) return t;
    return '소개팅';
  }, [params]);

  // PATCH: 인라인 콜백 제거
  const handleOpenMonsterModal = React.useCallback(() => setModalVisible(true), []);
  const handleOpenPersona = React.useCallback(
    () => router.push({ pathname: '/(stack)/community/persona-edit', params: { ...params } } as any),
    [router, params]
  );

  const handleExitPress = React.useCallback(async () => {
    await handleExit();
  }, [handleExit]);

  const handleHostStart = React.useCallback(async () => {
    try {
      if (roomId == null) { Alert.alert('시작 불가', '방 정보가 없습니다.'); return; }
      if (!(ws as any)?.startGame) { Alert.alert('시작 불가', '연결 상태를 확인해주세요.'); return; }
      await (ws as any).startGame();
    } catch {}
  }, [roomId, ws]);

  const handleGuestPress = React.useCallback(async () => {
    try {
      if (roomId == null) { Alert.alert('안내', '방 정보가 없습니다.'); return; }
      await (ws as any)?.readyToggle?.({ ready: !ready });
    } catch {}
  }, [roomId, ws, ready]);

  return (
    <View style={{ flex: 1 }}>
      <TopInsetBackground />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 22 }} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#111827' }}>{roomTitle}</Text>
          <Pressable accessibilityLabel="나가기" onPress={handleExitPress}>
            <Ionicons name="exit-outline" size={22} color="#1F2937" />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
          <View style={styles.infoBox}>
            <DatingWaitingInfo params={params} mapMeetingThemeLabel={mapMeetingThemeLabel} />
          </View>

          <View style={{ gap: 16, marginTop: 12 }}>
            {
              (role === 'host' ? (['me','opponent'] as const) : (['opponent','me'] as const)).map((v, idx) => (
                <ParticipantCard
                  key={`card-${v}`}
                  variant={v}
                  isDebate={false}
                  opponentPresent={opponentPresent}
                  mySelectedMonster={mySelectedMonster}
                  monsterIdx={idx}
                  imgSize={imgSize}
                  myLabel={myLabel}
                  oppLabel={oppLabel}
                  paramsLite={{
                    hostType: (params as any).hostType != null ? Number((params as any).hostType) : undefined,
                    hostLevel: (params as any).hostLevel != null ? (Number((params as any).hostLevel) === 0 ? 1 : Number((params as any).hostLevel)) : undefined,
                    hostMonsterName: (params as any).hostMonsterName != null ? String((params as any).hostMonsterName) : undefined,
                    pNickname: (params as any).pNickname != null ? String((params as any).pNickname) : undefined,
                  }}
                  placeholderSources={placeholderSources}
                  onOpenMonsterModal={v === 'me' ? handleOpenMonsterModal : (() => {})}
                  onOpenPersona={v === 'me' ? handleOpenPersona : (() => {})}
                />
              ))
            }
          </View>
        </ScrollView>

        <WaitingFooter
          role={role}
          isDebate={false}
          canStart={canStart}
          joined={zsJoined || joined}
          isReady={ready}
          joinSubmitting={false}
          readySubmitting={false}
          onHostEdit={() => { try { Alert.alert('안내', '설정 변경은 추후 연결 예정입니다.'); } catch {} }}
          onHostStart={handleHostStart}
          onGuestPress={handleGuestPress}
        />
      </SafeAreaView>

      <MonsterSelectModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        title="몬스터 선택"
        items={items}
        selectedId={selectedUserMonsterId}
        onSelectId={(id) => { try { console.log('[DATING][MODAL][select-my-monster]', { id }); setSelectedUserMonsterId(id); } catch {} }}
        apiConfig={{
          roomId: Number(roomId || 0),
          role,
          isDebate: false,
          characterProfile: {
            hobby: (params as any).pHobby,
            values: (params as any).pValues,
            job: (params as any).pJob,
            age: (params as any).pAge ? Number((params as any).pAge) : 25,
            gender: (() => {
              try {
                const raw = (params as any).pGender;
                if (typeof raw !== 'string') return 'MALE';
                const u = raw.toUpperCase();
                if (u === 'FEMALE') return 'FEMALE';
                if (u === 'MALE') return 'MALE';
                if (raw === '여' || raw === '여자') return 'FEMALE';
                if (raw === '남' || raw === '남자') return 'MALE';
                return 'MALE';
              } catch { return 'MALE'; }
            })(),
          },
          onPatched: (next) => { try { if (next) router.setParams(next as any); } catch {} },
        }}
        wsUpdateParticipant={async (update) => { try { await (ws as any)?.updateParticipant?.(update); } catch {} }}
        wsUpdateSettings={async (changes) => { try { await (ws as any)?.updateSettings?.(changes); } catch {} }}
      />
    </View>
  );
};

export default DatingWaitingScreen;

const styles = StyleSheet.create({
  infoBox: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
});
