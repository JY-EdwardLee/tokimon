import React, { useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image, Alert, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';

export const SignUpScreen: React.FC = () => {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<'여성' | '남성' | ''>('');
  const passwordsMatch = password.length > 0 && confirm.length > 0 && password === confirm;
  const [nickStatus, setNickStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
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

  const onSubmit = () => {
    if (!passwordsMatch) {
      Alert.alert('확인', '비밀번호가 일치하지 않습니다.');
      return;
    }
    // Required-field validations
    const messages: string[] = [];
    const emailTrim = email.trim();
    const nicknameTrim = nickname.trim();
    const birthdayTrim = birthday.trim();
    const emailOk = emailTrim.length > 0 && /.+@.+\..+/.test(emailTrim);
    if (!emailOk) messages.push('ID(이메일)을 올바르게 입력해 주세요.');
    if (nicknameTrim.length < 2) messages.push('닉네임은 2자 이상 입력해 주세요.');
    if (!birthdayTrim) messages.push('생년월일을 입력해 주세요.');
    if (!gender) messages.push('성별을 선택해 주세요.');
    if (!avatarUri) messages.push('프로필 이미지를 선택해 주세요.');
    if (nickStatus === 'taken') messages.push('이미 사용 중인 닉네임입니다.');

    if (messages.length > 0) {
      Alert.alert('입력 확인', messages.join('\n'));
      return;
    }

    // TODO: call backend with { email, password, nickname, birthday, gender, avatarUri }
    router.replace('/edit-profile');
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
        <TextField leftIconName="mail-outline" placeholder="ID" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호</Text>
        <TextField leftIconName="key-outline" placeholder="비밀번호" secureTextEntry value={password} onChangeText={setPassword} />
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호 확인</Text>
        <TextField leftIconName="key-outline" placeholder="비밀번호 확인" secureTextEntry value={confirm} onChangeText={setConfirm} />
        {confirm.length > 0 && password.length > 0 ? (
          passwordsMatch ? (
            <Text style={styles.success}>비밀번호가 일치합니다</Text>
          ) : (
            <Text style={styles.error}>비밀번호가 일치하지 않습니다</Text>
          )
        ) : null}
        <Text style={[styles.label, { marginTop: 6 }]}>닉네임</Text>
        <TextField leftIconName="person-outline" placeholder="닉네임" value={nickname} onChangeText={(v) => { setNickname(v); setNickStatus('idle'); }} />
        <View style={styles.checkRow}>
          <View style={{ flex: 1 }} />
          <TouchableOpacity style={styles.checkBtn} onPress={onCheckNickname} disabled={nickStatus === 'checking'}>
            {nickStatus === 'checking' ? (
              <ActivityIndicator color={colors.textPrimary} size="small" />
            ) : (
              <Text style={styles.checkBtnText}>중복 확인</Text>
            )}
          </TouchableOpacity>
        </View>
        {nickStatus === 'available' ? (
          <Text style={styles.success}>사용 가능한 닉네임입니다</Text>
        ) : nickStatus === 'taken' ? (
          <Text style={styles.error}>이미 사용 중인 닉네임입니다</Text>
        ) : null}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>생년월일</Text>
            <TextField leftIconName="calendar-outline" placeholder="2000.01.01" value={birthday} onChangeText={setBirthday} />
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
    height: 180,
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
  uploadHint: { color: colors.textSecondary, marginTop: 8, fontSize: 12 },
  header: { marginTop: 8, marginBottom: 16, alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800' },
  label: { color: colors.textSecondary, marginBottom: 6 },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    marginTop: -24,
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
  checkRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: -6 },
  checkBtn: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)'
  },
  checkBtnText: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
  link: { color: colors.textSecondary, textAlign: 'center', marginTop: 14 },
});
