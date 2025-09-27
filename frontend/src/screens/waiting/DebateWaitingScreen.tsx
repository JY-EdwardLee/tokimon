import React from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions, ScrollView, BackHandler } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMyMonsters } from '../../hooks/useMyMonsters';
import { MyMonster } from '../../services/monsters';
import { ParticipantCard } from '../../components/ParticipantCard';
import { WaitingFooter } from '../../components/WaitingFooter';
import { TopInsetBackground } from '../../components/common/TopInsetBackground';
import { useCommunityRoomWS } from '../../hooks/useCommunityRoomWS';
import { useWebSocket } from '../../providers/WebSocketProvider';
import { Platform, ToastAndroid, Alert } from 'react-native';
import { useMonstersStore } from '../../stores/monstersStore';
import { useWaitingStore } from '../../stores/waitingStore';
import { useDebateWaiting } from '../../hooks/waiting/useDebateWaiting';
import { MonsterSelectModal, MonsterItem } from '../../components/MonsterSelectModal';
import { getUserData } from '../../utils/authStorage';

export const DebateWaitingScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<any>();
  const { width } = useWindowDimensions();
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));
  const allowExitRef = React.useRef(false);
  const { onGameStarted } = useDebateWaiting();
  const { addTopicListener } = useWebSocket();
  // 현재 로그인 유저 ID (WS updatedBy 판별 보조)
  const currentUserIdRef = React.useRef<number | undefined>(undefined);
  React.useEffect(() => {
    (async () => {
      try {
        const ud = await getUserData();
        if (ud && typeof ud.userId === 'number') currentUserIdRef.current = ud.userId;
      } catch {}
    })();
  }, []);

  const { myMonsters, selectedUserMonsterId, setSelectedUserMonsterId, load: loadMonsters } = useMyMonsters(
    React.useMemo(() => {
      const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
      const n = raw != null ? Number(raw) : NaN;
      return Number.isFinite(n) ? n : undefined;
    }, [params])
  );

  const mySelectedMonster = React.useMemo(() => {
    if (!myMonsters || myMonsters.length === 0) return undefined;
    const fromId = selectedUserMonsterId != null ? myMonsters.find((m: MyMonster) => m.userMonsterId === selectedUserMonsterId) : undefined;
    return fromId || myMonsters[0];
  }, [myMonsters, selectedUserMonsterId]);

  // 목록이 비어있다면 최초 한 번 로드하여 '내 몬스터'가 즉시 표시되도록 함
  React.useEffect(() => {
    if (!myMonsters || myMonsters.length === 0) {
      try { (loadMonsters as any)?.(); } catch {}
    }
  }, [myMonsters, loadMonsters]);

  // 즉시 파생 폴백: params에서 myType/myLevel/myName을 파생해 첫 렌더에도 이미지가 뜨도록 함
  const myFromParamsDerived = React.useMemo(() => {
    try {
      const tRaw = (params as any).myType; const lRaw = (params as any).myLevel; const nRaw = (params as any).myName;
      const t = tRaw != null ? Number(tRaw) : undefined;
      const l = lRaw != null ? Number(lRaw) : undefined;
      const n = nRaw != null ? String(nRaw) : undefined;
      if (t != null || l != null || n) {
        return { type: t, level: (l as any) ?? 1, monsterName: n } as any;
      }
    } catch {}
    return undefined;
  }, [params]);

  const role: 'host' | 'guest' = useWaitingStore((s) => s.role);
  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId ?? (params as any).roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  }, [params]);
  const setRole = useWaitingStore((s) => s.setRole);
  const zsSetRoomId = useWaitingStore((s) => s.setRoomId);
  const setDebateInfo = useWaitingStore((s) => s.setDebateInfo);
  const opponentFromZs = useMonstersStore((s) => s.opponent);
  const myFromStore = useMonstersStore((s) => s.my);
  const zsSetMy = useMonstersStore((s) => s.setMy);
  const zsSetOpp = useMonstersStore((s) => s.setOpponent);
  const ready = useWaitingStore((s) => s.ready);
  const canStart = useWaitingStore((s) => s.canStart);
  const joined = useWaitingStore((s) => s.joined);
  const setReady = useWaitingStore((s) => s.setReady);
  const setCanStart = useWaitingStore((s) => s.setCanStart);

  // 게스트 입장: JOIN REST 응답으로부터 전달된 params(opp*)로 상대 몬스터를 시드
  React.useEffect(() => {
    if (role !== 'guest') return;
    try {
      const opp = useMonstersStore.getState().opponent;
      if (opp && (opp.type != null || opp.monsterName)) return; // 이미 설정됨
      const tRaw = (params as any).oppType;
      const lRaw = (params as any).oppLevel;
      const nRaw = (params as any).oppMonsterName;
      const t = tRaw != null && !Number.isNaN(Number(tRaw)) ? Number(tRaw) : undefined;
      const l = lRaw != null && !Number.isNaN(Number(lRaw)) ? Number(lRaw) : undefined;
      const n = nRaw != null ? String(nRaw) : undefined;
      if (t != null || l != null || n) {
        zsSetOpp({ type: t, level: l, monsterName: n });
        try { console.log('[DEBATE][GUEST][seed-opponent-from-join-params]', { type: t, level: l, monsterName: n }); } catch {}
      }
    } catch {}
  }, [role, (params as any)?.oppType, (params as any)?.oppLevel, (params as any)?.oppMonsterName, zsSetOpp]);

  // 몬스터 변경 모달 상태 및 아이템 매핑
  const [modalVisible, setModalVisible] = React.useState(false);
  const items: MonsterItem[] = React.useMemo(() => {
    return (myMonsters || []).map((m) => ({
      id: m.userMonsterId as number,
      name: m.monsterName || `몬스터 ${m.userMonsterId}`,
      type: m.type,
      level: m.level,
      imageUrl: undefined,
    }));
  }, [myMonsters]);

  React.useEffect(() => {
    try {
      const pr = (params as any)?.role;
      if (pr === 'host' || pr === 'guest') {
        setRole(pr);
        return;
      }
      // params에 역할이 없으면, 기존 waitingStore의 값을 사용 (기본 guest로 덮어쓰지 않음)
      const wsRole = useWaitingStore.getState()?.role as ('host'|'guest'|undefined);
      if (wsRole === 'host' || wsRole === 'guest') setRole(wsRole);
    } catch {}
  }, [params, setRole]);

  React.useEffect(() => {
    try { zsSetRoomId(roomId as any); } catch {}
  }, [roomId, zsSetRoomId]);

  // 호스트가 방을 막 생성한 경우: 토론 정보 세팅, 내 몬스터 시드, 상대는 비워두기
  React.useEffect(() => {
    if (role !== 'host') return;
    try {
      const topicTitle = (params as any).topicTitle as (string | undefined);
      const positionA = (params as any).positionA as (string | undefined);
      const positionB = (params as any).positionB as (string | undefined);
      const hostPosition = (params as any).hostPosition as ('A' | 'B' | undefined);
      if (topicTitle || positionA || positionB || hostPosition) {
        setDebateInfo({ topic: topicTitle, positionA, positionB, hostPosition });
      }
    } catch {}
  }, [role, params, setDebateInfo]);

  // 내 몬스터 선택을 Zustand의 my로 반영 (호스트/게스트 동일하게 표시용)
  React.useEffect(() => {
    if (!mySelectedMonster) return;
    try {
      zsSetMy({ type: mySelectedMonster.type, level: mySelectedMonster.level, monsterName: mySelectedMonster.monsterName });
      console.log('[DEBATE][MY][seed-from-selection]', { type: mySelectedMonster.type, level: mySelectedMonster.level, monsterName: mySelectedMonster.monsterName });
    } catch {}
  }, [mySelectedMonster, zsSetMy]);

  // 파라미터 폴백으로 my 시드 (라우팅 직전 params에 myType/myLevel/myName을 담아두었음)
  React.useEffect(() => {
    if (myFromStore && (myFromStore.type != null)) return;
    try {
      const tRaw = (params as any).myType; const lRaw = (params as any).myLevel; const nRaw = (params as any).myName;
      const t = tRaw != null ? Number(tRaw) : undefined;
      const l = lRaw != null ? Number(lRaw) : undefined;
      const n = nRaw != null ? String(nRaw) : undefined;
      if (t != null || l != null || n) {
        zsSetMy({ type: t, level: (l as any) ?? 1, monsterName: n });
        console.log('[DEBATE][MY][seed-from-params]', { type: t, level: l, monsterName: n });
      }
    } catch {}
  }, [params, myFromStore, zsSetMy]);

  // 호스트 최초 진입 시 1회만 opponent 초기화 (이후에는 유지)
  const didInitialHostClearRef = React.useRef(false);
  React.useEffect(() => {
    if (role !== 'host') return;
    if (didInitialHostClearRef.current) return;
    try {
      useMonstersStore.getState().setOpponent(undefined);
    } catch {}
    didInitialHostClearRef.current = true;
  }, [role]);
  const rawA = (params as any).positionA as string | undefined;
  const rawB = (params as any).positionB as string | undefined;
  const hostPos = (params as any).hostPosition as ('A' | 'B' | undefined);

  let myLabel: string = '';
  let oppLabel: string = '';
  if (rawA && rawB && hostPos) {
    if (role === 'host') {
      myLabel = hostPos === 'A' ? rawA : rawB;
      oppLabel = hostPos === 'A' ? rawB : rawA;
    } else {
      myLabel = hostPos === 'A' ? rawB : rawA;
      oppLabel = hostPos === 'A' ? rawA : rawB;
    }
  }

  const showToast = React.useCallback((message: string) => {
    if (!message) return;
    if (Platform.OS === 'android') {
      try { ToastAndroid.show(message, ToastAndroid.SHORT); } catch {}
    } else {
      try { console.log('[TOAST]', message); } catch {}
    }
  }, []);

  const ws = useCommunityRoomWS(roomId ?? undefined, {
    enabled: roomId != null,
    onMessage: (msg) => {
      try { console.log('[DEBATE][WS][RECV]', { type: msg?.type, payload: (msg as any)?.payload, raw: msg }); } catch {}
      switch (msg?.type) {
        case 'READY_TOGGLED': {
          const ready = msg?.payload?.ready === true;
          const userName = msg?.payload?.userName as string | undefined;
          showToast(`${userName || '참가자'}: ${ready ? '준비 완료' : '준비 해제'}`);
          try {
            const cs = msg?.payload?.canStart;
            setReady(ready);
            if (typeof cs === 'boolean') setCanStart(cs);
          } catch {}
          break;
        }
        case 'PARTICIPANT_JOINED': {
          const currentPlayers = msg?.payload?.currentPlayers;
          const maxPlayers = msg?.payload?.maxPlayers;
          const userName = msg?.payload?.userName as string | undefined;
          showToast(`${userName || '참가자'} 입장 (${currentPlayers ?? ''}/${maxPlayers ?? 2})`);
          try {
            const payloadAny = (msg as any)?.payload || {};
            // 1) 신규 스펙: allParticipants 맵 사용
            const all = payloadAny.allParticipants as (Record<string, any> | undefined);
            if (all && typeof all === 'object') {
              // 내 userId를 아직 모르면 잘못된 상대 매핑이 될 수 있으므로 스킵
              const entries = Object.values(all) as any[];
              if (!currentUserIdRef.current || entries.length < 2) {
                try { console.log('[DEBATE][WS][JOIN] skip allParticipants sync until userId is loaded'); } catch {}
              } else {
              for (const item of entries) {
                const t = item?.type != null ? Number(item.type) : (item?.monsterType != null ? Number(item.monsterType) : undefined);
                const l = item?.level != null ? Number(item.level) : (item?.monsterLevel != null ? Number(item.monsterLevel) : undefined);
                const n = item?.monsterName != null ? String(item.monsterName) : (item?.name != null ? String(item.name) : undefined);
                const uid = item?.userId as (number | undefined);
                if (t != null || l != null || n) {
                  const store = useMonstersStore.getState();
                  if (uid && currentUserIdRef.current && uid === currentUserIdRef.current) {
                    store.setMy({ type: t, level: l, monsterName: n });
                  } else {
                    store.setOpponent({ type: t, level: l, monsterName: n });
                  }
                }
              }
              }
            } else {
              // 2) 구 스펙: participant 단일 객체 사용
              const p = payloadAny.participant || {};
              const t = p?.type != null ? Number(p.type) : (p?.monsterType != null ? Number(p.monsterType) : undefined);
              const l = p?.level != null ? Number(p.level) : (p?.monsterLevel != null ? Number(p.monsterLevel) : undefined);
              const n = p?.monsterName != null ? String(p.monsterName) : (p?.name != null ? String(p.name) : undefined);
              if (t != null || l != null || n) {
                const store = useMonstersStore.getState();
                if (role === 'guest') store.setMy({ type: t, level: l, monsterName: n });
                else store.setOpponent({ type: t, level: l, monsterName: n });
                try {
                  const patch: any = {};
                  if (t != null) patch.oppType = String(t);
                  if (l != null) patch.oppLevel = String(l);
                  if (n) patch.oppMonsterName = String(n);
                  if (Object.keys(patch).length > 0) router.setParams(patch as any);
                } catch {}
                try { console.log('[DEBATE][WS][seed-bottom-card-from-join]', { type: t, level: l, monsterName: n, role }); } catch {}
              }
            }
          } catch {}
          break;
        }
        case 'PARTICIPANT_LEFT': {
          const remaining = msg?.payload?.remainingPlayers;
          const userName = msg?.payload?.userName as string | undefined;
          showToast(`${userName || '참가자'} 퇴장 (${remaining ?? ''}/2)`);
          // 상대가 나갔거나 아무도 없을 때는 상대 정보를 비움
          try { zsSetOpp(undefined); } catch {}
          break;
        }
        case 'ROOM_UPDATED': {
          try {
            const payloadAny = (msg as any)?.payload ?? {};
            const full = payloadAny?.fullRoomInfo ?? {};
            // 브로드캐스트 페이로드 기준으로만 최신화 (병합/participants/params 동기화 제거)
            const hostType = full.hostType ?? payloadAny.hostType;
            const hostLevel = full.hostLevel ?? payloadAny.hostLevel;
            const hostName = full.hostMonsterName ?? payloadAny.hostMonsterName;
            if (role === 'host') {
              try { zsSetMy({ type: hostType != null ? Number(hostType) : undefined, level: hostLevel != null ? Number(hostLevel) : undefined, monsterName: hostName != null ? String(hostName) : undefined }); } catch {}
            } else {
              try { zsSetOpp({ type: hostType != null ? Number(hostType) : undefined, level: hostLevel != null ? Number(hostLevel) : undefined, monsterName: hostName != null ? String(hostName) : undefined }); } catch {}
            }
          } catch {}
          break;
        }
        case 'PARTICIPANT_UPDATED': {
          try {
            const p = (msg as any)?.payload || {};
            const changes = p.changes || {};
            const full = p.fullRoomInfo || {};
            const updatedBy = p.updatedBy as (number | undefined);
            const hostUserId = full?.hostUserId;
            // 우선 allParticipants가 있으면 이를 기준으로 전체 동기화하여 슬롯 오배치를 방지
            try {
              const all = p.allParticipants as (Record<string, any> | undefined);
            if (all && typeof all === 'object') {
                const entries = Object.values(all) as any[];
                if (!currentUserIdRef.current || entries.length < 2) {
                  try { console.log('[DEBATE][WS][UPDATED] skip allParticipants sync until userId is loaded or peers<2'); } catch {}
                } else {
                  const store = useMonstersStore.getState();
                  for (const item of entries) {
                    const t = item?.type != null ? Number(item.type) : (item?.monsterType != null ? Number(item.monsterType) : undefined);
                    const l = item?.level != null ? Number(item.level) : (item?.monsterLevel != null ? Number(item.monsterLevel) : undefined);
                    const n = item?.monsterName != null ? String(item.monsterName) : (item?.name != null ? String(item.name) : undefined);
                    const uid = item?.userId as (number | undefined);
                    if (t != null || l != null || n) {
                      if (uid && currentUserIdRef.current && uid === currentUserIdRef.current) {
                        try { store.setMy({ type: t, level: l, monsterName: n }); } catch {}
                      } else {
                        try { store.setOpponent({ type: t, level: l, monsterName: n }); } catch {}
                      }
                    }
                  }
                  return; // 전체 동기화 완료: 아래 개별 변경 반영은 생략
                }
              }
            } catch {}
            // 브로드캐스트 페이로드(changes) 기준으로만 반영
            const type = changes.type != null ? Number(changes.type) : (changes.monsterType != null ? Number(changes.monsterType) : undefined);
            const levelRaw = changes.level != null ? Number(changes.level) : (changes.monsterLevel != null ? Number(changes.monsterLevel) : undefined);
            const level = levelRaw
            const name = changes.monsterName != null ? String(changes.monsterName) : (changes.name != null ? String(changes.name) : undefined);
            const changedIsHost = (typeof hostUserId === 'number' && typeof updatedBy === 'number') ? (updatedBy === hostUserId) : undefined;
            // 스펙: PARTICIPANT_UPDATED는 게스트가 수정할 때 발생. 호스트가 수정한 변경은 무시 (ROOM_UPDATED에서만 처리)
            if (changedIsHost === true) {
              break;
            } else if (changedIsHost === false) {
              if (role === 'host') { try { zsSetOpp({ type, level, monsterName: name }); } catch {} }
              else { try { zsSetMy({ type, level, monsterName: name }); } catch {} }
            } else {
              // hostUserId가 없는 페이로드: updatedBy 또는 senderId로 내/상대 분기
              const senderId = (msg as any)?.senderId as (number | undefined);
              const actorId = typeof updatedBy === 'number' ? updatedBy : (typeof senderId === 'number' ? senderId : undefined);
              if (actorId && currentUserIdRef.current) {
                if (actorId === currentUserIdRef.current) {
                  try { zsSetMy({ type, level, monsterName: name }); } catch {}
                } else {
                  try { zsSetOpp({ type, level, monsterName: name }); } catch {}
                }
              } else {
                // 최후의 수단: 역할 기반 보수적 처리 (게스트 변경 가정)
                if (role === 'host') { try { zsSetOpp({ type, level, monsterName: name }); } catch {} }
                else { try { zsSetMy({ type, level, monsterName: name }); } catch {} }
              }
            }
          } catch {}
          break;
        }
        case 'GAME_STARTED': {
          try { console.log('[DEBATE][WS] GAME_STARTED payload=', msg?.payload); } catch {}
          try {
            const opponent = useMonstersStore.getState().opponent;
            onGameStarted({
              params,
              role,
              roomId: roomId as number | null,
              mySelectedMonster,
              myMonsters,
              selectedUserMonsterId,
              opponentMonster: opponent,
              loadMonsters,
            });
          } catch {}
          break;
        }
        default:
          try { console.log('[DEBATE][WS] UNKNOWN message=', msg); } catch {}
          break;
      }
    },
  });

  // Android 하드웨어 백버튼 및 네비게이션 가드: 나가기 시 WS 처리 후 이동
  React.useEffect(() => {
    const backSub = BackHandler.addEventListener('hardwareBackPress', () => true);
    const sub = (router as any)?._navigation?.addListener?.('beforeRemove', (e: any) => {
      if (allowExitRef.current) return;
      e.preventDefault();
      try {
        Alert.alert('나가기', '대기방을 나가시겠어요?', [
          { text: '취소', style: 'cancel' },
          {
            text: '나가기',
            style: 'destructive',
            onPress: async () => {
              try {
                allowExitRef.current = true;
                if (role === 'host' && roomId != null) {
                  await (ws as any)?.deleteRoom?.();
                } else if (role === 'guest' && roomId != null) {
                  await (ws as any)?.leaveRoom?.();
                }
              } catch (e) {
                try { console.error('[DEBATE][beforeRemove]', e); } catch {}
              }
              try { router.replace('/community' as any); } catch {}
            },
          },
        ]);
      } catch (e) {
        try { console.error('[DEBATE][beforeRemove]', e); } catch {}
      }
    });
    return () => { try { backSub.remove(); sub && (router as any)?._navigation?.removeListener?.('beforeRemove', sub); } catch {} };
  }, [router, role, roomId, ws]);

  const categoryLabel = React.useMemo(() => {
    const cat = (params as any).category as string | undefined;
    if (cat) return cat;
    return '토론방';
  }, [params]);

  const roomTitle = React.useMemo(() => {
    const t = (params as any).title as string | undefined;
    if (t) return t;
    return '토론방';
  }, [params]);

  const cards = role === 'host' ? (['me','opponent'] as const) : (['opponent','me'] as const);
  const opponentPresent = React.useMemo(() => {
    const om = opponentFromZs;
    if (!om) return false;
    return (om.type != null) || !!om.monsterName;
  }, [opponentFromZs]);

  return (
    <View style={{ flex: 1 }}>
      <TopInsetBackground />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={{ paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 22 }} />
          <Text style={{ fontSize: 18, fontWeight: '900', color: '#111827' }}>{roomTitle}</Text>
          <Pressable
            accessibilityLabel="나가기"
            onPress={() => {
              try {
                Alert.alert(
                  '나가기',
                  role === 'host' ? '방장으로 나가면 방이 삭제됩니다. 계속하시겠어요?' : '대기방을 나가시겠어요?',
                  [
                    { text: '취소', style: 'cancel' },
                    {
                      text: role === 'host' ? '삭제하고 나가기' : '나가기',
                      style: 'destructive',
                      onPress: async () => {
                        try {
                          allowExitRef.current = true;
                          if (role === 'host' && roomId != null) {
                            await (ws as any)?.deleteRoom?.();
                          } else if (role === 'guest' && roomId != null) {
                            await (ws as any)?.leaveRoom?.();
                          }
                        } catch {}
                        try { router.replace('/community' as any); } catch {}
                      },
                    },
                  ],
                  { cancelable: true }
                );
              } catch {}
            }}
          >
            <Ionicons name="exit-outline" size={22} color="#1F2937" />
          </Pressable>
          
        </View>

        <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
          <View style={{ gap: 16, marginTop: 12 }}>
            {cards.map((v, idx) => (
              <ParticipantCard
                key={`card-${v}`}
                variant={v}
                isDebate={true}
                opponentPresent={opponentPresent}
                mySelectedMonster={v === 'me' ? (mySelectedMonster
                  || (myFromStore ? ({ type: myFromStore.type as any, level: (myFromStore.level as any) ?? 1, monsterName: myFromStore.monsterName } as any) : undefined)
                  || myFromParamsDerived) : undefined}
                monsterIdx={idx}
                imgSize={imgSize}
                myLabel={myLabel}
                oppLabel={oppLabel}
                params={params}
                placeholderSources={[require('../../../assets/avatar_default.jpg')]}
                opponentNickname={undefined}
                onOpenMonsterModal={() => { if (v === 'me') setModalVisible(true); }}
                onOpenPersona={() => {}}
              />
            ))}
          </View>
        </ScrollView>

        <WaitingFooter
          role={role}
          isDebate={true}
          canStart={canStart}
          joined={joined}
          isReady={ready}
          joinSubmitting={false}
          readySubmitting={false}
          onHostEdit={() => { try { Alert.alert('안내', '설정 변경은 추후 연결 예정입니다.'); } catch {} }}
          onHostStart={async () => { try { await (ws as any)?.startGame?.(); } catch {} }}
          onGuestPress={async () => { try { await (ws as any)?.readyToggle?.({ ready: !ready }); } catch {} }}
        />
        <MonsterSelectModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          title="몬스터 선택"
          items={items}
          selectedId={selectedUserMonsterId}
          onSelectId={(id) => { try { console.log('[DEBATE][MODAL][select-my-monster]', { id }); setSelectedUserMonsterId(id); } catch {} }}
          apiConfig={{
            roomId: Number(roomId || 0),
            role,
            isDebate: true,
            onPatched: (next) => { try { if (next) router.setParams(next as any); } catch {} },
          }}
          wsUpdateParticipant={async (update) => { try { await (ws as any)?.updateParticipant?.(update); } catch {} }}
          wsUpdateSettings={async (changes) => { try { await (ws as any)?.updateSettings?.(changes); } catch {} }}
        />
      </SafeAreaView>
    </View>
  );
};

export default DebateWaitingScreen;

const styles = StyleSheet.create({
});
