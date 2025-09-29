import React from 'react';
import { View, Text, StyleSheet, Pressable, Image, Platform, ScrollView, Switch, Alert, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { TextField } from '../../../src/components/TextField';
import { colors } from '../../../src/theme/colors';
import { Ionicons } from '@expo/vector-icons';
import { FocusAwareKeyboardAvoider } from '../../../src/components/FocusAwareKeyboardAvoider';
import { getMyMonsters } from '../../../src/services/monsters';
import { getMonsterAssetBy } from '../../../src/utils/monsterImages';

// 공용 유틸 사용으로 이미지 해상 로직 일원화

const CATEGORIES = ['1:1 토론배틀', '소개팅', '주인 뒷담화(추후 구현 예정)'] as const;

export default function CommunityCreate() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [monsterIdx, setMonsterIdx] = React.useState(0);
  const [myMonsters, setMyMonsters] = React.useState<Array<{ userMonsterId: number; monsterName: string; type: number; level: number }>>([]);
  const [loadingMonsters, setLoadingMonsters] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState<typeof CATEGORIES[number]>('1:1 토론배틀');
  const [categoryOpen, setCategoryOpen] = React.useState(false);
  const [desc, setDesc] = React.useState('');
  const [isPrivate, setIsPrivate] = React.useState(false);
  const [password, setPassword] = React.useState('');

  const nextMonster = (dir: 1 | -1) => {
    setMonsterIdx((i) => {
      const total = myMonsters.length || 1;
      return (i + dir + total) % total;
    });
  };

  // 내 몬스터 불러오기
  React.useEffect(() => {
    (async () => {
      try {
        setLoadingMonsters(true);
        const resp = await getMyMonsters();
        if (resp?.success && Array.isArray(resp.data) && resp.data.length > 0) {
          const mapped = resp.data.map((m) => ({
            userMonsterId: m.userMonsterId,
            monsterName: m.monsterName,
            type: m.type,
            level: m.level,
          }));
          setMyMonsters(mapped);
          setMonsterIdx(0);
        } else {
          setMyMonsters([]);
        }
      } catch (e) {
        setMyMonsters([]);
      } finally {
        setLoadingMonsters(false);
      }
    })();
  }, []);

  const onCreate = () => {
    if (!title.trim()) {
      Alert.alert('제목을 입력해 주세요');
      return;
    }
    if (isPrivate && password.length < 4) {
      Alert.alert('비밀번호는 4자 이상 입력해 주세요');
      return;
    }
    const selected = myMonsters[monsterIdx];
    const userMonsterId = selected?.userMonsterId ? String(selected.userMonsterId) : undefined;
    // 카테고리에 따른 다음 화면 분기
    if (category === '1:1 토론배틀') {
      // 토론 설정 화면으로 이동 (그룹 세그먼트는 경로에서 제외됨)
      router.push({
        pathname: '/community/debate-settings',
        params: {
          title,
          desc,
          category,
          isPrivate: isPrivate ? '1' : '0',
          password,
          userMonsterId,
        },
      } as any);
      return;
    }
    if (category === '소개팅') {
      // 소개팅 설정 화면으로 이동 (필요 파라미터 전달)
      router.push({
        pathname: '/community/dating-settings',
        params: {
          title,
          desc,
          category,
          isPrivate: isPrivate ? '1' : '0',
          password,
          userMonsterId,
        },
      } as any);
      return;
    }
    // 주인 뒷담화(추후 구현 예정): 생성 차단 및 안내
    if (String(category).includes('뒷담화')) {
      Alert.alert('추후 구현 예정', '해당 카테고리는 곧 지원 예정입니다.');
      return;
    }
    // 기타 카테고리 기본 처리 (필요 시 확장)
    Alert.alert('방이 생성되었습니다.');
    router.back();
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: (insets.bottom || 0) + 24 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <FocusAwareKeyboardAvoider>
          {({ animatedStyle, containerOnLayout, fieldOnLayout, onFieldFocus }) => (
            <Animated.View style={animatedStyle}>
          <View style={[styles.card, { marginTop: 8 }]} onLayout={containerOnLayout}>            
            {/* 헤더 */}
            <View style={styles.headerRow}>
              <Text style={styles.headerTitle}>대화방 생성</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Pressable hitSlop={8} onPress={() => router.back()}>
                  <Ionicons name="close" size={20} color="#1F1F1F" />
                </Pressable>
              </View>
            </View>

            {/* 몬스터 선택 영역 (내 몬스터 조회 기반) */}
            <View style={styles.monsterSection}>
              <Pressable style={styles.arrowBtn} onPress={() => nextMonster(-1)}>
                <Ionicons name="chevron-back" size={20} color="#1F1F1F" />
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Text style={styles.monsterTitle}>대화 할 몬스터</Text>
                <Image
                  source={getMonsterAssetBy(myMonsters[monsterIdx]?.type, myMonsters[monsterIdx]?.level)}
                  style={styles.monsterImg}
                  resizeMode="contain"
                />
                <Text style={styles.monsterName}>
                  {loadingMonsters ? '로딩 중...' : myMonsters[monsterIdx]?.monsterName || '몬스터 없음'}
                </Text>
              </View>
              <Pressable style={styles.arrowBtn} onPress={() => nextMonster(1)}>
                <Ionicons name="chevron-forward" size={20} color="#1F1F1F" />
              </Pressable>
            </View>

            {/* 제목 */}
            <View onLayout={fieldOnLayout('title')}>
              <TextField
                placeholder="채팅방 제목"
                value={title}
                onChangeText={setTitle as any}
                onFocus={() => onFieldFocus('title')}
                placeholderTextColor="#6E7CA0"
                inputColor="#000"
                containerStyle={styles.inputContainer}
                style={{ fontSize: 16 }}
              />
            </View>

            {/* 카테고리 드롭다운 */}
            <View style={[styles.dropdownWrap, categoryOpen && styles.dropdownWrapOpen]}>
              <Pressable style={styles.dropdownHeader} onPress={() => setCategoryOpen((v) => !v)}>
                <Text style={styles.dropdownText}>{category}</Text>
                <Ionicons name={categoryOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#1F1F1F" />
              </Pressable>
              {categoryOpen && (
                <View style={styles.dropdownList}>
                  {CATEGORIES.map((c, idx) => (
                    <Pressable
                      key={c}
                      style={[styles.dropdownItem, idx === CATEGORIES.length - 1 && { borderBottomWidth: 0 }]}
                      onPress={() => { setCategory(c); setCategoryOpen(false); }}
                    >
                      <Text style={[styles.dropdownText, { paddingVertical: 12 }]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            {/* 설명 */}
            <View style={{ marginTop: 20 }} onLayout={fieldOnLayout('desc')}>
              <TextField
                placeholder="채팅방 설명을 입력해주세요."
                multiline
                value={desc}
                onChangeText={setDesc as any}
                onFocus={() => onFieldFocus('desc')}
                placeholderTextColor="#6E7CA0"
                inputColor="#000"
                containerStyle={styles.inputContainer}
                style={{ minHeight: 80, textAlignVertical: 'top' as any }}
              />
            </View>

            {/* 비밀방 설정 */}
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>비밀방 설정</Text>
              <Switch value={isPrivate} onValueChange={setIsPrivate} trackColor={{ false: '#E5E7EB', true: colors.primary }} thumbColor={'#fff'} />
            </View>

            {isPrivate && (
              <View onLayout={fieldOnLayout('password')}>
                <TextField
                  placeholder="*****"
                  value={password}
                  onChangeText={setPassword as any}
                  onFocus={() => onFieldFocus('password')}
                  placeholderTextColor="#6E7CA0"
                  inputColor="#000"
                  secureTextEntry
                  containerStyle={styles.inputContainer}
                  style={{ fontSize: 16 }}
                />
              </View>
            )}

            {/* 방 만들기 */}
            <Pressable style={styles.createBtn} onPress={onCreate}>
              <Text style={styles.createText}>방 만들기</Text>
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
    overflow: 'visible',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerTitle: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 18,
  },
  ttsBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: '#E8EEFF',
    borderWidth: 1,
    borderColor: '#D0DAFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ttsBtnText: {
    color: '#1F2B5C',
    fontWeight: '800',
    fontSize: 12,
  },
  monsterSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    marginBottom: 8,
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
  monsterTitle: {
    color: '#4A5568',
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 6,
  },
  monsterImg: {
    width: 140,
    height: 140,
  },
  monsterName: {
    color: '#1F1F1F',
    fontWeight: '900',
    fontSize: 16,
    marginTop: 6,
  },
  inputContainer: {
    backgroundColor: '#fff',
    borderColor: colors.border,
    // borderColor: '#D9E2FF',
    borderWidth: 1,
    minHeight: 50,
    borderRadius: 12,
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    ...Platform.select({ android: { elevation: 1 } }),
  },
  dropdownWrap: {
    marginTop: 10,
    position: 'relative',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  dropdownHeader: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    color: '#1F1F1F',
    fontWeight: '700',
  },
  dropdownList: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    zIndex: 50,
    ...Platform.select({ android: { elevation: 20 } }),
  },
  dropdownWrapOpen: {
    zIndex: 999,
    ...Platform.select({ android: { zIndex: 999, elevation: 20 } }),
  },
  dropdownItem: {
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  textArea: {
    marginTop: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 8,
  },
  switchRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchLabel: {
    color: '#1F1F1F',
    fontWeight: '700',
  },
  createBtn: {
    marginTop: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F2F3F7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  createText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '800',
  },
  overlayBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  overlayPanel: {
    width: '85%',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  anchorOverlayRoot: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
  },
  anchorPanel: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
});
