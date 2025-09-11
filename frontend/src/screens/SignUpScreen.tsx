import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const SignUpScreen: React.FC = () => {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<'여성' | '남성' | ''>('');
  const passwordsMatch = password.length > 0 && confirm.length > 0 && password === confirm;
  const passwordValid = password.length >= 6;
  const [nickStatus, setNickStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [idStatus, setIdStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('권한 필요', '프로필 이미지를 선택하려면 갤러리 접근 권한이 필요합니다.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.9,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch (e) {
      console.warn(e);
      Alert.alert('오류', '이미지를 선택하는 중 문제가 발생했습니다.');
    }
  };

  // 입력 중 자동 포맷팅: YYYY.MM.DD
  const formatBirthday = (input: string) => {
    const digits = input.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 4) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 4)}.${digits.slice(4)}`;
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6)}`;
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

  const onCheckId = async () => {
    const usernameTrim = username.trim();
    const idOk = /^[a-zA-Z0-9_]{4,20}$/.test(usernameTrim);
    if (!idOk) {
      Alert.alert('ID', 'ID는 4~20자의 영문, 숫자, 밑줄(_)만 사용할 수 있습니다.');
      return;
    }
    setIdStatus('checking');
    // TODO: replace with real API call
    await new Promise(r => setTimeout(r, 700));
    const isTaken = ['admin', 'test', 'user123'].includes(usernameTrim.toLowerCase());
    setIdStatus(isTaken ? 'taken' : 'available');
  };

  const onSubmit = () => {
    // Required-field validations
    const messages: string[] = [];
    const usernameTrim = username.trim();
    const nicknameTrim = nickname.trim();
    const birthdayTrim = birthday.trim();
    // ID 규칙: 4~20자, 영문/숫자/밑줄만 허용
    const idOk = /^[a-zA-Z0-9_]{4,20}$/.test(usernameTrim);
    if (!idOk) messages.push('ID는 4~20자의 영문, 숫자, 밑줄(_)만 사용할 수 있습니다.');
    // 닉네임: 한글/영문/숫자/밑줄 허용, 2~20자
    const nicknameOk = /^[a-zA-Z0-9가-힣_]{2,20}$/.test(nicknameTrim);
    if (!nicknameOk) messages.push('닉네임은 2~20자의 한글/영문/숫자/밑줄(_)만 사용할 수 있습니다.');
    if (nickStatus !== 'available') messages.push('닉네임 중복 확인을 완료해 주세요.');
    if (idStatus !== 'available') messages.push('ID 중복 확인을 완료해 주세요.');
    if (!password || !confirm || password !== confirm) messages.push('비밀번호를 입력하고 동일하게 확인해 주세요.');
    if (password && password.length < 6) messages.push('비밀번호는 6자 이상으로 설정해 주세요.');
    // 생년월일 형식: YYYY.MM.DD
    const birthdayOk = /^\d{4}\.(0[1-9]|1[0-2])\.(0[1-9]|[12]\d|3[01])$/.test(birthdayTrim);
    if (!birthdayOk) messages.push('생년월일은 YYYY.MM.DD 형식으로 입력해 주세요. 예) 2000.01.01');
    if (!gender) messages.push('성별을 선택해 주세요.');

    if (messages.length > 0) {
      Alert.alert('입력 확인', messages.join('\n'));
      return;
    }

    // Save profile data to AsyncStorage
    (async () => {
      try {
        await Promise.all([
          avatarUri ? AsyncStorage.setItem('profile_avatar_uri', avatarUri) : Promise.resolve(),
          nicknameTrim ? AsyncStorage.setItem('profile_nickname', nicknameTrim) : Promise.resolve(),
          birthdayTrim ? AsyncStorage.setItem('profile_birthday', birthdayTrim) : Promise.resolve(),
          gender ? AsyncStorage.setItem('profile_gender', gender) : Promise.resolve(),
        ]);
      } catch (e) {
        console.warn('Failed to save profile data:', e);
      }
    })();

    // TODO: call backend with { username, password, nickname, birthday, gender, avatarUri }
    // 회원가입 완료 후 로그인 화면으로 이동
    router.replace('/login');
  };

  return (
    <ScreenContainer style={styles.container}>
      <View style={styles.hero}>
        <ProfileAvatarPicker uri={avatarUri} onChange={setAvatarUri} hint="프로필 이미지를 탭하여 선택하세요" />
      </View>
      <View style={styles.card}>
        <View style={styles.header}> 
          <Text style={styles.title}>Sign up</Text>
        </View>
        <Text style={styles.label}>ID</Text>
        <TextField 
          leftIconName="mail-outline" 
          placeholder="ID" 
          autoCapitalize="none" 
          value={username} 
          onChangeText={(v) => { setUsername(v); setIdStatus('idle'); }}
          validationState={idStatus === 'available' ? 'success' : idStatus}
          rightButton={idStatus === 'available' ? undefined : {
            text: '중복확인',
            onPress: onCheckId,
            loading: idStatus === 'checking',
            disabled: idStatus === 'checking'
          }}
        />
        {idStatus === 'taken' ? (
          <Text style={styles.error}>이미 사용 중인 ID입니다</Text>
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
        <Text style={[styles.label, { marginTop: 6 }]}>닉네임</Text>
        <TextField 
          leftIconName="person-outline" 
          placeholder="닉네임" 
          value={nickname} 
          onChangeText={(v) => { setNickname(v); setNickStatus('idle'); }}
          validationState={nickStatus === 'available' ? 'success' : nickStatus}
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
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>생년월일</Text>
            <TextField
              leftIconName="calendar-outline"
              placeholder="2000.01.01"
              keyboardType="number-pad"
              value={birthday}
              onChangeText={(v) => setBirthday(formatBirthday(v))}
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
        <GradientButton title="Sign up" onPress={onSubmit} style={{ marginTop: 12 }} />
        <TouchableOpacity onPress={() => router.replace('/login')}>
          <Text style={styles.link}>이미 계정이 있으신가요? Log in</Text>
        </TouchableOpacity>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: 0 },
  hero: {
    height: 230,
    backgroundColor: 'rgba(14, 10, 24, 0.9)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginHorizontal: -24,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  uploadHint: { color: colors.textSecondary, marginTop: 8, fontSize: 12},
  header: { marginTop: 0, marginBottom: 16, alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  label: { color: colors.textSecondary, marginBottom: 6 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    marginTop: -36,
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
  selectText: { color: colors.textSecondary },
  success: { color: colors.success, marginTop: 6, marginBottom: 2 },
  error: { color: colors.danger, marginTop: 6, marginBottom: 2 },
  link: { color: colors.textSecondary, textAlign: 'center', marginTop: 14 },
});
