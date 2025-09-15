import { postJson, getJson, putJson } from '../utils/api';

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

