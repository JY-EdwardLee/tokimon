import { postJson, getJson, putJson } from '../utils/api';
import { deleteJson } from '../utils/api';

// Request body spec
export type CreateMonsterRequest = {
  monsterName: string; // 몬스터 이름 (예: "백꿍")
  callName: string;    // 호칭 (예: "웅니")
  speechStyle: number; // 말투 코드 (예: 1)
  trait: string;       // 특성 (예: "밝고 귀여움")
};

// 서버 공통 래핑 응답 형태를 따르는 경우를 가정
export type CreateMonsterResponse = {
  success: boolean;
  message: string | null;
  data?: {
    monsterIdx?: number;
    monsterName?: string;
    callName?: string;
    speechStyle?: number;
    trait?: string;
    // 기타 서버에서 내려줄 수 있는 필드들
    [key: string]: any;
  };
  timestamp?: string;
};

const MONSTERS_PATH = '/monsters'; // baseURL에 /api 포함되어 있음

export async function createMonster(payload: CreateMonsterRequest): Promise<CreateMonsterResponse> {
  return postJson<CreateMonsterResponse>(MONSTERS_PATH, payload);
}

// ------------------------------
// GET: 내 몬스터 전체 조회
// Endpoint: /api/monsters/ (baseURL에 /api 포함)
// ------------------------------

export type MyMonster = {
  userMonsterId: number;
  monsterName: string;
  type: number;
  level: number;
  isRepcharacter: boolean;
  createdAt: string;
};

export type MyMonstersResponse = {
  success: boolean;
  message: string | null;
  data: MyMonster[];
  timestamp: string;
};

export async function getMyMonsters(): Promise<MyMonstersResponse> {
  // 일부 서버는 트레일링 슬래시에 민감할 수 있으므로 '/monsters' 사용
  return getJson<MyMonstersResponse>(`${MONSTERS_PATH}`);
}

// ------------------------------
// PUT: 대표 몬스터 설정
// Endpoint: /api/monsters/{userMonsterId}/representative
// Request body 없음 → 빈 객체 전송
// ------------------------------

export type SetRepresentativeResponse = {
  success: boolean;
  message: string | null;
  data?: any;
  timestamp?: string;
};

export async function setRepresentative(userMonsterId: number): Promise<SetRepresentativeResponse> {
  try {
    const resp = await putJson<SetRepresentativeResponse>(`${MONSTERS_PATH}/${userMonsterId}/representative`, {});
    // 일부 서버는 204 No Content를 반환할 수 있음 → 이 경우 resp가 비어 있어도 성공으로 간주
    if (resp && typeof resp === 'object' && 'success' in resp) {
      return resp as SetRepresentativeResponse;
    }
    return { success: true, message: null } as SetRepresentativeResponse;
  } catch (e) {
    throw e;
  }
}

// ------------------------------
// GET: 몬스터 상세 조회
// Endpoint: /api/monsters/{userMonsterId}
// ------------------------------

export type MonsterDetailData = {
  monsterName: string;
  level: number;
  speechStyle: number;
  affection: number;
  wins: number;
  defeats: number;
  createdAt: string;
};

export type MonsterDetailResponse = {
  success: boolean;
  message: string;
  data: MonsterDetailData;
  timestamp: string;
};

export async function getMonsterDetail(userMonsterId: number): Promise<MonsterDetailResponse> {
  return getJson<MonsterDetailResponse>(`${MONSTERS_PATH}/${userMonsterId}`);
}

// ------------------------------
// PUT: 몬스터 정보 수정
// Endpoint: /api/monsters/{userMonsterId}
// ------------------------------

export type UpdateMonsterRequest = {
  monsterName?: string;
  speechStyle?: number;
};

export type UpdateMonsterResponse = {
  success: boolean;
  message: string;
  data?: {
    userMonsterId: number;
    monsterName: string;
    speechStyle: number;
    updatedAt: string;
  };
  timestamp?: string;
};

export async function updateMonster(userMonsterId: number, payload: UpdateMonsterRequest): Promise<UpdateMonsterResponse> {
  return putJson<UpdateMonsterResponse>(`${MONSTERS_PATH}/${userMonsterId}`, payload);
}

// ------------------------------
// DELETE: 몬스터 삭제
// Endpoint: /api/monsters/{userMonsterId}
// Response: 성공 시 갱신된 내 몬스터 목록이 data로 옴 (화면에선 별도 사용 안함)
// ------------------------------

export type DeleteMonsterResponse = {
  success: boolean;
  message: string | null;
  data?: MyMonster[];
  timestamp?: string;
};

export async function deleteMonster(userMonsterId: number): Promise<DeleteMonsterResponse> {
  return deleteJson<DeleteMonsterResponse>(`${MONSTERS_PATH}/${userMonsterId}`);
}

