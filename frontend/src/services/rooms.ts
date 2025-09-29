import { postJson } from '../utils/api';
import { useMonstersStore } from '../stores/monstersStore';
import { useWaitingStore } from '../stores/waitingStore';

export type DebateMode = 'monster_free' | 'user_guided';

export type CreateDebateRoomPayload = {
  title: string;
  description?: string;
  isPrivate?: boolean;
  password?: string;
  monsterIdx?: number;
  topic?: string;
  topicMode?: 'manual' | 'random';
  mode: DebateMode;
};

export type CreateRoomResponse = {
  success: boolean;
  message?: string;
  data?: {
    roomId: string | number;
  };
};

// NOTE: 백엔드 엔드포인트는 실제 서버 스펙에 맞춰 수정하세요
const DEBATE_CREATE_PATH = '/rooms/debate';

export async function createDebateRoom(payload: CreateDebateRoomPayload): Promise<CreateRoomResponse> {
  return postJson<CreateRoomResponse>(DEBATE_CREATE_PATH, payload);
}

function seedOpponentFromJoin(envelope: JoinRoomEnvelope | any) {
  try {
    const d: any = envelope?.data ?? envelope;
    if (!d || typeof d !== 'object') return;
    const hostType = d.hostType != null ? Number(d.hostType) : undefined;
    const hostLevel = d.hostLevel != null ? Number(d.hostLevel) : undefined;
    const hostMonsterName = d.hostMonsterName ? String(d.hostMonsterName) : undefined;
    const hostNickname = d.hostNickname ? String(d.hostNickname) : undefined;
    if (hostType != null || hostLevel != null || hostMonsterName) {
      useMonstersStore.getState().setOpponent({ type: hostType, level: hostLevel, monsterName: hostMonsterName });
      useWaitingStore.getState().setOpponentMonster({ type: hostType, level: hostLevel, monsterName: hostMonsterName });
      if (hostNickname) useWaitingStore.getState().setOpponentNickname(hostNickname);
      try { console.log('[API][joinCommunityRoom][seed-opponent]', { type: hostType, level: hostLevel, monsterName: hostMonsterName }); } catch {}
    }
  } catch {}
}

// ------------------------------
// Join Community Room
// POST /api/community/rooms/{roomId}/join
// ------------------------------

export type JoinRoomInnerData = {
  success: boolean;
  message: string | null;
  roomIdx: number;
  participantId: number | null;
  joinedAt: string;
  gameStatus: string; // e.g., 'WAITING'
  currentPlayers: number;
  maxPlayers: number;
  canStart: boolean;
  roomTitle: string;
  roomType: 'DEBATE' | 'DATE' | 'GOSSIP';
  topicTitle: string | null;
  positionA: string | null;
  positionB: string | null;
  hostPosition: 'A' | 'B' | null;
  meetingTheme: string | null; // e.g., 'cafe'
};

export type JoinRoomEnvelope = {
  success: boolean;
  message: string | null;
  data: JoinRoomInnerData | null;
  timestamp: string;
};

export type JoinDateRoomRequest = {
  participantMonstersIdx: number;
  password?: string;
  characterProfile: {
    hobby: string;
    values: string;
    job: string;
    age: number;
    gender: 'MALE' | 'FEMALE';
  };
};

export type JoinDebateRoomRequest = {
  participantMonstersIdx: number;
  password?: string;
};

export async function joinCommunityRoom(
  roomId: number,
  payload: JoinDateRoomRequest | JoinDebateRoomRequest
): Promise<JoinRoomEnvelope> {
  const base = '/community/rooms';
  const path = `${base}/${roomId}/join`;
  try {
    try { console.log('[API][joinCommunityRoom] POST', path, JSON.stringify(payload)); } catch {}
    const res = await postJson<JoinRoomEnvelope>(path, payload as any);
    try { seedOpponentFromJoin(res); } catch {}
    return res;
  } catch (e: any) {
    const status = e?.status;
    try { console.log('[API][joinCommunityRoom][ERROR]', status, e?.message); } catch {}
    if (status !== 500) throw e;

    // RETRY #1: participantMonstersIdx -> participantMonsterId (단수 + Id)
    try {
      const alt1: any = JSON.parse(JSON.stringify(payload));
      if (alt1.participantMonstersIdx != null && alt1.participantMonsterId == null) {
        alt1.participantMonsterId = alt1.participantMonstersIdx;
      }
      try { console.log('[API][joinCommunityRoom][RETRY1] participantMonsterId'); } catch {}
      const res1 = await postJson<JoinRoomEnvelope>(path, alt1);
      try { seedOpponentFromJoin(res1); } catch {}
      return res1;
    } catch (e1: any) {
      try { console.log('[API][joinCommunityRoom][RETRY1][ERROR]', e1?.status, e1?.message); } catch {}
    }

    // RETRY #2: participantMonstersIdx -> participantMonsterIdx (단수형)
    try {
      const alt2: any = JSON.parse(JSON.stringify(payload));
      if (alt2.participantMonstersIdx != null && alt2.participantMonsterIdx == null) {
        alt2.participantMonsterIdx = alt2.participantMonstersIdx;
        delete alt2.participantMonstersIdx;
      }
      try { console.log('[API][joinCommunityRoom][RETRY2] participantMonsterIdx'); } catch {}
      const res2 = await postJson<JoinRoomEnvelope>(path, alt2);
      try { seedOpponentFromJoin(res2); } catch {}
      return res2;
    } catch (e2: any) {
      try { console.log('[API][joinCommunityRoom][RETRY2][ERROR]', e2?.status, e2?.message); } catch {}
    }

    // RETRY #3: characterProfile 평탄화
    try {
      const alt3: any = JSON.parse(JSON.stringify(payload));
      if (alt3.characterProfile && typeof alt3.characterProfile === 'object') {
        const prof = alt3.characterProfile;
        delete alt3.characterProfile;
        for (const k of Object.keys(prof)) {
          if (alt3[k] == null) alt3[k] = prof[k];
        }
      }
      try { console.log('[API][joinCommunityRoom][RETRY3] flattened profile'); } catch {}
      const res3 = await postJson<JoinRoomEnvelope>(path, alt3);
      try { seedOpponentFromJoin(res3); } catch {}
      return res3;
    } catch (e3: any) {
      try { console.log('[API][joinCommunityRoom][RETRY3][ERROR]', e3?.status, e3?.message); } catch {}
    }

    throw e;
  }
}

