import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Alert, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../src/theme/colors';
import { TextField } from '../../../src/components/TextField';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FocusAwareKeyboardAvoider } from '../../../src/components/FocusAwareKeyboardAvoider';
import { createCommunityRoom } from '../../../src/services/rooms';

const THEMES: Array<'카페' | '레스토랑' | '술집' | '공원'> = ['카페', '레스토랑', '술집', '공원'];

export default function DatingSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    title?: string;
    desc?: string;
    isPrivate?: string; // '1' | '0'
    password?: string;
    userMonsterId?: string;
    category?: string;
  }>();

  const [theme, setTheme] = React.useState<typeof THEMES[number]>('카페');
  // 퍼르소나
  const [hobby, setHobby] = React.useState('');
  const [values, setValues] = React.useState('');
  const [job, setJob] = React.useState('');
  const [age, setAge] = React.useState('');
  const [gender, setGender] = React.useState<'남' | '여'>('남');
  const toggleGender = () => setGender((g) => (g === '남' ? '여' : '남'));

  const [submitting, setSubmitting] = React.useState(false);
  const onDone = async () => {
    if (submitting) return;
    try {
      setSubmitting(true);
      const title = params.title || '소개팅 방';
      const isPrivate = params.isPrivate === '1';
      const roomDetail = params.desc || '';
      const hostMonstersIdx = params.userMonsterId ? Number(params.userMonsterId) : undefined; // 서버의 내 몬스터 ID 직접 사용

      // 테마 이름을 서버 themeIdx로 매핑 (임시 매핑)
      const themeMap: Record<string, number> = { '카페': 1, '레스토랑': 2, '술집': 3, '공원': 4 };
      const meetingThemeIdx = themeMap[theme] ?? 1;

      const payload = {
        communityType: 2 as const,
        roomTitle: title,
        isPrivate,
        hostMonstersIdx,
        roomDetail,
        additionalInfo: {
          meetingThemeIdx,
          hostCharacterProfile: {
            hobby: hobby || '독서',
            values: values || '성실함',
            job: job || '개발자',
            age: Number(age) || 25,
            gender: gender === '남' ? 'MALE' : 'FEMALE',
          },
        },
      } as const;

      const resp = await createCommunityRoom(payload as any);
      if (resp?.success && resp.data) {
        const { roomIdx, roomType, meetingRoomIdx, roomTitle, meetingTheme } = resp.data as any;
        const q = {
          role: 'host',
          category: '소개팅',
          title: roomTitle || title,
          topic: meetingTheme || theme,
          topicMode: 'manual',
          mode: 'user_guided',
          monsterIdx: String(hostMonstersIdx),
          roomIdx: String(roomIdx),
          meetingRoomIdx: meetingRoomIdx != null ? String(meetingRoomIdx) : undefined,
          roomType,
          // Persona preview for waiting screen
          pHobby: hobby,
          pValues: values,
          pJob: job,
          pAge: age,
          pGender: gender,
        } as any;
        router.push({ pathname: '/comunity/waiting', params: q } as any);
      } else {
        Alert.alert('방 생성 실패', resp?.message || '알 수 없는 오류가 발생했습니다.');
      }
    } catch (e: any) {
      Alert.alert('방 생성 실패', e?.message || '네트워크 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: (insets.bottom || 0) + 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FocusAwareKeyboardAvoider>
          {({ animatedStyle, containerOnLayout, fieldOnLayout, onFieldFocus }) => (
            <Animated.View style={animatedStyle}>
        <View style={styles.card} onLayout={containerOnLayout}>
          {/* 헤더 */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>소개팅 설정</Text>
            <Pressable style={styles.headerClose} hitSlop={8} onPress={() => router.back()}>
              <Ionicons name="close" size={20} color="#1F1F1F" />
            </Pressable>
          </View>
          <Text style={styles.headerSubtitle}>테마와 페르소나를 설정해 주세요</Text>

          {/* 테마 선택 */}
          <Text style={styles.sectionTitle}>소개팅 테마 선택</Text>
          <View style={styles.themeGrid}>
            {THEMES.map((t) => (
              <Pressable
                key={t}
                style={[styles.themeTile, theme === t && styles.themeTileSelected]}
                onPress={() => setTheme(t)}
              >
                <Text style={[styles.themeTileText, theme === t && styles.themeTileTextSelected]}>{t}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionSpacer} />

          {/* 퍼르소나 설정 (구분감 있는 박스) */}
          <Text style={styles.sectionTitle}>몬스터 페르소나 설정</Text>
          <Text style={styles.helpText}>간단한 프로필을 설정하면 대화가 자연스러워져요.</Text>
          <View style={styles.personaBox}>
            <Text style={styles.fieldLabel}>취미</Text>
            <View onLayout={fieldOnLayout('hobby')}>
              <TextField
                placeholder="몬스터의 취미를 작성해주세요."
                value={hobby}
                onChangeText={setHobby as any}
                onFocus={() => onFieldFocus('hobby')}
                placeholderTextColor="#6E7CA0"
                inputColor="#000"
                containerStyle={styles.inputContainer}
              />
            </View>
            <Text style={styles.fieldLabel}>가치관</Text>
            <View onLayout={fieldOnLayout('values')}>
              <TextField
                placeholder="몬스터가 가진 가치관을 입력해주세요."
                value={values}
                onChangeText={setValues as any}
                onFocus={() => onFieldFocus('values')}
                placeholderTextColor="#6E7CA0"
                inputColor="#000"
                containerStyle={styles.inputContainer}
              />
            </View>
            <View style={styles.inlineRow}>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>직업</Text>
                <View onLayout={fieldOnLayout('job')}>
                  <TextField
                    placeholder="직업"
                    value={job}
                    onChangeText={setJob as any}
                    onFocus={() => onFieldFocus('job')}
                    placeholderTextColor="#6E7CA0"
                    inputColor="#000"
                    containerStyle={styles.inputContainer}
                  />
                </View>
              </View>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>나이</Text>
                <View onLayout={fieldOnLayout('age')}>
                  <TextField
                    placeholder="나이"
                    value={age}
                    onChangeText={setAge as any}
                    keyboardType="number-pad"
                    onFocus={() => onFieldFocus('age')}
                    placeholderTextColor="#6E7CA0"
                    inputColor="#000"
                    containerStyle={styles.inputContainer}
                  />
                </View>
              </View>
              <View style={styles.inlineInput}>
                <Text style={styles.fieldLabelSmall}>성별</Text>
                <View onLayout={fieldOnLayout('gender')}>
                  <Pressable
                    style={styles.toggle}
                    onPress={toggleGender}
                    accessibilityRole="button"
                    accessibilityLabel="성별 토글"
                  >
                    <Text style={styles.toggleText}>{gender === '남' ? '남자' : '여자'}</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>

          {/* 완료 버튼 */}
          <Pressable style={styles.confirmBtnPrimary} onPress={onDone}>
            <Text style={styles.confirmTextPrimary}>대기방으로 이동</Text>
          </Pressable>
        </View>
            </Animated.View>
          )}
        </FocusAwareKeyboardAvoider>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    position: 'relative',
  },
  headerTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 18,
    textAlign: 'center',
  },
  headerSubtitle: {
    color: '#6B7280',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  headerClose: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.06)',
    marginVertical: 8,
  },
  sectionTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 6,
    textAlign: 'center',
  },
  helpText: {
    color: '#6E7CA0',
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
    marginTop: -4,
    marginBottom: 6,
  },
  sectionSpacer: { height: 8 },
  personaBox: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFBFF',
  },
  fieldLabel: {
    color: '#1F1F1F',
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 6,
  },
  fieldLabelSmall: {
    color: '#4A5568',
    fontWeight: '700',
    marginBottom: 6,
  },
  themeGrid: {
    marginTop: 4,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  themeTile: {
    width: '48%',
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeTileSelected: {
    backgroundColor: '#FFEDE6',
    borderColor: '#FFD6C7',
  },
  themeTileText: {
    color: '#1F1F1F',
    fontWeight: '800',
  },
  themeTileTextSelected: {
    color: '#1F1F1F',
  },
  monsterSection: {
    marginTop: 10,
    marginBottom: 8,
  },
  monsterTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 14,
    marginBottom: 6,
    textAlign: 'center',
  },
  monsterPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrowBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: '#F4F6FF',
    borderWidth: 1,
    borderColor: '#D9E2FF',
  },
  monsterImg: {
    width: 120,
    height: 120,
  },
  monsterName: {
    color: '#1F1F1F',
    fontWeight: '900',
    marginTop: 6,
    textAlign: 'center',
  },
  inputContainer: {
    marginTop: 8,
    backgroundColor: '#fff',
    borderColor: colors.border,
    borderWidth: 1,
    minHeight: 48,
    borderRadius: 12,
  },
  // Segmented control styles (성별 토글)
  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: '#111827',
    borderColor: '#111827',
  },
  segmentText: { color: '#111827', fontWeight: '800' },
  segmentTextActive: { color: '#fff', fontWeight: '900' },
  toggle: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    marginTop: 8,
  },
  toggleText: { color: '#111827', fontWeight: '800', fontSize: 14 },
  inlineRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    alignItems: 'stretch',
  },
  inlineInput: {
    flex: 1,
  },
  confirmBtn: {
    marginTop: 18,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F2F3F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  confirmText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '800',
  },
  confirmBtnPrimary: {
    marginTop: 18,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  confirmTextPrimary: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '900',
  },
});
