import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const TOKEN_TYPE_KEY = 'token_type';

export async function setTokens(params: { accessToken: string; refreshToken: string; tokenType?: string }) {
  const { accessToken, refreshToken, tokenType } = params;
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  if (tokenType) await SecureStore.setItemAsync(TOKEN_TYPE_KEY, tokenType);
}

export async function getTokens() {
  const [accessToken, refreshToken, tokenType] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.getItemAsync(TOKEN_TYPE_KEY),
  ]);
  return { accessToken: accessToken ?? null, refreshToken: refreshToken ?? null, tokenType: tokenType ?? 'Bearer' };
}

export async function clearTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(TOKEN_TYPE_KEY),
  ]);
}
