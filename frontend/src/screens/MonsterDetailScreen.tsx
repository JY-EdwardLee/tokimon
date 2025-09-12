import { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView, Alert } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useLocalSearchParams, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getUserData } from '../utils/authStorage';

export const MonsterDetailScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<any>();

  // Accept new key userMonsterId
  const monsterId: string | undefined = params?.userMonsterId ? String(params.userMonsterId) : undefined;

  // Fallbacks from params for first render
  const monsterLevel = Number(params?.level ?? 3);

  // User data state
  const [userData, setUserData] = useState<any>(null);

  // Generate user-specific storage keys
  const getUserStorageKeys = (userId: number) => ({
    USER_MONSTERS_KEY: `user_monsters_v1_user_${userId}`,
  });

  // Load user data
  useEffect(() => {
    (async () => {
      try {
        const storedUserData = await getUserData();
        if (storedUserData) {
          setUserData(storedUserData);
        }
      } catch (e) {
        console.error('Error loading user data:', e);
      }
    })();
  }, []);

  // Resolve image in the same way as HomeScreen does
  const resolveImageFromParams = (p: any) => {
    if (p?.image_key === 'egg') return require('../../assets/monster/egg.png');
    if (p?.imageUrl) return { uri: String(p.imageUrl) } as any;
    
    // Default monsters - match MonsterHomeScreen logic exactly
    const userMonsterId = Number(p?.userMonsterId ?? 0);
    if (userMonsterId === 1) {
      return require('../../assets/monster/yellow_level_3.png'); // 마루
    }
    if (userMonsterId === 2) {
      return require('../../assets/monster/green_level_3.png'); // 꿍이
    }
    
    // For user-created monsters, use gray as default
    return require('../../assets/monster/gray_level_3.png');
  };
  const monsterImage = resolveImageFromParams(params);

  // Initial state based on new param names
  const [name, setName] = useState<string>((params?.monsterName as string) ?? '마루');
  const [speechStyle, setSpeechStyle] = useState<number>(
    Number.isNaN(parseInt(String(params?.speechStyle ?? '0'), 10)) ? 0 : parseInt(String(params?.speechStyle ?? '0'), 10)
  );
  const affection = Number(params?.affection ?? 0);
  const wins = Number(params?.win ?? 0);
  const defeats = Number(params?.defeats ?? 0);
  const createdAt = typeof params?.createdAt === 'string' ? params.createdAt : undefined;

  const getStyleLabel = (code: number) => {
    switch (code) {
      case 1:
        return '정중한 스타일';
      case 2:
        return '친근한 스타일';
      default:
        return '애교 많은 스타일';
    }
  };

  // 함께한 시간 계산하는 로직 
  const elapsedText = useMemo(() => {
    if (!createdAt) return '—';
    const created = new Date(createdAt);
    if (Number.isNaN(created.getTime())) return '—';
    const now = new Date();
    let diff = now.getTime() - created.getTime();
    if (diff < 0) diff = 0;
    const dayMs = 24 * 60 * 60 * 1000;
    const hourMs = 60 * 60 * 1000;
    const days = Math.floor(diff / dayMs);
    const hours = Math.floor((diff % dayMs) / hourMs);
    return `${days}일 ${hours}시간`;
  }, [createdAt]);

  // Load the latest from storage for user-created monsters
  useEffect(() => {
    (async () => {
      if (!monsterId || !userData) return;
      try {
        const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
        const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
        if (!raw) return;
        const list: any[] = JSON.parse(raw);
        const target = Array.isArray(list) ? list.find((m) => String(m?.userMonsterId) === monsterId) : undefined;
        if (target) {
          if (typeof target.monsterName === 'string') setName(target.monsterName);
        }
      } catch {}
    })();
  }, [monsterId, userData]);

  const onSave = async () => {
    if (!monsterId || !userData) {
      Alert.alert('수정 불가', '기본 몬스터는 수정할 수 없어요.');
      return;
    }
    try {
      const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
      const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];
      let updated = false;
      const next = list.map((m) => {
        if (String(m?.userMonsterId) === monsterId) {
          updated = true;
          return { ...m, monsterName: (name || '').trim() || m.monsterName };
        }
        return m;
      });
      if (!updated) {
        Alert.alert('수정 불가', '수정할 몬스터를 찾을 수 없어요.');
        return;
      }
      await AsyncStorage.setItem(USER_MONSTERS_KEY, JSON.stringify(next));
      router.back();
    } catch (e) {
      Alert.alert('오류', '변경 사항 저장에 실패했어요.');
    }
  };

  const onDelete = () => {
    if (!monsterId || !userData) {
      Alert.alert('삭제 불가', '기본 몬스터는 삭제할 수 없어요.');
      return;
    }
    Alert.alert('몬스터 삭제', '정말 삭제하시겠어요? 이 작업은 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
            const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
            const list: any[] = raw ? JSON.parse(raw) : [];
            const next = list.filter((m) => String(m?.userMonsterId) !== monsterId);
            await AsyncStorage.setItem(USER_MONSTERS_KEY, JSON.stringify(next));
            router.back();
          } catch (e) {
            Alert.alert('오류', '삭제 중 문제가 발생했어요.');
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Header close button (placeholder X) */}
        <View style={styles.headerRow}>
          <View style={{ width: 24 }} />
          <Pressable accessibilityRole="button" hitSlop={8} style={styles.closeBtn} onPress={() => router.back()}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        {/* Level and progress ring with monster image */}
        <Text style={styles.levelText}>{`Lv.${monsterLevel}`}</Text>
        <View style={styles.ringWrap}>
          <View style={styles.ringBase} />
          <View style={styles.ringProgress} />
          <Image source={monsterImage} style={styles.monster} resizeMode="contain" />
        </View>

        {/* Name field */}
        <Text style={styles.sectionLabel}>설정된 이름</Text>
        <View style={styles.inputRow}>
          <TextField value={name} onChangeText={setName} style={{ flex: 1, paddingLeft: 15 }} />
        </View>

        {/* Speech style selector */}
        <Text style={styles.sectionLabel}>설정된 말투</Text>
        <Pressable accessibilityRole="button" style={styles.selectField} onPress={() => setSpeechStyle((prev) => (prev + 1) % 3)}>
          <Text style={styles.selectText}>{getStyleLabel(speechStyle)}</Text>
          <Text style={styles.dropdownCaret}>▾</Text>
        </Pressable>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statIcon}>📅</Text>
              <Text style={styles.statLabel}>함께한 시간</Text>
            </View>
            <Text style={styles.statValue}>{elapsedText}</Text>
          </View>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statIcon}>💬</Text>
              <Text style={styles.statLabel}>주고받은 대화수</Text>
            </View>
            <Text style={styles.statValue}>{affection}</Text>
          </View>
        </View>
        <View style={[styles.statsRow, { marginTop: 12 }]}>
          <View style={styles.statCol}>
            <View style={styles.statIconRow}>
              <Text style={styles.statWarn}>!</Text>
              <Text style={styles.statLabel}>토론 전적</Text>
            </View>
            <Text style={styles.statValue}>{`${wins}승 ${defeats}패`}</Text>
          </View>
          <View style={styles.statCol} />
        </View>

        {/* Actions */}
        <View style={styles.actionsRow}>
          <Pressable accessibilityRole="button" style={styles.deleteBtn} onPress={onDelete}>
            <Text style={styles.deleteText}>몬스터 삭제</Text>
          </Pressable>
          <GradientButton title="저장" onPress={onSave} style={{ flex: 1, marginLeft: 12 }} />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
};

