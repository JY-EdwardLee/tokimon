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
  // 백엔드가 @RequestParam으로 받는 경우 application/x-www-form-urlencoded가 가장 호환성이 좋습니다.
  return postFormUrlEncoded(path, { username, password });
}
