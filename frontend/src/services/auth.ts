import { postMultipart, buildImagePart, postJson, postFormUrlEncoded, postMultipartViaFetch, getJson, getJsonPublic, putMultipartViaFetch } from '../utils/api';
import { getTokens, setTokens } from '../utils/authStorage';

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

export type CheckUsernameResponse = {
  success: boolean;
  message?: string;
  data?: {
    username: string;
    available: boolean;
  };
  timestamp?: string;
};

export async function checkUsername(username: string): Promise<CheckUsernameResponse> {
  // 백엔드 BASE_URL은 utils/api.ts에서 "/api" 포함으로 설정되어 있으므로 여기서는 "/auth/..." 경로만 전달합니다.
  // 사양: GET /api/auth/check-username?username=xxx
  const path = '/auth/check-username';
  try {
    console.log('[Auth][checkUsername][request]', path, { username });
  } catch {}
  // 공개 엔드포인트이므로 토큰/인터셉터 없이 호출
  const resp = await getJsonPublic<CheckUsernameResponse>(path, { username });
  try {
    console.log('[Auth][checkUsername][response]', resp);
  } catch {}
  return resp;
}

export type CheckNicknameResponse = {
  success: boolean;
  message?: string;
  data?: {
    nickname: string;
    available: boolean;
  };
  timestamp?: string;
};

export async function checkNickname(nickname: string): Promise<CheckNicknameResponse> {
  // 사양: GET /api/auth/check-nickname?nickname=xxx
  const path = '/auth/check-nickname';
  try {
    console.log('[Auth][checkNickname][request]', path, { nickname });
  } catch {}
  const resp = await getJsonPublic<CheckNicknameResponse>(path, { nickname });
  try {
    console.log('[Auth][checkNickname][response]', resp);
  } catch {}
  return resp;
}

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
  try {
    console.log('[SignUp] POST', path, 'hasImage=', !!avatarUri, 'fields=', {
      username: id, nickname, birth: birthDash, gender: String(genderCode)
    });
    const resp = await postMultipart(path, form);
    console.log('[SignUp] response=', resp);
    return resp as any;
  } catch (e: any) {
    const status = e?.status ?? e?.response?.status;
    const data = e?.data ?? e?.response?.data;
    console.log('[SignUp] error status=', status, 'data=', data, 'message=', e?.message);
    // Android RN에서 axios multipart가 status 0일 수 있어 fetch 기반으로 먼저 재시도
    if (!status || status === 0) {
      try {
        console.log('[SignUp][fallback-fetch] retry via fetch with current form (image included if any)');
        const respFetch = await postMultipartViaFetch(path, form);
        console.log('[SignUp][fallback-fetch] response=', respFetch);
        return respFetch as any;
      } catch (eFetch) {
        console.log('[SignUp][fallback-fetch] failed, will try without image if present');
      }
    }

    // 추가 폴백: 이미지가 있을 때는 이미지 제거 후 다시 시도 (axios)
    if (avatarUri && (!status || status === 0)) {
      try {
        console.log('[SignUp][fallback] retry without image (multipart text fields only)');
        const formNoImage = new FormData();
        (formNoImage as any).append('username', id);
        (formNoImage as any).append('password', password);
        (formNoImage as any).append('nickname', nickname);
        (formNoImage as any).append('birth', birthDash);
        (formNoImage as any).append('gender', String(genderCode));
        const resp2 = await postMultipart(path, formNoImage);
        console.log('[SignUp][fallback] response=', resp2);
        return resp2 as any;
      } catch (e2) {
        // 최종 폴백: 이미지 없이 fetch로도 시도
        try {
          console.log('[SignUp][fallback-fetch-noimg] retry via fetch without image');
          const formNoImage2 = new FormData();
          (formNoImage2 as any).append('username', id);
          (formNoImage2 as any).append('password', password);
          (formNoImage2 as any).append('nickname', nickname);
          (formNoImage2 as any).append('birth', birthDash);
          (formNoImage2 as any).append('gender', String(genderCode));
          const resp2f = await postMultipartViaFetch(path, formNoImage2);
          console.log('[SignUp][fallback-fetch-noimg] response=', resp2f);
          return resp2f as any;
        } catch (e2f) {
          throw e2f;
        }
      }
    }
    throw e;
  }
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

