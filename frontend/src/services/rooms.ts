import { postJson } from '../utils/api';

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
  return postJson<CreateCommunityRoomResponse>(COMMUNITY_ROOMS_PATH, payload);
}