// ------------------------------
// Community Room Create (새 API)
// POST /api/community/rooms  -> baseURL에 /api가 포함되어 있어 path는 '/community/rooms'
// ------------------------------

// 커뮤니티 타입: 1=DEBATE(토론방), 2=DATE(소개팅방), 3=GOSSIP(뒷담방)
export type CommunityType = 1 | 2 | 3;

// 토론방 추가 정보 - 서버 스펙의 대소문자를 그대로 사용
export type DebateTopicSelectionType = 'DIRECT' | 'RANDOM';
export type DebateModeServer = 'MONSTER_FREE' | 'USER_CHOICE';
export type DebateHostPosition = 'A' | 'B';

export type DebateAdditionalInfoDirect = {
  debateMode: DebateModeServer; // 'MONSTER_FREE' | 'USER_CHOICE'
  topicSelectionType: 'DIRECT';
  debateTopicIdx: number; // DIRECT일 때 필수
  hostPosition: DebateHostPosition;
};

export type DebateAdditionalInfoRandom = {
  debateMode: DebateModeServer; // 'MONSTER_FREE' | 'USER_CHOICE'
  topicSelectionType: 'RANDOM';
  hostPosition: DebateHostPosition;
};

// 소개팅방 추가 정보
export type GenderType = 'MALE' | 'FEMALE';
export type MeetingProfile = {
  hobby: string;
  values: string;
  job: string;
  age: number;
  gender: GenderType;
};

export type MeetingAdditionalInfo = {
  meetingThemeIdx: number;
  hostCharacterProfile: MeetingProfile;
};

// 공통 요청 필드
type BaseCreateRoomRequest = {
  communityType: CommunityType; // 1|2|3
  roomTitle: string;
  isPrivate: boolean;
  password?: string;
  hostMonstersIdx: number;
  roomDetail: string;
};

// 카테고리별 요청 바디
export type CreateDebateRoomDirectRequest = BaseCreateRoomRequest & {
  communityType: 1;
  additionalInfo: DebateAdditionalInfoDirect;
};

export type CreateDebateRoomRandomRequest = BaseCreateRoomRequest & {
  communityType: 1;
  additionalInfo: DebateAdditionalInfoRandom;
};

export type CreateGossipRoomRequest = BaseCreateRoomRequest & {
  communityType: 3;
  additionalInfo: null;
};

export type CreateDateRoomRequest = BaseCreateRoomRequest & {
  communityType: 2;
  additionalInfo: MeetingAdditionalInfo;
};

export type CreateCommunityRoomRequest =
  | CreateDebateRoomDirectRequest
  | CreateDebateRoomRandomRequest
  | CreateGossipRoomRequest
  | CreateDateRoomRequest;

// 응답 타입
export type CommunityRoomType = 'DEBATE' | 'DATE' | 'GOSSIP';

export type CreateCommunityRoomResponse = {
  success: boolean;
  message: string | null;
  data: {
    roomIdx: number;
    roomType: CommunityRoomType;
    message: string; // "~가 성공적으로 생성되었습니다."
    roomTitle: string; // 방 제목 (신규)
    debateRoomIdx: number | null;
    meetingRoomIdx: number | null;
    // 카테고리에 따라 달라지는 필드들 (없으면 null)
    topicTitle: string | null; // 토론 주제 제목 (DEBATE 전용)
    positionA: string | null;  // 토론 입장 A (DEBATE 전용)
    positionB: string | null;  // 토론 입장 B (DEBATE 전용)
    hostPosition: DebateHostPosition | null; // 'A' | 'B' (DEBATE 전용)
    meetingTheme: string | null; // 소개팅 테마 (DATE 전용)
  };
  timestamp: string; // ISO string
};

const COMMUNITY_ROOMS_PATH = '/community/rooms';

