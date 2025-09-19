import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Text, Alert } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserData, updateUserProfile, UserData, clearTokens } from '../utils/authStorage';
import { logout as logoutApi, updateMe, checkNickname, getMe } from '../services/auth';

export const EditProfileScreen: React.FC = () => {
  const router = useRouter();
  const [nickname, setNickname] = useState('');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [nickStatus, setNickStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [userData, setUserData] = useState<UserData | null>(null);
  const [birthday, setBirthday] = useState<string>('');
  const [gender, setGender] = useState<'여성' | '남성' | ''>('');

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
          setGender((storedUserData.gender as any) || '');
        }
      } catch {}
      // 서버에서 최신 내 정보 조회 후 상태 및 스토리지 동기화
      try {
        await fetchMe();
      } catch {}
    })();
  }, []);

  // 최신값 보장: 화면 포커스될 때마다 재조회
  const fetchMe = async () => {
    const me = await getMe();
    try { console.log('[EditProfile][getMe][response]', me); } catch {}
    if (me?.success && me.data) {
      setNickname(me.data.nickname || '');
      setAvatarUri(me.data.imageUrl || null);
      // birthday
      const b = (me.data.birth || me.data.birthday || '').trim();
      const bFormatted = b ? b.replaceAll('-', '.').slice(0, 10) : '';
      if (bFormatted) setBirthday(bFormatted);
      // gender mapping: 0 남성, 1 여성
      const gNum = typeof me.data.gender === 'number' ? me.data.gender : undefined;
      const gStr = gNum === 0 ? '남성' : gNum === 1 ? '여성' : '';
      if (gStr) setGender(gStr as any);

      const updates: Partial<Pick<UserData, 'nickname' | 'imageUrl' | 'birthday' | 'gender'>> = {};
      if (me.data.nickname) updates.nickname = me.data.nickname;
      if (me.data.imageUrl) updates.imageUrl = me.data.imageUrl;
      if (bFormatted) updates.birthday = bFormatted;
      if (gStr) updates.gender = gStr as any;
      if (Object.keys(updates).length) await updateUserProfile(updates);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchMe().catch((e) => { try { console.log('[EditProfile][getMe][error]', e); } catch {} });
      return () => {};
    }, [])
  );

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
    try {
      setNickStatus('checking');
      const resp = await checkNickname(nickname.trim());
      const available = !!resp?.data?.available;
      setNickStatus(available ? 'available' : 'taken');
      if (!available) {
        Alert.alert('닉네임', '이미 사용 중인 닉네임입니다.');
      }
    } catch (e: any) {
      setNickStatus('idle');
      Alert.alert('오류', '닉네임 중복 확인 중 문제가 발생했습니다.');
    }
  };

  const onSave = async () => {
    if (!userData?.userId) {
      Alert.alert('오류', '사용자 정보를 불러올 수 없습니다. 다시 로그인해 주세요.', [
        { text: '확인', onPress: () => router.replace('/login') }
      ]);
      return;
    }

    try {
      // 1) 서버에 회원 정보 수정 요청 (닉네임/이미지 파일)
      const resp = await updateMe({ nickname: nickname?.trim() || undefined, avatarUri: avatarUri || undefined });
      if (!resp?.success) {
        throw new Error(resp?.message || '프로필 수정 실패');
      }

      // 2) 서버 응답을 로컬 저장소에 동기화 (닉네임/이미지)
      const updates: Partial<Pick<UserData, 'nickname' | 'imageUrl'>> = {};
      if (resp.data?.nickname) updates.nickname = resp.data.nickname;
      if (resp.data?.imageUrl) updates.imageUrl = resp.data.imageUrl;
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
        {/* Readonly Profile Info */}
        <View style={{ marginTop: 12 }}>
          <Text style={styles.label}>생년월일</Text>
          <Text style={styles.infoValue}>{birthday || '-'}</Text>
        </View>
        <View style={{ marginTop: 8 }}>
          <Text style={styles.label}>성별</Text>
          <Text style={styles.infoValue}>{gender || '-'}</Text>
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
    marginTop: 30,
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
    marginTop: -30,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4 },
  infoValue: {
    color: colors.textPrimary,
    fontFamily: 'Poppins',
    fontSize: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  error: { color: colors.danger, marginTop: 6, marginBottom: 2, fontFamily: 'Poppins' },
});
