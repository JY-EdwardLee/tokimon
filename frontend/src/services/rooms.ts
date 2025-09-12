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
