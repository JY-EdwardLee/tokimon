import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform, Alert, Animated, Keyboard, ToastAndroid, InteractionManager } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../../src/theme/colors';
import { TextField } from '../../../src/components/TextField';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { FocusAwareKeyboardAvoider } from '../../../src/components/FocusAwareKeyboardAvoider';
import { createCommunityRoom } from '../../../src/services/rooms';
import { patchJson, getJson } from '../../../src/utils/api';
import { useCommunityRoomWS } from '../../../src/hooks/useCommunityRoomWS';
import { useDatingStore } from '../../../src/stores/datingStore';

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
    // edit mode
    edit?: string; // '1' for edit
    roomIdx?: string;
    meetingThemeIdx?: string;
    pHobby?: string; pValues?: string; pJob?: string; pAge?: string; pGender?: string;
  }>();

  const isEdit = params.edit === '1';
  const themeIdxToName: Record<number, typeof THEMES[number]> = { 1: '카페', 2: '레스토랑', 3: '술집', 4: '공원' };
  const nameToThemeIdx: Record<string, number> = { '카페': 1, '레스토랑': 2, '술집': 3, '공원': 4 };
  const initialTheme: typeof THEMES[number] = (() => {
    const idx = params.meetingThemeIdx ? Number(params.meetingThemeIdx) : undefined;
    return (idx && themeIdxToName[idx]) ? themeIdxToName[idx] : '카페';
  })();
  const [theme, setTheme] = React.useState<typeof THEMES[number]>(initialTheme);
  // 퍼르소나
  const [hobby, setHobby] = React.useState(params.pHobby || '');
  const [values, setValues] = React.useState(params.pValues || '');
  const [job, setJob] = React.useState(params.pJob || '');
  const [age, setAge] = React.useState(params.pAge || '');
  const [gender, setGender] = React.useState<'남' | '여'>(
    (params.pGender === '여' || params.pGender === 'FEMALE') ? '여' : '남'
  );
  const toggleGender = () => setGender((g) => (g === '남' ? '여' : '남'));

  const [submitting, setSubmitting] = React.useState(false);

  // 편집 모드: WS 초기화 (roomIdx가 있을 때만 활성)
  const editRoomId = React.useMemo(() => {
    const raw = params.roomIdx != null ? Number(params.roomIdx) : undefined;
    return raw && Number.isFinite(raw) ? raw : undefined;
  }, [params.roomIdx]);
  const { updateSettings } = useCommunityRoomWS(editRoomId, {
    onMessage: () => {},
    onError: () => {},
  } as any);
  const { setMeetingTheme } = useDatingStore();

  // 편집 모드에서 서버의 기존 방 정보를 불러와 프리필
  React.useEffect(() => {
    if (!isEdit) return;
    const roomId = params.roomIdx ? Number(params.roomIdx) : undefined;
    if (!roomId) return;
    (async () => {
      try {
        const resp: any = await getJson<any>(`/community/rooms/${roomId}`);
        const d = resp?.data ?? resp;
        if (!d) return;
        // 공통 필드
        try { if (d.roomTitle) (params as any).title = d.roomTitle; } catch {}
        try { if (typeof d.isPrivate === 'boolean') (params as any).isPrivate = d.isPrivate ? '1' : '0'; } catch {}
        try { if (d.roomDetail != null) (params as any).desc = d.roomDetail; } catch {}
        try { if (d.hostMonstersIdx != null) (params as any).userMonsterId = String(d.hostMonstersIdx); } catch {}
        // 소개팅 전용: 테마, 페르소나
        if (d.meetingThemeIdx != null) {
          const name = themeIdxToName[Number(d.meetingThemeIdx)];
          if (name) setTheme(name);
        }
        const p = d.hostCharacterProfile || d.characterProfile || d.profile;
        if (p) {
          if (p.hobby != null) setHobby(String(p.hobby));
          if (p.values != null) setValues(String(p.values));
          if (p.job != null) setJob(String(p.job));
          if (p.age != null && !Number.isNaN(Number(p.age))) setAge(String(p.age));
          if (p.gender === 'FEMALE') setGender('여');
          if (p.gender === 'MALE') setGender('남');
        }
      } catch (e) {
        // 프리필 실패는 치명적이지 않음
      }
    })();
  }, [isEdit, params.roomIdx]);
  const onDone = async () => {
    if (submitting) return;
    try {
      setSubmitting(true);
      const title = params.title || '소개팅 방';
      const isPrivate = params.isPrivate === '1';
      const roomDetail = params.desc || '';
      const hostMonstersIdx = params.userMonsterId ? Number(params.userMonsterId) : undefined; // 서버의 내 몬스터 ID 직접 사용
      const password = (params as any).password ? String((params as any).password) : undefined;
      if (hostMonstersIdx == null || Number.isNaN(hostMonstersIdx)) {
        Alert.alert('안내', '방장 몬스터 선택에 실패했습니다. 이전 화면에서 다시 시도해 주세요.');
        return;
      }

      // 테마 이름을 서버 themeIdx로 매핑
      const meetingThemeIdx = nameToThemeIdx[theme] ?? 1;

      // 소개팅 페르소나 필수값 검증
      if (!hobby?.trim() || !values?.trim() || !job?.trim() || !age?.trim()) {
        Alert.alert('입력 확인', '소개팅 방에서는 취미, 가치관, 직업, 나이를 모두 입력해야 합니다.');
        return;
      }
      const ageNum = Number(age);
      if (!Number.isFinite(ageNum) || ageNum <= 0) {
        Alert.alert('입력 확인', '나이는 1 이상의 숫자로 입력해주세요.');
        return;
      }

      if (isEdit) {
        const roomId = editRoomId;
        if (!roomId) throw new Error('roomIdx가 없습니다.');
        const body: any = {
          roomTitle: title,
          isPrivate,
          roomDetail,
          meetingThemeIdx,
          hostCharacterProfile: {
            hobby: hobby,
            values: values,
            job: job,
            age: ageNum,
            gender: gender === '남' ? 'MALE' : 'FEMALE',
          },
          hostMonstersIdx,
          ...(isPrivate && password ? { password } : {}),
        };
        // REST -> WebSocket 전환
        await updateSettings?.(body);
        Alert.alert('설정이 저장되었습니다.');
        router.back();
        return;
      }

      const payload = {
        communityType: 2 as const,
        roomTitle: title,
        isPrivate,
        hostMonstersIdx,
        roomDetail,
        ...(isPrivate && password ? { password } : {}),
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
        // Host 측에서도 즉시 전역 store에 테마 라벨을 저장하여 MeetingRoom에서 기본값(카페)로 떨어지지 않게 함
        try { setMeetingTheme((() => { const idx = meetingThemeIdx; const map: Record<number, '카페'|'레스토랑'|'술집'|'공원'> = {1:'카페',2:'레스토랑',3:'술집',4:'공원'}; return map[idx] || theme; })()); } catch {}
        const q = {
          role: 'host',
          category: '소개팅',
          title: roomTitle || title,
          topic: meetingTheme || theme,
          topicMode: 'manual',
          mode: 'user_guided',
          monsterIdx: String(hostMonstersIdx),
          roomIdx: String(roomIdx),
          roomId: String(roomIdx),
          meetingRoomIdx: meetingRoomIdx != null ? String(meetingRoomIdx) : undefined,
          roomType,
          meetingThemeIdx: String(meetingThemeIdx),
          // Persona preview for waiting screen
          pHobby: hobby,
          pValues: values,
          pJob: job,
          pAge: age,
          pGender: gender,
        } as any;
        const pathname = '/community/waiting-dating';
        try { console.log('[NAV][waiting-dating][push]', { pathname, params: q }); } catch {}
        try { Keyboard.dismiss(); } catch {}
        // 사용자 피드백 (안드로이드 토스트)
        try { if (Platform.OS === 'android') { ToastAndroid.show('대기방으로 이동합니다…', ToastAndroid.SHORT); } } catch {}
        // 짧은 지연 후, 인터랙션 종료 뒤 replace 호출로 전환 안정화
        await new Promise((r) => setTimeout(r, 40));
        await new Promise<void>((resolve) => {
          try {
            InteractionManager.runAfterInteractions(() => resolve());
          } catch { resolve(); }
        });
        try {
          router.replace({ pathname, params: q } as any);
          console.log('[NAV][waiting-dating][after] called replace');
        } catch (e) {
          console.log('[NAV][waiting-dating][replace-error]', e);
        }
        // 폴백: 혹시 replace가 효과가 없을 경우 push 한 번 더 시도
        try {
          setTimeout(() => {
            try { router.push({ pathname, params: q } as any); console.log('[NAV][waiting-dating][fallback-push]'); } catch {}
          }, 120);
        } catch {}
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
            <Text style={styles.headerTitle}>{isEdit ? '소개팅 설정 변경' : '소개팅 설정'}</Text>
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
                  <View style={styles.segmentRow}>
                    <Pressable
                      style={[styles.segment, gender === '남' && styles.segmentActive]}
                      onPress={() => setGender('남')}
                    >
                      <Text style={[styles.segmentText, gender === '남' && styles.segmentTextActive]}>남자</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.segment, gender === '여' && styles.segmentActive]}
                      onPress={() => setGender('여')}
                    >
                      <Text style={[styles.segmentText, gender === '여' && styles.segmentTextActive]}>여자</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            </View>
          </View>

          {/* 완료 버튼 */}
          <Pressable style={styles.confirmBtnPrimary} onPress={onDone}>
            <Text style={styles.confirmTextPrimary}>{isEdit ? '저장' : '대기방으로 이동'}</Text>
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
  // toggle 제거 (세그먼트 사용)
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
