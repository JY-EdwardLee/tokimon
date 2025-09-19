import { Platform } from 'react-native';
import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { getTokens, setTokens, clearTokens } from './authStorage';

const BASE_URL = 'https://j13a401.p.ssafy.io/api';

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// Axios 인스턴스 및 인터셉터 구성
const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json' },
});

// 요청 인터셉터: Authorization 헤더 주입
api.interceptors.request.use(async (config: any) => {
  const { accessToken, tokenType } = await getTokens();
  // Debug: 토큰 주입 여부 로깅 (필요 시 제거 가능)
  try {
    console.log('[API][request] tokenPresent=', !!accessToken, 'type=', tokenType ?? 'Bearer');
  } catch {}
  if (accessToken) {
    config.headers = {
      ...(config.headers || {}),
      Authorization: `${tokenType ?? 'Bearer'} ${accessToken}`,
    } as any;
  }
  return config;
});

// 동시 401 대응을 위한 큐 처리
let isRefreshing = false;
let subscribers: Array<(token: string | null) => void> = [];
function subscribeTokenRefresh(cb: (token: string | null) => void) {
  subscribers.push(cb);
}
function onRefreshed(token: string | null) {
  subscribers.forEach((cb) => cb(token));
  subscribers = [];
}

async function doRefreshToken(): Promise<string> {
  const { refreshToken } = await getTokens();
  if (!refreshToken) throw new ApiError('No refresh token available', 401);
  // 인터셉터 비적용 임시 인스턴스로 호출
  const temp = axios.create({ baseURL: BASE_URL, headers: { Accept: 'application/json' } });
  const resp = await temp.post('/auth/refresh', { refreshToken });
  const data = resp.data;
  if (data && data.success && data.data) {
    const { accessToken, refreshToken: newRefresh, tokenType } = data.data;
    await setTokens({ accessToken, refreshToken: newRefresh ?? refreshToken, tokenType });
    return accessToken as string;
  }
  throw new ApiError('Failed to refresh token', 401, data);
}

api.interceptors.response.use(
  (response: any) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean });
    const status = (error.response && error.response.status) || 0;
    if ((status === 401 || status === 403) && originalRequest && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh(async (newToken) => {
            if (!newToken) return reject(error);
            try {
              originalRequest._retry = true;
              originalRequest.headers = {
                ...(originalRequest.headers || {}),
                Authorization: `Bearer ${newToken}`,
              } as any;
              resolve(api(originalRequest));
            } catch (e) {
              reject(e);
            }
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;
      try {
        const newAccess = await doRefreshToken();
        onRefreshed(newAccess);
        originalRequest.headers = {
          ...(originalRequest.headers || {}),
          Authorization: `Bearer ${newAccess}`,
        } as any;
        return api(originalRequest);
      } catch (e) {
        onRefreshed(null);
        await clearTokens();
        return Promise.reject(e);
      } finally {
        isRefreshing = false;
      }
    }
    const message = (error.response?.data as any)?.message || error.message || 'Request failed';
    return Promise.reject(new ApiError(message, status, error.response?.data));
  }
);

export async function postJson<T>(path: string, body: any, init?: RequestInit): Promise<T> {
  const res = await api.post(path, body, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

export async function postMultipart<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  // headers에 Content-Type이 들어가 있으면 axios가 boundary를 못 붙이는 이슈가 있어 제거합니다.
  const merged: any = { ...(init?.headers as any) };
  if (merged && (merged['Content-Type'] || merged['content-type'])) {
    try { delete merged['Content-Type']; } catch {}
    try { delete merged['content-type']; } catch {}
  }
  try { console.log('[API][postMultipart] POST', path, 'headers sanitized'); } catch {}
  const res = await api.post(path, form as any, {
    headers: merged,
  });
  return res.data as T;
}

// multipart/form-data PUT 요청 헬퍼 (Content-Type 명시 금지: axios가 boundary 자동 설정)
export async function putMultipart<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const merged: any = { ...(init?.headers as any) };
  if (merged && (merged['Content-Type'] || merged['content-type'])) {
    try { delete merged['Content-Type']; } catch {}
    try { delete merged['content-type']; } catch {}
  }
  try { console.log('[API][putMultipart] PUT', path, 'headers sanitized'); } catch {}
  const res = await api.put(path, form as any, {
    headers: merged,
  });
  return res.data as T;
}

