import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const TOKEN_TYPE_KEY = 'token_type';
const USER_DATA_KEY = 'user_data';

export interface UserData {
  userId: number;
  username: string;
  nickname: string;
  imageUrl: string;
  createdAt: string;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  tokenType: string;
  // Additional profile fields for local storage
  birthday?: string;
  gender?: '여성' | '남성';
  password?: string; // Store password for local authentication
}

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

export async function setUserData(userData: UserData) {
  await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
  // Also store tokens separately for backward compatibility
  await setTokens({
    accessToken: userData.accessToken,
    refreshToken: userData.refreshToken,
    tokenType: userData.tokenType,
  });
}

export async function getUserData(): Promise<UserData | null> {
  try {
    const userData = await SecureStore.getItemAsync(USER_DATA_KEY);
    return userData ? JSON.parse(userData) : null;
  } catch {
    return null;
  }
}

export async function updateUserProfile(updates: Partial<Pick<UserData, 'nickname' | 'imageUrl' | 'birthday' | 'gender' | 'password'>>) {
  try {
    const currentData = await getUserData();
    if (currentData) {
      const updatedData = { ...currentData, ...updates };
      await setUserData(updatedData);
    }
  } catch {
    // Handle error silently
  }
}

export async function clearTokens() {
  await Promise.all([
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(TOKEN_TYPE_KEY),
    SecureStore.deleteItemAsync(USER_DATA_KEY),
  ]);
}
