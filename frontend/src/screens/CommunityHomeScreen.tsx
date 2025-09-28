import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { MainScreenContainer } from '../components/MainScreenContainer';
import { Alarm } from '../components/Alarm';
import { colors } from '../theme/colors';
import { TextField } from '../components/TextField';
import { Ionicons } from '@expo/vector-icons';
import { RoomDetailModal } from '../components/RoomDetailModal';
import { getBackgroundColors } from '../components/BackgroundColor';
import { getJson } from '../utils/api';
import { ms } from '../utils/scale';

type RoomStatus = '모집중' | '진행중';

type RoomItem = {
  id: string;
  title: string;
  category: string;   // 토론방, 소개팅 등
  status: RoomStatus; // 모집중(파랑), 진행중(빨강)
  description: string;
  thumb: any;        // 임시 아이콘
  // 카테고리별 방장 선택(모달 표시용)
  debateChoice?: '부먹' | '찍먹';
  datingChoice?: '여자' | '남자';
  isPrivate?: boolean;
  hasPassword?: boolean;
};

// API 응답 타입들
type ApiRoom = {
  roomIdx: number;
  roomTitle: string;
  roomDetail: string;
  communityType: 1 | 2 | 3;
  roomTypeDisplay: string;
  isPrivate: boolean;
  hasPassword: boolean;
  createdAt: string;
  hostUserId: number;
  hostMonsterId: number;
  gameStatus: 'WAITING' | 'IN_PROGRESS' | 'FINISHED';
  currentPlayers: number;
  maxPlayers: number;
};

type ApiResponse<T> = {
  success: boolean;
  message: string | null;
  data: T;
  timestamp: string;
};

const mapCommunityType = (v: number): string => {
  switch (v) {
    case 1:
      return '토론방';
    case 2:
      return '소개팅';
    case 3:
      return '주인 뒷담화';
    default:
      return '기타';
  }
};

const mapStatus = (v: any): RoomStatus => {
  const s = String(v || '').toUpperCase();
  // Normalize common server variants
  if (s.includes('WAIT')) return '모집중'; // WAIT, WAITING
  if (s.includes('READY')) return '모집중'; // READY
  if (s.includes('IN_PROGRESS') || s.includes('PROGRESS') || s.includes('RUN')) return '진행중';
  if (s.includes('FINISH') || s.includes('END') || s.includes('CLOSE')) return '진행중'; // treat finished as not recruiting
  // Fallback
  return '진행중';
};

const mapCategoryToType = (label: string): 1 | 2 | 3 | undefined => {
  switch (label) {
    case '토론방':
      return 1;
    case '소개팅':
      return 2;
    case '주인 뒷담화':
    case '뒷담방':
      return 3;
    default:
      return undefined;
  }
};

const pickThumb = (t: 1 | 2 | 3): any => {
  switch (t) {
    case 1:
      return require('../../assets/community_thumnail/debate.png');
    case 2:
      return require('../../assets/community_thumnail/meeting.png');
    case 3:
      return require('../../assets/community_thumnail/fucking.png');
    default:
      return require('../../assets/icon.png');
  }
};

const toRoomItem = (r: ApiRoom): RoomItem => ({
  id: String(r.roomIdx),
  title: r.roomTitle,
  category: mapCommunityType(r.communityType),
  status: mapStatus(r.gameStatus),
  description: r.roomDetail,
  thumb: pickThumb(r.communityType),
  isPrivate: r.isPrivate,
  hasPassword: r.hasPassword,
});

