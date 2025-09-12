import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ScrollView, Dimensions, NativeSyntheticEvent, NativeScrollEvent, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors } from '../theme/colors';
import { ScreenContainer } from '../components/ScreenContainer';
import { getBackgroundColors } from '../components/BackgroundColor';
import { getUserData } from '../utils/authStorage';

export const MonsterHomeScreen: React.FC = () => {
  console.log('MonsterHomeScreen rendering...');
  
  //const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const router = useRouter();
  const [starred, setStarred] = React.useState(false); // legacy, no longer used for per-monster
  const [starredById, setStarredById] = React.useState<Record<string, boolean>>({});
  const [pageIndex, setPageIndex] = React.useState(0);
  const SCREEN_WIDTH = Dimensions.get('window').width;
  const scrollRef = React.useRef<ScrollView>(null);
  // Use measured width of the ScrollView viewport to size each page correctly
  const [pageWidth, setPageWidth] = React.useState<number>(SCREEN_WIDTH);
  const [userData, setUserData] = React.useState<UserData | null>(null);
  const [storedMonsters, setStoredMonsters] = React.useState<StoredMonster[]>([]);
  const [profileAvatarUri, setProfileAvatarUri] = React.useState<string | null>(null);
  const [isInitialLoad, setIsInitialLoad] = useState(true);

  // Generate user-specific storage keys
  const getUserStorageKeys = (userId: number) => ({
    STAR_KEY: `monster_starred_v1_user_${userId}`,
    USER_MONSTERS_KEY: `user_monsters_v1_user_${userId}`,
    JUST_CREATED_KEY: `user_monsters_just_created_user_${userId}`,
    PROFILE_AVATAR_KEY: `profile_avatar_uri_user_${userId}`,
  });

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

  // Load user data from authStorage
  React.useEffect(() => {
    (async () => {
      try {
        const storedUserData = await getUserData();
        console.log('userData loaded:', storedUserData);
        if (storedUserData) {
          setUserData(storedUserData);
        }
      } catch {}
    })();
  }, []);

  // Load user-created monsters (depends on userData)
  React.useEffect(() => {
    if (!userData?.userId) return;
    
    console.log('Loading monsters for user:', userData.userId);
    
    (async () => {
      try {
        const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
        console.log('Loading from key:', USER_MONSTERS_KEY);
        
        const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
        console.log('Raw monster data:', raw);
        
        if (raw) {
          const list: StoredMonster[] = JSON.parse(raw);
          console.log('Parsed monsters:', list.length, list);
          
          if (Array.isArray(list)) {
            setStoredMonsters(list);
            console.log('Stored monsters updated in state');
          }
        } else {
          console.log('No monster data found');
          setStoredMonsters([]);
        }
      } catch (e) {
        console.error('Error loading monsters:', e);
      }
    })();
  }, [userData?.userId]);

  // Reload on screen focus so new creations appear, and move to the last monster page
  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;
      console.log('Screen focused, reloading data');
      
      (async () => {
        try {
          // Reload user data
          const storedUserData = await getUserData();
          console.log('Reloaded user data on focus:', storedUserData?.userId);
          
          if (isActive && storedUserData) {
            setUserData(storedUserData);
            
            // Load user-specific monsters
            const { USER_MONSTERS_KEY, JUST_CREATED_KEY, STAR_KEY } = getUserStorageKeys(storedUserData.userId);
            console.log('Focus reload - checking keys:', { USER_MONSTERS_KEY, JUST_CREATED_KEY });
            
            const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
            console.log('Focus reload - raw monster data:', raw);
            
            if (!isActive) return;
            const list: any[] = raw ? JSON.parse(raw) : [];
            console.log('Focus reload - parsed monsters:', list.length, list);
            
            if (Array.isArray(list)) {
              setStoredMonsters(list);
              console.log('Focus reload - monsters set in state');
            }
            
            // Check if a monster was just created
            const justCreated = await AsyncStorage.getItem(JUST_CREATED_KEY);
            console.log('Focus reload - just created flag:', justCreated);
            
            if (justCreated === '1') {
              // New monster created - scroll to last
              console.log('New monster detected on focus, scrolling to last');
              
              requestAnimationFrame(() => {
                const idx = (defaultMonsters.length + (Array.isArray(list) ? list.length : 0)) - 1;
                console.log('Scrolling to index:', idx);
                
                if (idx >= 0) {
                  scrollRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
                  setPageIndex(idx); // Update pagination immediately
                }
              });
              
              // Clear the flag after handling
              await AsyncStorage.removeItem(JUST_CREATED_KEY);
              console.log('Just created flag cleared');
            } else {
              // Normal screen entry - do nothing
            }
          }
        } catch (e) {
          console.error('Error in focus effect:', e);
        }
      })();
      
      return () => {
        isActive = false;
      };
    }, [pageWidth])
  );

  // 앱 시작 시에만 대표몬스터로 스크롤하도록 수정
  React.useEffect(() => {
    if (!userData?.userId || !isInitialLoad) return;
    
    (async () => {
      try {
        const { STAR_KEY } = getUserStorageKeys(userData.userId);
        const starRaw = await AsyncStorage.getItem(STAR_KEY);
        if (starRaw) {
          const starredById = JSON.parse(starRaw);
          const repMonsterId = Object.keys(starredById).find(id => starredById[id]);
          
          if (repMonsterId) {
            // Find representative monster index
            const allMonsters = [...defaultMonsters, ...storedMonsters];
            const repIndex = allMonsters.findIndex(m => String(m.userMonsterId) === repMonsterId);
            
            if (repIndex >= 0) {
              console.log('Initial load: Scrolling to representative monster at index:', repIndex);
              requestAnimationFrame(() => {
                scrollRef.current?.scrollTo({ x: repIndex * pageWidth, animated: false });
                setPageIndex(repIndex);
              });
              setIsInitialLoad(false);
            }
          }
        }
      } catch (e) {
        console.error('Error scrolling to representative monster:', e);
      }
    })();
  }, [userData?.userId, storedMonsters, isInitialLoad, pageWidth]);

  // Load persisted star states (depends on userData)
  React.useEffect(() => {
    if (!userData?.userId) return;
    
    (async () => {
      try {
        const { STAR_KEY } = getUserStorageKeys(userData.userId);
        const raw = await AsyncStorage.getItem(STAR_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') setStarredById(parsed);
        }
      } catch (e) {
        // noop
      }
    })();
  }, [userData?.userId]);

  // Check for newly created monster and refresh
  React.useEffect(() => {
    if (!userData?.userId) return;
    
    const checkForNewMonster = async () => {
      try {
        const { JUST_CREATED_KEY } = getUserStorageKeys(userData.userId);
        const justCreated = await AsyncStorage.getItem(JUST_CREATED_KEY);
        
        if (justCreated === '1') {
          console.log('New monster detected, refreshing list');
          
          // Clear the flag
          await AsyncStorage.removeItem(JUST_CREATED_KEY);
          
          // Reload monsters
          const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
          const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
          
          if (raw) {
            const list: any[] = JSON.parse(raw);
            console.log('Refreshed monsters after creation:', list.length);
            setStoredMonsters(list);
          }
        }
      } catch (e) {
        console.error('Error checking for new monster:', e);
      }
    };
    
    // Check immediately and set up interval
    checkForNewMonster();
    const interval = setInterval(checkForNewMonster, 1000);
    
    return () => clearInterval(interval);
  }, [userData?.userId]);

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

  const resolveImageSource = (m: any) => {
    console.log('Resolving image for monster:', m.userMonsterId, 'image_key:', m.image_key, 'imageUrl:', m.imageUrl);
    
    if (m.image_key === 'egg') {
      console.log('Using egg.png for monster:', m.userMonsterId);
      return require('../../assets/monster/egg.png');
    }
    if (m.imageUrl) {
      console.log('Using imageUrl for monster:', m.userMonsterId, m.imageUrl);
      return { uri: m.imageUrl } as any;
    }
    
    console.log('Using default gray_level_3.png for monster:', m.userMonsterId);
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
      console.log('Screen focused, reloading data');
      
      (async () => {
        try {
          // Reload user data
          const storedUserData = await getUserData();
          console.log('Reloaded user data on focus:', storedUserData?.userId);
          
          if (isActive && storedUserData) {
            setUserData(storedUserData);
            
            // Load user-specific monsters
            const { USER_MONSTERS_KEY, STAR_KEY } = getUserStorageKeys(storedUserData.userId);
            console.log('Focus reload - checking keys:', { USER_MONSTERS_KEY });
            
            const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
            console.log('Focus reload - raw monster data:', raw);
            
            if (!isActive) return;
            const list: any[] = raw ? JSON.parse(raw) : [];
            console.log('Focus reload - parsed monsters:', list.length, list);
            
            if (Array.isArray(list)) {
              setStoredMonsters(list);
              console.log('Focus reload - monsters set in state');
            }
          }
        } catch (e) {
          console.error('Error in focus effect:', e);
        }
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

  const toggleStarFor = async (id: string) => {
    if (!userData?.userId) return;
    
    try {
      const { STAR_KEY, USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
      
      setStarredById((prev) => {
        const currentlyOn = !!prev[id];
        
        // 대표 몬스터는 한 번에 하나만 선택 가능
        const next: Record<string, boolean> = {};
        
        if (!currentlyOn) {
          // 새로운 대표 몬스터 선택: 모든 다른 몬스터는 false로 설정
          Object.keys(prev).forEach((k) => {
            next[k] = false;
          });
          next[id] = true;
        } else {
          // 현재 대표 몬스터 해제: 모든 몬스터를 false로 설정
          Object.keys(prev).forEach((k) => {
            next[k] = false;
          });
        }
        
        // AsyncStorage에 저장
        AsyncStorage.setItem(STAR_KEY, JSON.stringify(next)).catch(() => {});
        
        // 몬스터 데이터의 isRepcharacter 상태도 업데이트
        updateMonsterRepStatus(id, !currentlyOn);
        
        return next;
      });
    } catch (e) {
      // noop
    }
  };

  const updateMonsterRepStatus = async (selectedId: string, isRep: boolean) => {
    if (!userData?.userId) return;
    
    try {
      const { USER_MONSTERS_KEY } = getUserStorageKeys(userData.userId);
      const raw = await AsyncStorage.getItem(USER_MONSTERS_KEY);
      if (raw) {
        const list: StoredMonster[] = JSON.parse(raw);
        const updatedList = list.map((monster) => ({
          ...monster,
          isRepcharacter: monster.userMonsterId.toString() === selectedId && isRep
        }));
        
        await AsyncStorage.setItem(USER_MONSTERS_KEY, JSON.stringify(updatedList));
        setStoredMonsters(updatedList);
      }
    } catch (e) {
      // noop
    }
  };

  const handleGhostPress = async () => {
    if (storedMonsters.length >= 3) {
      Alert.alert('몬스터 생성 불가', '최대 3마리까지만 몬스터를 생성할 수 있어요.');
      return;
    }
    router.replace('/monster-setup');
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
                onPress={handleGhostPress}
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