import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView, Dimensions, NativeSyntheticEvent, NativeScrollEvent, Alert } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../theme/colors';
import { ScreenContainer } from '../components/ScreenContainer';
import { getBackgroundColors } from '../components/BackgroundColor';
import { getUserData, type UserData } from '../utils/authStorage';
import { getMyMonsters, setRepresentative } from '../services/monsters';
import { getTokens } from '../utils/authStorage';
import { resolveMonsterImage } from '../utils/monsterImagesWebp';
import { Alarm } from '../components/Alarm';
import { postJson } from '../utils/api';
import { useWebSocket } from '../providers/WebSocketProvider';
import type { NotificationServerMessage } from '../services/notifications';
import { ms } from '../utils/scale';

// Random bubble phrases for already-created monsters
const CREATED_MONSTER_BUBBLES = [
  '오늘 하루 어떠세요?',
  '요즘 기분은 어떠신가요?',
  '지금 뭐 하고 계세요?',
  '오늘은 특별한 일 있으셨어요?',
  '요즘 잘 지내고 계신가요?',
];

const getRandomBubble = (): string => {
  const idx = Math.floor(Math.random() * CREATED_MONSTER_BUBBLES.length);
  return CREATED_MONSTER_BUBBLES[idx];
};

// Ghost animated WebP
const GHOST_WEBP = require('../../assets/monster_webp/ghost.webp');
// (old PNG sequence frames removed)

// Stored monster shape used in local state and caching
type StoredMonster = {
  userMonsterId: number;
  monsterName: string;
  type?: number;
  level: number;
  bubble?: string;
  image_key?: 'egg' | undefined;
  imageUrl?: string;
  isRepcharacter: boolean;
  createdAt?: string;
};

// Detail과 동일한 affection → level 규칙 (affection 없으면 서버 level로 폴백)
const computeLevelFromAffection = (affection: unknown, serverLevel?: number): number => {
  const aNum = typeof affection === 'number' ? affection : Number(affection);
  if (!Number.isNaN(aNum)) {
    const a = Math.max(0, aNum);
    if (a < 2) return 0;
    if (a < 5) return 1;
    if (a < 10) return 2;
    return 3;
  }
  const lvl = typeof serverLevel === 'number' ? serverLevel : 0;
  return Math.max(0, Math.min(3, lvl));
};

// 서버 데이터만 사용하므로 기본 몬스터는 사용하지 않음