const RING_SIZE = 220;
const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  closeText: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  levelText: {
    alignSelf: 'flex-start',
    marginLeft: 8,
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 20,
    marginBottom: 8,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  ringBase: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 14,
    borderColor: 'rgba(255,255,255,0.20)',
  },
  ringProgress: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#66D36E',
    borderBottomColor: 'transparent',
    borderWidth: 14,
    transform: [{ rotate: '45deg' }],
  },
  monster: {
    width: RING_SIZE * 0.6,
    height: RING_SIZE * 0.6,
  },
  sectionLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    marginTop: 8,
    marginBottom: 13,
  },
  inputRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 13,
  },
  selectField: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectText: {
    color: colors.textPrimary,
    fontWeight: '700',
  },
  dropdownCaret: {
    color: colors.textSecondary,
    fontSize: 16,
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 30,
    marginBottom: 10,
    marginLeft: 30,
  },
  statCol: {
    flex: 1,
  },
  statIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  statIcon: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  statWarn: {
    width: 18,
    height: 18,
    borderRadius: 9,
    textAlign: 'center',
    textAlignVertical: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    color: colors.textPrimary,
    fontWeight: '800',
    overflow: 'hidden',
  },
  statLabel: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  statValue: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 24,
  },
  deleteBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(36, 35, 51, 0.6)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  deleteText: {
    color: colors.textPrimary,
    fontWeight: '800',
  },
});