// 회원 정보 수정: PUT /api/auth/me (multipart/form-data)
export type UpdateMeResponse = {
  success: boolean;
  message?: string;
  data?: {
    nickname?: string;
    imageUrl?: string;
  };
  timestamp?: string;
};

export async function updateMe(payload: UpdateProfilePayload): Promise<UpdateMeResponse> {
  const path = '/auth/me';
  const form = new FormData();
  try { console.log('[Auth][updateMe][payload]', payload); } catch {}
  if (payload.nickname) (form as any).append('nickname', payload.nickname);
  if (payload.avatarUri && !/^https?:\/\//i.test(payload.avatarUri)) {
    (form as any).append('image', buildImagePart(payload.avatarUri));
  }
  // fetch 기반으로 우선 전송
  try {
    const resp = await putMultipartViaFetch<UpdateMeResponse>(path, form);
    try { console.log('[Auth][updateMe][response]', resp); } catch {}
    return resp;
  } catch (e: any) {
    const status = e?.status ?? e?.response?.status;
    if (status === 401 || status === 403) {
      // 최소 리프레시 후 1회 재시도
      try {
        const { refreshToken } = await getTokens();
        if (refreshToken) {
          const r: any = await postJson('/auth/refresh', { refreshToken });
          if (r?.success && r?.data?.accessToken) {
            const { accessToken, refreshToken: newRefresh, tokenType } = r.data;
            await setTokens({ accessToken, refreshToken: newRefresh || refreshToken, tokenType });
            const resp2 = await putMultipartViaFetch<UpdateMeResponse>(path, form);
            try { console.log('[Auth][updateMe][response][after-refresh]', resp2); } catch {}
            return resp2;
          }
        }
      } catch {}
    }
    throw e;
  }
}

// 내 정보 조회: GET /api/auth/me
export type GetMeResponse = {
  success: boolean;
  message?: string;
  data?: {
    userId: number;
    username: string;
    nickname: string;
    imageUrl?: string;
    // Optional fields if backend provides them
    birth?: string;      // e.g., '2000-01-01'
    birthday?: string;   // alternative key
    gender?: number;     // 0: 남성, 1: 여성
  };
  timestamp?: string;
};

export async function getMe(): Promise<GetMeResponse> {
  const path = '/auth/me';
  return getJson<GetMeResponse>(path);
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

// refreshToken으로 accessToken을 재발급 받아 저장합니다.
// 성공 시 새 accessToken 문자열을 반환합니다.
export async function refreshTokens(): Promise<string> {
  const { refreshToken } = await getTokens();
  if (!refreshToken) throw new Error('No refresh token available');

  const resp: any = await postJson('/auth/refresh', { refreshToken });
  if (resp?.success && resp?.data?.accessToken) {
    const {
      accessToken,
      refreshToken: newRefreshToken,
      tokenType,
      accessTokenExpiresAt,
      refreshTokenExpiresAt,
    } = resp.data;

    await setTokens({ accessToken, refreshToken: newRefreshToken || refreshToken, tokenType });

    // 저장된 userData가 있다면 토큰/만료일 동기화
    try {
      const { getUserData, setUserData } = await import('../utils/authStorage');
      const userData = await getUserData();
      if (userData) {
        await setUserData({
          ...userData,
          accessToken,
          refreshToken: newRefreshToken || refreshToken,
          tokenType: tokenType || userData.tokenType,
          accessTokenExpiresAt: accessTokenExpiresAt || userData.accessTokenExpiresAt,
          refreshTokenExpiresAt: refreshTokenExpiresAt || userData.refreshTokenExpiresAt,
        } as any);
      }
    } catch {}

    return accessToken as string;
  }
  throw new Error('Failed to refresh token');
}