export const CommunityHomeScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Layout constants
  const FAB_LIFT = 105; // distance from bottom safe area to FAB bottom
  const FAB_SIZE = 56;  // FAB diameter
  const LIST_BOTTOM_GAP = 20; // minimal visual gap between list and FAB top
  const [query, setQuery] = React.useState('');
  const [onlyRecruiting, setOnlyRecruiting] = React.useState(false);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [listHeight, setListHeight] = React.useState(0);
  const [contentHeight, setContentHeight] = React.useState(0);
  const [scrollY, setScrollY] = React.useState(0);
  const [selected, setSelected] = React.useState<RoomItem | null>(null);
  const [visible, setVisible] = React.useState(false);
  const [rooms, setRooms] = React.useState<RoomItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = React.useState<string[]>([]);

  // Ensure filters are closed on first mount (Fast Refresh can preserve previous state)
  React.useEffect(() => {
    setFiltersOpen(false);
  }, []);

  const toRoomItem = (r: ApiRoom): RoomItem => ({
    id: String(r.roomIdx),
    title: r.roomTitle,
    category: mapCommunityType(r.communityType),
    status: mapStatus(r.gameStatus),
    description: r.roomDetail,
    thumb: pickThumb(r.communityType),
    isPrivate: r.isPrivate,
    hasPassword: r.hasPassword,
  });

  const fetchRooms = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, any> = {};
      // 서버 필터: 카테고리가 1개만 선택된 경우 communityType 적용
      if (selectedCategories.length === 1) {
        const t = mapCategoryToType(selectedCategories[0]);
        if (t) params.communityType = t;
      }
      // 비공개/비밀번호 방도 포함해서 받아오도록 힌트 파라미터 추가 (서버가 지원하는 경우에만 적용)
      params.includePrivate = true;        // e.g., includePrivate=true
      params.includePassword = true;       // e.g., includePassword=true
      params.include_private = true;       // e.g., snake_case variants
      params.showPrivateRooms = true;      // e.g., showPrivateRooms=true
      params.withPassword = true;          // e.g., withPassword=true

      // baseURL 이 이미 /api 이므로 path 는 '/community/rooms'
      const resp = await getJson<ApiResponse<ApiRoom[]>>('/community/rooms', params);
      console.log('[ROOM-LIST] resp=', resp);
      if (resp.success && Array.isArray(resp.data)) {
        // 서버 중복 안전장치: 동일 roomIdx 중복 제거
        const seen = new Set<string>();
        const mapped = resp.data
          .filter((r) => {
            const k = String(r.roomIdx);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          })
          // 완료 상태는 목록에서 숨김
          .filter((r) => String(r.gameStatus).toUpperCase() !== 'FINISHED')
          .map(toRoomItem);
        setRooms(mapped);
      } else {
        setRooms([]);
      }
    } catch (e: any) {
      setError(e?.message ?? '방 목록을 불러오지 못했습니다.');
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategories]);

  React.useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const renderBadge = (status: RoomStatus) => {
    const isRecruiting = status === '모집중';
    return (
      <View
        style={[
          styles.badge,
          { backgroundColor: isRecruiting ? '#3B82F6' : '#EF4444' }, // 파랑/빨강
        ]}
      >
        <Text style={styles.badgeText}>{status}</Text>
      </View>
    );
  };

  const renderItem = ({ item }: { item: RoomItem }) => {
    return (
      <Pressable
        style={styles.card}
        onPress={() => {
          setSelected(item);
          setVisible(true);
        }}
      >
        <Image source={item.thumb} style={styles.thumb} />
        <View style={{ flex: 1 }}>
          <View style={styles.cardHeader}>
            {renderBadge(item.status)}
            <Text style={styles.cardCategory}>{item.category}</Text>
            {item.isPrivate ? (
              <View style={styles.lockPill}>
                <Ionicons name="lock-closed" size={10} color="#fff" style={{ marginRight: ms(4) }} />
                <Text style={styles.lockPillText}>비밀번호</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.cardDesc} numberOfLines={1}>
            {item.description}
          </Text>
        </View>
      </Pressable>
    );
  };

  const filtered = React.useMemo(() => {
    let data = rooms;
    // 클라이언트 사이드 상태 필터: 모집중만
    if (onlyRecruiting) {
      data = data.filter((r) => r.status === '모집중');
    }
    // 클라이언트 사이드 카테고리 필터 (다중 선택 지원)
    if (selectedCategories.length > 0) {
      const setCat = new Set(selectedCategories);
      data = data.filter((r) => setCat.has(r.category));
    }
    // 검색어 필터
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      data = data.filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q));
    }
    return data;
  }, [rooms, query, selectedCategories, onlyRecruiting]);

  return (
    <MainScreenContainer colors={getBackgroundColors('communityHome')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 상단 헤더 */}
        <View style={styles.topContainer}>
          <Text style={styles.title}>Community</Text>
          <View style={{ marginTop: ms(13) }}>
            <Alarm size={50} />
          </View>
        </View>

        {/* 검색/필터 바 (캡슐 형태, 아이콘 인라인) */}
        <View style={[styles.searchRow, { paddingTop: ms(20), paddingBottom: ms(5), overflow: 'visible' }]}>
          <View style={styles.searchCapsuleShadow}>
            <View style={styles.searchCapsule}>
              <View style={{ flex: 1 }}>
                <TextField
                  placeholder="대화방을 검색해보세요"
                  value={query}
                  onChangeText={setQuery as any}
                  placeholderTextColor="#4A5568"
                  inputColor="#000"
                  selectionColor="#000"
                  containerStyle={{ backgroundColor: 'transparent', borderWidth: 0, marginBottom: 0 }}
                  style={{ flex: 1, fontSize: ms(14), fontFamily: 'poppins-regular', paddingVertical: ms(10), lineHeight: ms(18), textAlignVertical: 'center' as any }}
                />
              </View>
              <Pressable
                style={styles.capsuleIconBtn}
                onPress={() => setFiltersOpen((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel="필터 열기"
                hitSlop={8}
              >
                <Ionicons
                  name={filtersOpen || onlyRecruiting || selectedCategories.length > 0 ? 'funnel' : 'funnel-outline'}
                  size={20}
                  color={filtersOpen || onlyRecruiting || selectedCategories.length > 0 ? '#3B82F6' : '#2F2F2F'}
                />
              </Pressable>
              <Pressable
                style={[styles.capsuleIconBtn, { marginRight: 0 }]}
                onPress={() => { /* noop, 입력 실시간 반영 */ }}
                accessibilityRole="button"
                accessibilityLabel="검색"
                hitSlop={8}
              >
                <Ionicons name="search" size={20} color={'#2F2F2F'} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* 인라인 한 줄 필터 바 (아이콘을 눌렀을 때만 표시). 여백 최소화 */}
        {filtersOpen && (
          <View style={{ paddingHorizontal: ms(20), paddingTop: ms(3), paddingBottom: ms(3) }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }}
            >
              {/* 모집중 칩 */}
              <Pressable
                style={[styles.chipSm, onlyRecruiting ? styles.chipActive : null, { marginRight: ms(10), marginLeft: ms(5) }]}
                onPress={() => setOnlyRecruiting((v) => !v)}
              >
                <Text style={[styles.chipTextSm, onlyRecruiting ? styles.chipActiveText : null]}>모집중</Text>
              </Pressable>
              {/* 구분자 */}
              <View style={{ justifyContent: 'center', marginRight: ms(8) }}>
                <Text style={{ color: '#94A3B8', fontSize: ms(12), fontWeight: '700' }}>|</Text>
              </View>

              {/* 카테고리 칩들 */}
              {[
                { label: '토론방', icon: 'chatbubbles-outline' as const },
                { label: '소개팅', icon: 'heart-outline' as const },
                { label: '주인 뒷담화', icon: 'megaphone-outline' as const },
              ].map(({ label, icon }) => {
                const active = selectedCategories.includes(label);
                return (
                  <Pressable
                    key={label}
                    style={[styles.chipSm, active ? styles.chipActive : null, { marginRight: ms(8) }]}
                    onPress={() => {
                      setSelectedCategories((prev) =>
                        prev.includes(label) ? prev.filter((v) => v !== label) : [...prev, label]
                      );
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons
                        name={icon}
                        size={14}
                        color={active ? 'white' : '#4A5568'}
                        style={{ marginRight: ms(4) }}
                      />
                      <Text style={[styles.chipTextSm, active ? styles.chipActiveText : null]}>{label}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* 리스트 + 우측 스크롤 인디케이터 */}
        <View
          style={[
            styles.listContainer,
            // Reserve only a small safety space so the list comes closer to the FAB
            { marginBottom: (insets.bottom || 0) + FAB_LIFT + 12 + LIST_BOTTOM_GAP },
          ]}
          onLayout={(e: LayoutChangeEvent) => setListHeight(e.nativeEvent.layout.height)}
        >
          <FlatList
            data={filtered}
            keyExtractor={(it, idx) => `${it.id}-${idx}`}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: LIST_BOTTOM_GAP + 8, paddingRight: 28 }}
            onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => setScrollY(e.nativeEvent.contentOffset.y)}
            onContentSizeChange={(_, h) => setContentHeight(h)}
            scrollEventThrottle={16}
            scrollEnabled
            ListEmptyComponent={() => (
              <View style={{ padding: 20 }}>
                {loading ? (
                  <Text style={{ color: '#4A5568' }}>불러오는 중...</Text>
                ) : error ? (
                  <Text style={{ color: '#EF4444' }}>{error}</Text>
                ) : (
                  <Text style={{ color: '#4A5568' }}>방이 없습니다.</Text>
                )}
              </View>
            )}
            refreshing={loading}
            onRefresh={fetchRooms}
          />

        </View>

        {/* FAB: 방 생성 */}
        <Pressable
          style={[styles.fab, { bottom: (insets.bottom || 0) + FAB_LIFT }]}
          onPress={() => router.push('/(stack)/community/create')}
        >
          <Ionicons name="add" size={28} color="black"/>
        </Pressable>

          {/* 상세 모달 */}
          <RoomDetailModal
            visible={visible}
            roomId={selected ? selected.id : null}
            onClose={() => setVisible(false)}
            onEnter={(room) => { 
              setVisible(false); 
              // 소개팅방이면 풀스크린 입장 설정 페이지로 이동, 그 외는 통합 대기방으로 이동
              if (room.category === '소개팅') {
                const qp = new URLSearchParams({ title: room.title }).toString();
                router.push(`/(stack)/community/dating-join?${qp}`);
              } else {
                const params = new URLSearchParams({
                  role: 'guest',
                  category: room.category,
                  title: room.title,
                  roomId: String(room.id),
                  topicMode: 'random',
                  mode: room.category === '토론방' ? 'monster_free' : 'user_guided',
                  monsterIdx: '0',
                }).toString();
                // Non-dating rooms go to debate waiting screen by default
                router.push(`/(stack)/community/waiting-debate?${params}`);
              }
            }}
            bottomInset={(insets.bottom || 0)}
            hostChoice={selected ? (selected.category === '토론방' ? selected.debateChoice : selected.category === '소개팅' ? selected.datingChoice : undefined) : undefined}
          />
      </SafeAreaView>
    </MainScreenContainer>
  );
};

const styles = StyleSheet.create({
  topContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: ms(17),
    marginLeft: ms(10),
  },
  title: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: ms(28),
    fontWeight: '900',
    marginTop: ms(20),
  },
  searchRow: {
    marginTop: ms(2),
    paddingHorizontal: ms(20),
    paddingTop: ms(20),
    overflow: 'visible',
  },
  searchCapsuleShadow: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: ms(50),
    height: ms(44),
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#E6E8EB',
    paddingHorizontal: ms(16),
  },
  searchCapsule: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    borderRadius: ms(50),
    height: ms(44),
    paddingHorizontal: 0,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  capsuleIconBtn: {
    width: ms(40),
    height: ms(40),
    borderRadius: ms(20),
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: ms(6),
  },
  iconTxt: {
    fontSize: ms(16),
    color: colors.textSecondary,
  },
  filterPanel: {
    marginHorizontal: ms(20),
    marginTop: ms(8),
    backgroundColor: 'white',
    borderRadius: ms(16),
    paddingVertical: ms(10),
    paddingHorizontal: ms(12),
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: ms(12),
    elevation: 2,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: ms(8),
  },
  filterTitle: {
    color: '#1F1F1F',
    fontSize: ms(14),
    fontWeight: '800',
    marginBottom: 5,
  },
  filterClear: {
    color: '#64748B',
    fontSize: ms(12),
    fontWeight: '700',
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    borderRadius: ms(16),
    paddingHorizontal: ms(10),
    paddingVertical: ms(6),
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    color: '#4A5568',
    fontSize: ms(12),
    fontWeight: '700',
  },
  chipSm: {
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    borderRadius: ms(14),
    paddingHorizontal: ms(8),
    paddingVertical: ms(5),
    borderWidth: 0.5,
    borderColor: '#CBD5E1',
  },
  chipTextSm: {
    color: '#4A5568',
    fontSize: ms(11),
    fontWeight: '700',
  },
  chipActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  chipActiveText: {
    color: 'white',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: ms(14),
    borderRadius: ms(18),
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: ms(12),
    alignItems: 'center',
    gap: ms(12),
  },
  thumb: {
    width: ms(44),
    height: ms(44),
    borderRadius: ms(12),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ms(8),
    marginBottom: ms(4),
  },
  badge: {
    paddingHorizontal: ms(8),
    paddingVertical: ms(2),
    borderRadius: ms(10),
  },
  badgeText: {
    color: 'white',
    fontSize: ms(10),
    fontWeight: '700',
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EF4444',
    paddingHorizontal: ms(6),
    paddingVertical: ms(2),
    borderRadius: ms(10),
  },
  lockPillText: {
    color: 'white',
    fontSize: ms(10),
    fontWeight: '800',
  },
  cardCategory: {
    color: '#4A5568',
    fontSize: ms(12),
  },
  cardTitle: {
    color: '#1F1F1F',
    fontSize: ms(16),
    fontWeight: '800',  
  },
  cardDesc: {
    color: '#4A5568',
    fontSize: ms(12),
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    width: ms(56),
    height: ms(56),
    borderRadius: ms(28),
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: ms(16),
  },
  fabText: {
    fontSize: ms(28),
    color: colors.textPrimary,
    fontWeight: '800',
  },
  scrollTrack: {
    position: 'absolute',
    top: ms(12),
    bottom: ms(12),
    right: ms(10),
    width: ms(6),
    borderRadius: ms(3),
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  listContainer: {
    flex: 1,
  },
  scrollThumb: {
    position: 'absolute',
    right: ms(10),
    width: ms(6),
    height: ms(48),
    borderRadius: ms(3),
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    marginHorizontal: ms(20),
    backgroundColor: '#fff',
    borderRadius: ms(20),
    padding: ms(16),
    gap: ms(12),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: '#1F1F1F',
    fontSize: ms(20),
    fontWeight: '900',
  },
  modalBody: {
    gap: ms(12),
  },
  choiceRow: {
    flexDirection: 'row',
    gap: ms(8),
  },
  choiceBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: ms(12),
    paddingVertical: ms(12),
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceEmph: {
    backgroundColor: '#F4F6FF',
    borderColor: '#D9E2FF',
  },
  choiceLabel: {
    color: '#4A5568',
    fontWeight: '700',
  },
  choiceValue: {
    color: '#1F1F1F',
    fontWeight: '900',
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: ms(12),
    padding: ms(12),
  },
  textAreaText: {
    color: '#4A5568',
    fontSize: ms(12),
    lineHeight: ms(18),
  },
  enterBtn: {
    marginTop: ms(6),
    backgroundColor: '#F2F3F7',
    borderRadius: ms(12),
    height: ms(48),
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  enterText: {
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: ms(16),
  },
});

// helper: compute thumb top based on scroll positions (simple proportional)
function computeThumbTop(offsetY: number, viewportH: number, contentH: number) {
  if (contentH <= viewportH || viewportH <= 0) return 0;
  const maxThumbTop = Math.max(0, viewportH - 48 - 24); // 48 thumb, 12+12 padding
  const maxScroll = contentH - viewportH;
  return Math.min(maxThumbTop, Math.max(0, (offsetY / maxScroll) * maxThumbTop));
}