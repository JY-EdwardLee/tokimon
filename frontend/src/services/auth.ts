import { postMultipart, buildImagePart, postJson, postFormUrlEncoded } from '../utils/api';

export type SignUpPayload = {
  id: string; // 사용자가 입력한 ID
  password: string;
  nickname: string;
  birthday: string; // YYYY.MM.DD
  gender: '여성' | '남성';
  avatarUri?: string | null;
};

export type SignUpResponse = {
  success: boolean;
  message?: string;
  data?: {
    userId: number;
    username: string;
    nickname: string;
    createdAt: string;
    accessToken: string;
    refreshToken: string;
    accessTokenExpiresAt?: string;
    refreshTokenExpiresAt?: string;
    tokenType?: string; // e.g., 'Bearer'
  };
  timestamp?: string;
};

export async function signUp(payload: SignUpPayload): Promise<SignUpResponse> {
  const { id, password, nickname, birthday, gender, avatarUri } = payload;

  // 엔드포인트 확정
  const path = '/auth/signup';

  // gender 매핑: 0 = 남성, 1 = 여성
  const genderCode = gender === '여성' ? 1 : 0;
  // 생일 포맷 변환: YYYY.MM.DD -> YYYY-MM-DD (replaceAll 호환성 고려)
  const birthDash = birthday.replace(/\./g, '-');

  // 개별 텍스트 파트로 전송: RN/Android 호환성이 가장 좋음
  const form = new FormData();
  (form as any).append('username', id);
  (form as any).append('password', password);
  (form as any).append('nickname', nickname);
  (form as any).append('birth', birthDash);
  (form as any).append('gender', String(genderCode));

  if (avatarUri) {
    (form as any).append('image', buildImagePart(avatarUri));
  }

  return postMultipart(path, form);
}

export type LoginResponse = SignUpResponse;

export async function login(username: string, password: string): Promise<LoginResponse> {
  const path = '/auth/login';
  // 백엔드 컨트롤러가 JSON 바디를 요구(consumes = application/json)하므로 JSON으로 전송
  return postJson(path, { username, password });
}

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
};

export type ChangePasswordResponse = {
  success: boolean;
  message?: string;
  timestamp?: string;
};

export async function changePassword(payload: ChangePasswordPayload): Promise<ChangePasswordResponse> {
  const path = '/auth/change-password';
  return postJson(path, payload);
}

export type UpdateProfilePayload = {
  nickname?: string;
  avatarUri?: string | null;
};

export type UpdateProfileResponse = {
  success: boolean;
  message?: string;
  data?: {
    userId: number;
    username: string;
    nickname: string;
    imageUrl?: string;
  };
  timestamp?: string;
};

export async function updateProfile(payload: UpdateProfilePayload): Promise<UpdateProfileResponse> {
  const path = '/auth/profile';
  
  const form = new FormData();
  
  if (payload.nickname) {
    (form as any).append('nickname', payload.nickname);
  }
  
  if (payload.avatarUri) {
    (form as any).append('image', buildImagePart(payload.avatarUri));
  }
  
  return postMultipart(path, form);
}

export type LogoutResponse = {
  success: boolean;
  message?: string;
  timestamp?: string;
};

export async function logout(): Promise<LogoutResponse> {
  const path = '/auth/logout';
  // 서버는 헤더의 Authorization 토큰으로 식별하므로 바디는 비워서 전송
  return postJson(path, {});
}
