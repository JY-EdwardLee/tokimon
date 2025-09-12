import { Platform } from 'react-native';
import { getTokens } from './authStorage';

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

async function handleResponse(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => undefined) : await res.text().catch(() => undefined);
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `Request failed (${res.status})`;
    // Debug log for failed requests
    try {
      console.log('[API ERROR]', {
        url: (res as any).url,
        status: res.status,
        statusText: res.statusText,
        data,
      });
    } catch {}
    throw new ApiError(msg, res.status, data);
  }
  return data;
}

export async function postJson<T>(path: string, body: any, init?: RequestInit): Promise<T> {
  const { accessToken, tokenType } = await getTokens();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } : {}),
      ...(init?.headers || {}),
    },
    body: JSON.stringify(body),
    ...init,
  });
  return handleResponse(res);
}

export async function postMultipart<T>(path: string, form: FormData, init?: RequestInit): Promise<T> {
  const { accessToken, tokenType } = await getTokens();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    // RN fetch는 FormData 사용 시 Content-Type 자동 설정됨
    body: form as any,
    headers: {
      ...(accessToken ? { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } : {}),
      ...(init?.headers || {}),
    },
    ...init,
  });
  return handleResponse(res);
}

export async function postFormUrlEncoded<T>(path: string, params: Record<string, string>, init?: RequestInit): Promise<T> {
  const { accessToken, tokenType } = await getTokens();
  const body = new URLSearchParams(params).toString();
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(accessToken ? { Authorization: `${tokenType ?? 'Bearer'} ${accessToken}` } : {}),
      ...(init?.headers || {}),
    },
    body,
    ...init,
  });
  return handleResponse(res);
}

export function buildImagePart(uri: string, name = 'avatar.jpg', type = 'image/jpeg') {
  // iOS의 경우 파일 uri에서 "file://" 제거 필요할 수 있음
  const cleanedUri = Platform.OS === 'ios' ? uri.replace('file://', '') : uri;
  return { uri: cleanedUri, name, type } as any;
}
