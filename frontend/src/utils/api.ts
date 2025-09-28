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

const api: AxiosInstance = axios.create({
  baseURL: BASE_URL,
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use(async (config: any) => {
  const { accessToken, tokenType } = await getTokens();
  try { if (__DEV__) console.log('[API][request] tokenPresent=', !!accessToken, 'type=', tokenType ?? 'Bearer'); } catch {}
  if (accessToken) {
    config.headers = {
      ...(config.headers || {}),
      Authorization: `${tokenType ?? 'Bearer'} ${accessToken}`,
    } as any;
  }
  return config;
});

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
  const merged: any = { ...(init?.headers as any) };
  if (merged && (merged['Content-Type'] || merged['content-type'])) {
    try { delete merged['Content-Type']; } catch {}
    try { delete merged['content-type']; } catch {}
  }
  try { if (__DEV__) console.log('[API][postMultipart] POST', path, 'headers sanitized'); } catch {}
  const res = await api.post(path, form as any, {
    headers: merged,
  });
  return res.data as T;
}

export async function putMultipart<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const merged: any = { ...(init?.headers as any) };
  if (merged && (merged['Content-Type'] || merged['content-type'])) {
    try { delete merged['Content-Type']; } catch {}
    try { delete merged['content-type']; } catch {}
  }
  try { if (__DEV__) console.log('[API][putMultipart] PUT', path, 'headers sanitized'); } catch {}
  const res = await api.put(path, form as any, {
    headers: merged,
  });
  return res.data as T;
}

export async function postMultipartViaFetch<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const url = `${(api.defaults.baseURL || '').replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: any = { Accept: 'application/json', ...(init?.headers as any) };
  try {
    const { getTokens } = await import('./authStorage');
    const { accessToken, tokenType } = await getTokens();
    if (accessToken) headers['Authorization'] = `${tokenType ?? 'Bearer'} ${accessToken}`;
  } catch {}
  try { if (__DEV__) console.log('[API][postMultipartFetch] POST', url); } catch {}
  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: form as any,
  } as any);
  const text = await resp.text();
  let data: any = undefined;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
  try { if (__DEV__) console.log('[API][postMultipartFetch] status', resp.status, 'ok', resp.ok, 'len', (text?.length || 0)); } catch {}
  if (!resp.ok) {
    const message = (data && (data.message || data.error)) || `Request failed with status ${resp.status}`;
    try { if (__DEV__) console.log('[API][postMultipartFetch][error-body]', text); } catch {}
    throw new ApiError(message, resp.status, data);
  }
  return data as T;
}

export async function putMultipartViaFetch<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const url = `${(api.defaults.baseURL || '').replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  const headers: any = { Accept: 'application/json', ...(init?.headers as any) };
  try {
    const { getTokens } = await import('./authStorage');
    const { accessToken, tokenType } = await getTokens();
    if (accessToken) headers['Authorization'] = `${tokenType ?? 'Bearer'} ${accessToken}`;
  } catch {}
  try { if (__DEV__) console.log('[API][putMultipartFetch] PUT', url); } catch {}
  const resp = await fetch(url, {
    method: 'PUT',
    headers,
    body: form as any,
  } as any);
  const text = await resp.text();
  let data: any = undefined;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = text; }
  try { if (__DEV__) console.log('[API][putMultipartFetch] status', resp.status, 'ok', resp.ok, 'len', (text?.length || 0)); } catch {}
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
      // 캐시 비활성화 헤더 추가
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
      ...(init?.headers as any),
    },
  });
  return res.data as T;
}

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
