import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, useWindowDimensions, Alert, BackHandler, ActivityIndicator, Platform, ToastAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { postJson, getJson } from '../../utils/api';
import { MyMonster } from '../../services/monsters';
import { MonsterSelectModal } from '../../components/MonsterSelectModal';
import { useCommunityRoomWS } from '../../hooks/useCommunityRoomWS';
import { getTopicByIdx } from '../../data/debateTopics';
import { useMyMonsters } from '../../hooks/useMyMonsters';
import { ParticipantCard } from '../../components/ParticipantCard';
import { WaitingFooter } from '../../components/WaitingFooter';
import { useDebateTopicListener } from '../../hooks/waiting/useDebateTopicListener';
import { useDatingTopicListener } from '../../hooks/waiting/useDatingTopicListener';
import { useDebateWaiting } from '../../hooks/waiting/useDebateWaiting';
import { useDatingWaiting } from '../../hooks/waiting/useDatingWaiting';
import { DebateWaitingInfo } from '../../components/waiting/DebateWaitingInfo';
import { TopInsetBackground } from '../../components/common/TopInsetBackground';
import { DatingWaitingInfo } from '../../components/waiting/DatingWaitingInfo';
import { useWaitingStore } from '../../stores/waitingStore';
import { useMonstersStore } from '../../stores/monstersStore';
import { useDatingStore } from '../../stores/datingStore';
import DebateWaitingScreen from './DebateWaitingScreen';
import DatingWaitingScreen from './DatingWaitingScreen';

export type WaitingScreenProps = {
  initialCategory?: string; // '토론방' | '소개팅' 등, params.category가 없을 때 기본값으로 사용
};

