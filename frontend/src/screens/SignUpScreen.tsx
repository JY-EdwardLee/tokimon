import { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image, Alert, ActivityIndicator, Platform, Animated } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { ProfileAvatarPicker } from '../components/ProfileAvatarPicker';
import { ms, scale } from '../utils/scale';
import { signUp, checkUsername, checkNickname } from '../services/auth';
import { ApiError } from '../utils/api';
import { FocusAwareKeyboardAvoider } from '../components/FocusAwareKeyboardAvoider';
import { setUserData } from '../utils/authStorage';

export const SignUpScreen: React.FC = () => {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState<'여성' | '남성' | ''>('');
  const passwordsMatch = password.length > 0 && confirm.length > 0 && password === confirm;
  const passwordValid = password.length >= 8;
  const [nickStatus, setNickStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [idStatus, setIdStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);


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
    const nicknameTrim = nickname.trim();
    const nicknameOk = /^[a-zA-Z0-9가-힣_]{2,20}$/.test(nicknameTrim);
    if (!nicknameOk) {
      // 입력 형식이 올바르지 않으면 팝업 없이 중복확인을 진행하지 않습니다.
      return;
    }
    try { console.log('[SignUp][onCheckNickname] start', { nickname: nicknameTrim }); } catch {}
    setNickStatus('checking');
    try {
      const resp = await checkNickname(nicknameTrim);
      const available = !!resp?.data?.available;
      try { console.log('[SignUp][onCheckNickname] response', { available, resp }); } catch {}
      setNickStatus(available ? 'available' : 'taken');
      // 요청: 중복확인 시 Alert를 띄우지 않습니다. 상태 아이콘/하단 문구로만 안내합니다.
    } catch (err: any) {
      try { console.log('[SignUp][onCheckNickname] error', err); } catch {}
      // 에러 발생 시에도 팝업 없이 idle로 되돌립니다.
      setNickStatus('idle');
    }
  };

  const onCheckId = async () => {
    const usernameTrim = username.trim();
    const idOk = /^[a-zA-Z0-9_]{6,15}$/.test(usernameTrim);
    if (!idOk) {
      // 입력 형식이 올바르지 않으면 팝업 없이 중복확인을 진행하지 않습니다.
      return;
    }
    try { console.log('[SignUp][onCheckId] start', { username: usernameTrim }); } catch {}
    setIdStatus('checking');
    try {
      const resp = await checkUsername(usernameTrim);
      const available = !!resp?.data?.available;
      try { console.log('[SignUp][onCheckId] response', { available, resp }); } catch {}
      setIdStatus(available ? 'available' : 'taken');
      // 요청: 중복확인 시 Alert를 띄우지 않습니다. 상태 아이콘/하단 문구로만 안내합니다.
    } catch (err: any) {
      try { console.log('[SignUp][onCheckId] error', err); } catch {}
      // 에러 발생 시에도 팝업 없이 idle로 되돌립니다.
      setIdStatus('idle');
    }
  };

  const onSubmit = async () => {
    // Required-field validations
    const messages: string[] = [];
    const usernameTrim = username.trim();
    const nicknameTrim = nickname.trim();
    const birthdayTrim = birthday.trim();
    // ID 규칙: 4~20자, 영문/숫자/밑줄만 허용
    const idOk = /^[a-zA-Z0-9_]{6,15}$/.test(usernameTrim);
    if (!idOk) messages.push('ID는 6~15자의 영문, 숫자, 밑줄(_)만 사용할 수 있습니다.');
    // 닉네임: 한글/영문/숫자/밑줄 허용, 2~20자
    const nicknameOk = /^[a-zA-Z0-9가-힣_]{2,20}$/.test(nicknameTrim);
    if (!nicknameOk) messages.push('닉네임은 2~20자의 한글/영문/숫자/밑줄(_)만 사용할 수 있습니다.');
    if (nickStatus !== 'available') messages.push('닉네임 중복 확인을 완료해 주세요.');
    if (idStatus !== 'available') messages.push('ID 중복 확인을 완료해 주세요.');
    if (!password || !confirm || password !== confirm) messages.push('비밀번호를 입력하고 동일하게 확인해 주세요.');
    if (password && password.length < 8) messages.push('비밀번호는 8자 이상으로 설정해 주세요.');
    // 생년월일 형식: YYYY.MM.DD
    const birthdayOk = /^\d{4}\.(0[1-9]|1[0-2])\.(0[1-9]|[12]\d|3[01])$/.test(birthdayTrim);
    if (!birthdayOk) messages.push('생년월일은 YYYY.MM.DD 형식으로 입력해 주세요. 예) 2000.01.01');
    if (!gender) messages.push('성별을 선택해 주세요.');

    if (messages.length > 0) {
      Alert.alert('입력 확인', messages.join('\n'));
      return;
    }

    // 실제 회원가입 API 호출
    try {
      setSubmitting(true);
      const res = await signUp({
        id: usernameTrim,
        password,
        nickname: nicknameTrim,
        birthday: birthdayTrim,
        gender: gender as '여성' | '남성',
        avatarUri,
      });

      if (res?.success && res?.data) {
        // 회원가입 성공 시 반환된 토큰과 유저 정보를 저장하여 즉시 로그인 처리
        const userData = {
          userId: res.data.userId,
          username: res.data.username,
          nickname: res.data.nickname,
          imageUrl: avatarUri || '',
          createdAt: res.data.createdAt,
          accessToken: res.data.accessToken,
          refreshToken: res.data.refreshToken,
          accessTokenExpiresAt: res.data.accessTokenExpiresAt || '',
          refreshTokenExpiresAt: res.data.refreshTokenExpiresAt || '',
          tokenType: res.data.tokenType || 'Bearer',
          // 편의: 현재 설정한 비밀번호를 함께 저장 (선택 필드)
          password,
          // 회원가입 시 입력한 추가 정보
          birthday: birthdayTrim,
          gender: gender as '여성' | '남성',
        };

        await setUserData(userData);

        // 바로 몬스터 생성 화면으로 이동
        router.replace('/monster-setup');
      } else {
        const msg = res?.message || '회원가입에 실패했습니다. 잠시 후 다시 시도해 주세요.';
        Alert.alert('오류', msg);
      }
    } catch (err: any) {
      if (err instanceof ApiError) {
        const serverMsg = (err.data && (err.data.message || err.data.error)) || err.message;
        Alert.alert('오류', serverMsg);
      } else {
        Alert.alert('오류', '네트워크 오류가 발생했습니다. 연결 상태를 확인하고 다시 시도해 주세요.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer style={styles.container} keyboardVerticalOffset={0} scrollable={false}>
      <FocusAwareKeyboardAvoider>
        {({ animatedStyle, containerOnLayout, fieldOnLayout, onFieldFocus, keyboardVisible }) => (
          <Animated.View style={animatedStyle}>
            <View style={[styles.hero, keyboardVisible && styles.heroSmall]}> 
              <ProfileAvatarPicker uri={avatarUri} onChange={setAvatarUri} hint="프로필 이미지를 탭하여 선택하세요" />
            </View>
            <View style={[styles.card, keyboardVisible && styles.cardTight]} onLayout={containerOnLayout}>
              <View style={styles.header}> 
                <Text style={styles.title}>Sign up</Text>
              </View>
              <Text style={styles.label}>ID</Text>
              <View onLayout={fieldOnLayout('id')}>
                <TextField 
                  leftIconName="mail-outline" 
                  placeholder="ID" 
                  autoCapitalize="none" 
                  value={username} 
                  onChangeText={(v) => { setUsername(v); setIdStatus('idle'); }}
                  onFocus={() => onFieldFocus('id')}
                  validationState={
                    idStatus === 'checking' ? 'checking' :
                    idStatus === 'available' ? 'success' :
                    idStatus === 'taken' ? 'error' : 'idle'
                  }
                  containerStyle={{ marginBottom: ms(8) }}
                  rightButton={idStatus === 'available' ? undefined : {
                    text: '중복확인',
                    onPress: onCheckId,
                    loading: idStatus === 'checking',
                    disabled: idStatus === 'checking'
                  }}
                />
              </View>
              {idStatus === 'taken' ? (
                <Text style={styles.error}>이미 사용 중인 ID입니다</Text>
              ) : null}
              <Text style={[styles.label, { marginTop: ms(4) }]}>비밀번호</Text>
              <View onLayout={fieldOnLayout('pwd')}>
                <TextField 
                  leftIconName="key-outline" 
                  placeholder="비밀번호" 
                  secureTextEntry 
                  value={password} 
                  onChangeText={setPassword}
                  onFocus={() => onFieldFocus('pwd')}
                  validationState={password.length === 0 ? 'idle' : passwordValid ? 'success' : 'error'}
                  containerStyle={{ marginBottom: ms(8) }}
                />
              </View>
              {password.length > 0 && !passwordValid && (
                <Text style={styles.error}>비밀번호는 8자 이상으로 설정해 주세요</Text>
              )}
              <Text style={[styles.label, { marginTop: ms(4) }]}>비밀번호 확인</Text>
              <View onLayout={fieldOnLayout('confirm')}>
                <TextField 
                  leftIconName="key-outline" 
                  placeholder="비밀번호 확인" 
                  secureTextEntry 
                  value={confirm} 
                  onChangeText={setConfirm}
                  onFocus={() => onFieldFocus('confirm')}
                  validationState={confirm.length === 0 ? 'idle' : passwordsMatch ? 'success' : 'error'}
                  containerStyle={{ marginBottom: ms(8) }}
                />
              </View>
              {confirm.length > 0 && password.length > 0 && !passwordsMatch && (
                <Text style={styles.error}>비밀번호가 일치하지 않습니다</Text>
              )}
              <Text style={[styles.label, { marginTop: 6 }]}>닉네임</Text>
              <View onLayout={fieldOnLayout('nick')}>
                <TextField 
                  leftIconName="person-outline" 
                  placeholder="닉네임" 
                  value={nickname} 
                  onChangeText={(v) => { setNickname(v); setNickStatus('idle'); }}
                  onFocus={() => onFieldFocus('nick')}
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
              </View>
              {nickStatus === 'taken' ? (
                <Text style={styles.error}>이미 사용 중인 닉네임입니다</Text>
              ) : null}
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>생년월일</Text>
                  <View onLayout={fieldOnLayout('birth')}>
                    <TextField
                      leftIconName="calendar-outline"
                      placeholder="2000.01.01"
                      keyboardType="number-pad"
                      value={birthday}
                      onChangeText={(v) => setBirthday(formatBirthday(v))}
                      onFocus={() => onFieldFocus('birth')}
                      containerStyle={{ marginBottom: ms(8) }}
                      style={{ fontSize: ms(12) }}
                    />
                  </View>
                </View>
                <View style={{ width: ms(10) }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>성별</Text>
                  <View onLayout={fieldOnLayout('gender')}>
                    <TouchableOpacity
                      activeOpacity={0.9}
                      style={[styles.select, gender && styles.selectActive]}
                      onPress={() => { setGender(prev => (prev === '여성' ? '남성' : '여성')); onFieldFocus('gender'); }}
                    >
                      <Text style={styles.selectText}>{gender || '선택'}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
              <GradientButton title={submitting ? '처리중...' : 'Sign up'} onPress={submitting ? undefined : onSubmit} style={{ marginTop: ms(8) }} />
              <TouchableOpacity onPress={() => router.replace('/login')}>
                <Text style={styles.link}>이미 계정이 있으신가요? Log in</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </FocusAwareKeyboardAvoider>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: ms(12) },
  hero: {
    height: scale(120),
    backgroundColor: 'rgba(14, 10, 24, 0.9)',
    borderBottomLeftRadius: ms(32),
    borderBottomRightRadius: ms(32),
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 0,
    overflow: 'hidden',
    marginHorizontal: -ms(24),
  },
  heroSmall: {
    height: scale(56),
    paddingBottom: ms(2),
  },
  avatar: {
    width: ms(72),
    height: ms(72),
    borderRadius: ms(36),
    borderWidth: ms(2),
    borderColor: 'rgba(255,255,255,0.5)',
  },
  uploadHint: { color: colors.textSecondary, marginTop: ms(6), fontSize: ms(12)},
  header: { marginTop: 0, marginBottom: ms(12), alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: ms(24), fontWeight: '800' },
  label: { color: colors.textSecondary, marginBottom: ms(6) },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: ms(28),
    borderWidth: ms(1),
    borderColor: colors.border,
    padding: ms(16),
    marginTop: ms(12),
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: ms(12),
    shadowOffset: { width: 0, height: ms(6) },
    elevation: ms(6),
  },
  cardTight: {
    marginTop: ms(4),
    padding: ms(12),
  },
  containerTight: {
    paddingTop: ms(4),
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginTop: ms(2) },
  select: {
    height: ms(44),
    borderRadius: ms(16),
    borderWidth: ms(1),
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectActive: {
    borderColor: colors.primary,
  },
  selectText: { color: colors.textSecondary },
  success: { color: colors.success, marginTop: ms(4), marginBottom: ms(2) },
  error: { color: colors.danger, marginTop: ms(4), marginBottom: ms(2) },
  link: { color: colors.textSecondary, textAlign: 'center', marginTop: ms(10) },
});
