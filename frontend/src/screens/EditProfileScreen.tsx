import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Alert } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserData, updateUserProfile, UserData, clearTokens } from '../utils/authStorage';
import { changePassword, updateProfile, logout as logoutApi } from '../services/auth';

export const EditProfileScreen: React.FC = () => {
  const router = useRouter();
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<'여성' | '남성' | ''>('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [nickStatus, setNickStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [userData, setUserData] = useState<UserData | null>(null);
  const passwordsMatch = password.length > 0 && confirm.length > 0 && password === confirm;
  const passwordValid = password.length >= 6;

  // Generate user-specific storage keys for additional profile data
  const getUserStorageKeys = (userId: number) => ({
    PROFILE_BIRTHDAY_KEY: `profile_birthday_user_${userId}`,
    PROFILE_GENDER_KEY: `profile_gender_user_${userId}`,
  });

  // Load existing profile data from authStorage
  useEffect(() => {
    (async () => {
      try {
        const storedUserData = await getUserData();
        if (storedUserData) {
          setUserData(storedUserData);
          setNickname(storedUserData.nickname || '');
          setAvatarUri(storedUserData.imageUrl || null);
          setBirthday(storedUserData.birthday || '');
          setGender(storedUserData.gender || '');
        }
      } catch {}
    })();
  }, []);

  // 입력 중 자동 포맷팅: YYYY.MM.DD
  const formatBirthday = (input: string) => {
    const digits = input.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 4)}.${digits.slice(4)}`;
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6)}`;
  };

  const onLogout = async () => {
    Alert.alert('로그아웃', '정말 로그아웃 하시겠어요?', [
      { text: '취소', style: 'cancel' },
      {
        text: '로그아웃',
        style: 'destructive',
        onPress: async () => {
          try {
            // 서버에 로그아웃 알림
            try {
              await logoutApi();
            } catch (e) {
              // 서버 실패 시에도 클라이언트 토큰 정리는 진행
            }
            await clearTokens();
          } catch {}
          router.replace('/login');
        },
      },
    ]);
  };

  const onCheckNickname = async () => {
    if (!nickname || nickname.trim().length < 2) {
      Alert.alert('닉네임', '닉네임은 2자 이상 입력해주세요.');
      return;
    }
    setNickStatus('checking');
    // TODO: replace with real API call
    await new Promise(r => setTimeout(r, 700));
    const isTaken = ['admin', 'test', 'monster'].includes(nickname.trim().toLowerCase());
    setNickStatus(isTaken ? 'taken' : 'available');
  };

  const onSave = async () => {
    if (!userData?.userId) {
      Alert.alert('오류', '사용자 정보를 불러올 수 없습니다. 다시 로그인해 주세요.', [
        { text: '확인', onPress: () => router.replace('/login') }
      ]);
      return;
    }

    try {
      // Update user profile data in authStorage
      const updates: Partial<Pick<UserData, 'nickname' | 'imageUrl' | 'birthday' | 'gender'>> = {};
      
      if (nickname.trim()) {
        updates.nickname = nickname.trim();
      }
      
      if (avatarUri) {
        updates.imageUrl = avatarUri;
      }

      if (birthday.trim()) {
        updates.birthday = birthday.trim();
      }

      if (gender) {
        updates.gender = gender;
      }
      
      await updateUserProfile(updates);
      
      Alert.alert('저장 완료', '프로필이 성공적으로 저장되었습니다.', [
        { text: '확인', onPress: () => router.back() }
      ]);
    } catch (e) {
      Alert.alert('오류', '프로필 저장 중 문제가 발생했습니다.');
    }
  };

  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.hero}>
        <ProfileAvatarPicker uri={avatarUri} onChange={setAvatarUri} hint="프로필 이미지를 탭하여 변경하세요" />
      </View>
      <View style={styles.card}>
        <View style={styles.header}> 
          <Text style={styles.title}>Edit profile</Text>
        </View>
        <Text style={styles.label}>닉네임</Text>
        <TextField 
          leftIconName="person-outline" 
          placeholder="닉네임" 
          value={nickname} 
          onChangeText={(v) => { setNickname(v); setNickStatus('idle'); }}
          validationState={
            nickStatus === 'checking' ? 'checking' :
            nickStatus === 'available' ? 'success' :
            nickStatus === 'taken' ? 'error' : 'idle'
          }
          rightButton={nickStatus === 'available' ? undefined : {
            text: '중복확인',
            onPress: onCheckNickname,
            loading: nickStatus === 'checking',
            disabled: nickStatus === 'checking'
          }}
        />
        {nickStatus === 'taken' ? (
          <Text style={styles.error}>이미 사용 중인 닉네임입니다</Text>
        ) : null}
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호</Text>
        <TextField 
          leftIconName="key-outline" 
          placeholder="비밀번호" 
          secureTextEntry 
          value={password} 
          onChangeText={setPassword}
          validationState={password.length === 0 ? 'idle' : passwordValid ? 'success' : 'error'}
        />
        {password.length > 0 && !passwordValid && (
          <Text style={styles.error}>비밀번호는 6자 이상으로 설정해 주세요</Text>
        )}
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호 확인</Text>
        <TextField 
          leftIconName="key-outline" 
          placeholder="비밀번호 확인" 
          secureTextEntry 
          value={confirm} 
          onChangeText={setConfirm}
          validationState={confirm.length === 0 ? 'idle' : passwordsMatch ? 'success' : 'error'}
        />
        {confirm.length > 0 && password.length > 0 && !passwordsMatch && (
          <Text style={styles.error}>비밀번호가 일치하지 않습니다</Text>
        )}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>생년월일</Text>
            <TextField
              leftIconName="calendar-outline"
              placeholder="2000.01.01"
              keyboardType="number-pad"
              value={birthday}
              onChangeText={(v) => setBirthday(formatBirthday(v))}
              style={{ fontSize: 11 }}
            />
          </View>
          <View style={{ width: 12 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>성별</Text>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.select, gender && styles.selectActive]}
              onPress={() => setGender(prev => (prev === '여성' ? '남성' : '여성'))}
            >
              <Text style={styles.selectText}>{gender || '선택'}</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
          <GradientButton 
            title="Back" 
            onPress={() => router.back()} 
            style={{ flex: 1 }}
            gradientColors={['#8baaaa', '#ae8b9c']}
          />
          <GradientButton title="Save" onPress={onSave} style={{ flex: 1 }} />
        </View>
        <GradientButton
          title="Log out"
          onPress={onLogout}
          style={{ marginTop: 12 }}
          gradientColors={['#ff6b6b', '#c44d56']}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: 0, fontFamily: 'Poppins' },
  hero: {
    height: 180,
    backgroundColor: 'rgba(14, 10, 24, 0.9)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginHorizontal: -24,
  },
  header: { marginTop: 0, marginBottom: 16, alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', fontFamily: 'Poppins' },
  label: { color: colors.textSecondary, marginBottom: 6, fontFamily: 'Poppins', fontSize: 12 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    marginTop: -40,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 },
  select: {
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectActive: {
    borderColor: colors.primary,
  },
  selectText: { color: colors.textSecondary, fontFamily: 'Poppins' },
  error: { color: colors.danger, marginTop: 6, marginBottom: 2, fontFamily: 'Poppins' },
});
