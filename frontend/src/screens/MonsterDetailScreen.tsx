import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView, Alert, Animated, Easing } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { TextField } from '../components/TextField';
import { GradientButton } from '../components/GradientButton';
import { colors } from '../theme/colors';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getUserData } from '../utils/authStorage';
import { getMonsterDetail, deleteMonster, updateMonster } from '../services/monsters';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Circle } from 'react-native-svg';
import { resolveMonsterImage } from '../utils/monsterImages';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
import { useWebSocket } from '../providers/WebSocketProvider';
import type { NotificationServerMessage } from '../services/notifications';

export const MonsterDetailScreen: React.FC = () => {
  const router = useRouter();
  const params = useLocalSearchParams<any>();

  const monsterId: string | undefined = params?.userMonsterId ? String(params.userMonsterId) : undefined;
  const [level, setLevel] = useState<number>(Number(params?.level ?? 0));
  const [userData, setUserData] = useState<any>(null);
  const { pushLocalNotification } = useWebSocket();
  const prevLevelRef = useRef<number | null>(null);
  const notifiedLevelsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef<boolean>(false);

  const [type, setType] = useState<number | undefined>(() => {
    const t = Number(params?.type);
    return Number.isNaN(t) ? undefined : t;
  });

  const monsterImage = useMemo(() => {
    return resolveMonsterImage({
      type,
      level,
      imageUrl: params?.imageUrl ? String(params.imageUrl) : undefined,
      image_key: (params as any)?.image_key as any,
    });
  }, [type, level, params?.imageUrl, (params as any)?.image_key]);

  const [name, setName] = useState<string>((params?.monsterName as string) ?? '마루');
  const [speechStyle, setSpeechStyle] = useState<number>(
    Number.isNaN(parseInt(String(params?.speechStyle ?? '0'), 10)) ? 0 : parseInt(String(params?.speechStyle ?? '0'), 10)
  );
  const [affection, setAffection] = useState<number>(Number(params?.affection ?? 0));
  const [wins, setWins] = useState<number>(Number(params?.wins ?? (params as any)?.win ?? 0));
  const [defeats, setDefeats] = useState<number>(Number(params?.defeats ?? 0));
  const [createdAt, setCreatedAt] = useState<string | undefined>(typeof params?.createdAt === 'string' ? params.createdAt : undefined);
  const [loading, setLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const progressAnim = useRef(new Animated.Value(0)).current;

  const getStyleLabel = (code: number) => {
    switch (code) {
      case 0: return '덤덤이';
      case 1: return '활발이';
      case 2: return '띠껍이';
      case 3: return '소심이';
      default: return '덤덤이';
    }
  };

  const getUserStorageKeys = (userId: number) => ({
    USER_MONSTERS_KEY: `user_monsters_v1_user_${userId}`,
  });
  useEffect(() => {
    const target = Math.max(0, Math.min(1, progress));
    Animated.timing(progressAnim, {
      toValue: target,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress]);

  useEffect(() => {
    const a = Math.max(0, affection);
    let computedLevel = 0;
    let computedProgress = 0;

    if (a < 5) {
      computedLevel = 0;
      computedProgress = a / 5;
    } else if (a < 10) {
      computedLevel = 1;
      computedProgress = (a - 5) / (10 - 5);
    } else if (a < 15) {
      computedLevel = 2;
      computedProgress = (a - 10) / (15 - 10);
    } else if (a < 20) {
      computedLevel = 3;
      computedProgress = (a - 15) / (20 - 15);
    } else {
      computedLevel = 3;
      computedProgress = 1; // max level shows full ring
    }

    if (level !== computedLevel) {
      setLevel(computedLevel);
    }
    if (Math.abs(progress - computedProgress) > 0.001) {
      setProgress(computedProgress);
    }

    // Skip notify on initial mount/hydration; start tracking from current level
    if (!initializedRef.current) {
      initializedRef.current = true;
      prevLevelRef.current = computedLevel;
      return;
    }

    // Local notification when level increases to 1, 2, or 3 (only once per level)
    try {
      const prev = prevLevelRef.current ?? -1;
      const isValidEvoLevel = computedLevel >= 1 && computedLevel <= 3;
      if (isValidEvoLevel && computedLevel > prev && !notifiedLevelsRef.current.has(computedLevel)) {
        const msg: NotificationServerMessage = {
          id: Date.now(),
          type: 'MONSTER_EVOLVED',
          userId: Number(userData?.userId ?? 0),
          timestamp: new Date().toISOString(),
          payload: {
            monsterId: Number(monsterId ?? 0),
            type: Number(type ?? 0),
            level: Number(computedLevel),
            monsterName: String(name ?? '몬스터'),
          },
        };
        pushLocalNotification(msg);
        notifiedLevelsRef.current.add(computedLevel);
      }
    } catch {}
    prevLevelRef.current = computedLevel;
  }, [affection]);

  // Reset notified levels when viewing a different monster
  useEffect(() => {
    notifiedLevelsRef.current.clear();
    prevLevelRef.current = null;
    initializedRef.current = false;
  }, [monsterId]);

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

  const fetchDetail = async () => {
    if (!monsterId) return;
    try {
      setLoading(true);
      setApiError(null);
      const resp = await getMonsterDetail(Number(monsterId));
      if (resp?.success && resp.data) {
        const d = resp.data;
        setName(d.monsterName ?? '');
        setLevel(d.level ?? 0);
        setAffection(d.affection ?? 0);
        setSpeechStyle(d.speechStyle ?? 0);
        setWins(d.wins ?? 0);
        setDefeats(d.defeats ?? 0);
        setCreatedAt(d.createdAt);
        if (typeof (d as any).type === 'number') setType((d as any).type);
      } else {
        setApiError(resp?.message || '상세 정보를 불러오지 못했습니다.');
      }
    } catch (e: any) {
      setApiError(e?.message || '네트워크 오류가 발생했습니다');
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchDetail();
    }, [monsterId])
  );

  const onSave = async () => {
    if (!monsterId) {
      Alert.alert('수정 불가', '수정할 몬스터를 찾을 수 없어요.');
      return;
    }
    try {
      setLoading(true);
      const payload = {
        monsterName: name.trim(),
        speechStyle: speechStyle,
        level: level,
        affection: affection,
      };

      const resp = await updateMonster(Number(monsterId), payload);

      if (resp?.success) {
        // 서버 업데이트 시간을 벌어주기 위해 약간의 딜레이 후 이동
        setTimeout(() => {
          setLoading(false);
          router.replace({ pathname: '/(app)/home', params: { refetch: '1' } });
        }, 500); // 0.5초 지연
      } else {
        setLoading(false);
        Alert.alert('저장 실패', resp?.message || '잠시 후 다시 시도해 주세요.');
      }
    } catch (e: any) {
      setLoading(false);
      const msg = e?.message || '변경 사항 저장에 실패했어요.';
      Alert.alert('오류', msg);
    }
  };

  const onDelete = () => {
    if (!monsterId) {
      Alert.alert('삭제 불가', '삭제할 몬스터를 찾을 수 없어요.');
      return;
    }
    Alert.alert('몬스터 삭제', '정말 삭제하시겠어요? 이 작업은 되돌릴 수 없어요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            const resp = await deleteMonster(Number(monsterId));
            if (resp?.success) {
              router.back();
            } else {
              Alert.alert('삭제 실패', resp?.message || '잠시 후 다시 시도해 주세요.');
            }
          } catch (e: any) {
            const msg = e?.message || '삭제 중 문제가 발생했어요.';
            Alert.alert('오류', msg);
          }
        },
      },
    ]);
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <View style={{ width: 24 }} />
          <Pressable accessibilityRole="button" hitSlop={8} style={styles.closeBtn} onPress={() => router.back()}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>

        <Text style={styles.levelText}>{`Lv.${level}`}</Text>
        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg} pointerEvents="none">
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={(RING_SIZE - STROKE_WIDTH) / 2}
              stroke={'rgba(255,255,255,0.20)'}
              strokeWidth={STROKE_WIDTH}
              fill="none"
            />
            <AnimatedCircle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={(RING_SIZE - STROKE_WIDTH) / 2}
              stroke={'#66D36E'}
              strokeWidth={STROKE_WIDTH}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={progressAnim.interpolate({ inputRange: [0, 1], outputRange: [CIRCUMFERENCE, 0] })}
              transform={`rotate(-90 ${RING_SIZE / 2} ${RING_SIZE / 2})`}
            />
          </Svg>
          <Image source={monsterImage} style={styles.monster} resizeMode="contain" />
        </View>

        <Text style={styles.sectionLabel}>설정된 이름</Text>
        <View style={styles.inputRow}>
          <TextField value={name} onChangeText={setName} style={{ flex: 1, paddingLeft: 15 }} />
        </View>

        <Text style={styles.sectionLabel}>설정된 말투</Text>
        <View style={styles.chipsContainer}>
          {[0, 1, 2, 3].map((code) => {
            const selected = speechStyle === code;
            return (
              <Pressable
                key={code}
                accessibilityRole="button"
                style={[styles.chip, selected && styles.chipSelected]}
                onPress={() => setSpeechStyle(code)}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                  {getStyleLabel(code)}
                </Text>
              </Pressable>
            );
          })}
        </View>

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

        <View style={styles.actionsRow}>
          <Pressable accessibilityRole="button" style={styles.deleteBtn} onPress={onDelete}>
            <Text style={styles.deleteText}>몬스터 삭제</Text>
          </Pressable>
          <GradientButton title="저장" onPress={onSave} style={{ flex: 1, marginLeft: 12 }} />
        </View>

        {loading && (
          <View style={{ marginTop: 12 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>상세 정보를 불러오는 중…</Text>
          </View>
        )}
        {!!apiError && !loading && (
          <View style={{ marginTop: 12 }}>
            <Text style={{ color: '#FF8A80', fontSize: 12 }}>{apiError}</Text>
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const RING_SIZE = 220;
const STROKE_WIDTH = 14;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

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
  ringSvg: {
    position: 'absolute',
    top: 0,
    left: 0,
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
  chipsContainer: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: 4,
    marginBottom: 8,
  },
  chipSelected: {
    backgroundColor: '#6C63FF33',
    borderColor: '#6C63FF',
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 12,
  },
  chipTextSelected: {
    color: colors.textPrimary,
    fontWeight: '700',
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