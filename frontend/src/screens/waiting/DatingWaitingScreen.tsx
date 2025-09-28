import React from 'react';
import { View, StyleSheet, ScrollView, Pressable, Text, useWindowDimensions, BackHandler, Platform, ToastAndroid, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter, usePathname } from 'expo-router';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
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
import { useWebSocket } from '../../providers/WebSocketProvider';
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
  const navigation = useNavigation();
  const params = useLocalSearchParams<any>();
  // 과도한 로그를 방지하기 위해 동일 서명(signature)일 때는 로그 생략
  const lastRouteLogRef = React.useRef<string | undefined>(undefined);
  React.useEffect(() => {
    try {
      const signature = `${pathname}|${JSON.stringify(params || {})}`;
      if (lastRouteLogRef.current === signature) return;
      lastRouteLogRef.current = signature;
      console.log('[ROUTE][DatingWaitingScreen] pathname=', pathname, 'params=', params);
    } catch {}
  }, [pathname, params]);
  // joined 상태 관리: 이미 참가한 방이면 자동 참가 억제
  const [joined, setJoined] = React.useState<boolean>(() => {
    try {
      const j = (params as any)?.joined;
      return j === '1' || j === 1 || j === true;
    } catch { return false; }
  });

  const joinAttemptRef = React.useRef(false);
  const allowExitRef = React.useRef(false);
  const { width } = useWindowDimensions();
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  const showToast = React.useCallback((message: string) => {
    if (!message) return;
    if (Platform.OS === 'android') { try { ToastAndroid.show(message, ToastAndroid.SHORT); } catch {} }
    else { try { console.log('[TOAST]', message); } catch {} }
  }, []);

  const { setOpponentMonster, setRole, setRoomId: zsSetRoomId } = useWaitingStore();
  const ready = useWaitingStore((s) => s.ready);
  const canStart = useWaitingStore((s) => s.canStart);
  const zsSetReady = useWaitingStore((s) => s.setReady);
  const zsSetCanStart = useWaitingStore((s) => s.setCanStart);
  const zsSetJoinedFlag = useWaitingStore((s) => s.setJoined);
  const { setOpponent: zsSetOpp, setMy: zsSetMy } = useMonstersStore();
  const { setMeetingTheme, setPartnerNickname } = useDatingStore();

  const { myMonsters, selectedUserMonsterId, setSelectedUserMonsterId, loading: loadingMonsters, load: loadMonsters } = useMyMonsters(
    React.useMemo(() => {
      const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
      const n = raw != null ? Number(raw) : NaN;
      return Number.isFinite(n) ? n : undefined;
    }, [params])
  );

  const { onGameStarted } = useDatingWaiting();
  const { addTopicListener } = useWebSocket();
  const paramsRef = React.useRef(params);
  React.useEffect(() => { paramsRef.current = params; }, [params]);
  const onGameStartedRef = React.useRef(onGameStarted);
  React.useEffect(() => { onGameStartedRef.current = onGameStarted; }, [onGameStarted]);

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
        router.setParams(changed as any);
      }
    } catch {}
  }, [router]);

  // 현재 로그인 유저 ID (WS updatedBy/참가자 매핑에 사용)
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

  // 내 몬스터를 파라미터에도 반영하여 이후 화면(MeetingRoom 등)에서 폴백으로 사용할 수 있게 함
  /* React.useEffect(() => {
    try {
      if (mySelectedMonster) {
        setParamsIfChanged({
          userMonsterId: String(mySelectedMonster.userMonsterId ?? ''),
          monsterIdx: String(mySelectedMonster.userMonsterId ?? ''),
          myType: String(mySelectedMonster.type ?? ''),
          myLevel: String(mySelectedMonster.level ?? ''),
          myName: mySelectedMonster.monsterName ?? undefined,
        });
      }
    } catch {}
  }, [mySelectedMonster, setParamsIfChanged]); */

  

  // 게스트: 선택한 몬스터를 전역 상태의 'my'로 반영하여 회의실 입장 시 즉시 사용 가능하게 함
  React.useEffect(() => {
    if (role !== 'guest') return;
    if (!mySelectedMonster) return;
    try {
      const mm = mySelectedMonster;
      zsSetMy({ type: mm.type, level: mm.level, monsterName: mm.monsterName, imageUrl: (mm as any)?.imageUrl });
      console.log('[DATING][MY][seed-from-selection]', { type: mm.type, level: mm.level, monsterName: mm.monsterName });
    } catch {}
  }, [role, mySelectedMonster, zsSetMy]);

  // 호스트: 선택한 몬스터도 전역 'my'로 반영 (방 생성 직후 host* 파라미터가 없을 수 있는 케이스 대비)
  React.useEffect(() => {
    if (role !== 'host') return;
    if (!mySelectedMonster) return;
    try {
      const mm = mySelectedMonster;
      zsSetMy({ type: mm.type, level: mm.level, monsterName: mm.monsterName, imageUrl: (mm as any)?.imageUrl });
      console.log('[DATING][MY][seed-from-selection][host]', { type: mm.type, level: mm.level, monsterName: mm.monsterName });
    } catch {}
  }, [role, mySelectedMonster, zsSetMy]);

  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId ?? (params as any).roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  }, [params]);

  // Seed meetingTheme to global store from params (works for both host and guest)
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
      if (label) {
        try { setMeetingTheme(label as any); } catch {}
      }
    } catch {}
  }, [params, setMeetingTheme]);

  // 초기 진입 시 host 파라미터가 있으면 상태에 반영
  React.useEffect(() => {
    try {
      const pr = (params as any)?.role;
      const currentRole = useWaitingStore.getState().role;

      if ((pr === 'host' || pr === 'guest') && pr !== currentRole) {
        setRole(pr);
      }
    } catch {}
  }, [(params as any)?.role, setRole]);

  // 호스트: 파라미터의 host*를 전역 'my'로 시드 (이미 참가/재랜더링 시에도 유지)
  React.useEffect(() => {
    if (role !== 'host') return;
    try {
      const ht = (params as any).hostType != null ? Number((params as any).hostType) : undefined;
      const hl = (params as any).hostLevel != null ? Number((params as any).hostLevel) : undefined;
      const hn = (params as any).hostMonsterName ? String((params as any).hostMonsterName) : undefined;
      if (ht != null || hl != null || hn) {
        zsSetMy({ type: ht, level: hl, monsterName: hn });
        console.log('[DATING][MY][seed-from-host-params]', { type: ht, level: hl, monsterName: hn });
      }
    } catch {}
  }, [role, (params as any)?.hostType, (params as any)?.hostLevel, (params as any)?.hostMonsterName, zsSetMy]);

  // roomId를 전역 상태에 동기화
  React.useEffect(() => {
    zsSetRoomId(roomId);
  }, [roomId, zsSetRoomId]);

  // 버튼 상태는 waitingStore에서만 관리

  const [modalVisible, setModalVisible] = React.useState(false);
  const g = (params as any).pGender as string | undefined;
  const my = g === '여' || g === '여자' ? '여자' : g === '남' || g === '남자' ? '남자' : undefined;
  const myLabel = my ?? '여자';
  const oppLabel = my === '여자' ? '남자' : '여자';

  const placeholderSources = React.useMemo(() => [ require('../../../assets/avatar_default.jpg') ], []);

  const [seededOpponent, setSeededOpponent] = React.useState<MonsterInfo | undefined>(undefined);
  const opponentFromZs = useMonstersStore((s) => s.opponent);
  const opponentEffective = opponentFromZs ?? seededOpponent;
  const opponentPresent = React.useMemo(() => {
    // 소개팅에선 상대 몬스터 타입/이름이 있으면 표시 (ParticipantCard와 동일 소스 사용)
    const om = opponentEffective;
    if (!om) return false;
    return (om.type != null) || !!om.monsterName;
  }, [opponentEffective]);

  // 호스트: 방 입장 시 상대가 아직 없으면 상대 정보를 비웁니다 (이전 방의 잔존 상태 방지)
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
    if (!payload.participantMonstersIdx) { Alert.alert('안내', '입장할 몬스터를 선택하거나 생성해주세요.'); return; }
    try {
      const resp = await postJson<any>(`/community/rooms/${roomId}/join`, payload);
      const envelope = resp?.data ?? resp;
      const d = envelope?.data ?? envelope;
      if (d) {
        try { console.log('[DATING][JOIN][debug] role@join=', role, 'host*=', { hostType: d.hostType, hostLevel: d.hostLevel, hostMonsterName: d.hostMonsterName }); } catch {}
        const themeLabel = mapMeetingThemeLabel(d.meetingTheme);
        if (themeLabel) setMeetingTheme(themeLabel as any);
        if (d.hostNickname) {
          useWaitingStore.getState().setOpponentNickname(String(d.hostNickname));
          setPartnerNickname(String(d.hostNickname));
        }
        // seed opponent from host* (역할과 무관하게 호스트 정보가 있으면 세팅)
        const hostType = d.hostType != null ? Number(d.hostType) : undefined;
        const hostLevelRaw = d.hostLevel != null ? Number(d.hostLevel) : undefined;
        const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
        const hostName = d.hostMonsterName ? String(d.hostMonsterName) : undefined;
        if (hostType != null || hostLevel != null || hostName) {
          setOpponentMonster({ type: hostType, level: hostLevel, monsterName: hostName });
          zsSetOpp({ type: hostType, level: hostLevel, monsterName: hostName });
          try { console.log('[DATING][JOIN][seed-opponent-from-host*]', { type: hostType, level: hostLevel, monsterName: hostName }); } catch {}
          try { console.log('[DATING][ZS][after-seed]', useMonstersStore.getState().opponent); } catch {}
          setSeededOpponent({ type: hostType, level: hostLevel, monsterName: hostName });
        }
        // DatingWaitingInfo/카드에 쓸 파라미터 동기화 (게스트 기준: 호스트 프로필/몬스터 표시)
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
        // 역할을 게스트로 고정 (JOIN 성공)
        try { setRole('guest'); } catch {}
        // roomIdx가 오면 최신값으로 반영
        try { if (d.roomIdx != null) zsSetRoomId(Number(d.roomIdx)); } catch {}
        setJoined(true);
        try { zsSetJoinedFlag(true); } catch {}
        try { setParamsIfChanged({ joined: '1' } as any); } catch {}
      }
    } catch (e: any) {
      const msg = String(e?.message || '').toLowerCase();
      if (e?.status === 409 || msg.includes('already') || msg.includes('이미 참가')) {
        // 이미 참가한 상태로 간주하고 진행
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

  useFocusEffect(
    React.useCallback(() => {
      const backSub = BackHandler.addEventListener('hardwareBackPress', () => true);
      const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
        if (allowExitRef.current) return;
        e.preventDefault();
        Alert.alert('나가기', '대기방을 나가시겠어요?', [
          { text: '취소', style: 'cancel' },
          { text: '나가기', style: 'destructive', onPress: async () => {
            try {
              allowExitRef.current = true;
              if (role === 'host' && roomId != null) {
                await (ws as any)?.deleteRoom?.();
              } else if (role === 'guest' && roomId != null) {
                await (ws as any)?.leaveRoom?.();
              }
            } catch {}
            try { router.replace('/community' as any); } catch {}
          } },
        ]);
      });
      return () => { backSub.remove(); unsubscribe(); };
    }, [navigation, router])
  );

  React.useEffect(() => {
    // auto join for guest (이미 참가한 경우 억제)
    if (role === 'guest' && roomId != null && mySelectedMonster && !joined) {
      joinRoom();
    }
  }, [role, roomId, mySelectedMonster, joined]);

  const ws = useCommunityRoomWS(roomId ?? undefined, {
    enabled: roomId != null,
    onMessage: (msg) => {
      switch (msg?.type) {
        case 'READY_TOGGLED':
          try {
            console.log('[DATING][WS] READY_TOGGLED', msg?.payload);
            const ready = msg?.payload?.ready === true;
            // 서버 신호에 의해 버튼 상태만 동기화 (비낙관적)
            const canStartWS = (msg?.payload?.canStart === true) || (msg?.payload?.allReady === true);
            try { zsSetReady(ready); } catch {}
            try { zsSetCanStart(!!canStartWS); } catch {}
            try { setParamsIfChanged({ ready: ready ? '1' : '0', canStart: canStartWS ? '1' : '0' } as any); } catch {}
            // 사용자 피드백
            try {
              const userName = (msg as any)?.payload?.userName as (string | undefined);
              showToast(`${userName || '참가자'}: ${ready ? '준비 완료' : '준비 해제'}`);
            } catch {}
          } catch {}
          break;
        case 'PARTICIPANT_JOINED':
          try {
            console.log('[DATING][WS] PARTICIPANT_JOINED', msg?.payload);
            const p = (msg as any)?.payload || {};
            // 1) 신규 스펙: allParticipants 맵이 있으면 이를 기준으로 동기화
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
                    try { useMonstersStore.getState().setMy({ type: t, level: l, monsterName: n }); } catch {}
                  } else {
                    try { useMonstersStore.getState().setOpponent({ type: t, level: l, monsterName: n }); } catch {}
                    setSeededOpponent({ type: t, level: l, monsterName: n });
                  }
                }
              }
            } else {
              // 2) 구 스펙: host* 기반 시드
              const hostType = p.hostType != null ? Number(p.hostType) : undefined;
              const hostLevelRaw = p.hostLevel != null ? Number(p.hostLevel) : undefined;
              const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
              const hostName = p.hostMonsterName ? String(p.hostMonsterName) : undefined;
              if (hostType != null || hostLevel != null || hostName) {
                zsSetOpp({ type: hostType, level: hostLevel, monsterName: hostName });
                console.log('[DATING][WS][seed-opponent-from-join]', { type: hostType, level: hostLevel, monsterName: hostName });
                setSeededOpponent({ type: hostType, level: hostLevel, monsterName: hostName });
              }
            }
          } catch {}
          break;
        case 'PARTICIPANT_LEFT':
          try {
            console.log('[DATING][WS] PARTICIPANT_LEFT', msg?.payload);
            // 상대가 나갔을 때 상대 정보 초기화
            try { zsSetOpp(undefined); } catch {}
            try { setSeededOpponent(undefined); } catch {}
            try { setOpponentMonster(undefined as any); } catch {}
          } catch {}
          break;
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
            // 1) 우선 hostUserId가 있는 경우 호스트/게스트 변경 분기
            const changedIsHost = (typeof hostUserId === 'number' && typeof updatedBy === 'number') ? (updatedBy === hostUserId) : undefined;
            if (changedIsHost === true) {
              if (role === 'host') { try { zsSetMy({ type, level, monsterName: name }); } catch {} }
              else { try { zsSetOpp({ type, level, monsterName: name }); } catch {} }
            } else if (changedIsHost === false) {
              if (role === 'host') { try { zsSetOpp({ type, level, monsterName: name }); } catch {} }
              else { try { zsSetMy({ type, level, monsterName: name }); } catch {} }
            } else {
              // 2) hostUserId가 없으면 updatedBy와 내 userId 비교로 자기/상대 분기
              if (typeof updatedBy === 'number' && currentUserIdRef.current) {
                if (updatedBy === currentUserIdRef.current) {
                  try { zsSetMy({ type, level, monsterName: name }); } catch {}
                } else {
                  try { zsSetOpp({ type, level, monsterName: name }); } catch {}
                }
              } else {
                // 3) 최후의 수단: 역할 기반으로 보수적 반영 (게스트 변경이라고 가정)
                if (role === 'host') { try { zsSetOpp({ type, level, monsterName: name }); } catch {} }
                else { try { zsSetMy({ type, level, monsterName: name }); } catch {} }
              }
            }
          } catch {}
          break;
        }
        case 'ROOM_UPDATED':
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
              if (role === 'host') {
                // 방장 화면에서는 host*가 곧 'my' 입니다.
                try { zsSetMy({ type: Number(hostType), level: Number(hostLevel), monsterName: hostName ? String(hostName) : undefined }); } catch {}
                console.log('[DATING][WS][seed-my-from-room-updated][host]', { type: hostType, level: hostLevel, monsterName: hostName });
              } else {
                // 게스트 화면에서는 host*가 상대(opponent)
                try { zsSetOpp({ type: Number(hostType), level: Number(hostLevel), monsterName: hostName ? String(hostName) : undefined }); } catch {}
                console.log('[DATING][WS][seed-opponent-from-room-updated][guest]', { type: hostType, level: hostLevel, monsterName: hostName });
                setSeededOpponent({ type: Number(hostType), level: Number(hostLevel), monsterName: hostName ? String(hostName) : undefined });
              }
            }
            const canStartWS = (changes.canStart === true) || (full.canStart === true) || (r?.canStart === true);
            if (canStartWS != null) {
              try { zsSetCanStart(!!canStartWS); } catch {}
              try { setParamsIfChanged({ canStart: canStartWS ? '1' : '0' } as any); } catch {}
            }
            // 소개팅 전용: 테마/닉네임 동기화
            try {
              const meetingTheme = (changes.meetingTheme ?? full.meetingTheme) as (string | undefined);
              if (meetingTheme) {
                const label = mapMeetingThemeLabel(meetingTheme);
                if (label) setMeetingTheme(label as any);
                try { setParamsIfChanged({ meetingTheme } as any); } catch {}
              }
              const hostNickname = (changes.hostNickname ?? full.hostNickname) as (string | undefined);
              if (hostNickname) {
                try { useWaitingStore.getState().setOpponentNickname(String(hostNickname)); } catch {}
                try { setPartnerNickname(String(hostNickname)); } catch {}
                try { setParamsIfChanged({ pNickname: hostNickname } as any); } catch {}
              }
            } catch {}
          } catch {}
          break;
        case 'GAME_STARTED': {
          try { console.log('[DATING][WS] GAME_STARTED payload=', msg?.payload); } catch {}
          try {
            // payload에는 host/guest 판별에 필요한 정보가 포함됩니다.
            onGameStarted({ params, payload: (msg as any)?.payload });
          } catch {}
          break;
        }

        default:
          break;
      }
      
    },
    onUnsubscribe: () => {
      try {
        // 재연결 과정의 일시적 unsubscribe가 발생할 수 있으므로,
        // 사용자가 실제로 방을 나간 경우(allowExitRef.current)만 리셋 수행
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
  // 이미 joined 상태이거나 WS 반영이 지연될 때, params의 host*로 폴백 시드
  React.useEffect(() => {
    if (role !== 'guest') return;
    const op = opponentFromZs ?? seededOpponent;
    if (op && (op.type != null || op.monsterName)) return;
    const ht = (params as any).hostType != null ? Number((params as any).hostType) : undefined;
    const hlRaw = (params as any).hostLevel != null ? Number((params as any).hostLevel) : undefined;
    const hl = hlRaw === 0 ? 1 : hlRaw;
    const hn = (params as any).hostMonsterName ? String((params as any).hostMonsterName) : undefined;
    if (ht != null || hl != null || hn) {
      try {
        zsSetOpp({ type: ht, level: hl, monsterName: hn });
        setSeededOpponent({ type: ht, level: hl, monsterName: hn });
        console.log('[DATING][FALLBACK][seed-from-params-host*]', { type: ht, level: hl, monsterName: hn });
      } catch {}
    }
  }, [role, opponentFromZs, seededOpponent, (params as any)?.hostType, (params as any)?.hostLevel, (params as any)?.hostMonsterName, zsSetOpp]);
  React.useEffect(() => {
    try { console.log('[DATING][LOCAL][seeded-opponent]', seededOpponent); } catch {}
  }, [seededOpponent]);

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

  return (
    <View style={{ flex: 1 }}>
      <TopInsetBackground />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 22 }} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#111827' }}>{roomTitle}</Text>
          <Pressable
            accessibilityLabel="나가기"
            onPress={async () => {
              try {
                allowExitRef.current = true;
                if (role === 'host' && roomId != null) {
                  await (ws as any)?.deleteRoom?.();
                } else if (role === 'guest' && roomId != null) {
                  await (ws as any)?.leaveRoom?.();
                }
              } catch {}
              try { router.replace('/community' as any); } catch {}
            }}
          >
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
                  params={params}
                  placeholderSources={[require('../../../assets/avatar_default.jpg')]}
                  opponentNickname={useWaitingStore((s) => s.opponentNickname)}
                  onOpenMonsterModal={() => { if (v === 'me') setModalVisible(true); }}
                  onOpenPersona={() => { if (v === 'me') router.push({ pathname: '/(stack)/community/persona-edit', params: { ...params } } as any); }}
                />
              ))
            }
          </View>
        </ScrollView>
        <WaitingFooter
          role={role}
          isDebate={false}
          canStart={canStart}
          joined={useWaitingStore((s) => s.joined) || joined}
          isReady={ready}
          joinSubmitting={false}
          readySubmitting={false}
          onHostEdit={() => { try { Alert.alert('안내', '설정 변경은 추후 연결 예정입니다.'); } catch {} }}
          onHostStart={async () => { try { await (ws as any)?.startGame?.(); } catch {} }}
          onGuestPress={async () => { try { await (ws as any)?.readyToggle?.({ ready: !ready }); } catch {} }}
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
            gender: ((params as any).pGender || '').toUpperCase() === 'FEMALE' || (params as any).pGender === '여' ? 'FEMALE' : 'MALE',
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