export async function createCommunityRoom(
  payload: CreateCommunityRoomRequest
): Promise<CreateCommunityRoomResponse> {
  try {
    try { console.log('[API][createCommunityRoom] POST', COMMUNITY_ROOMS_PATH, JSON.stringify(payload)); } catch {}
    const res = await postJson<CreateCommunityRoomResponse>(COMMUNITY_ROOMS_PATH, payload);
    try { console.log('[API][createCommunityRoom] OK', JSON.stringify(res)); } catch {}
    return res;
  } catch (e: any) {
    try { console.log('[API][createCommunityRoom][ERROR]', e?.status, e?.message, JSON.stringify(e?.data)); } catch {}
    // 서버 호환성 대응: 500인 경우 대체 키/케이싱으로 한 번 더 시도
    const status = e?.message;
    console.log('[API][createCommunityRoom][ERROR] status', status);
    if (status === 500) {
      try {
        const alt: any = JSON.parse(JSON.stringify(payload));
        // communityType 숫자를 문자열 roomType으로 병기
        const mapType: any = { 1: 'DEBATE', 2: 'DATE', 3: 'GOSSIP' };
        if (typeof (alt as any).communityType === 'number' && mapType[(alt as any).communityType]) {
          alt.roomType = mapType[(alt as any).communityType];
        }
        // hostMonstersIdx -> hostMonsterId 병기 (호출부에서도 넣지만 안전망)
        if (alt.hostMonstersIdx != null && alt.hostMonsterId == null) alt.hostMonsterId = alt.hostMonstersIdx;
        // topicSelectionType/ debateMode 케이스 정규화 (일부 서버 소문자 요구 대비)
        if (alt.additionalInfo) {
          if (typeof alt.additionalInfo.topicSelectionType === 'string') {
            alt.additionalInfo.topicSelectionType = String(alt.additionalInfo.topicSelectionType).toUpperCase();
          }
          if (typeof alt.additionalInfo.debateMode === 'string') {
            alt.additionalInfo.debateMode = String(alt.additionalInfo.debateMode).toUpperCase();
          }
        }
        try { console.log('[API][createCommunityRoom][RETRY] with alt payload', JSON.stringify(alt)); } catch {}
        const res2 = await postJson<CreateCommunityRoomResponse>(COMMUNITY_ROOMS_PATH, alt);
        try { console.log('[API][createCommunityRoom][RETRY][OK]', JSON.stringify(res2)); } catch {}
        return res2;
      } catch (e2) {
        try { console.log('[API][createCommunityRoom][RETRY][ERROR]', (e2 as any)?.status, (e2 as any)?.message); } catch {}
        // 2차 대안: additionalInfo 필드를 평탄화하여 루트로 전송
        try {
          const alt2: any = JSON.parse(JSON.stringify(payload));
          if (alt2.additionalInfo && typeof alt2.additionalInfo === 'object') {
            const extra = alt2.additionalInfo;
            delete alt2.additionalInfo;
            for (const k of Object.keys(extra)) {
              if (alt2[k] == null) alt2[k] = extra[k];
            }
          }
          // 동일한 보조 키 유지
          const mapType: any = { 1: 'DEBATE', 2: 'DATE', 3: 'GOSSIP' };
          if (typeof (alt2 as any).communityType === 'number' && mapType[(alt2 as any).communityType]) {
            alt2.roomType = mapType[(alt2 as any).communityType];
          }
          if (alt2.hostMonstersIdx != null && alt2.hostMonsterId == null) alt2.hostMonsterId = alt2.hostMonstersIdx;
          try { console.log('[API][createCommunityRoom][RETRY2] with flattened payload', JSON.stringify(alt2)); } catch {}
          const res3 = await postJson<CreateCommunityRoomResponse>(COMMUNITY_ROOMS_PATH, alt2);
          try { console.log('[API][createCommunityRoom][RETRY2][OK]', JSON.stringify(res3)); } catch {}
          return res3;
        } catch (e3) {
          try { console.log('[API][createCommunityRoom][RETRY2][ERROR]', (e3 as any)?.status, (e3 as any)?.message); } catch {}
          // 3차 대안: 스웨거 예시 스키마에 맞춘 최소 필드만 전송
          try {
            const p: any = payload as any;
            const minimal: any = {
              communityType: p.communityType,
              roomTitle: p.roomTitle,
              isPrivate: !!p.isPrivate,
              roomDetail: p.roomDetail ?? '',
              hostMonstersIdx: p.hostMonstersIdx,
              additionalInfo: {},
            };
            if (p.password && p.isPrivate) minimal.password = p.password;
            try { console.log('[API][createCommunityRoom][RETRY3] with minimal payload', JSON.stringify(minimal)); } catch {}
            const res4 = await postJson<CreateCommunityRoomResponse>(COMMUNITY_ROOMS_PATH, minimal);
            try { console.log('[API][createCommunityRoom][RETRY3][OK]', JSON.stringify(res4)); } catch {}
            return res4;
          } catch (e4) {
            throw e4;
          }
        }
      }
    }
    throw e;
  }
}