export const MonsterHomeScreen: React.FC = () => {
  
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const params = useLocalSearchParams<any>();
  const refetch = (params?.refetch as string | undefined) || undefined;
  const [starredById, setStarredById] = React.useState<Record<string, boolean>>({}); // derived from server
  const [pageIndex, setPageIndex] = React.useState(0);
  const SCREEN_WIDTH = Dimensions.get('window').width;
  const scrollRef = React.useRef<ScrollView>(null);
  // Use measured width of the ScrollView viewport to size each page correctly
  const [pageWidth, setPageWidth] = React.useState<number>(SCREEN_WIDTH);
  // Restore onLayout handler for pager width calculation
  const onLayoutPager = (e: any) => {
    const w = e?.nativeEvent?.layout?.width;
    if (typeof w === 'number' && w > 0 && w !== pageWidth) setPageWidth(w);
  };
  const [userData, setUserData] = React.useState<UserData | null>(null);
  const [storedMonsters, setStoredMonsters] = React.useState<StoredMonster[]>([]);
  const [profileAvatarUri, setProfileAvatarUri] = React.useState<string | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [repInFlightId, setRepInFlightId] = React.useState<string | null>(null);
  // PNG 시퀀스는 재사용 컴포넌트(PngSequence)에서 처리
  const { pushLocalNotification } = useWebSocket();
  const prevLevelsRef = React.useRef<Record<string, number>>({});

  // 서버에서 내 몬스터 목록을 가져와 상태에 반영하고, 로컬에도 캐시합니다.
  const fetchServerMonsters = React.useCallback(async () => {
    try {
      const resp = await getMyMonsters();
      if (resp?.success && Array.isArray(resp.data)) {
        const mapped: StoredMonster[] = resp.data.map((d) => ({
          userMonsterId: d.userMonsterId,
          monsterName: d.monsterName,
          type: d.type,
          level: computeLevelFromAffection(d.affection, d.level),
          bubble: getRandomBubble(),
          image_key: undefined,
          imageUrl: undefined,
          isRepcharacter: d.isRepcharacter,
          createdAt: d.createdAt,
        }));
        setStoredMonsters(mapped);
        setError(null);
      }
    } catch (e: any) {
      const status = e?.status || e?.response?.status;
      if (status === 401 || status === 403) {
        setError('권한 오류: 몬스터 목록을 불러올 수 없습니다. 다시 로그인해 주세요.');
      } else {
        setError('네트워크 오류: 몬스터 목록을 불러오지 못했습니다.');
      }
      // 실패 시에는 기존 AsyncStorage 로딩 로직이 동작함
    }
  }, []);

  // Generate user-specific storage keys
  const getUserStorageKeys = (userId: number) => ({
    PROFILE_AVATAR_KEY: `profile_avatar_uri_user_${userId}`,
  });

  // Load user data from authStorage
  React.useEffect(() => {
    (async () => {
      try {
        const storedUserData = await getUserData();
        console.log('userData loaded:', storedUserData);
        if (storedUserData) {
          setUserData(storedUserData);
        }
        // Token presence quick check
        try {
          const { accessToken, tokenType } = await getTokens();
          console.log('[Home] tokenPresent=', !!accessToken, 'type=', tokenType ?? 'Bearer');
        } catch {}
      } catch {}
    })();
  }, []);

  // 화면 마운트 시 항상 서버에서 몬스터 목록을 조회합니다.
  React.useEffect(() => {
    fetchServerMonsters();
  }, [fetchServerMonsters]);

  // 로컬 캐시 로딩 제거: 서버만 사용

  // Reload on screen focus: fetch server data once
  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;
      console.log('Screen focused, reloading data');
      (async () => {
        try {
          const u = await getUserData();
          if (isActive && u) setUserData(u);
          await fetchServerMonsters();
        } catch {}
      })();
      return () => {
        isActive = false;
      };
    }, [])
  );

  // Handle explicit refetch flag via route param
  React.useEffect(() => {
    if (refetch === '1') {
      (async () => {
        try {
          await fetchServerMonsters();
        } catch {}
      })();
    }
  }, [refetch, fetchServerMonsters]);

  // 레거시 폴링 제거: 포커스/초기 진입에서만 서버 조회

  // Load profile avatar
  React.useEffect(() => {
    if (!userData?.userId) return;
    
    (async () => {
      try {
        const { PROFILE_AVATAR_KEY } = getUserStorageKeys(userData.userId);
        const raw = await AsyncStorage.getItem(PROFILE_AVATAR_KEY);
        if (raw) {
          setProfileAvatarUri(raw);
        }
      } catch {}
    })();
  }, [userData?.userId]);

  const resolveImageSource = (m: any) => resolveMonsterImage(m);

  // 서버 목록에서 대표 상태를 도출하여 표시
  React.useEffect(() => {
    const map: Record<string, boolean> = {};
    for (const m of storedMonsters) {
      map[String(m.userMonsterId)] = !!m.isRepcharacter;
    }
    setStarredById(map);
  }, [storedMonsters]);

  const monsters = React.useMemo(() => {
    return storedMonsters.map((m) => ({
      ...m,
      bubble: m.bubble ?? '나 키워..',
      image: resolveImageSource(m),
    }));
  }, [storedMonsters]);

  // 레벨 상승 감지 시 로컬 알림 버퍼에 추가 (Alarm 배지/목록 반영)
  React.useEffect(() => {
    const hadPrev = Object.keys(prevLevelsRef.current).length > 0;
    const nextLevels: Record<string, number> = {};
    for (const m of storedMonsters) {
      const idStr = String(m.userMonsterId);
      nextLevels[idStr] = m.level;
      if (hadPrev) {
        const prev = prevLevelsRef.current[idStr];
        if (typeof prev === 'number' && m.level > prev) {
          try {
            const serverMsg: NotificationServerMessage = {
              id: Date.now(),
              type: 'MONSTER_EVOLVED',
              userId: Number(userData?.userId ?? 0),
              timestamp: new Date().toISOString(),
              payload: {
                monsterId: Number(m.userMonsterId),
                type: Number(m.type ?? 0),
                level: Number(m.level),
                monsterName: String(m.monsterName ?? '몬스터'),
              },
            };
            pushLocalNotification(serverMsg);
          } catch {}
        }
      }
    }
    prevLevelsRef.current = nextLevels;
  }, [storedMonsters, userData?.userId, pushLocalNotification]);

  // Remove duplicate focus effect

  // 대표 몬스터 카드로 자동 스크롤 (서버 목록 갱신 시)
  React.useEffect(() => {
    const repIdx = storedMonsters.findIndex((m) => m.isRepcharacter);
    if (repIdx >= 0 && repIdx !== pageIndex) {
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ x: repIdx * pageWidth, animated: true });
        setPageIndex(repIdx);
      });
    }
  }, [storedMonsters, pageWidth]);

  const pages = React.useMemo(
    () => [
      ...monsters.map((m) => ({ ...m, pageType: 'monster' as const })),
      {
        id: 'ghost',
        pageType: 'ghost' as const,
        bubble: '나 키워..',
        // ghost page uses PNG sequence frames
      },
    ],
    [monsters]
  );

  // Determine ghost page index (after all monster pages)
  const ghostPageIndex = React.useMemo(() => monsters.length, [monsters]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / pageWidth);
    setPageIndex(idx);
  };

  // Active dot now reflects all pages (monsters + ghost)

  const toggleStarFor = async (id: string) => {
    if (!userData?.userId) return;
    
    try {
      const currentlyOn = !!starredById[id];
      if (currentlyOn) return; // 이미 대표
      if (repInFlightId) return; // 중복 요청 방지
      setRepInFlightId(id);
      const resp = await setRepresentative(Number(id));
      if (!resp?.success) {
        Alert.alert('대표 몬스터 설정 실패', resp?.message || '잠시 후 다시 시도해 주세요.');
        return;
      }
      // 성공 시 서버 동기화
      await fetchServerMonsters();
    } catch (e) {
      const msg = (e as any)?.message || '네트워크 오류가 발생했습니다.';
      Alert.alert('대표 몬스터 설정 실패', msg);
    } finally {
      setRepInFlightId(null);
    }
  };

  // Local update helper no longer needed; rely on server fetch
  const updateMonsterRepStatus = async (_selectedId: string, _isRep: boolean) => {};

  const handleGhostPress = async () => {
    console.log('[Ghost] pressed');
    if (storedMonsters.length >= 3) {
      Alert.alert('몬스터 생성 불가', '최대 3마리까지만 몬스터를 생성할 수 있어요.');
      return;
    }
    router.push('/monster-setup');
  };

  const handleMonsterPress = async (p: any) => {
    try {
      console.log('[MonsterHome] monster pressed:', {
        id: String(p.userMonsterId),
        name: p.monsterName,
        type: p.type,
        level: p.level,
      });
      // Prefer: per-monster session via REST upsert
      let sessionIdToUse: number | undefined = undefined;
      try {
        if (params?.sessionId) {
          sessionIdToUse = Number(params.sessionId as any);
        } else if (p?.userMonsterId && userData?.userId) {
          console.log('[MonsterHome] creating session via REST', {
            userId: Number(userData.userId),
            monsterId: Number(p.userMonsterId),
            monsterName: String(p.monsterName ?? '몬스터'),
          });
          const resp: any = await postJson('/chat/self/session', {
            userId: Number(userData.userId),
            monsterId: Number(p.userMonsterId),
            monsterName: String(p.monsterName ?? '몬스터'),
          });
          console.log('[MonsterHome] session create response', resp);
          const sid = typeof resp?.sessionId === 'number'
            ? resp.sessionId
            : (resp?.data?.sessionId as number | undefined);
          console.log('[MonsterHome] parsedSid=', sid);
          if (sid) {
            sessionIdToUse = Number(sid);
            console.log('[MonsterHome] sessionIdToUse=', sessionIdToUse);
          }
        }
      } catch (e) {
        console.warn('[MonsterHome] session create failed, proceeding without sessionId', e);
      }

      router.push({
        pathname: '/monster-chat',
        params: {
          friendId: String(p.userMonsterId),
          friendName: p.monsterName,
          repMonsterIdx: p.userMonsterId,
          repMonsterType: p.type != null ? String(p.type) : undefined,
          repMonsterLevel: p.level != null ? String(p.level) : undefined,
          repMonsterName: p.monsterName,
          sessionId: sessionIdToUse != null ? String(sessionIdToUse) : undefined,
        },
      });
    } catch (e) {
      console.warn('[MonsterHome] navigation error:', e);
    }
  };

  return (
    <ScreenContainer style={styles.container} gradientColors={getBackgroundColors('monsterHome')}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable 
          style={styles.avatar}
          accessibilityRole="button"
          onPress={() => router.push('/edit-profile')}
        >
          <Image 
            source={
              userData?.imageUrl 
                ? { uri: userData.imageUrl } 
                : profileAvatarUri 
                  ? { uri: profileAvatarUri } 
                  : require('../../assets/avatar_default.jpg')
            } 
            style={styles.avatarImage}
            resizeMode="cover"
          />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Alarm size={50} />
      </View>

      {/* Paged characters (monsters + ghost) */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pager}
        onLayout={onLayoutPager}
        onMomentumScrollEnd={onMomentumEnd}
      >
        {pages.map((p) => {
          const content = (
            <>
              {/* Character with overlays */}
              <View style={styles.characterWrap}>
                {p.pageType !== 'ghost' && (
                  <View style={[styles.levelBadge, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                    <Text style={styles.levelText}>{`LV.${(p as any).level}`}</Text>
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={8}
                      onPress={() =>
                        router.push({pathname: '/monster', params: {
                          userMonsterId: String((p as any).userMonsterId),
                          monsterName: (p as any).monsterName,
                          level: (p as any).level,
                          type: (p as any).type,
                          bubble: (p as any).bubble,
                          imageUrl: (p as any).imageUrl,
                          image_key: (p as any).image_key,
                          isRepcharacter: (p as any).isRepcharacter,
                          createdAt: (p as any).createdAt,
                        }})
                      }
                    >
                      <Text style={styles.levelHelp}>?</Text>
                    </Pressable>
                  </View>
                )}
                <View style={styles.bubble}>
                  <Text style={styles.bubbleText} numberOfLines={2}>
                    {p.bubble}
                  </Text>
                </View>
                {p.pageType === 'ghost' ? (
                  <ExpoImage
                    source={GHOST_WEBP}
                    style={styles.character}
                    contentFit="contain"
                    transition={0}
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleMonsterPress(p)}
                  >
                    <ExpoImage
                      source={(p as any).image}
                      style={styles.character}
                      contentFit="contain"
                      transition={0}
                      cachePolicy="memory-disk"
                    />
                  </Pressable>
                )}
              </View>
              {/* Name with toggleable star to the right (hide for ghost) */}
              {p.pageType !== 'ghost' && (
                <View style={styles.nameRow}>
                  <Text style={styles.nameText}>{(p as any).monsterName}</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => toggleStarFor(String((p as any).userMonsterId))}
                    hitSlop={8}
                    style={styles.starButton}
                  >
                    <Text style={[styles.star, starredById[String((p as any).userMonsterId)] ? styles.starOn : styles.starOff]}>
                      {starredById[String((p as any).userMonsterId)] ? '★' : '☆'}
                    </Text>
                  </Pressable>
                </View>
              )}
            </>
          );
          const keyVal = String((p as any).id ?? (p as any).userMonsterId ?? 'ghost');
          if ((p as any).pageType === 'ghost') {
            return (
              <Pressable
                key={keyVal}
                style={[styles.page, { width: pageWidth }]}
                accessibilityRole="button"
                onPress={handleGhostPress}
              >
                {content}
              </Pressable>
            );
          }
          return (
            <Pressable
              key={keyVal}
              style={[styles.page, { width: pageWidth }]}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => handleMonsterPress(p)}
            >
              {content}
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Pager dots (reflect all pages including ghost) */}
      <View style={styles.dotsRow}>
        {pages.map((_, idx) => (
          <Pressable
            key={`dot-${idx}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => scrollRef.current?.scrollTo({ x: idx * pageWidth, animated: true })}
          >
            <View style={[
              styles.dot,
              { opacity: Math.min(pageIndex, pages.length - 1) === idx ? 1 : 0.4 },
            ]} />
          </Pressable>
        ))}
      </View>

      {/* Bottom Nav */}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 40,
    paddingHorizontal: 20,
    // ScreenContainer already provides gradient background
  },
  pager: {
    // center pages vertically within content
  },
  page: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    marginVertical: 20,
    
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    borderRadius: 30,
    backgroundColor: colors.card,
  },
  characterWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 80,
    marginBottom: 8,
  },
  character: {
    width: '80%',
    height: undefined,
    aspectRatio: 1,
    zIndex: 1,
  },
  // Overlays
  levelBadge: {
    position: 'absolute',
    top: 50,
    left: 20,
    backgroundColor: 'transparent',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    zIndex: 2,
  },
  levelText: {
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  levelHelp: {
    color: colors.textSecondary,
    fontWeight: '800',
    fontSize: 14,
  },
  bubble: {
    position: 'absolute',
    top: -35,
    right: -10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    maxWidth: '70%',
    zIndex: 2,
  },
  bubbleText: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  // Name row directly below character
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 24,
  },
  nameText: {
    textAlign: 'center',
    color: colors.textPrimary,
    fontWeight: '800',
    fontSize: 18,
  },
  starButton: {
    marginLeft: 8,
  },
  star: {
    fontSize: 18,
  },
  starOn: {
    color: '#FFD54F', // amber
  },
  starOff: {
    color: colors.textSecondary,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 130,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textPrimary,
  },
});