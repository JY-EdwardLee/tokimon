import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView, Dimensions, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../theme/colors';
import { ScreenContainer } from '../components/ScreenContainer';
import { getBackgroundColors } from '../components/BackgroundColor';

export const MonsterHomeScreen: React.FC = () => {
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const [starred, setStarred] = React.useState(false); // legacy, no longer used for per-monster
  const [starredById, setStarredById] = React.useState<Record<string, boolean>>({});
  const [pageIndex, setPageIndex] = React.useState(0);
  const SCREEN_WIDTH = Dimensions.get('window').width;
  const scrollRef = React.useRef<ScrollView>(null);
  const STAR_KEY = 'monster_starred_v1';
  const USER_MONSTERS_KEY = 'user_monsters_v1';
  const JUST_CREATED_KEY = 'user_monsters_just_created';
  const PROFILE_AVATAR_KEY = 'profile_avatar_uri';
  // Use measured width of the ScrollView viewport to size each page correctly
  const [pageWidth, setPageWidth] = React.useState<number>(SCREEN_WIDTH);
  const [profileAvatarUri, setProfileAvatarUri] = React.useState<string | null>(null);
  const onLayoutPager = (e: any) => {
    const w = e?.nativeEvent?.layout?.width;
    if (typeof w === 'number' && w > 0 && w !== pageWidth) setPageWidth(w);
  };

  // Owned monsters
  const defaultMonsters = [
    {
      userMonsterId: 1,
      monsterName: '마루',
      level: 3,
      bubble: '오늘 하루 어떠세요?',
      imageUrl: undefined,
      image_key: undefined,
      isRepcharacter: false,
      createdAt: '2024-02-09T12:50:00',
    },
    {
      userMonsterId: 2,
      monsterName: '꿍이',
      level: 3,
      bubble: '하이',
      imageUrl: undefined,
      image_key: undefined,
      isRepcharacter: false,
      createdAt: '2025-09-09T12:50:00',
    },
  ];
  type StoredMonster = {
    userMonsterId: number;
    monsterName: string;
    level: number;
    bubble?: string;
    image_key?: 'egg';
    imageUrl?: string;
    isRepcharacter: boolean;
    createdAt?: string;
  };
  const [storedMonsters, setStoredMonsters] = React.useState<StoredMonster[]>([]);

  // Load user-created monsters
  React.useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
        if (raw) {
          const list: StoredMonster[] = JSON.parse(raw);
          if (Array.isArray(list)) setStoredMonsters(list);
        }
      } catch {}
    })();
  }, []);

  // Load profile avatar
  React.useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PROFILE_AVATAR_KEY);
        if (raw) {
          setProfileAvatarUri(raw);
        }
      } catch {}
    })();
  }, []);

  const resolveImageSource = (m: any) => {
    if (m.image_key === 'egg') return require('../../assets/monster/egg.png');
    if (m.imageUrl) return { uri: m.imageUrl } as any;
    return require('../../assets/monster/gray_level_3.png');
  };

  const monsters = React.useMemo(() => {
    // map stored monsters to runtime objects with image resolved
    const mapped = storedMonsters.map((m) => ({
      ...m,
      bubble: m.bubble ?? '나 키워..',
      image: resolveImageSource(m),
    }));
    // inject local require() images for defaults
    const def = defaultMonsters.map((m) => ({
      ...m,
      image: m.userMonsterId === 1
        ? require('../../assets/monster/yellow_level_3.png')
        : require('../../assets/monster/green_level_3.png'),
    }));
    return [...def, ...mapped];
  }, [storedMonsters]);

  // Reload on screen focus so new creations appear, and move to the last monster page
  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;
      (async () => {
        try {
          const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
          if (!isActive) return;
          const list: any[] = raw ? JSON.parse(raw) : [];
          if (Array.isArray(list)) setStoredMonsters(list);
          // Only snap to last if a monster was just created
          const justCreated = await AsyncStorage.getItem(JUST_CREATED_KEY);
          if (justCreated === '1') {
            requestAnimationFrame(() => {
              const idx = (defaultMonsters.length + (Array.isArray(list) ? list.length : 0)) - 1;
              if (idx >= 0) {
                scrollRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
              }
            });
            await AsyncStorage.removeItem(JUST_CREATED_KEY);
          }
        } catch {}
      })();
      return () => {
        isActive = false;
      };
    }, [pageWidth])
  );

  const pages = React.useMemo(
    () => [
      ...monsters.map((m) => ({ ...m, pageType: 'monster' as const })),
      {
        id: 'ghost',
        pageType: 'ghost' as const,
        bubble: '나 키워..',
        image: require('../../assets/monster/ghost_monster.png'),
      },
    ],
    [monsters]
  );

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / pageWidth);
    setPageIndex(idx);
  };

  // Active dot should reflect only owned monsters (exclude ghost)
  const activeDotIndex = Math.min(pageIndex, monsters.length - 1);

  // Load persisted star states
  React.useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STAR_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') setStarredById(parsed);
        }
      } catch (e) {
        // noop
      }
    })();
  }, []);

  const toggleStarFor = async (id: string) => {
    try {
      setStarredById((prev) => {
        const currentlyOn = !!prev[id];
        // Build an exclusive map: if tapping the same starred id, turn it off; otherwise move the star
        const next: Record<string, boolean> = {};
        Object.keys(prev).forEach((k) => {
          next[k] = false;
        });
        next[id] = !currentlyOn; // true if we are selecting a new id, false if we are deselecting the same id
        AsyncStorage.setItem(STAR_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    } catch (e) {
      // noop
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
            source={profileAvatarUri ? { uri: profileAvatarUri } : require('../../assets/avatar_default.jpg')} 
            style={styles.avatarImage}
            resizeMode="cover"
          />
        </Pressable>
        <View style={{ flex: 1 }} />
        <View style={styles.bell} />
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
                          bubble: (p as any).bubble,
                          imageUrl: (p as any).imageUrl,
                          image_key: (p as any).image_key,
                          isRepcharacter: (p as any).isRepcharacter,
                          // help detail screen pick local fallback for defaults
                          type: (p as any).userMonsterId === 1 ? 1 : (p as any).userMonsterId === 2 ? 2 : 0,
                          createdAt: (p as any).createdAt,
                        }
                        })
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
                <Image
                  source={(p as any).image}
                  style={styles.character}
                  resizeMode="contain"
                />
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
          const keyVal = String((p as any).userMonsterId ?? Math.random());
          if ((p as any).pageType === 'ghost') {
            return (
              <Pressable
                key={keyVal}
                style={[styles.page, { width: pageWidth }]}
                accessibilityRole="button"
                onPress={() => router.replace('/monster-setup')}
              >
                {content}
              </Pressable>
            );
          }
          return (
            <View key={keyVal} style={[styles.page, { width: pageWidth }]}>
              {content}
            </View>
          );
        })}
      </ScrollView>

      {/* Pager dots (reflect only owned monsters count) */}
      <View style={styles.dotsRow}>
        {monsters.map((_, idx) => (
          <Pressable
            key={`dot-${idx}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => scrollRef.current?.scrollTo({ x: idx * pageWidth, animated: true })}
          >
            <View style={[styles.dot, { opacity: activeDotIndex === idx ? 1 : 0.4 }]} />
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
  bell: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  characterWrap: {
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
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
    marginBottom: 16,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textPrimary,
  },
});