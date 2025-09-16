import React from 'react';
import { View, Text, StyleSheet, Image, Pressable, FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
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

const mapStatus = (v: 'WAITING' | 'IN_PROGRESS' | 'FINISHED'): RoomStatus => {
  if (v === 'WAITING') return '모집중';
  if (v === 'IN_PROGRESS') return '진행중';
  // FINISHED 등은 기본적으로 '진행중' 처리하거나 리스트에서 제외할 수 있음
  return '진행중';
};

const toRoomItem = (r: ApiRoom): RoomItem => ({
  id: String(r.roomIdx),
  title: r.roomTitle,
  category: mapCommunityType(r.communityType),
  status: mapStatus(r.gameStatus),
  description: r.roomDetail,
  thumb: require('../../assets/icon.png'),
});

export const CommunityHomeScreen: React.FC = () => {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Layout constants
  const FAB_LIFT = 150; // distance from bottom safe area to FAB bottom
  const FAB_SIZE = 56;  // FAB diameter
  const LIST_BOTTOM_GAP = 16; // small visual gap between list and FAB top
  const [query, setQuery] = React.useState('');
  const [onlyRecruiting, setOnlyRecruiting] = React.useState(false);
  const [listHeight, setListHeight] = React.useState(0);
  const [contentHeight, setContentHeight] = React.useState(0);
  const [scrollY, setScrollY] = React.useState(0);
  const [selected, setSelected] = React.useState<RoomItem | null>(null);
  const [visible, setVisible] = React.useState(false);
  const [rooms, setRooms] = React.useState<RoomItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toRoomItem = (r: ApiRoom): RoomItem => ({
    id: String(r.roomIdx),
    title: r.roomTitle,
    category: mapCommunityType(r.communityType),
    status: mapStatus(r.gameStatus),
    description: r.roomDetail,
    thumb: require('../../assets/icon.png'),
  });

  const fetchRooms = React.useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params: Record<string, any> = {};
      // 서버 필터: 모집중만 보기 -> WAITING
      if (onlyRecruiting) params.gameStatus = 'WAITING';
      // 추후 카테고리 필터가 추가되면 communityType 적용 예정

      // baseURL 이 이미 /api 이므로 path 는 '/community/rooms'
      const resp = await getJson<ApiResponse<ApiRoom[]>>('/community/rooms', params);
      if (resp.success && Array.isArray(resp.data)) {
        const mapped = resp.data
          // 완료 상태를 기본적으로 숨기고 싶다면 여기서 필터링
          // .filter((r) => r.gameStatus !== 'FINISHED')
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
  }, [onlyRecruiting]);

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
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      data = data.filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q));
    }
    return data;
  }, [rooms, query]);

  return (
    <MainScreenContainer colors={getBackgroundColors('communityHome')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 상단 헤더 */}
        <View style={styles.topContainer}>
          <Text style={styles.title}>Community</Text>
          <Alarm size={50} />
        </View>

        {/* 검색/필터 바 (캡슐 형태, 아이콘 인라인) */}
        <View style={[styles.searchRow, { paddingTop: ms(20), overflow: 'visible' }]}>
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
                  style={{ flex: 1, fontSize: ms(14), fontFamily: 'poppins-regular' }}
                />
              </View>
              <Pressable
                style={styles.capsuleIconBtn}
                onPress={() => setOnlyRecruiting((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel="모집중 필터 토글"
                hitSlop={8}
              >
                <Ionicons name={onlyRecruiting ? 'funnel' : 'funnel-outline'} size={20} color={onlyRecruiting ? '#3B82F6' : '#2F2F2F'} />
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

        {/* 필터 칩 */}
        {onlyRecruiting && (
          <View style={styles.chipRow}>
            <Pressable style={styles.chip} onPress={() => setOnlyRecruiting(false)}>
              <Text style={styles.chipText}>× 모집중</Text>
            </Pressable>
          </View>
        )}

        {/* 리스트 + 우측 스크롤 인디케이터 */}
        <View
          style={[
            styles.listContainer,
            { marginBottom: (insets.bottom || 0) + FAB_LIFT + FAB_SIZE + LIST_BOTTOM_GAP },
          ]}
          onLayout={(e: LayoutChangeEvent) => setListHeight(e.nativeEvent.layout.height)}
        >
          <FlatList
            data={filtered}
            keyExtractor={(it) => it.id}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
            contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 12, paddingRight: 28, paddingBottom: LIST_BOTTOM_GAP + 8 }}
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
          {/* 우측 스크롤 트랙 (단순 표시) */}
          <View pointerEvents="none" style={styles.scrollTrack}>
            <View style={[styles.scrollThumb, { top: computeThumbTop(scrollY, listHeight, contentHeight) }]} />
          </View>
        </View>

        {/* FAB: 방 생성 */}
        <Pressable
          style={[styles.fab, { bottom: (insets.bottom || 0) + FAB_LIFT }]}
          onPress={() => router.push('/(stack)/comunity/create')}
        >
          <Ionicons name="add" size={28} color="black"/>
        </Pressable>

        {/* 상세 모달 */}
        <RoomDetailModal
          visible={visible}
          room={selected}
          onClose={() => setVisible(false)}
          onEnter={(room) => { 
            setVisible(false); 
            // 소개팅방이면 풀스크린 입장 설정 페이지로 이동, 그 외는 통합 대기방으로 이동
            if (room.category === '소개팅') {
              const qp = new URLSearchParams({ title: room.title }).toString();
              router.push(`/(stack)/comunity/dating-join?${qp}`);
            } else {
              const params = new URLSearchParams({
                role: 'guest',
                category: room.category,
                title: room.title,
                topicMode: 'random',
                mode: room.category === '토론방' ? 'monster_free' : 'user_guided',
                monsterIdx: '0',
              }).toString();
              router.push(`/(stack)/comunity/waiting?${params}`);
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
    paddingHorizontal: ms(20),
  },
  title: {
    color: '#7F7F7F',
    fontFamily: 'Poppins',
    fontSize: ms(28),
    fontWeight: '900',
    marginTop: ms(15),
  },
  searchRow: {
    marginTop: ms(8),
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
  chipRow: {
    paddingHorizontal: ms(20),
    paddingTop: ms(8),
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