export const WaitingScreen: React.FC<WaitingScreenProps> = ({ initialCategory }) => {
  const router = useRouter();
  const navigation = useNavigation();
  const params = useLocalSearchParams<any>();

  // STEP 2: Early delegation based on roomType/category before any other hooks are used
  const roomTypeGuess = React.useMemo(() => {
    try {
      const rt = (params as any)?.roomType;
      if (typeof rt === 'string' && rt.length > 0) return rt.toUpperCase();
      const cat = (params as any)?.category;
      if (cat === '토론방' || cat === '1:1 토론배틀') return 'DEBATE';
      if (cat === '소개팅') return 'DATE';
      return undefined;
    } catch { return undefined; }
  }, [params]);

  if (roomTypeGuess === 'DEBATE') {
    return <DebateWaitingScreen />;
  }
  if (roomTypeGuess === 'DATE' || roomTypeGuess == null) {
    // Default to dating to avoid debate flicker
    return <DatingWaitingScreen {...params} />;
  }

  const monsterIdx = params.monsterIdx ? Number(params.monsterIdx) : 0;
  const { width } = useWindowDimensions();
  const imgSize = Math.min(120, Math.max(96, Math.floor(width * 0.28)));

  const showToast = React.useCallback((message: string) => {
    if (!message) return;
    if (Platform.OS === 'android') {
      try { ToastAndroid.show(message, ToastAndroid.SHORT); } catch {}
    } else {
      try { console.log('[TOAST]', message); } catch {}
    }
  }, []);

  const [modalVisible, setModalVisible] = React.useState(false);

  const { myMonsters, selectedUserMonsterId, setSelectedUserMonsterId, loading: loadingMonsters, load: loadMonsters } = useMyMonsters(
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

  // Mirror my monster info into route params for full symmetry with opponent (without URL)
  React.useEffect(() => {
    try {
      const mine = mySelectedMonster;
      if (!mine) return;
      const patch: any = {};
      if (mine.type != null) patch.myType = String(mine.type);
      if (mine.level != null) patch.myLevel = String(mine.level);
      if (mine.monsterName) patch.myMonsterName = String(mine.monsterName);
      if (Object.keys(patch).length > 0) router.setParams(patch as any);
    } catch {}
  }, [mySelectedMonster, router]);

  const rawCategoryParam = (params as any).category as (string | undefined);
  const roomTypeParam = (params as any).roomType as (string | undefined);
  const category = React.useMemo(() => {
    const cat = rawCategoryParam ? String(rawCategoryParam) : undefined;
    if (cat) return cat;
    const rt = roomTypeParam ? String(roomTypeParam).toUpperCase() : undefined;
    if (rt === 'DEBATE') return '토론방';
    if (rt === 'DATE') return '소개팅';
    if (rt === 'GOSSIP') return '뒷담화';
    // fallback: use initialCategory if provided, otherwise default to 소개팅 for dating flow
    // IMPORTANT: do NOT default to debate; prefer '소개팅' to prevent isDebate flicker
    return initialCategory && initialCategory !== '1:1 토론배틀' ? initialCategory : '소개팅';
  }, [rawCategoryParam, roomTypeParam, initialCategory]);
  const isDebate = React.useMemo(() => {
    const rt = roomTypeParam ? String(roomTypeParam).toUpperCase() : undefined;
    if (rt) return rt === 'DEBATE';
    return category === '1:1 토론배틀' || category === '토론방';
  }, [roomTypeParam, category]);

  const rawA = (params as any).positionA as string | undefined;
  const rawB = (params as any).positionB as string | undefined;
  const hostPos = (params as any).hostPosition as ('A' | 'B' | undefined);
  const role = (params as any).role === 'host' ? 'host' : 'guest';
  let myLabel: string;
  let oppLabel: string;
  if (isDebate && rawA && rawB && hostPos) {
    if (role === 'host') {
      myLabel = hostPos === 'A' ? rawA : rawB;
      oppLabel = hostPos === 'A' ? rawB : rawA;
    } else {
      myLabel = hostPos === 'A' ? rawB : rawA;
      oppLabel = hostPos === 'A' ? rawA : rawB;
    }
  } else {
    if (isDebate) {
      myLabel = '';
      oppLabel = '';
    } else {
      const g = (params as any).pGender as string | undefined;
      const my = g === '여' || g === '여자' ? '여자' : g === '남' || g === '남자' ? '남자' : undefined;
      myLabel = my ?? '여자';
      oppLabel = my === '여자' ? '남자' : '여자';
    }
  }

  const isReady = (params as any).ready === '1';
  const roomId = React.useMemo(() => {
    const raw = (params as any).roomId ?? (params as any).roomIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  }, [params]);

  const paramUserMonsterId = React.useMemo(() => {
    const raw = (params as any).userMonsterId ?? (params as any).monsterIdx;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : undefined;
  }, [params]);

  const [joinSubmitting, setJoinSubmitting] = React.useState(false);
  const [readySubmitting, setReadySubmitting] = React.useState(false);
  const [joined, setJoined] = React.useState<boolean>(() => {
    try {
      const j = (params as any)?.joined;
      return j === '1' || j === 1 || j === true;
    } catch { return false; }
  });
  const [exiting, setExiting] = React.useState(false);
  const allowExitRef = React.useRef(false);
  const beforeRemoveUnsubRef = React.useRef<null | (() => void)>(null);
  const exitPendingRef = React.useRef(false);
  const exitTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const debateStartedRef = React.useRef(false);
  const lastGameStartRef = React.useRef<number | null>(null);
  const pendingDebateErrorTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [starting, setStarting] = React.useState(false);
  const startingTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [opponentNickname, setOpponentNickname] = React.useState<string | undefined>(undefined);
  const [opponentMonster, setOpponentMonster] = React.useState<{ monsterName?: string; type?: number; level?: number; imageUrl?: string | null } | undefined>(undefined);
  const [debateInfo, setDebateInfo] = React.useState<{ topic?: string; positionA?: string; positionB?: string; hostPosition?: 'A'|'B'|string | undefined; mode?: 'user_guided'|'monster_free'|string | undefined }>({});

  // Zustand waiting store mirror (non-destructive)
  const { setRoomId: zsSetRoomId, setRole: zsSetRole, setOpponentNickname: zsSetOppNick, setOpponentMonster: zsSetOppMon, setDebateInfo: zsSetDebateInfo, setStarting: zsSetStarting, setJoined: zsSetJoined } = useWaitingStore();
  React.useEffect(() => { zsSetRoomId(roomId); }, [roomId]);
  React.useEffect(() => { zsSetRole(role); }, [role]);
  React.useEffect(() => { zsSetOppNick(opponentNickname); }, [opponentNickname]);
  React.useEffect(() => { zsSetOppMon(opponentMonster); }, [opponentMonster]);
  React.useEffect(() => { if (debateInfo && typeof debateInfo === 'object') zsSetDebateInfo(debateInfo as any); }, [debateInfo]);
  React.useEffect(() => { zsSetStarting(starting); }, [starting]);
  React.useEffect(() => { zsSetJoined(joined); }, [joined]);

  // Sync monsters to global store (my/opponent) for consistent cross-screen usage
  const { setMy: zsSetMyMonster, setOpponent: zsSetOppMonster } = useMonstersStore();
  React.useEffect(() => {
    const mine = mySelectedMonster;
    if (mine) {
      zsSetMyMonster({
        type: mine.type,
        level: mine.level,
        monsterName: (mine as any).monsterName,
        imageUrl: (mine as any).imageUrl ?? undefined,
      });
    }
  }, [mySelectedMonster]);
  React.useEffect(() => {
    const opp = opponentMonster;
    if (opp) {
      zsSetOppMonster({
        type: opp.type,
        level: opp.level,
        monsterName: opp.monsterName,
        imageUrl: opp.imageUrl ?? undefined,
      });
    }
  }, [opponentMonster]);

  // Dating store: sync only when not debate (GUARDED to avoid infinite loops)
  const {
    setRoomId: dsSetRoomId,
    setRole: dsSetRole,
    setJoined: dsSetJoined,
    setStarting: dsSetStarting,
    setMyProfile: dsSetMyProfile,
    setPartnerNickname: dsSetPartnerNickname,
    setMeetingTheme: dsSetMeetingTheme,
  } = useDatingStore();
  const dsRoomId = useDatingStore((s) => s.roomId);
  const dsRole = useDatingStore((s) => s.role);
  const dsJoined = useDatingStore((s) => s.joined);
  const dsStarting = useDatingStore((s) => s.starting);
  const dsPartnerNick = useDatingStore((s) => s.partnerNickname);
  const { hobby: dsHobby, values: dsValues, job: dsJob, age: dsAge, gender: dsGender } = useDatingStore((s) => s.myProfile);

  React.useEffect(() => {
    if (isDebate) return;
    if (roomId !== dsRoomId) dsSetRoomId(roomId);
  }, [isDebate, roomId, dsRoomId, dsSetRoomId]);
  React.useEffect(() => {
    if (isDebate) return;
    if (role !== dsRole) dsSetRole(role);
  }, [isDebate, role, dsRole, dsSetRole]);
  React.useEffect(() => {
    if (isDebate) return;
    if (joined !== dsJoined) dsSetJoined(joined);
  }, [isDebate, joined, dsJoined, dsSetJoined]);
  React.useEffect(() => {
    if (isDebate) return;
    if (starting !== dsStarting) dsSetStarting(starting);
  }, [isDebate, starting, dsStarting, dsSetStarting]);
  React.useEffect(() => {
    if (isDebate) return;
    const rawGender = (params as any).pGender as (string | undefined);
    const up = rawGender ? String(rawGender).toUpperCase() : undefined;
    const gender = up === 'FEMALE' || up === '여' ? 'FEMALE' : up === 'MALE' || up === '남' ? 'MALE' : undefined;
    const ageRaw = (params as any).pAge;
    const age = ageRaw != null && !Number.isNaN(Number(ageRaw)) ? Number(ageRaw) : undefined;
    const next = {
      hobby: (params as any).pHobby as (string | undefined),
      values: (params as any).pValues as (string | undefined),
      job: (params as any).pJob as (string | undefined),
      age,
      gender: gender as any,
    } as const;
    const changed =
      next.hobby !== dsHobby ||
      next.values !== dsValues ||
      next.job !== dsJob ||
      next.age !== dsAge ||
      next.gender !== dsGender;
    if (changed) dsSetMyProfile(next);
  }, [isDebate, (params as any).pHobby, (params as any).pValues, (params as any).pJob, (params as any).pAge, (params as any).pGender, dsHobby, dsValues, dsJob, dsAge, dsGender, dsSetMyProfile]);
  React.useEffect(() => {
    if (isDebate) return;
    if (opponentNickname !== dsPartnerNick) dsSetPartnerNickname(opponentNickname);
  }, [isDebate, opponentNickname, dsPartnerNick, dsSetPartnerNickname]);

  const { onGameStarted: onDebateStarted } = useDebateWaiting();
  const { onGameStarted: onDatingStarted } = useDatingWaiting();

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
  }, []);

  const effectiveRoomId = React.useMemo(() => {
    const id = roomId ?? undefined;
    try { console.log('[WAITING] effectiveRoomId =', id); } catch {}
    return id;
  }, [roomId]);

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
            showToast(`${userName || '상대'} 입장 (${currentPlayers ?? ''}/${maxPlayers ?? 2})`);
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
                  const monTypeRaw = pick.type != null ? Number(pick.type) : (pick.monsterType != null ? Number(pick.monsterType) : undefined);
                  const monType = Number.isFinite(monTypeRaw as number) ? (monTypeRaw as number) : undefined;
                  const monLevel = pick.level != null ? Number(pick.level) : undefined;
                  if (monName || monType != null || monLevel != null) {
                    setOpponentMonster({ monsterName: monName, type: monType, level: monLevel });
                    // 초기 opp* 파라미터를 비어있을 때만 세팅하고, 이후 UPDATE에서 최신값으로 덮어씁니다.
                    try {
                      const cur: any = latestParamsRef.current || {};
                      const patch: any = {};
                      if (monType != null && cur.oppType == null) patch.oppType = String(monType);
                      // 타입 정보가 전혀 없을 때(알 등), 초기 oppType을 1로 기본 세팅
                      if (patch.oppType == null && cur.oppType == null) patch.oppType = '1';
                      if (monLevel != null && cur.oppLevel == null) patch.oppLevel = String(monLevel);
                      if (monName && cur.oppMonsterName == null) patch.oppMonsterName = String(monName);
                      if (Object.keys(patch).length > 0) router.setParams(patch as any);
                    } catch {}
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
            showToast(`${userName || '참가자'} 퇴장 (${remaining ?? ''}/2)`);
            setOpponentNickname(undefined);
            setOpponentMonster(undefined);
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
              try {
                console.log('[WAITING][ws][ROOM_UPDATED][recv]', {
                  type: msg?.type,
                  roomId: msg?.roomId,
                  payload: msg?.payload,
                });
              } catch {}
            } catch {}
            const raw = (msg as any)?.payload?.changes ?? (msg as any)?.payload ?? {};
            const full = (msg as any)?.payload?.fullRoomInfo ?? {};
            const nextParams: any = {};
            if (raw.roomTitle != null) nextParams.title = String(raw.roomTitle);
            if (raw.roomDetail != null) nextParams.roomDetail = String(raw.roomDetail);
            if (raw.isPrivate != null) nextParams.isPrivate = raw.isPrivate ? '1' : '0';
            if (raw.meetingThemeIdx != null) {
              const idx = Number(raw.meetingThemeIdx);
              nextParams.meetingThemeIdx = String(idx);
              const name = idx === 1 ? '카페' : idx === 2 ? '레스토랑' : idx === 3 ? '술집' : idx === 4 ? '공원' : undefined;
              if (name) nextParams.meetingTheme = name;
            }
            if (raw.hostMonstersIdx != null) {
              const hm = Number(raw.hostMonstersIdx);
              if (Number.isFinite(hm)) {
                nextParams.userMonsterId = String(hm);
                if (role === 'host') setSelectedUserMonsterId(hm);
              }
            }
            if (nextParams.userMonsterId == null && full.hostMonsterId != null) {
              const hm2 = Number(full.hostMonsterId);
              if (Number.isFinite(hm2)) {
                nextParams.userMonsterId = String(hm2);
                if (role === 'host') setSelectedUserMonsterId(hm2);
              }
            }
            if (raw.debateMode != null) {
              const dm = String(raw.debateMode).toUpperCase();
              nextParams.debateMode = dm;
              nextParams.mode = dm === 'USER_CHOICE' ? 'user_guided' : 'monster_free';
            }
            if (raw.topicSelectionType != null) {
              const ts = String(raw.topicSelectionType).toUpperCase();
              nextParams.topicSelectionType = ts;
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
            const p = (raw as any).hostCharacterProfile || (raw as any).characterProfile || (raw as any).profile;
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
                const posA = (dt as any).positionA;
                const posB = (dt as any).positionB;
                if (posA && nextParams.positionA == null) nextParams.positionA = String(posA);
                if (posB && nextParams.positionB == null) nextParams.positionB = String(posB);
              }
              if (nextParams.topic == null && (full as any)?.topicTitle) {
                nextParams.topic = String((full as any).topicTitle);
              }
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
            try {
              if (Object.keys(nextParams).length > 0) {
                try { console.log('[WAITING][ws][ROOM_UPDATED][apply]', nextParams); } catch {}
                setParamsIfChanged(nextParams);
                setDebateInfo((prev) => ({
                  topic: (nextParams as any).topic ?? prev.topic,
                  positionA: (nextParams as any).positionA ?? prev.positionA,
                  positionB: (nextParams as any).positionB ?? prev.positionB,
                  hostPosition: (nextParams as any).hostPosition ?? prev.hostPosition,
                  mode: (nextParams as any).mode ?? prev.mode,
                }));
                showToast('방 설정이 업데이트되었습니다');
              } else {
                try { console.log('[WAITING][ws][ROOM_UPDATED][noop] no applicable fields'); } catch {}
              }
            } catch {}

            // Overwrite opp* from ROOM_UPDATED snapshot when available (authoritative latest)
            try {
              const all = (msg as any)?.payload?.allParticipants;
              if (all && typeof all === 'object') {
                const hostUserId = (full as any)?.hostUserId ?? (msg as any)?.payload?.fullRoomInfo?.hostUserId;
                const values = Object.values(all as any) as any[];
                const hostEntry = values.find((v: any) => v && (v.userId === hostUserId || v.isHost === true));
                const oppEntry = values.find((v: any) => v && v !== hostEntry);
                const iAmHost = role === 'host';
                const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
                if (oppEntryFinal) {
                  const t = (oppEntryFinal.type != null ? Number(oppEntryFinal.type) : (oppEntryFinal.monsterType != null ? Number(oppEntryFinal.monsterType) : undefined));
                  const l = (oppEntryFinal.level != null ? Number(oppEntryFinal.level) : (oppEntryFinal.monsterLevel != null ? Number(oppEntryFinal.monsterLevel) : undefined));
                  const n = (oppEntryFinal.monsterName ?? oppEntryFinal.name);
                  const patch: any = {};
                  if (t != null && !Number.isNaN(t)) patch.oppType = String(t);
                  if (l != null && !Number.isNaN(l)) patch.oppLevel = String(l);
                  if (n) patch.oppMonsterName = String(n);
                  // Default type to 1 if missing and current params also have no oppType
                  try {
                    const cur: any = latestParamsRef.current || {};
                    if (patch.oppType == null && (cur.oppType == null || cur.oppType === '')) {
                      patch.oppType = '1';
                    }
                  } catch {}
                  if (Object.keys(patch).length > 0) {
                    try { console.log('[WAITING][ws][ROOM_UPDATED][opp* override]', patch); } catch {}
                    router.setParams(patch as any);
                    // Mirror into stores
                    setOpponentMonster({
                      type: t,
                      level: l,
                      monsterName: n,
                    });
                    zsSetOppMonster({
                      type: t,
                      level: l,
                      monsterName: n,
                    });
                  }
                }
              } else {
                // No participants map present: fallback to host* fields for guest
                const hostType = (full as any)?.hostType;
                const hostLevel = (full as any)?.hostLevel;
                const hostMonsterName = (full as any)?.hostMonsterName;
                const isGuest = role === 'guest';
                if (isGuest && (hostType != null || hostLevel != null || hostMonsterName)) {
                  setOpponentMonster({
                    type: hostType != null ? Number(hostType) : undefined,
                    level: hostLevel != null ? Number(hostLevel) : undefined,
                    monsterName: hostMonsterName ? String(hostMonsterName) : undefined,
                    imageUrl: undefined,
                  });
                  zsSetOppMonster({
                    type: hostType != null ? Number(hostType) : undefined,
                    level: hostLevel != null ? Number(hostLevel) : undefined,
                    monsterName: hostMonsterName ? String(hostMonsterName) : undefined,
                    imageUrl: undefined,
                  });
                }
              }
            } catch {}
            break;
          }
          case 'PARTICIPANT_UPDATED': {
            try {
              const updatedBy = (msg as any)?.payload?.updatedBy;
              const all = (msg as any)?.payload?.allParticipants;
              try {
                console.log('[WAITING][ws][PARTICIPANT_UPDATED][recv]', {
                  roomId: msg?.roomId,
                  updatedBy,
                  payload: msg?.payload,
                });
              } catch {}
              if (all && typeof all === 'object') {
                const entry = all[String(updatedBy)] || all[updatedBy];
                const nick = entry?.userNickname || entry?.nickname || undefined;
                if (nick) setOpponentNickname(String(nick));
                if (entry && (entry.monsterName || entry.monsterId)) {
                  setOpponentMonster((prev) => ({
                    ...prev,
                    monsterName: entry.monsterName || prev?.monsterName,
                  }));
                  try {
                    const patch2: any = {};
                    if (entry.monsterName) patch2.oppMonsterName = String(entry.monsterName);
                    if (entry.type != null || entry.monsterType != null) patch2.oppType = String(entry.type ?? entry.monsterType);
                    if (entry.level != null || entry.monsterLevel != null) patch2.oppLevel = String(entry.level ?? entry.monsterLevel);
                    // 타입 정보가 누락된 UPDATE(알 등)인 경우, 현재 파라미터에 oppType이 없다면 기본값 1 적용
                    try {
                      const cur: any = latestParamsRef.current || {};
                      if (patch2.oppType == null && (cur.oppType == null || cur.oppType === '')) {
                        patch2.oppType = '1';
                      }
                    } catch {}
                    if (Object.keys(patch2).length > 0) router.setParams(patch2 as any);
                  } catch {}
                }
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
                      try {
                        const patch3: any = {};
                        if (other.monsterName) patch3.oppMonsterName = String(other.monsterName);
                        if (other.type != null || other.monsterType != null) patch3.oppType = String(other.type ?? other.monsterType);
                        if (other.level != null || other.monsterLevel != null) patch3.oppLevel = String(other.level ?? other.monsterLevel);
                        // 타입 정보가 누락된 UPDATE(알 등)인 경우, 현재 파라미터에 oppType이 없다면 기본값 1 적용
                        try {
                          const cur: any = latestParamsRef.current || {};
                          if (patch3.oppType == null && (cur.oppType == null || cur.oppType === '')) {
                            patch3.oppType = '1';
                          }
                        } catch {}
                        if (Object.keys(patch3).length > 0) router.setParams(patch3 as any);
                      } catch {}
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
            if (exitPendingRef.current) {
              exitPendingRef.current = false;
              setExiting(false);
              if (exitTimeoutRef.current) { clearTimeout(exitTimeoutRef.current); exitTimeoutRef.current = null; }
            }
            try { router.replace('/community' as any); } catch { try { router.back(); } catch {} }
            break;
          }
          case 'GAME_STARTED': {
            lastGameStartRef.current = Date.now();
            setStarting(true);
            if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} startingTimeoutRef.current = null; }
            if (pendingDebateErrorTimeoutRef.current) { clearTimeout(pendingDebateErrorTimeoutRef.current); pendingDebateErrorTimeoutRef.current = null; }
            if (isDebate) {
              if (debateStartedRef.current) { break; }
              debateStartedRef.current = true;
              (async () => {
                try {
                  // Mirror my/opp into route params immediately
                  const patch: any = {};
                  const mine = mySelectedMonster;
                  const opp = opponentMonster;
                  if (mine) {
                    if (mine.type != null) patch.myType = String(mine.type);
                    if (mine.level != null) patch.myLevel = String(mine.level);
                    if (mine.monsterName) patch.myMonsterName = String(mine.monsterName);
                  }
                  if (opp) {
                    if ((opp as any).type != null) patch.oppType = String((opp as any).type);
                    if ((opp as any).level != null) patch.oppLevel = String((opp as any).level);
                    if ((opp as any).monsterName) patch.oppMonsterName = String((opp as any).monsterName);
                  }
                  // If opponent info is missing, fetch room detail once
                  const needOpp = !opp || (opp && (opp.type == null || opp.level == null));
                  if (needOpp && roomId != null) {
                    try {
                      const resp: any = await getJson<any>(`/community/rooms/${roomId}/detail`);
                      const d = resp?.data ?? resp;
                      const full = d || {};
                      const participants: any[] = (() => {
                        const all = (full as any).participants || (full as any).allParticipants;
                        if (all && typeof all === 'object') return Object.values(all as any) as any[];
                        if (Array.isArray(all)) return all as any[];
                        return [] as any[];
                      })();
                      const hostUserId = (full as any).hostUserId;
                      const hostEntry = participants.find((v: any) => v?.userId === hostUserId || v?.isHost === true);
                      const oppEntry = participants.find((v: any) => v && v !== hostEntry);
                      const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
                      const pickLevel = (e: any) => (e?.level != null ? Number(e.level) : (e?.monsterLevel != null ? Number(e.monsterLevel) : undefined));
                      const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
                      const pickImage = (e: any) => (e?.imageUrl ?? e?.image ?? e?.thumbnailUrl ?? e?.avatarUrl ?? undefined);
                      const iAmHost = role === 'host';
                      const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
                      if (oppEntryFinal) {
                        const ot = pickType(oppEntryFinal); if (ot != null) patch.oppType = String(ot);
                        const ol = pickLevel(oppEntryFinal); if (ol != null) patch.oppLevel = String(ol);
                        const on = pickName(oppEntryFinal); if (on) patch.oppMonsterName = String(on);
                        const oi = pickImage(oppEntryFinal); if (oi) patch.oppImageUrl = String(oi);
                      }
                    } catch {}
                  }
                  if (Object.keys(patch).length > 0) {
                    try { router.setParams(patch as any); } catch {}
                  }
                  // short delay to allow params propagation
                  await new Promise((r) => setTimeout(r, 150));
                } catch {}
                onDebateStarted({
                  params,
                  role,
                  roomId,
                  mySelectedMonster,
                  myMonsters,
                  selectedUserMonsterId,
                  opponentMonster,
                  loadMonsters,
                });
              })();
            } else {
              onDatingStarted({ params });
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

  useDebateTopicListener(effectiveRoomId, {
    enabled: true,
    lastGameStartRef,
    pendingDebateErrorTimeoutRef,
    startingTimeoutRef,
    setStarting,
    showToast,
  });

  useDatingTopicListener(effectiveRoomId, {
    enabled: true,
    lastGameStartRef,
    pendingErrorTimeoutRef: pendingDebateErrorTimeoutRef,
    startingTimeoutRef,
    setStarting,
    showToast,
  });

  React.useEffect(() => {
    // no-op: keep explicit user action for readiness
  }, [role, joined, effectiveRoomId]);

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
    const password = (params as any).password ? String((params as any).password) : undefined;
    if (isDebate) {
      return { participantMonstersIdx, ...(password ? { password } : {}) };
    }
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
      if (!payload.participantMonstersIdx) {
        Alert.alert('안내', '입장할 몬스터를 선택하거나 보유 몬스터를 먼저 생성해주세요.');
        return;
      }
      const resp = await postJson<any>(`/community/rooms/${roomId}/join`, payload);
      try { console.log('[WAITING][join] success'); } catch {}
      try {
        const d = resp?.data ?? resp?.data?.data ?? undefined;
        if (d) {
          const nextCategory = mapCategoryLabel(d.roomType) || category;
          const themeLabel = mapMeetingThemeLabel(d.meetingTheme);
          router.setParams({
            roomIdx: String(d.roomIdx ?? roomId),
            title: d.roomTitle ?? params.title ?? '',
            category: nextCategory,
            topic: d.topicTitle ?? params.topic ?? undefined,
            positionA: d.positionA ?? (params as any).positionA ?? undefined,
            positionB: d.positionB ?? (params as any).positionB ?? undefined,
            hostPosition: d.hostPosition ?? (params as any).hostPosition ?? undefined,
            meetingTheme: themeLabel ?? (params as any).meetingTheme ?? undefined,
            canStart: String(d.canStart ?? ''),
            currentPlayers: String(d.currentPlayers ?? ''),
            maxPlayers: String(d.maxPlayers ?? ''),
            gameStatus: d.gameStatus ?? '',
          } as any);
          setDebateInfo({
            topic: d.topicTitle ?? (params as any).topic,
            positionA: d.positionA ?? (params as any).positionA,
            positionB: d.positionB ?? (params as any).positionB,
            hostPosition: d.hostPosition ?? (params as any).hostPosition,
            mode: (params as any).mode,
          });
          // 소개팅: 스토어에 테마/상대 닉네임 즉시 반영
          try {
            if (!isDebate) {
              if (themeLabel) dsSetMeetingTheme && dsSetMeetingTheme(themeLabel as any);
              if (d.hostNickname && role === 'guest') {
                setOpponentNickname(String(d.hostNickname));
                dsSetPartnerNickname(String(d.hostNickname));
              }
            }
          } catch {}

          // 게스트: 참가자 스냅샷을 기다리지 않고, JOIN 응답의 host*로 상대 몬스터를 먼저 시드(즉시 렌더)
          try {
            if (!isDebate && role === 'guest') {
              const hostType = d.hostType != null ? Number(d.hostType) : undefined;
              const hostLevelRaw = d.hostLevel != null ? Number(d.hostLevel) : undefined;
              const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
              const hostName = d.hostMonsterName ? String(d.hostMonsterName) : undefined;
              if (hostType != null || hostLevel != null || hostName) {
                setOpponentMonster({ type: hostType, level: hostLevel, monsterName: hostName, imageUrl: undefined });
                try {
                  console.log('[WAITING][JOIN][seed-opponent-from-host*]', { type: hostType, level: hostLevel, monsterName: hostName });
                } catch {}
              }
            }
          } catch {}

          // Mirror opponent info from join response for guest (or when available)
          try {
            const full: any = d;
            const participants: any[] = (() => {
              const all = full?.participants || full?.allParticipants;
              if (all && typeof all === 'object') return Object.values(all as any) as any[];
              if (Array.isArray(all)) return all as any[];
              return [] as any[];
            })();
            const hostUserId = full?.hostUserId ?? full?.hostId;
            const hostEntry = participants.find((v: any) => v?.userId === hostUserId || v?.isHost === true);
            const oppEntry = participants.find((v: any) => v && v !== hostEntry);
            const iAmHost = role === 'host';
            const oppEntryFinal = iAmHost ? oppEntry : hostEntry;
            const pickType = (e: any) => (e?.type != null ? Number(e.type) : (e?.monsterType != null ? Number(e.monsterType) : undefined));
            const pickLevel = (e: any) => (e?.level != null ? Number(e.level) : (e?.monsterLevel != null ? Number(e.monsterLevel) : undefined));
            const pickName = (e: any) => (e?.monsterName ?? e?.name ?? undefined);
            const patch: any = {};
            if (oppEntryFinal) {
              const ot = pickType(oppEntryFinal);
              const olRaw = pickLevel(oppEntryFinal);
              const ol = (olRaw === 0 ? 1 : olRaw);
              const on = pickName(oppEntryFinal);
              if (ot != null) patch.oppType = String(ot);
              if (ol != null) patch.oppLevel = String(ol);
              if (on) patch.oppMonsterName = String(on);
            }
            if (Object.keys(patch).length > 0) {
              try { router.setParams(patch as any); } catch {}
              setOpponentMonster({
                monsterName: patch.oppMonsterName ?? opponentNickname,
                type: patch.oppType != null ? Number(patch.oppType) : undefined,
                level: patch.oppLevel != null ? Number(patch.oppLevel) : undefined,
              });
              try {
                console.log('[WAITING][JOIN][opponent-from-participants]', {
                  type: patch.oppType != null ? Number(patch.oppType) : undefined,
                  level: patch.oppLevel != null ? Number(patch.oppLevel) : undefined,
                  monsterName: patch.oppMonsterName,
                  imageUrl: patch.oppImageUrl,
                });
              } catch {}
            } else {
              // participants가 없거나 비어있는 경우: host* 필드 사용 (게스트 입장 시)
              if (role === 'guest' && (d.hostType != null || d.hostLevel != null || d.hostMonsterName)) {
                const hostType = d.hostType != null ? Number(d.hostType) : undefined;
                const hostLevelRaw = d.hostLevel != null ? Number(d.hostLevel) : undefined;
                const hostLevel = hostLevelRaw === 0 ? 1 : hostLevelRaw;
                const hostName = d.hostMonsterName ? String(d.hostMonsterName) : undefined;
                setOpponentMonster({ type: hostType, level: hostLevel, monsterName: hostName, imageUrl: undefined });
                try {
                  console.log('[WAITING][JOIN][opponent-from-host*]', {
                    type: hostType,
                    level: hostLevel,
                    monsterName: hostName,
                  });
                } catch {}
              }
            }
          } catch {}
        }
      } catch (e) {
        try { console.log('[WAITING][join] setParams error:', e); } catch {}
      }
      setJoined(true);
    } catch (e: any) {
      try { console.log('[WAITING][join] error:', e?.status, e?.message, e?.data); } catch {}
      const msg = String(e?.message || '').toLowerCase();
      if (e?.status === 409 || msg.includes('이미 참가') || msg.includes('already')) {
        try { console.log('[WAITING][join] treat as success (already joined)'); } catch {}
        setJoined(true);
        const needsDetail = (() => {
          try {
            const p: any = params;
            const di = debateInfo as any;
            if (!p?.title) return true;
            if (!p?.currentPlayers || !p?.maxPlayers) return true;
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
              if (d.topicTitle != null) next.topic = String(d.topicTitle);
              if (d.positionA != null) next.positionA = String(d.positionA);
              if (d.positionB != null) next.positionB = String(d.positionB);
              if (d.hostPosition != null) next.hostPosition = String(d.hostPosition).toUpperCase();
              if (Object.keys(next).length > 0) router.setParams(next as any);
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

  const fetchedRef = React.useRef(false);
  useFocusEffect(
    React.useCallback(() => {
      fetchedRef.current = false;
      const run = async () => {
        if (fetchedRef.current) return;
        fetchedRef.current = true;
        try { await loadMonsters(); } catch {}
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

  useFocusEffect(
    React.useCallback(() => {
      // Removed legacy syncRoom API call to GET /community/rooms/{roomId} (nonexistent).
      // Keep effect as no-op to preserve dependencies and lifecycle expectations.
      return () => {};
    }, [roomId, role, category])
  );

  React.useEffect(() => {
    if (!modalVisible) return;
    if (myMonsters.length > 0) return;
    loadMonsters().catch(() => {});
  }, [modalVisible, myMonsters.length, loadMonsters]);

  async function handleExit() {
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
        // ignore
      }
    } else {
      goHome();
    }
  }

  const cards = React.useMemo<Array<'me' | 'opponent'>>(() => (role === 'host' ? ['me', 'opponent'] : ['opponent', 'me']), [role]);
  const currentPlayers = React.useMemo(() => {
    const raw = (params as any)?.currentPlayers;
    const n = raw != null ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : 1;
  }, [params]);
  const opponentPresent = React.useMemo(() => {
    if (currentPlayers >= 2) return true;
    // If we already have opponent info (e.g., from JOIN host* or ROOM_UPDATED), treat as present
    const om = opponentMonster;
    if (!om) return false;
    return (om.type != null) || !!om.imageUrl || !!om.monsterName;
  }, [currentPlayers, opponentMonster]);

  // Debug: log effective opponent presence and snapshot of opponent monster
  React.useEffect(() => {
    try {
      console.log('[WAITING][render][opponentPresent]', {
        currentPlayers,
        opponentPresent,
        opponentMonster,
        role,
        cards,
      });
    } catch {}
  }, [currentPlayers, opponentPresent, opponentMonster, role, cards]);

  const placeholderSources = React.useMemo(() => [
    require('../../../assets/avatar_default.jpg'),
  ], []);

  useFocusEffect(
    React.useCallback(() => {
      const backSub = BackHandler.addEventListener('hardwareBackPress', () => true);
      const unsubscribe = navigation.addListener('beforeRemove', (e: any) => {
        if (allowExitRef.current) return;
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
    <>
      {/* 상태바 뒤 배경색을 실제로 깔아줌 (edge-to-edge 대응) */}
      <TopInsetBackground backgroundColor={'#EEF2FF'} />
      <SafeAreaView style={{ flex: 1 }}>
      <LinearGradient colors={['#EEF2FF', '#F8FAFF']} style={{ flex: 1 }}>
        <View style={styles.container}>
          <View style={styles.headerRow}>
            <Text style={styles.title} numberOfLines={1}>
              {(params as any).title || (isDebate ? '토론방' : '소개팅')}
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

          <ScrollView contentContainerStyle={{ paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            <View style={styles.infoBox}>
              {isDebate ? (
                <DebateWaitingInfo debateInfo={debateInfo} params={params} />
              ) : (
                <DatingWaitingInfo params={params} mapMeetingThemeLabel={mapMeetingThemeLabel} />
              )}
            </View>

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
                onOpenMonsterModal={() => setModalVisible(true)}
                onOpenPersona={() => {
                  router.push({ pathname: '/(stack)/community/persona-edit', params: { ...params } } as any);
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
              onOpenMonsterModal={() => setModalVisible(true)}
              onOpenPersona={() => {
                router.push({ pathname: '/(stack)/community/persona-edit', params: { ...params } } as any);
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
                  pathname: '/(stack)/community/debate-settings',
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
                  pathname: '/(stack)/community/dating-settings',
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
                setStarting(true);
                if (startingTimeoutRef.current) { try { clearTimeout(startingTimeoutRef.current); } catch {} }
                startingTimeoutRef.current = setTimeout(() => {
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

          {exiting && (
            <View style={styles.exitOverlay} pointerEvents="auto">
              <View style={styles.exitBox}>
                <ActivityIndicator size="large" color="#111827" />
                <Text style={{ marginTop: 10, color: '#111827', fontWeight: '700' }}>나가는 중...</Text>
              </View>
            </View>
          )}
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
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#1F2937', fontSize: 20, fontWeight: '900' },
  subTitle: { color: '#6B7280', marginTop: 2 },
  infoBox: { backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' },
  infoText: { color: '#1F2937' },
  exitOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  exitBox: { backgroundColor: '#fff', borderRadius: 12, padding: 16, alignItems: 'center' },
});
