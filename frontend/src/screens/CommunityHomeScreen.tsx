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

const mockRooms: RoomItem[] = [
  {
    id: '1',
    title: '부먹 vs 찍먹~~~~~',
    category: '토론방',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
    debateChoice: '부먹',
  },
  {
    id: '2',
    title: '소개팅 하자!',
    category: '소개팅',
    status: '진행중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
    datingChoice: '남자',
  },
  {
    id: '3',
    title: '주인이 너무 싫다..',
    category: '주인 뒷담화',
    status: '진행중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
  {
    id: '4',
    title: '토맛토마토 vs 토마토맛토',
    category: '토론방',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
    debateChoice: '찍먹',
  },
  {
    id: '5',
    title: '그지같은 내 주인',
    category: '주인 뒷담화',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
  },
  {
    id: '6',
    title: '토맛토마토 vs 토마토맛토',
    category: '토론방',
    status: '모집중',
    description: '설명',
    thumb: require('../../assets/icon.png'),
    debateChoice: '부먹',
  },
];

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
    let data = mockRooms;
    if (onlyRecruiting) data = data.filter((r) => r.status === '모집중');
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      data = data.filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q));
    }
    return data;
  }, [onlyRecruiting, query]);

  return (
    <MainScreenContainer colors={getBackgroundColors('communityHome')}>
      <SafeAreaView style={{ flex: 1 }}>
        {/* 상단 헤더 */}
        <View style={styles.topContainer}>
          <Text style={styles.title}>Community</Text>
          <Alarm />
        </View>

        {/* 검색/필터 바 (캡슐 형태, 아이콘 인라인) */}
        <View style={styles.searchRow}>
          <View style={styles.searchCapsule}>
            <View style={{ flex: 1 }}>
              <TextField
                placeholder="검색"
                value={query}
                onChangeText={setQuery as any}
                placeholderTextColor="#4A5568"
                inputColor="#000"
                selectionColor="#000"
                containerStyle={{ backgroundColor: 'transparent', borderWidth: 0, marginBottom: 0 }}
                style={{ color: '#000', paddingVertical: 0 }}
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
              style={[styles.capsuleIconBtn, { marginRight: 6 }]}
              onPress={() => { /* noop, 입력 실시간 반영 */ }}
              accessibilityRole="button"
              accessibilityLabel="검색"
              hitSlop={8}
            >
              <Ionicons name="search" size={20} color={'#2F2F2F'} />
            </Pressable>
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
    paddingHorizontal: 20,
  },
  title: {
    color: '#2F2F2F',
    fontFamily: 'Poppins',
    fontSize: 30,
    fontWeight: '900',
    lineHeight: 80,
  },
  searchRow: {
    paddingHorizontal: 20,
  },
  searchCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 50,
    height: 46,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: 16,
  },
  capsuleIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  iconTxt: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  chipRow: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: 'white',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipText: {
    color: '#4A5568',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    flexDirection: 'row',
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  cardCategory: {
    color: '#4A5568',
    fontSize: 12,
  },
  cardTitle: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '800',
  },
  cardDesc: {
    color: '#4A5568',
    fontSize: 12,
  },
  fab: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
  },
  fabText: {
    fontSize: 28,
    color: colors.textPrimary,
    fontWeight: '800',
  },
  scrollTrack: {
    position: 'absolute',
    top: 12,
    bottom: 12,
    right: 10,
    width: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  listContainer: {
    flex: 1,
  },
  scrollThumb: {
    position: 'absolute',
    right: 0,
    width: 6,
    height: 48,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  // Modal styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.2)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    marginHorizontal: 20,
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    color: '#1F1F1F',
    fontSize: 20,
    fontWeight: '900',
  },
  modalBody: {
    gap: 12,
  },
  choiceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  choiceBox: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    borderRadius: 12,
    paddingVertical: 12,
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
    borderRadius: 12,
    padding: 12,
  },
  textAreaText: {
    color: '#4A5568',
    fontSize: 12,
    lineHeight: 18,
  },
  enterBtn: {
    marginTop: 6,
    backgroundColor: '#F2F3F7',
    borderRadius: 12,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)'
  },
  enterText: {
    color: '#1F1F1F',
    fontWeight: '800',
    fontSize: 16,
  },
});

// helper: compute thumb top based on scroll positions (simple proportional)
function computeThumbTop(offsetY: number, viewportH: number, contentH: number) {
  if (contentH <= viewportH || viewportH <= 0) return 0;
  const maxThumbTop = Math.max(0, viewportH - 48 - 24); // 48 thumb, 12+12 padding
  const maxScroll = contentH - viewportH;
  return Math.min(maxThumbTop, Math.max(0, (offsetY / maxScroll) * maxThumbTop));
}