// fetch 기반 multipart 전송 (안드로이드 axios status=0 대응용)
export async function postMultipartViaFetch<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const url = `${(api.defaults.baseURL || '').replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: any = { Accept: 'application/json', ...(init?.headers as any) };
  // Authorization 주입
  try {
    const { getTokens } = await import('./authStorage');
    const { accessToken, tokenType } = await getTokens();
    if (accessToken) headers['Authorization'] = `${tokenType ?? 'Bearer'} ${accessToken}`;
  } catch {}
  // Content-Type은 설정하지 않음 (fetch가 자동으로 boundary 포함)
  try { console.log('[API][postMultipartFetch] POST', url); } catch {}
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: form as any,
  } as any);
  const text = await resp.text();
  let data: any = undefined;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
  try { console.log('[API][postMultipartFetch] status', resp.status, 'ok', resp.ok, 'len', (text?.length || 0)); } catch {}
  if (!resp.ok) {
    const message = (data && (data.message || data.error)) || `Request failed with status ${resp.status}`;
    try { console.log('[API][postMultipartFetch][error-body]', text); } catch {}
    throw new ApiError(message, resp.status, data);
  }
  return data as T;
}

// fetch 기반 multipart PUT 전송 (Android axios status=0 대응용)
export async function putMultipartViaFetch<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const url = `${(api.defaults.baseURL || '').replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: any = { Accept: 'application/json', ...(init?.headers as any) };
  // Authorization 주입
  try {
    const { getTokens } = await import('./authStorage');
    const { accessToken, tokenType } = await getTokens();
    if (accessToken) headers['Authorization'] = `${tokenType ?? 'Bearer'} ${accessToken}`;
  } catch {}
  try { console.log('[API][putMultipartFetch] PUT', url); } catch {}
  const resp = await fetch(url, {
    method: 'PUT',
    headers,
    body: form as any,
  } as any);
  const text = await resp.text();
  let data: any = undefined;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
  try { console.log('[API][putMultipartFetch] status', resp.status, 'ok', resp.ok, 'len', (text?.length || 0)); } catch {}
  if (!resp.ok) {
    const message = (data && (data.message || data.error)) || `Request failed with status ${resp.status}`;
    try { console.log('[API][putMultipartFetch][error-body]', text); } catch {}
    throw new ApiError(message, resp.status, data);
  }
  return data as T;
}

export async function postFormUrlEncoded<T>(path: string, params: Record<string, string>, init?: RequestInit): Promise<T> {
  const body = new URLSearchParams(params).toString();
  const res = await api.post(path, body, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

export async function getJson<T>(path: string, params?: Record<string, any>, init?: RequestInit): Promise<T> {
  const res = await api.get(path, {
    params,
    headers: {
      Accept: 'application/json',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

// 인증이 필요없는 공개 GET 요청용: 인터셉터/토큰 주입 없이 호출
export async function getJsonPublic<T>(path: string, params?: Record<string, any>, init?: RequestInit): Promise<T> {
  const temp = axios.create({ baseURL: BASE_URL, headers: { Accept: 'application/json', ...(init?.headers as any) } });
  try {
    const res = await temp.get(path, { params });
    return res.data as T;
  } catch (error: any) {
    const status = (error.response && error.response.status) || 0;
    const data = error.response?.data;
    const message = (data && (data.message || data.error)) || error.message || 'Request failed';
    throw new ApiError(message, status, data);
  }
}

export async function putJson<T>(path: string, body: any, init?: RequestInit): Promise<T> {
  const res = await api.put(path, body, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

export async function patchJson<T>(path: string, body: any, init?: RequestInit): Promise<T> {
  const res = await api.patch(path, body, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

export async function deleteJson<T>(path: string, params?: Record<string, any>, init?: RequestInit): Promise<T> {
  const res = await api.delete(path, {
    params,
    headers: {
      Accept: 'application/json',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

export function buildImagePart(uri: string, name = 'avatar.jpg', type = 'image/jpeg') {
  // iOS의 경우 파일 uri에서 "file://" 제거 필요할 수 있음
  const cleanedUri = Platform.OS === 'ios' ? uri.replace('file://', '') : uri;
  return { uri: cleanedUri, name, type } as any;
}