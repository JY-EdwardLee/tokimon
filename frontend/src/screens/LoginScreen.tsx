import { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity, Image, Alert, Platform, Keyboard, Animated, Easing, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useRouter } from 'expo-router';
import { login } from '../services/auth';
import { setUserData, getUserData } from '../utils/authStorage';
import { ApiError } from '../utils/api';

export const LoginScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const translateY = useState(new Animated.Value(0))[0];
  const [cardTop, setCardTop] = useState(0);
  const [fieldLayouts, setFieldLayouts] = useState<Record<string, { y: number; h: number }>>({});
  const [focusedKey, setFocusedKey] = useState<string | null>(null);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardVisible(true);
      setKeyboardHeight(e.endCoordinates?.height ?? 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      setKeyboardHeight(0);
    });
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const animateLift = (to: number) => {
    Animated.timing(translateY, {
      toValue: -Math.max(0, to),
      duration: 160,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  useEffect(() => {
    if (!focusedKey) { animateLift(0); return; }
    const node = fieldLayouts[focusedKey];
    if (!node) return;
    const focusedBottom = cardTop + node.y + node.h + 8; // 8px margin
    const available = winH - keyboardHeight - (insets.bottom || 0) - 12; // safe area and margin
    const needed = focusedBottom - available;
    animateLift(needed > 0 ? needed : 0);
  }, [focusedKey, fieldLayouts, cardTop, keyboardHeight, winH, insets.bottom]);

  // 안전한 onLayout 핸들러들
  const onMeasureCardTop = (e: any) => {
    const l = e?.nativeEvent?.layout;
    if (!l || typeof l.y !== 'number') return;
    setCardTop(l.y);
  };
  const onMeasureField = (key: string) => (e: any) => {
    const l = e?.nativeEvent?.layout;
    if (!l || typeof l.y !== 'number') return;
    setFieldLayouts(prev => ({ ...prev, [key]: { y: l.y, h: typeof l.height === 'number' ? l.height : 0 } }));
  };

  const onLogin = async () => {
    const username = email.trim();
    const pwd = password;
    if (!username || !pwd) {
      Alert.alert('로그인', 'ID와 비밀번호를 입력해 주세요.');
      return;
    }

    try {
      setSubmitting(true);
      
      // 먼저 로컬에 저장된 사용자 데이터 확인
      const storedUserData = await getUserData();
      if (storedUserData && storedUserData.username === username && storedUserData.password === pwd) {
        // 로컬 데이터와 일치하면 바로 로그인 성공
        router.replace('/(app)/home');
        return;
      }

      // 로컬 데이터가 없거나 일치하지 않으면 서버 API 호출
      const resp = await login(username, pwd);
      if (resp?.success && resp?.data?.accessToken && resp?.data?.refreshToken) {
        // 서버 응답 기반으로 사용자 전체 정보를 저장 (토큰 포함)
        const data = resp.data as any;
        await setUserData({
          userId: data.userId,
          username: data.username || username,
          nickname: data.nickname || '',
          imageUrl: data.imageUrl || '',
          createdAt: data.createdAt || new Date().toISOString(),
          accessToken: data.accessToken,
          refreshToken: data.refreshToken,
          accessTokenExpiresAt: data.accessTokenExpiresAt || '',
          refreshTokenExpiresAt: data.refreshTokenExpiresAt || '',
          tokenType: data.tokenType || 'Bearer',
          // 로컬 인증 편의를 위해 현재 로그인 비밀번호 저장 (authStorage.UserData의 선택 필드)
          password: pwd,
        });
        router.replace('/(app)/home');
      } else {
        const msg = resp?.message || '로그인에 실패했습니다. ID 또는 비밀번호를 확인해 주세요.';
        Alert.alert('오류', msg);
      }
    } catch (e: any) {
      if (e instanceof ApiError) {
        const serverMsg = (e.data && (e.data.message || e.data.error)) || e.message;
        Alert.alert('오류', serverMsg);
      } else {
        Alert.alert('오류', '네트워크 오류가 발생했습니다. 연결 상태를 확인해 주세요.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer style={styles.container} keyboardVerticalOffset={0} scrollable={false}>
      <Animated.View style={{ transform: [{ translateY }] }}>
      <View style={[styles.hero, keyboardVisible && styles.heroSmall]}>
        <Image source={require('../../assets/startilu.png')} style={styles.illustration} />
      </View>
      <View style={styles.card} onLayout={onMeasureCardTop}>
        <View style={styles.header}> 
          <Text style={styles.title}>Log in</Text>
        </View>
        <Text style={styles.label}>ID</Text>
        <View onLayout={onMeasureField('id')}>
          <TextField leftIconName="mail-outline" placeholder="ID" autoCapitalize="none" value={email} onChangeText={setEmail} onFocus={() => setFocusedKey('id')} />
        </View>
        <Text style={[styles.label, { marginTop: 6 }]}>비밀번호</Text>
        <View onLayout={onMeasureField('pwd')}>
          <TextField leftIconName="key-outline" placeholder="비밀번호" secureTextEntry value={password} onChangeText={setPassword} onFocus={() => setFocusedKey('pwd')} />
        </View>
        <GradientButton title={submitting ? '처리중...' : 'Log in'} onPress={submitting ? undefined : onLogin} style={{ marginTop: 12 }} />
        <TouchableOpacity onPress={() => router.replace('/signup')}>
          <Text style={styles.link}>계정이 없으신가요? Sign up</Text>
        </TouchableOpacity>
      </View>
      </Animated.View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: { paddingTop: 0 },
  hero: {
    height: 340,
    backgroundColor: 'rgba(14, 10, 24, 0.9)',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginHorizontal: -24,
    paddingRight: 0,
  },
  heroSmall: {
    height: 180,
    justifyContent: 'flex-end',
  },
  illustration: { width: '70%', height: 220, resizeMode: 'contain', transform: [{ translateX: 50 }] },
  header: { marginTop: 8, marginBottom: 16, alignItems: 'center' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', fontFamily: 'Poppins_600SemiBold' },
  label: { color: colors.textSecondary, marginBottom: 6, fontFamily: 'Poppins_400Regular' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 24,
    marginTop: -50,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  link: { color: colors.textSecondary, textAlign: 'center', marginTop: 14, fontFamily: 'Poppins_400Regular' },
});
